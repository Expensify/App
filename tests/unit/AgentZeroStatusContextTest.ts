import {act, render, renderHook, waitFor} from '@testing-library/react-native';

import useAgentZeroStatusIndicator from '@hooks/useAgentZeroStatusIndicator';

import {clearAgentZeroProcessingIndicator, subscribeToReportReasoningEvents, unsubscribeFromReportReasoningChannel} from '@libs/actions/Report';
import AgentZeroOptimisticStore from '@libs/AgentZeroOptimisticStore';
import AgentZeroReasoningStore from '@libs/AgentZeroReasoningStore';
import {setForceOffline} from '@libs/NetworkState';

import {AgentZeroStatusProvider, useAgentZeroStatus, useAgentZeroStatusActions} from '@pages/inbox/AgentZeroStatusContext';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import fs from 'fs';
import path from 'path';
import React from 'react';
import Onyx from 'react-native-onyx';

import {mergePersonalDetailsList} from '../utils/PersonalDetailsTestUtils';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const mockTranslate = jest.fn((key: string) => {
    if (key === 'common.thinking') {
        return 'Concierge is thinking...';
    }
    if (key === 'common.agentThinking') {
        return 'Thinking...';
    }
    return key;
});

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({
        translate: mockTranslate,
    }),
}));

jest.mock('@libs/actions/Report', () => {
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports
    const actual = jest.requireActual<typeof import('@libs/actions/Report')>('@libs/actions/Report');
    return {
        ...actual,
        clearAgentZeroProcessingIndicator: jest.fn(),
        getNewerActions: jest.fn(),
        subscribeToReportReasoningEvents: jest.fn(),
        unsubscribeFromReportReasoningChannel: jest.fn(),
    };
});

const mockClearAgentZeroProcessingIndicator = jest.mocked(clearAgentZeroProcessingIndicator);
const mockSubscribeToReportReasoningEvents = jest.mocked(subscribeToReportReasoningEvents);
const mockUnsubscribeFromReportReasoningChannel = jest.mocked(unsubscribeFromReportReasoningChannel);

const reportID = '123';
const currentUserAccountID = 111;
const customAgentAccountID = 555;

const participant = {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS};

/** Simulates a reasoning event for Concierge via AgentZeroReasoningStore (the real store, since it's not mocked) */
function simulateReasoning(data: {reasoning: string; agentZeroRequestID: string; loopCount: number}) {
    AgentZeroReasoningStore.addReasoning(reportID, CONST.ACCOUNT_ID.CONCIERGE, data);
}

async function seedCustomAgentReport({isDM, includeSession = true}: {isDM: boolean; includeSession?: boolean}) {
    await Onyx.merge(ONYXKEYS.CONCIERGE_REPORT_ID, '999');
    if (includeSession) {
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID});
    }
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
        reportID,
        type: CONST.REPORT.TYPE.CHAT,
        chatType: isDM ? undefined : CONST.REPORT.CHAT_TYPE.POLICY_ROOM,
        participants: {
            [currentUserAccountID]: participant,
            [customAgentAccountID]: participant,
        },
    });
    await mergePersonalDetailsList({
        [customAgentAccountID]: {
            accountID: customAgentAccountID,
            displayName: 'Agent',
            isCustomAgent: true,
        },
    });
    await waitForBatchedUpdates();
}

/**
 * Seeds a report that qualifies for the indicator only because the server writes a processing
 * indicator for it — no Concierge DM, no #admins room, no custom-agent participant.
 */
async function seedServerDrivenReport(report: {type: string; parentReportID?: string; parentReportActionID?: string}) {
    await Onyx.merge(ONYXKEYS.CONCIERGE_REPORT_ID, '999');
    await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID});
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
        reportID,
        participants: {[currentUserAccountID]: participant},
        ...report,
    });
    await waitForBatchedUpdates();
}

async function setProcessingIndicator(indicator: Record<number, string>) {
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {agentZeroProcessingRequestIndicator: indicator});
    await waitForBatchedUpdates();
}

function wrapper({children}: {children: React.ReactNode}) {
    return React.createElement(AgentZeroStatusProvider, {reportID}, children);
}

/** Counts how many times it mounts, so a test can prove the provider didn't remount its subtree. */
let childMountCount = 0;
function MountCounter() {
    React.useEffect(() => {
        childMountCount += 1;
    }, []);
    return null;
}

describe('AgentZeroStatusContext', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();

        // Clear AgentZeroReasoningStore between tests
        AgentZeroReasoningStore.clearReportReasoning(reportID);

        // Clear AgentZeroOptimisticStore between tests so a leftover entry from a prior
        // test doesn't hydrate the next hook mount with unexpected optimistic state.
        AgentZeroOptimisticStore.clear(reportID, CONST.ACCOUNT_ID.CONCIERGE);
        AgentZeroOptimisticStore.clear(reportID, customAgentAccountID);

        // Make clearAgentZeroProcessingIndicator actually clear the Onyx NVP slot for the agent
        // so safety timeout and reconnect tests can verify the full clearing flow
        mockClearAgentZeroProcessingIndicator.mockImplementation((rID: string, agentAccountID: number) => {
            Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${rID}`, {agentZeroProcessingRequestIndicator: {[agentAccountID]: null}});
            AgentZeroReasoningStore.clearReasoning(rID, agentAccountID);
        });

        // Mark this report as Concierge by default
        await Onyx.merge(ONYXKEYS.CONCIERGE_REPORT_ID, reportID);
    });

    afterEach(() => {
        jest.clearAllTimers();
        jest.useRealTimers();
        // Ensure each test starts online again; NetworkState is module-level so state leaks.
        setForceOffline(false);
    });

    describe('basic functionality', () => {
        it('should short-circuit for non-Concierge chat — default state, no Pusher subscription', async () => {
            // Given a regular chat (not Concierge)
            await Onyx.merge(ONYXKEYS.CONCIERGE_REPORT_ID, '999');

            // When we render the hook
            const {result} = renderHook(() => ({...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), ...useAgentZeroStatusActions()}), {wrapper});

            // Then it should return default state with no processing indicator
            await waitForBatchedUpdates();
            expect(result.current.isProcessing).toBe(false);
            expect(result.current.statusLabel).toBe('');
            expect(result.current.reasoningHistory).toEqual([]);
            expect(result.current.kickoffWaitingIndicator).toBeInstanceOf(Function);

            // And no reasoning subscription should have been created
            expect(mockSubscribeToReportReasoningEvents).not.toHaveBeenCalled();
        });

        it('should return processing state when server label is present in Concierge chat', async () => {
            // Given a Concierge chat with a server status label
            const serverLabel = 'Concierge is looking up categories...';

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: serverLabel,
            });

            // When we render the hook
            const {result} = renderHook(() => useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), {wrapper});

            // Then it should show processing state with the server label
            await waitForBatchedUpdates();
            expect(result.current.isProcessing).toBe(true);
            expect(result.current.statusLabel).toBe(serverLabel);
        });

        it('should keep the default Concierge server thinking label for Concierge chats', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: 'Concierge is thinking...',
            });

            const {result} = renderHook(() => useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), {wrapper});

            await waitForBatchedUpdates();
            expect(result.current.isProcessing).toBe(true);
            expect(result.current.statusLabel).toBe('Concierge is thinking...');
        });

        it('should return empty status when server label is cleared', async () => {
            // Given a Concierge chat with an initial server label
            const serverLabel = 'Concierge is looking up categories...';

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: serverLabel,
            });

            const {result} = renderHook(() => useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), {wrapper});
            await waitForBatchedUpdates();

            // When the server label is cleared (processing complete)
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: '',
            });

            // Then it should no longer show processing state
            await waitForBatchedUpdates();
            expect(result.current.isProcessing).toBe(false);
            expect(result.current.statusLabel).toBe('');
        });
    });

    describe('candidateAgentIDs (which bubbles render)', () => {
        const CUSTOM_AGENT = 555;

        it('includes Concierge for a Concierge chat', async () => {
            const {result} = renderHook(() => useAgentZeroStatus(), {wrapper});
            await waitForBatchedUpdates();
            expect(result.current.candidateAgentIDs).toContain(CONST.ACCOUNT_ID.CONCIERGE);
        });

        it('includes every agent the server is actively processing for', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: {[CUSTOM_AGENT]: 'Thinking...'},
            });
            const {result} = renderHook(() => useAgentZeroStatus(), {wrapper});
            await waitForBatchedUpdates();
            expect(result.current.candidateAgentIDs).toContain(CUSTOM_AGENT);
        });

        it('includes the agent the server names on an expense report', async () => {
            // Given an expense report — not a Concierge DM, #admins room, or custom-agent chat
            await seedServerDrivenReport({type: CONST.REPORT.TYPE.EXPENSE});

            // When the server names Concierge as actively processing
            await setProcessingIndicator({[CONST.ACCOUNT_ID.CONCIERGE]: 'Concierge is looking up categories...'});

            // Then Concierge gets a bubble and the server's label drives it
            const {result} = renderHook(() => ({state: useAgentZeroStatus(), status: useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE)}), {wrapper});
            await waitForBatchedUpdates();
            expect(result.current.state.candidateAgentIDs).toContain(CONST.ACCOUNT_ID.CONCIERGE);
            expect(result.current.status.isProcessing).toBe(true);
            expect(result.current.status.statusLabel).toBe('Concierge is looking up categories...');
        });

        it('includes the agent the server names on a thread', async () => {
            // Given a thread hanging off another report
            await seedServerDrivenReport({type: CONST.REPORT.TYPE.CHAT, parentReportID: '456', parentReportActionID: '789'});

            // When the server names Concierge as actively processing
            await setProcessingIndicator({[CONST.ACCOUNT_ID.CONCIERGE]: 'Concierge is thinking...'});

            // Then Concierge gets a bubble
            const {result} = renderHook(() => useAgentZeroStatus(), {wrapper});
            await waitForBatchedUpdates();
            expect(result.current.candidateAgentIDs).toContain(CONST.ACCOUNT_ID.CONCIERGE);
        });

        it('does not show thinking when the thread already contains a Concierge reply', async () => {
            // Given a thread with an already visible answer and a newer server-created action.
            await seedServerDrivenReport({type: CONST.REPORT.TYPE.CHAT, parentReportID: '999', parentReportActionID: '789'});
            const replyActionID = '100';
            const createdActionID = '101';
            AgentZeroOptimisticStore.increment(reportID, CONST.ACCOUNT_ID.CONCIERGE, null);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [replyActionID]: {
                    reportActionID: replyActionID,
                    actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    created: '2026-11-23 13:00:00.001',
                },
                [createdActionID]: {reportActionID: createdActionID, actorAccountID: currentUserAccountID, actionName: CONST.REPORT.ACTIONS.TYPE.CREATED, created: '2026-11-23 13:00:01.000'},
            });

            // When the server starts processing the already visible reply.
            await setProcessingIndicator({[CONST.ACCOUNT_ID.CONCIERGE]: 'Concierge is thinking...'});
            const {result} = renderHook(() => useAgentZeroStatus(), {wrapper});

            // Then the reply counts as the latest comment so no thinking bubble appears.
            await waitForBatchedUpdates();
            expect(result.current.candidateAgentIDs).not.toContain(CONST.ACCOUNT_ID.CONCIERGE);
            expect(AgentZeroOptimisticStore.getEntry(reportID, CONST.ACCOUNT_ID.CONCIERGE)).toBeUndefined();

            // When the user adds a follow-up, then Concierge can show its indicator again.
            const followupActionID = '102';
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [followupActionID]: {
                    reportActionID: followupActionID,
                    actorAccountID: currentUserAccountID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    created: '2026-11-23 13:01:00.000',
                },
            });
            await waitFor(() => expect(result.current.candidateAgentIDs).toContain(CONST.ACCOUNT_ID.CONCIERGE));
        });

        it('stays inert on an expense report while no agent is processing', async () => {
            // Given an expense report the server has not written an indicator for
            await seedServerDrivenReport({type: CONST.REPORT.TYPE.EXPENSE});

            // When we render without any processing indicator
            const {result} = renderHook(() => useAgentZeroStatus(), {wrapper});
            await waitForBatchedUpdates();

            // Then no bubble renders and the gate never mounts, so nothing subscribes to reasoning
            expect(result.current.candidateAgentIDs).toEqual([]);
            expect(mockSubscribeToReportReasoningEvents).not.toHaveBeenCalled();
        });

        it('drops the bubble on an expense report once the server clears the indicator', async () => {
            // Given an expense report the server is actively processing
            await seedServerDrivenReport({type: CONST.REPORT.TYPE.EXPENSE});
            await setProcessingIndicator({[CONST.ACCOUNT_ID.CONCIERGE]: 'Concierge is thinking...'});

            const {result} = renderHook(() => useAgentZeroStatus(), {wrapper});
            await waitForBatchedUpdates();
            expect(result.current.candidateAgentIDs).toContain(CONST.ACCOUNT_ID.CONCIERGE);

            // When the server clears the label at the end of the run
            await setProcessingIndicator({[CONST.ACCOUNT_ID.CONCIERGE]: ''});
            await waitForBatchedUpdates();

            // Then the bubble goes away — nothing but the NVP was keeping this report gated in
            expect(result.current.candidateAgentIDs).toEqual([]);
        });

        it('keeps children mounted when the server starts processing mid-session', async () => {
            // Given an expense report with no processing indicator yet
            await seedServerDrivenReport({type: CONST.REPORT.TYPE.EXPENSE});
            childMountCount = 0;
            render(React.createElement(AgentZeroStatusProvider, {reportID}, React.createElement(MountCounter)));
            await waitForBatchedUpdates();
            expect(childMountCount).toBe(1);

            // When the server starts processing for Concierge on this report
            await setProcessingIndicator({[CONST.ACCOUNT_ID.CONCIERGE]: 'Concierge is thinking...'});

            // Then the subtree is not remounted — the report feed keeps its scroll position and list state
            expect(childMountCount).toBe(1);
        });

        it('never includes the current user, even when the server names their accountID', async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: CUSTOM_AGENT});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: {[CUSTOM_AGENT]: 'Thinking...'},
            });
            const {result} = renderHook(() => useAgentZeroStatus(), {wrapper});
            await waitForBatchedUpdates();
            expect(result.current.candidateAgentIDs).not.toContain(CUSTOM_AGENT);
            expect(result.current.candidateAgentIDs).toContain(CONST.ACCOUNT_ID.CONCIERGE);
        });
    });

    describe('kickoffWaitingIndicator', () => {
        it('should trigger optimistic waiting state for a custom-agent DM', async () => {
            await seedCustomAgentReport({isDM: true});

            const {result} = renderHook(
                () => ({
                    state: useAgentZeroStatus(),
                    status: useAgentZeroStatusIndicator(reportID, customAgentAccountID),
                    actions: useAgentZeroStatusActions(),
                }),
                {wrapper},
            );
            await waitForBatchedUpdates();

            expect(result.current.state.candidateAgentIDs).toContain(customAgentAccountID);
            expect(result.current.state.candidateAgentIDs).not.toContain(CONST.ACCOUNT_ID.CONCIERGE);

            act(() => {
                result.current.actions.kickoffWaitingIndicator();
            });
            await waitForBatchedUpdates();

            expect(result.current.status.isProcessing).toBe(true);
            expect(result.current.status.statusLabel).toBe('Thinking...');
        });

        it('should classify custom-agent DMs when session hydrates after the report', async () => {
            await seedCustomAgentReport({isDM: true, includeSession: false});

            const {result} = renderHook(
                () => ({
                    state: useAgentZeroStatus(),
                    status: useAgentZeroStatusIndicator(reportID, customAgentAccountID),
                    actions: useAgentZeroStatusActions(),
                }),
                {wrapper},
            );
            await waitForBatchedUpdates();

            expect(result.current.state.candidateAgentIDs).not.toContain(customAgentAccountID);

            await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID});
            await waitForBatchedUpdates();

            expect(result.current.state.candidateAgentIDs).toContain(customAgentAccountID);

            act(() => {
                result.current.actions.kickoffWaitingIndicator();
            });
            await waitForBatchedUpdates();

            expect(result.current.status.isProcessing).toBe(true);
            expect(result.current.status.statusLabel).toBe('Thinking...');
        });

        it('should not trigger optimistic waiting state for a custom-agent non-DM report', async () => {
            await seedCustomAgentReport({isDM: false});

            const {result} = renderHook(
                () => ({
                    state: useAgentZeroStatus(),
                    status: useAgentZeroStatusIndicator(reportID, customAgentAccountID),
                    actions: useAgentZeroStatusActions(),
                }),
                {wrapper},
            );
            await waitForBatchedUpdates();

            act(() => {
                result.current.actions.kickoffWaitingIndicator();
            });
            await waitForBatchedUpdates();

            expect(result.current.state.candidateAgentIDs).not.toContain(customAgentAccountID);
            expect(result.current.status.isProcessing).toBe(false);
            expect(result.current.status.statusLabel).toBe('');
        });

        it('should clear optimistic waiting state when a custom-agent DM reply arrives', async () => {
            await seedCustomAgentReport({isDM: true});

            const {result} = renderHook(
                () => ({
                    status: useAgentZeroStatusIndicator(reportID, customAgentAccountID),
                    actions: useAgentZeroStatusActions(),
                }),
                {wrapper},
            );
            await waitForBatchedUpdates();

            act(() => {
                result.current.actions.kickoffWaitingIndicator();
            });
            await waitForBatchedUpdates();
            expect(result.current.status.isProcessing).toBe(true);

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                customAgentReply: {
                    reportActionID: 'customAgentReply',
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    actorAccountID: customAgentAccountID,
                    created: '2024-01-01 00:00:00.000',
                    message: [{type: 'TEXT', text: 'Agent reply'}],
                },
            });
            await waitForBatchedUpdates();

            await waitFor(() => {
                expect(mockClearAgentZeroProcessingIndicator).toHaveBeenCalledWith(reportID, customAgentAccountID);
            });
        });

        it('should trigger optimistic waiting state when called in Concierge chat without server label', async () => {
            // Given a Concierge chat with no server label (user about to send a message)
            const {result} = renderHook(() => ({...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), ...useAgentZeroStatusActions()}), {wrapper});
            await waitForBatchedUpdates();

            // When the user triggers the waiting indicator (e.g., sending a message)
            act(() => {
                result.current.kickoffWaitingIndicator();
            });

            // Then it should show optimistic processing state with waiting label
            await waitForBatchedUpdates();
            expect(result.current.isProcessing).toBe(true);
            expect(result.current.statusLabel).toBe('Concierge is thinking...');
        });

        it('should not trigger waiting state if server label already exists', async () => {
            // Given a Concierge chat that's already processing with a server label
            const serverLabel = 'Concierge is looking up categories...';

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: serverLabel,
            });

            const {result} = renderHook(() => ({...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), ...useAgentZeroStatusActions()}), {wrapper});
            await waitForBatchedUpdates();

            const initialLabel = result.current.statusLabel;

            // When kickoff is called while already processing
            act(() => {
                result.current.kickoffWaitingIndicator();
            });

            // Then the server label should remain unchanged
            await waitForBatchedUpdates();
            expect(result.current.statusLabel).toBe(initialLabel);
            expect(result.current.statusLabel).toBe(serverLabel);
        });

        it('should not trigger waiting state in non-Concierge chat', async () => {
            // Given a regular chat (not Concierge)
            await Onyx.merge(ONYXKEYS.CONCIERGE_REPORT_ID, '999');

            const {result} = renderHook(() => ({...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), ...useAgentZeroStatusActions()}), {wrapper});
            await waitForBatchedUpdates();

            // When kickoff is called
            act(() => {
                result.current.kickoffWaitingIndicator();
            });

            // Then it should not show processing state
            await waitForBatchedUpdates();
            expect(result.current.isProcessing).toBe(false);
            expect(result.current.statusLabel).toBe('');
        });

        it('should clear optimistic waiting state after 2-minute timeout when server never responds', async () => {
            jest.useFakeTimers();

            const {result} = renderHook(() => ({...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), ...useAgentZeroStatusActions()}), {wrapper});
            await waitForBatchedUpdates();

            act(() => {
                result.current.kickoffWaitingIndicator();
            });
            await waitForBatchedUpdates();
            expect(result.current.isProcessing).toBe(true);
            expect(result.current.statusLabel).toBe('Concierge is thinking...');

            act(() => {
                jest.advanceTimersByTime(120000);
            });
            await waitForBatchedUpdates();

            expect(result.current.isProcessing).toBe(false);
            expect(result.current.statusLabel).toBe('');
        });

        it('keeps a label the server saved on the report when a sent message times out', async () => {
            // Given an escalated chat, whose label the server saved on the report, and a message whose completion was lost.
            const escalationLabel = 'Concierge is escalating for human review...';
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {agentZeroProcessingRequestIndicator: escalationLabel});
            await waitForBatchedUpdates();
            jest.useFakeTimers();
            AgentZeroOptimisticStore.addTurn(reportID, CONST.ACCOUNT_ID.CONCIERGE, null, {questionReportActionID: 'escalated-question', responseReportActionID: 'escalated-reply'});
            const {result} = renderHook(() => useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), {wrapper});
            await waitForBatchedUpdates();
            expect(result.current.isProcessing).toBe(true);

            // When the safety window passes.
            act(() => {
                jest.advanceTimersByTime(120000);
            });
            await waitForBatchedUpdates();

            // Then the message stops waiting, and the saved label is left for the server to end.
            expect(AgentZeroOptimisticStore.getEntry(reportID, CONST.ACCOUNT_ID.CONCIERGE)).toBeUndefined();
            expect(mockClearAgentZeroProcessingIndicator).not.toHaveBeenCalled();
            expect(result.current.isProcessing).toBe(true);
            expect(result.current.statusLabel).toBe(escalationLabel);
        });

        it('should not clear optimistic state before the 2-minute timeout', async () => {
            jest.useFakeTimers();

            const {result} = renderHook(() => ({...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), ...useAgentZeroStatusActions()}), {wrapper});
            await waitForBatchedUpdates();

            act(() => {
                result.current.kickoffWaitingIndicator();
            });
            await waitForBatchedUpdates();

            act(() => {
                jest.advanceTimersByTime(60000);
            });

            expect(result.current.isProcessing).toBe(true);
            expect(result.current.statusLabel).toBe('Concierge is thinking...');
        });

        it('should keep indicator visible while server label is active within the safety window', async () => {
            // Server-label arrival rearms the safety timer (startSafetyTimer is called in
            // the label-sync effect). Indicator stays visible for up to MAX_INDICATOR_DURATION_MS
            // from the last label update; as long as the label keeps updating (or reasoning
            // events stream in), the timer keeps resetting. This test verifies the indicator
            // remains visible in the window following a server-label arrival.
            jest.useFakeTimers();

            const {result} = renderHook(() => ({...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), ...useAgentZeroStatusActions()}), {wrapper});
            await waitForBatchedUpdates();

            act(() => {
                result.current.kickoffWaitingIndicator();
            });
            await waitForBatchedUpdates();
            expect(result.current.isProcessing).toBe(true);

            const serverLabel = 'Concierge is looking up categories...';
            // Don't await — Onyx.merge hangs under fake timers because its internal batching setTimeout never fires.
            // waitForBatchedUpdates() handles this by calling jest.runOnlyPendingTimers().
            Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: serverLabel,
            });
            await waitForBatchedUpdates();

            act(() => {
                jest.advanceTimersByTime(60000);
            });

            // Don't waitForBatchedUpdates() after — it drains all queued timers
            // (including the future safety timer), which would clear the indicator.
            expect(result.current.isProcessing).toBe(true);
            expect(result.current.statusLabel).toBe(serverLabel);
        });

        it('should clear optimistic waiting state when server label arrives', async () => {
            // Given a Concierge chat with optimistic waiting state
            const {result} = renderHook(() => ({...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), ...useAgentZeroStatusActions()}), {wrapper});
            await waitForBatchedUpdates();

            act(() => {
                result.current.kickoffWaitingIndicator();
            });
            await waitForBatchedUpdates();

            expect(result.current.statusLabel).toBe('Concierge is thinking...');

            // When a server label arrives
            const serverLabel = 'Concierge is looking up categories...';
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: serverLabel,
            });

            // Then it should replace the waiting label with the server label
            await waitForBatchedUpdates();
            await waitFor(() => {
                expect(result.current.statusLabel).toBe(serverLabel);
            });
        });
    });

    describe('reasoning via Pusher', () => {
        it('should update reasoning history when Pusher event arrives', async () => {
            // Given a Concierge chat
            const {result} = renderHook(() => useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), {wrapper});
            await waitForBatchedUpdates();

            // When reasoning data arrives via Pusher
            act(() => {
                simulateReasoning({reasoning: 'First reasoning', agentZeroRequestID: 'req-1', loopCount: 1});
            });
            await waitForBatchedUpdates();

            // Then reasoning history should contain the entry
            expect(result.current.reasoningHistory).toHaveLength(1);
            expect(result.current.reasoningHistory.at(0)?.reasoning).toBe('First reasoning');
        });

        it('should deduplicate reasoning entries with same loopCount and text', async () => {
            // Given a Concierge chat with existing reasoning
            const {result} = renderHook(() => useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), {wrapper});
            await waitForBatchedUpdates();

            act(() => {
                simulateReasoning({reasoning: 'Analyzing...', agentZeroRequestID: 'req-1', loopCount: 1});
            });
            await waitForBatchedUpdates();

            // When a duplicate arrives
            act(() => {
                simulateReasoning({reasoning: 'Analyzing...', agentZeroRequestID: 'req-1', loopCount: 1});
            });
            await waitForBatchedUpdates();

            // Then it should not be added
            expect(result.current.reasoningHistory).toHaveLength(1);
        });

        it('should reset entries when agentZeroRequestID changes', async () => {
            // Given a Concierge chat with reasoning from a previous request
            const {result} = renderHook(() => useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), {wrapper});
            await waitForBatchedUpdates();

            act(() => {
                simulateReasoning({reasoning: 'Old reasoning', agentZeroRequestID: 'req-1', loopCount: 1});
                simulateReasoning({reasoning: 'More old reasoning', agentZeroRequestID: 'req-1', loopCount: 2});
            });
            await waitForBatchedUpdates();
            expect(result.current.reasoningHistory).toHaveLength(2);

            // When a new request starts
            act(() => {
                simulateReasoning({reasoning: 'New reasoning', agentZeroRequestID: 'req-2', loopCount: 1});
            });
            await waitForBatchedUpdates();

            // Then entries should be reset to just the new one
            expect(result.current.reasoningHistory).toHaveLength(1);
            expect(result.current.reasoningHistory.at(0)?.reasoning).toBe('New reasoning');
        });

        it('should ignore empty reasoning strings', async () => {
            // Given a Concierge chat
            const {result} = renderHook(() => useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), {wrapper});
            await waitForBatchedUpdates();

            // When empty reasoning arrives
            act(() => {
                simulateReasoning({reasoning: '  ', agentZeroRequestID: 'req-1', loopCount: 1});
            });
            await waitForBatchedUpdates();

            // Then it should be ignored
            expect(result.current.reasoningHistory).toHaveLength(0);
        });
    });

    describe('Pusher lifecycle', () => {
        it('should subscribe to reasoning events for Concierge chat on mount', async () => {
            renderHook(() => useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), {wrapper});
            await waitForBatchedUpdates();

            expect(mockSubscribeToReportReasoningEvents).toHaveBeenCalledWith(reportID);
        });

        it('should not subscribe to reasoning events for non-Concierge chat', async () => {
            await Onyx.merge(ONYXKEYS.CONCIERGE_REPORT_ID, '999');

            renderHook(() => useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), {wrapper});
            await waitForBatchedUpdates();

            expect(mockSubscribeToReportReasoningEvents).not.toHaveBeenCalled();
        });

        it('should subscribe to reasoning events in a reply nested under a Concierge thread', async () => {
            // Given a reply thread whose parent is a Concierge thread, so only its grandparent is the Concierge DM
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}700`, {reportID: '700', parentReportID: '999'});
            await seedServerDrivenReport({type: CONST.REPORT.TYPE.CHAT, parentReportID: '700', parentReportActionID: '789'});

            // When the nested reply mounts
            renderHook(() => useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), {wrapper});
            await waitForBatchedUpdates();

            // Then it listens for Concierge reasoning, so the thinking indicator shows while Concierge answers there
            expect(mockSubscribeToReportReasoningEvents).toHaveBeenCalledWith(reportID);
        });

        it('should unsubscribe from reasoning events on unmount', async () => {
            const {unmount} = renderHook(() => useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), {wrapper});
            await waitForBatchedUpdates();

            unmount();

            await waitForBatchedUpdates();
            expect(mockUnsubscribeFromReportReasoningChannel).toHaveBeenCalledWith(reportID);
        });
    });

    describe('batched Onyx updates (stuck indicator fix)', () => {
        const MAX_INDICATOR_DURATION_MS = 120000;
        let safetyTimerId: ReturnType<typeof setTimeout> | null;
        let originalSetTimeout: typeof setTimeout;
        let originalClearTimeout: typeof clearTimeout;

        beforeEach(() => {
            safetyTimerId = null;
            originalSetTimeout = global.setTimeout;
            originalClearTimeout = global.clearTimeout;

            jest.spyOn(global, 'setTimeout').mockImplementation((callback, ms) => {
                if (ms === MAX_INDICATOR_DURATION_MS) {
                    const id = originalSetTimeout(() => {}, 0);
                    safetyTimerId = id;
                    return id;
                }
                return originalSetTimeout(callback, ms);
            });

            jest.spyOn(global, 'clearTimeout').mockImplementation((id) => {
                if (id !== undefined && id !== null && id === safetyTimerId) {
                    safetyTimerId = null;
                    return;
                }
                originalClearTimeout(id);
            });
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('should keep optimistic state visible across a server SET and CLEAR flicker', async () => {
            // The server NVP can briefly go truthy→falsy→truthy between processing phases
            // (e.g. "Concierge is thinking..." → brief empty → "Concierge is searching
            // documentation..."). A chat-switch that lands during the brief-empty window
            // used to show nothing because the optimistic counter had already been cleared
            // by the SET handoff. Now we keep the optimistic floor alive through server-label
            // transitions; only authoritative signals (reply detection, 120s safety timeout,
            // or reconnect) clear the optimistic entry.

            const {result} = renderHook(() => ({...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), ...useAgentZeroStatusActions()}), {wrapper});
            await waitForBatchedUpdates();

            // User sends message -> optimistic waiting state
            act(() => {
                result.current.kickoffWaitingIndicator();
            });
            await waitForBatchedUpdates();
            expect(result.current.isProcessing).toBe(true);
            expect(result.current.statusLabel).toBe('Concierge is thinking...');

            // Server SET arrives — display switches to server label, but optimistic floor
            // stays alive so we survive a subsequent flicker.
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: 'Concierge is looking up categories...',
            });
            await waitForBatchedUpdates();

            // Server CLEAR arrives without a Concierge reply (brief flicker between phases).
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: '',
            });
            await waitForBatchedUpdates();

            // Indicator must stay visible — optimistic floor picks it back up during the
            // flicker. Authoritative clears (reply detection / safety timeout / reconnect)
            // are the only paths that drop it.
            expect(result.current.isProcessing).toBe(true);
            expect(result.current.statusLabel).toBe('Concierge is thinking...');
            expect(safetyTimerId).not.toBeNull();
        });
    });

    describe('server label transitions', () => {
        it('should fall back to the optimistic label when server CLEAR arrives without a reply', async () => {
            // After kickoff, the display prefers the server label once it arrives, but the
            // optimistic counter stays alive as a floor. If the server CLEAR happens without
            // a corresponding Concierge reply (flicker between processing phases), display
            // falls back to the optimistic "Concierge is thinking..." label rather than blanking out.

            const {result} = renderHook(() => ({...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), ...useAgentZeroStatusActions()}), {wrapper});
            await waitForBatchedUpdates();

            // User sends message -> optimistic waiting state
            act(() => {
                result.current.kickoffWaitingIndicator();
            });
            await waitForBatchedUpdates();
            expect(result.current.isProcessing).toBe(true);
            expect(result.current.statusLabel).toBe('Concierge is thinking...');

            // When the server sets a label (processing started)
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: 'Processing...',
            });
            await waitForBatchedUpdates();

            await waitFor(() => {
                expect(result.current.statusLabel).toBe('Processing...');
            });

            // And then clears it (brief flicker; no Concierge reply action yet)
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: '',
            });

            // Indicator stays visible via the optimistic floor. The displayed label is
            // debounced so it may still read "Processing..." briefly — the important
            // invariant is that isProcessing doesn't flip to false during the flicker.
            await waitForBatchedUpdates();
            expect(result.current.isProcessing).toBe(true);
        });
    });

    describe('final response handling', () => {
        it('keeps a new turn visible through an older reply and an empty snapshot, then clears on silent completion', async () => {
            // Given a new message is pending while a previous Concierge reply is still newest locally.
            const previousReportActionID = 'old-reply';
            AgentZeroOptimisticStore.addTurn(reportID, CONST.ACCOUNT_ID.CONCIERGE, previousReportActionID, {questionReportActionID: 'new-question', responseReportActionID: 'new-reply'});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [previousReportActionID]: {
                    reportActionID: previousReportActionID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                    created: '2026-10-27 10:57:24.000',
                    message: [
                        {
                            type: 'COMMENT',
                            html: 'An earlier answer',
                            text: 'An earlier answer',
                        },
                    ],
                },
            });

            // When the indicator hook mounts.
            const {result} = renderHook(
                () => ({
                    ...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE),
                    ...useAgentZeroStatus(),
                }),
                {wrapper},
            );
            await waitForBatchedUpdates();

            // Then the previous reply does not hide the new pending turn.
            expect(result.current.isProcessing).toBe(true);
            expect(result.current.candidateAgentIDs).toContain(CONST.ACCOUNT_ID.CONCIERGE);

            // When OpenReport returns an empty processing snapshot before the run finishes.
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {agentZeroProcessingRequestIndicator: null});
            await waitForBatchedUpdates();

            // Then the local indicator survives that ordinary snapshot.
            expect(result.current.isProcessing).toBe(true);

            // When the server completes the exact turn without adding a reply.
            act(() => AgentZeroOptimisticStore.completeTurn('new-question'));
            await waitForBatchedUpdates();

            // Then the indicator ends immediately rather than waiting for its safety timeout.
            expect(result.current.isProcessing).toBe(false);
            expect(result.current.candidateAgentIDs).not.toContain(CONST.ACCOUNT_ID.CONCIERGE);
        });

        it('clears each message only when its own reply lands, even if the completion event never arrives', async () => {
            // Given two messages are pending and neither completion event will reach this tab.
            const firstReplyID = 'first-reply';
            const secondReplyID = 'second-reply';
            AgentZeroOptimisticStore.addTurn(reportID, CONST.ACCOUNT_ID.CONCIERGE, null, {questionReportActionID: 'first-question', responseReportActionID: firstReplyID});
            AgentZeroOptimisticStore.addTurn(reportID, CONST.ACCOUNT_ID.CONCIERGE, null, {questionReportActionID: 'second-question', responseReportActionID: secondReplyID});
            const {result} = renderHook(
                () => ({
                    ...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE),
                    ...useAgentZeroStatus(),
                }),
                {wrapper},
            );
            await waitForBatchedUpdates();

            // When the reply to the first message is saved.
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [firstReplyID]: {
                    reportActionID: firstReplyID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                    created: '2026-11-17 10:00:00.000',
                },
            });
            await waitForBatchedUpdates();

            // Then the newer message keeps its indicator although Concierge's reply is now the newest action.
            expect(AgentZeroOptimisticStore.getEntry(reportID, CONST.ACCOUNT_ID.CONCIERGE)?.turns.map((turn) => turn.questionReportActionID)).toEqual(['second-question']);
            expect(result.current.isProcessing).toBe(true);
            expect(result.current.candidateAgentIDs).toContain(CONST.ACCOUNT_ID.CONCIERGE);

            // When the second reply is still pending locally.
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [secondReplyID]: {
                    reportActionID: secondReplyID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                    created: '2026-11-17 10:01:00.000',
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
            });
            await waitForBatchedUpdates();

            // Then the indicator stays visible until the reply is saved.
            expect(result.current.isProcessing).toBe(true);

            // When the second reply is saved.
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {[secondReplyID]: {pendingAction: null}});
            await waitForBatchedUpdates();

            // Then the indicator ends with the reply to the latest message, not earlier.
            expect(result.current.isProcessing).toBe(false);
            expect(result.current.candidateAgentIDs).not.toContain(CONST.ACCOUNT_ID.CONCIERGE);
        });

        it('keeps a sent message pending through an empty label and finishes it on escalation without hiding the escalation label', async () => {
            // Given a pending message and Concierge's label for its run.
            const escalationLabel = 'Concierge is escalating for human review...';
            AgentZeroOptimisticStore.addTurn(reportID, CONST.ACCOUNT_ID.CONCIERGE, null, {questionReportActionID: 'escalated-question', responseReportActionID: 'escalated-reply'});
            const {result} = renderHook(() => useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), {wrapper});
            await waitForBatchedUpdates();

            // When Auth clears the label just before a tool runs, which happens mid-run.
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {agentZeroProcessingRequestIndicator: {[CONST.ACCOUNT_ID.CONCIERGE]: ''}});
            await waitForBatchedUpdates();

            // Then the message is still pending, because only its reply or completion finishes it.
            expect(result.current.isProcessing).toBe(true);

            // When the run escalates, which saves its label on the report, and the server finishes the message.
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {agentZeroProcessingRequestIndicator: escalationLabel});
            act(() => AgentZeroOptimisticStore.completeTurn('escalated-question'));
            await waitForBatchedUpdates();

            // Then the message no longer waits, and the escalation label stays visible.
            expect(AgentZeroOptimisticStore.getEntry(reportID, CONST.ACCOUNT_ID.CONCIERGE)).toBeUndefined();
            expect(result.current.isProcessing).toBe(true);
            await waitFor(() => expect(result.current.statusLabel).toBe(escalationLabel));
        });

        it('keeps a pending turn in an existing Concierge thread when an older Concierge reply is newest', async () => {
            // Given an existing Concierge thread whose latest action is a prior Concierge reply.
            await seedServerDrivenReport({type: CONST.REPORT.TYPE.CHAT, parentReportID: '999', parentReportActionID: '789'});
            const priorReplyID = 'prior-reply';
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [priorReplyID]: {
                    reportActionID: priorReplyID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                    created: '2026-11-17 10:00:00.000',
                },
            });
            AgentZeroOptimisticStore.addTurn(reportID, CONST.ACCOUNT_ID.CONCIERGE, priorReplyID, {
                questionReportActionID: 'followup-question',
                responseReportActionID: 'followup-reply',
            });

            // When the thread mounts with that pending follow-up turn.
            const {result} = renderHook(
                () => ({
                    ...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE),
                    ...useAgentZeroStatus(),
                }),
                {wrapper},
            );
            await waitForBatchedUpdates();

            // Then the Concierge thread cleanup does not wipe the pending turn.
            expect(AgentZeroOptimisticStore.getEntry(reportID, CONST.ACCOUNT_ID.CONCIERGE)?.turns.map((turn) => turn.questionReportActionID)).toEqual(['followup-question']);
            expect(result.current.candidateAgentIDs).toContain(CONST.ACCOUNT_ID.CONCIERGE);
            expect(result.current.isProcessing).toBe(true);
        });

        it('keeps the live server label and reasoning history on a brief reconnect while a turn is pending', async () => {
            // Given Concierge is actively running with a live per-agent server label and reasoning history.
            const liveLabel = 'Concierge is searching documentation...';
            AgentZeroOptimisticStore.addTurn(reportID, CONST.ACCOUNT_ID.CONCIERGE, null, {questionReportActionID: 'live-question', responseReportActionID: 'live-reply'});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: {[CONST.ACCOUNT_ID.CONCIERGE]: liveLabel},
            });
            const {result} = renderHook(() => useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), {wrapper});
            await waitForBatchedUpdates();
            act(() => {
                simulateReasoning({reasoning: 'Checking docs', agentZeroRequestID: 'req-live', loopCount: 1});
            });
            await waitForBatchedUpdates();
            expect(result.current.statusLabel).toBe(liveLabel);
            expect(result.current.reasoningHistory).toHaveLength(1);

            // When the connection drops briefly and reconnects.
            act(() => {
                setForceOffline(true);
            });
            await waitForBatchedUpdates();
            act(() => {
                setForceOffline(false);
            });
            await waitForBatchedUpdates();

            // Then the live server label and reasoning history are preserved instead of falling back to generic thinking.
            expect(mockClearAgentZeroProcessingIndicator).not.toHaveBeenCalled();
            expect(result.current.isProcessing).toBe(true);
            expect(result.current.statusLabel).toBe(liveLabel);
            expect(result.current.reasoningHistory).toHaveLength(1);
        });

        it('rearms the safety timer when an offline turn window is restarted at send time', () => {
            // Given a turn created 100s ago while offline, leaving only 20s on the initial safety window.
            jest.useFakeTimers();
            act(() => {
                setForceOffline(true);
            });
            AgentZeroOptimisticStore.addTurn(reportID, CONST.ACCOUNT_ID.CONCIERGE, null, {questionReportActionID: 'offline-question', responseReportActionID: 'offline-reply'});
            const {result} = renderHook(() => useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), {wrapper});
            act(() => {
                jest.advanceTimersByTime(100000);
            });

            // When the client reconnects, restarts the turn window at send time, and 30s pass (past the original 120s window).
            act(() => {
                setForceOffline(false);
                AgentZeroOptimisticStore.restartTurnWindow('offline-question');
            });
            act(() => {
                jest.advanceTimersByTime(30000);
            });

            // Then the indicator stays active for the restarted window.
            expect(result.current.isProcessing).toBe(true);

            // When the remaining 90s of the restarted 120s window pass.
            act(() => {
                jest.advanceTimersByTime(90000);
            });

            // Then the indicator clears at the end of the restarted window.
            expect(result.current.isProcessing).toBe(false);
        });

        it('should clear reasoning history when processing indicator is cleared', async () => {
            // Given a Concierge chat with active reasoning
            const serverLabel = 'Concierge is looking up categories...';
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: serverLabel,
            });

            const {result} = renderHook(() => useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), {wrapper});
            await waitForBatchedUpdates();

            // Simulate reasoning history arriving
            act(() => {
                simulateReasoning({reasoning: 'Analyzing request', agentZeroRequestID: 'req-1', loopCount: 1});
                simulateReasoning({reasoning: 'Fetching data', agentZeroRequestID: 'req-1', loopCount: 2});
            });
            await waitForBatchedUpdates();

            // Verify processing state is active with reasoning history
            expect(result.current.isProcessing).toBe(true);
            expect(result.current.statusLabel).toBe(serverLabel);
            expect(result.current.reasoningHistory).toHaveLength(2);

            // When the final Concierge response arrives, the backend clears the processing indicator
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: '',
            });

            // Then processing indicator and reasoning history should clear
            await waitForBatchedUpdates();
            expect(result.current.isProcessing).toBe(false);
            expect(result.current.statusLabel).toBe('');
            expect(result.current.reasoningHistory).toEqual([]);
        });

        it('should clear optimistic state when a Concierge reply arrives alongside server CLEAR', async () => {
            // End-to-end happy path: kickoff → server SET → server CLEAR + new Concierge
            // action. The reply-detection effect clears the optimistic store on the new
            // Concierge action (action ID differs from the baseline captured at kickoff),
            // so both signals go to zero together and the indicator clears. The server
            // CLEAR alone (without a new action) keeps the optimistic floor alive — see
            // the flicker test in the "batched Onyx updates" suite.
            const {result} = renderHook(() => ({...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), ...useAgentZeroStatusActions()}), {wrapper});
            await waitForBatchedUpdates();

            // User sends message → optimistic waiting state
            act(() => {
                result.current.kickoffWaitingIndicator();
            });
            await waitForBatchedUpdates();
            expect(result.current.isProcessing).toBe(true);
            expect(result.current.statusLabel).toBe('Concierge is thinking...');

            // Backend starts processing → server label arrives
            const serverLabel = 'Processing your request...';
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: serverLabel,
            });
            await waitForBatchedUpdates();

            await waitFor(() => {
                expect(result.current.statusLabel).toBe(serverLabel);
            });

            // Final Concierge reply lands — new action newer than the baseline captured
            // at kickoff, plus backend clears the server label.
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                replyActionID: {
                    reportActionID: 'replyActionID',
                    actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                    created: '2099-01-01 00:00:00.000',
                    message: [{type: 'TEXT', text: 'Done!'}],
                },
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: '',
            });

            // Reply-detection clears both the NVP and the optimistic entry.
            await waitForBatchedUpdates();
            expect(result.current.isProcessing).toBe(false);
            expect(result.current.statusLabel).toBe('');
        });
    });

    describe('safety timeout', () => {
        // We spy on setTimeout/clearTimeout to capture the 120s safety timer callback
        // rather than using jest.useFakeTimers(), which interferes with Onyx's async
        // batching.
        const MAX_INDICATOR_DURATION_MS = 120000;
        let safetyCallback: (() => void) | null;
        let safetyTimerId: ReturnType<typeof setTimeout> | null;
        let originalSetTimeout: typeof setTimeout;
        let originalClearTimeout: typeof clearTimeout;

        beforeEach(() => {
            safetyCallback = null;
            safetyTimerId = null;
            originalSetTimeout = global.setTimeout;
            originalClearTimeout = global.clearTimeout;

            // Intercept setTimeout to capture the 120s safety callback
            jest.spyOn(global, 'setTimeout').mockImplementation((callback, ms) => {
                if (ms === MAX_INDICATOR_DURATION_MS) {
                    const id = originalSetTimeout(() => {}, 0);
                    safetyCallback = callback;
                    safetyTimerId = id;
                    return id;
                }
                return originalSetTimeout(callback, ms);
            });

            jest.spyOn(global, 'clearTimeout').mockImplementation((id) => {
                if (id !== undefined && id !== null && id === safetyTimerId) {
                    safetyTimerId = null;
                    safetyCallback = null;
                    return;
                }
                originalClearTimeout(id);
            });
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('should auto-clear after 120s safety timeout when serverLabel is active', async () => {
            // Given a Concierge chat where the server sets a processing indicator
            const serverLabel = 'Concierge is looking up categories...';

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: {[CONST.ACCOUNT_ID.CONCIERGE]: serverLabel},
            });

            const {result} = renderHook(() => ({...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), ...useAgentZeroStatusActions()}), {wrapper});
            await waitForBatchedUpdates();

            // Verify processing is active and the safety timer was armed
            expect(result.current.isProcessing).toBe(true);
            expect(result.current.statusLabel).toBe(serverLabel);
            expect(safetyCallback).not.toBeNull();

            // When the safety timeout fires at 120s — should hard-clear the indicator
            act(() => {
                safetyCallback?.();
            });
            await waitForBatchedUpdates();

            // Then the indicator should auto-clear
            await waitFor(() => {
                expect(result.current.isProcessing).toBe(false);
            });
            expect(result.current.statusLabel).toBe('');
        });

        it('should auto-clear optimistic indicator after safety timeout', async () => {
            // Given a Concierge chat where the user triggered optimistic waiting

            const {result} = renderHook(() => ({...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), ...useAgentZeroStatusActions()}), {wrapper});
            await waitForBatchedUpdates();

            // User sends message -> optimistic waiting state
            act(() => {
                result.current.kickoffWaitingIndicator();
            });
            await waitForBatchedUpdates();
            expect(result.current.isProcessing).toBe(true);
            expect(result.current.statusLabel).toBe('Concierge is thinking...');
            expect(safetyCallback).not.toBeNull();

            // When the safety timeout fires at 120s — should hard-clear
            act(() => {
                safetyCallback?.();
            });
            await waitForBatchedUpdates();

            // Then the indicator should auto-clear
            await waitFor(() => {
                expect(result.current.isProcessing).toBe(false);
            });
            expect(result.current.statusLabel).toBe('');
        });

        it('should cancel the safety timer when indicator clears normally', async () => {
            // Given a Concierge chat with an active processing indicator
            const serverLabel = 'Concierge is looking up categories...';

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: serverLabel,
            });

            const {result} = renderHook(() => ({...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), ...useAgentZeroStatusActions()}), {wrapper});
            await waitForBatchedUpdates();
            expect(result.current.isProcessing).toBe(true);
            expect(safetyCallback).not.toBeNull();

            // When the server clears the indicator normally (before safety timeout)
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: '',
            });
            await waitForBatchedUpdates();
            expect(result.current.isProcessing).toBe(false);

            // Then the safety timer should have been cancelled
            expect(safetyTimerId).toBeNull();
        });

        it('should rearm the safety timer when a new server label arrives', async () => {
            // Given a Concierge chat with an active processing indicator
            const serverLabel1 = 'Concierge is looking up categories...';

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: serverLabel1,
            });

            const {result} = renderHook(() => ({...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), ...useAgentZeroStatusActions()}), {wrapper});
            await waitForBatchedUpdates();
            expect(result.current.isProcessing).toBe(true);
            expect(safetyCallback).not.toBeNull();
            const firstSafetyCallback = safetyCallback;

            // When a new label arrives (still processing), the safety timer should be rearmed
            const serverLabel2 = 'Concierge is preparing your response...';
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: serverLabel2,
            });
            await waitForBatchedUpdates();

            // Then a fresh safety timer is in place (different callback identity, indicator still active)
            expect(safetyCallback).not.toBeNull();
            expect(safetyCallback).not.toBe(firstSafetyCallback);
            expect(result.current.isProcessing).toBe(true);
        });
    });

    describe('reconnect reset', () => {
        it('should keep indicator on network reconnect and rearm the safety timer', async () => {
            // Given a Concierge chat with an active processing indicator
            const serverLabel = 'Concierge is looking up categories...';

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: serverLabel,
            });

            const {result} = renderHook(() => ({...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), ...useAgentZeroStatusActions()}), {wrapper});
            await waitForBatchedUpdates();
            expect(result.current.isProcessing).toBe(true);

            // When the network goes offline
            act(() => setForceOffline(true));
            await waitForBatchedUpdates();

            // The indicator is hidden while offline (original design: !isOffline in isProcessing)
            expect(result.current.isProcessing).toBe(false);

            // When the network reconnects
            act(() => setForceOffline(false));
            await waitForBatchedUpdates();

            // The indicator reappears (server NVP still has processing state).
            // onReconnect fetches newer actions and rearms the safety timer, but does NOT
            // clear the indicator.
            await waitFor(() => {
                expect(result.current.isProcessing).toBe(true);
            });
            expect(result.current.statusLabel).toBe(serverLabel);
        });

        it('should keep optimistic state and rearm the safety timer on reconnect', async () => {
            // Regression test: when the client reconnects while only optimistic state is
            // active (no serverLabel yet), the indicator must stay visible so the safety
            // timer keeps running until the reply arrives via Pusher catch-up or the
            // safety timer fires. The stale NVP is still cleared locally (defensive, in
            // case the server SET+CLEARED during offline).

            const {result} = renderHook(() => ({...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), ...useAgentZeroStatusActions()}), {wrapper});
            await waitForBatchedUpdates();

            // User sends a message while online → optimistic state (no serverLabel yet)
            act(() => {
                result.current.kickoffWaitingIndicator();
            });
            await waitForBatchedUpdates();
            expect(result.current.isProcessing).toBe(true);

            // Go offline, then reconnect
            act(() => setForceOffline(true));
            await waitForBatchedUpdates();
            act(() => setForceOffline(false));
            await waitForBatchedUpdates();

            // Stale NVP is cleared defensively
            await waitFor(() => {
                expect(mockClearAgentZeroProcessingIndicator).toHaveBeenCalledWith(reportID, CONST.ACCOUNT_ID.CONCIERGE);
            });

            // Indicator stays visible so the safety timer keeps running until reply or timeout
            expect(result.current.isProcessing).toBe(true);
            expect(result.current.statusLabel).toBe('Concierge is thinking...');
        });

        it('should clear indicator after reconnect when a Concierge reply finally arrives', async () => {
            // Full recovery path: optimistic state is preserved through reconnect, the safety
            // timer keeps running, and when a new Concierge action lands (via Pusher catch-up
            // or the one-shot onReconnect getNewerActions) the detection effect clears
            // everything.

            const {result} = renderHook(() => ({...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), ...useAgentZeroStatusActions()}), {wrapper});
            await waitForBatchedUpdates();

            act(() => {
                result.current.kickoffWaitingIndicator();
            });
            await waitForBatchedUpdates();

            act(() => setForceOffline(true));
            await waitForBatchedUpdates();
            act(() => setForceOffline(false));
            await waitForBatchedUpdates();

            await waitFor(() => {
                expect(result.current.isProcessing).toBe(true);
            });

            // A new Concierge action arrives (simulating Pusher catch-up or onReconnect refetch)
            const replyActionID = '999';
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [replyActionID]: {
                    reportActionID: replyActionID,
                    actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                    created: '2099-01-01 00:00:00.000',
                    message: [{type: 'TEXT', text: 'Reply'}],
                },
            });

            await waitFor(() => {
                expect(result.current.isProcessing).toBe(false);
            });
        });
    });

    describe('Concierge DM with pre-existing Concierge actions', () => {
        const priorConciergeActionID = '100';
        const newConciergeActionID = '200';
        const buildConciergeAction = (id: string, created: string, text: string) => ({
            reportActionID: id,
            actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
            created,
            message: [{type: 'TEXT', text}],
        });

        it('should not clear indicator immediately when the newest action is a pre-existing Concierge reply', async () => {
            // Regression test for the reporter's report: in a Concierge DM, the newest action
            // when the user sends a new message is typically Concierge's previous reply.
            // The Concierge-reply detection effect must not treat that pre-existing action
            // as a "new reply" — otherwise the indicator clears before it can show.

            // Simulate the Concierge DM state: the latest existing action is from Concierge.
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [priorConciergeActionID]: buildConciergeAction(priorConciergeActionID, '2024-01-01 00:00:00.000', 'Previous Concierge reply'),
            });

            const {result} = renderHook(() => ({...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), ...useAgentZeroStatusActions()}), {wrapper});
            await waitForBatchedUpdates();

            // When the user sends a new message → optimistic state activates
            act(() => {
                result.current.kickoffWaitingIndicator();
            });
            await waitForBatchedUpdates();

            // Then the indicator should appear and NOT be cleared by the pre-existing Concierge action
            expect(result.current.isProcessing).toBe(true);
            expect(result.current.statusLabel).toBe('Concierge is thinking...');
            expect(mockClearAgentZeroProcessingIndicator).not.toHaveBeenCalled();
        });

        it('should clear indicator when a NEW Concierge action arrives after the indicator starts', async () => {
            // Positive case: once a new Concierge reply lands with a different reportActionID
            // than the one captured at indicator activation, the detection effect fires.
            // serverLabel stays falsy here, so the "intermediate action" guard doesn't block.

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [priorConciergeActionID]: buildConciergeAction(priorConciergeActionID, '2024-01-01 00:00:00.000', 'Previous Concierge reply'),
            });

            const {result} = renderHook(() => ({...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), ...useAgentZeroStatusActions()}), {wrapper});
            await waitForBatchedUpdates();

            act(() => {
                result.current.kickoffWaitingIndicator();
            });
            await waitForBatchedUpdates();
            expect(result.current.isProcessing).toBe(true);

            // When a new Concierge reply action arrives (different reportActionID)
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [newConciergeActionID]: buildConciergeAction(newConciergeActionID, '2024-01-01 00:00:01.000', 'New Concierge reply'),
            });
            await waitForBatchedUpdates();

            // Then the indicator clears
            await waitFor(() => {
                expect(mockClearAgentZeroProcessingIndicator).toHaveBeenCalledWith(reportID, CONST.ACCOUNT_ID.CONCIERGE);
            });
        });

        it('should NOT clear indicator when a Concierge action arrives while the server label is still truthy (intermediate)', async () => {
            // Regression test for the "intermediate Concierge action tears down indicator"
            // bug surfaced on PR 85620 ad-hoc testing: during a processing cycle, Concierge
            // can emit intermediate actions (reasoning dumps, status updates) before the
            // final reply. The old reply-detection fired on any newer Concierge action and
            // the indicator flickered out mid-stream. Now we require serverLabel to also be
            // falsy — the server's authoritative "done" signal — before tearing down.

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [priorConciergeActionID]: buildConciergeAction(priorConciergeActionID, '2024-01-01 00:00:00.000', 'Previous Concierge reply'),
            });

            const {result} = renderHook(() => ({...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), ...useAgentZeroStatusActions()}), {wrapper});
            await waitForBatchedUpdates();

            act(() => {
                result.current.kickoffWaitingIndicator();
            });
            await waitForBatchedUpdates();
            expect(result.current.isProcessing).toBe(true);

            // Server sets the NVP — processing is underway.
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {
                agentZeroProcessingRequestIndicator: 'Concierge is searching documentation...',
            });
            await waitForBatchedUpdates();

            // An intermediate Concierge action lands (reasoning dump / status update).
            // Server NVP is still truthy — this is NOT the final reply.
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [newConciergeActionID]: buildConciergeAction(newConciergeActionID, '2024-01-01 00:00:01.000', 'Intermediate status'),
            });
            await waitForBatchedUpdates();

            // The indicator must stay visible — the guard blocks the tear-down.
            expect(result.current.isProcessing).toBe(true);
            expect(mockClearAgentZeroProcessingIndicator).not.toHaveBeenCalled();
        });
    });

    describe('mount persistence across chat switches', () => {
        it('should keep the thinking indicator after unmount/remount while still processing', async () => {
            // Regression test for the video report on PR 85620: sending a message, switching
            // to another chat, and coming back before Concierge replies caused the indicator
            // to disappear. The optimistic counter used to live in React state scoped to the
            // mounted provider; it now lives in AgentZeroOptimisticStore so it survives a
            // ReportScreen unmount/remount.
            const {result: firstResult, unmount} = renderHook(() => ({...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), ...useAgentZeroStatusActions()}), {wrapper});
            await waitForBatchedUpdates();

            act(() => {
                firstResult.current.kickoffWaitingIndicator();
            });
            await waitForBatchedUpdates();
            expect(firstResult.current.isProcessing).toBe(true);
            expect(firstResult.current.statusLabel).toBe('Concierge is thinking...');

            // User navigates to another chat — ReportScreen unmounts
            unmount();
            await waitForBatchedUpdates();

            // User returns to Concierge — ReportScreen remounts
            const {result: secondResult} = renderHook(() => useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), {wrapper});
            await waitForBatchedUpdates();

            // The indicator should still be showing on remount
            expect(secondResult.current.isProcessing).toBe(true);
            expect(secondResult.current.statusLabel).toBe('Concierge is thinking...');
        });

        it('should bump startedAt on each kickoff so the safety window measures from the most recent', () => {
            // Multi-message case: a second kickoff should extend the safety window so that a
            // remount well past 120s from the first kickoff — but within 120s of the second —
            // still restores the indicator. Matches the in-memory behavior where each
            // startPolling call resets the safety timer.
            //
            // Exercised at the store level to avoid fake-timer interaction with the hook's
            // 120s safety timeout (waitForBatchedUpdates drains pending timers and would
            // clear the entry before we could inspect it).
            const nowSpy = jest.spyOn(Date, 'now');
            try {
                nowSpy.mockReturnValue(10_000);
                AgentZeroOptimisticStore.increment(reportID, CONST.ACCOUNT_ID.CONCIERGE, 'baseline-action');
                const afterFirst = AgentZeroOptimisticStore.getEntry(reportID, CONST.ACCOUNT_ID.CONCIERGE);
                expect(afterFirst?.count).toBe(1);
                expect(afterFirst?.startedAt).toBe(10_000);
                expect(afterFirst?.baselineActionID).toBe('baseline-action');

                // 60s later, still within the first window → second kickoff.
                nowSpy.mockReturnValue(70_000);
                AgentZeroOptimisticStore.increment(reportID, CONST.ACCOUNT_ID.CONCIERGE, 'new-baseline-ignored');

                const afterSecond = AgentZeroOptimisticStore.getEntry(reportID, CONST.ACCOUNT_ID.CONCIERGE);
                expect(afterSecond?.count).toBe(2);
                // startedAt must bump — otherwise an unmount/remount past MAX_AGE_MS from the
                // first kickoff would expire the entry even though the in-memory safety timer
                // was reset on the second kickoff.
                expect(afterSecond?.startedAt).toBe(70_000);
                // Baseline stays fixed at the first kickoff's capture; we still want to detect
                // a Concierge reply that's newer than the *first* optimistic message.
                expect(afterSecond?.baselineActionID).toBe('baseline-action');

                // 90s after the second kickoff (150s from the first): entry is still fresh
                // because isFresh measures from startedAt, which was bumped.
                nowSpy.mockReturnValue(160_000);
                expect(AgentZeroOptimisticStore.getEntry(reportID, CONST.ACCOUNT_ID.CONCIERGE)?.count).toBe(2);
            } finally {
                nowSpy.mockRestore();
            }
        });

        it('should clear the restored indicator when a Concierge reply arrived during the chat switch', async () => {
            // If Concierge actually replied while the user was on another chat, the newest
            // action on return is the Concierge reply. The reply-detection effect must still
            // fire, which requires the baselineActionID to be restored from the store (not
            // recaptured on remount as the reply itself).
            const priorActionID = '100';
            const replyActionID = '200';
            const buildAction = (id: string, created: string, actorAccountID: number) => ({
                reportActionID: id,
                actorAccountID,
                created,
                message: [{type: 'TEXT', text: 'msg'}],
            });

            // Concierge DM usually has a previous Concierge reply as the newest action.
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [priorActionID]: buildAction(priorActionID, '2024-01-01 00:00:00.000', CONST.ACCOUNT_ID.CONCIERGE),
            });

            const {result: firstResult, unmount} = renderHook(() => ({...useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), ...useAgentZeroStatusActions()}), {wrapper});
            await waitForBatchedUpdates();

            act(() => {
                firstResult.current.kickoffWaitingIndicator();
            });
            await waitForBatchedUpdates();
            expect(firstResult.current.isProcessing).toBe(true);

            // While the provider is unmounted (user on another chat), the Concierge reply lands
            unmount();
            await waitForBatchedUpdates();
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [replyActionID]: buildAction(replyActionID, '2024-01-01 00:00:01.000', CONST.ACCOUNT_ID.CONCIERGE),
            });

            // User returns to Concierge
            const {result: secondResult} = renderHook(() => useAgentZeroStatusIndicator(reportID, CONST.ACCOUNT_ID.CONCIERGE), {wrapper});
            await waitForBatchedUpdates();

            // The reply-detection effect should see the new action ID != stored baseline,
            // clear the NVP and optimistic entry, and hide the indicator
            await waitFor(() => {
                expect(mockClearAgentZeroProcessingIndicator).toHaveBeenCalledWith(reportID, CONST.ACCOUNT_ID.CONCIERGE);
            });
            expect(secondResult.current.isProcessing).toBe(false);
        });
    });

    describe('NVPIndicatorVersionTracker removal', () => {
        it('should NOT use NVPIndicatorVersionTracker (module should not exist)', () => {
            // The NVPIndicatorVersionTracker module was removed as part of the TTL fix.
            // The TTL (lease pattern) handles all failure modes that the version tracker
            // was designed to handle (batching coalescing + missed CLEAR).
            const trackerPath = path.resolve(__dirname, '../../src/libs/NVPIndicatorVersionTracker.ts');
            expect(fs.existsSync(trackerPath)).toBe(false);
        });
    });
});
