import {act, renderHook, waitFor} from '@testing-library/react-native';

import useOnyx from '@hooks/useOnyx';
import usePendingConciergeResponse from '@hooks/usePendingConciergeResponse';

import Pusher from '@libs/Pusher';
import type {ConciergeDraftEvent, ConciergeDraftEventsEvent} from '@libs/Pusher/types';
import {getReportActionHtml} from '@libs/ReportActionMessageUtils';

import {AgentZeroStatusProvider} from '@pages/inbox/AgentZeroStatusContext';
import {ConciergeDraftProvider, useConciergeDraft, useConciergeDraftActions} from '@pages/inbox/ConciergeDraftContext';
import {applyConciergeDraftEvent, getCachedDraft, setCachedDraft} from '@pages/inbox/conciergeDraftState';
import useReportActionsListData from '@pages/inbox/report/ReportActionsList/useReportActionsListData';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import type {PropsWithChildren} from 'react';

import {useEffect} from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../../utils/waitForBatchedUpdates';

jest.mock('@pages/inbox/report/ReportActionsListContext', () => ({
    useReportActionsListState: () => ({}),
}));

jest.mock('@libs/Pusher', () => ({
    TYPE: {
        CONCIERGE_DRAFT_EVENTS: 'conciergeDraftEvents',
        CONCIERGE_DRAFT_STARTED: 'conciergeDraftStarted',
        CONCIERGE_DRAFT_UPDATED: 'conciergeDraftUpdated',
        CONCIERGE_DRAFT_COMPLETED: 'conciergeDraftCompleted',
        CONCIERGE_DRAFT_FAILED: 'conciergeDraftFailed',
        CONCIERGE_DRAFT_CLEARED: 'conciergeDraftCleared',
    },
    subscribe: jest.fn(() => Object.assign(Promise.resolve(), {unsubscribe: jest.fn()})),
    onChannelResubscribe: jest.fn(() => jest.fn()),
}));

jest.mock('@libs/actions/Report', () => ({
    subscribeToReportReasoningEvents: jest.fn(),
    unsubscribeFromReportReasoningChannel: jest.fn(),
    getReportChannelName: (reportID: string) => `private-report-${reportID}`,
}));

let mockIsVisible = true;
const mockVisibilityCallbacks = new Set<() => void>();

jest.mock('@libs/Visibility', () => ({
    __esModule: true,
    default: {
        hasFocus: jest.fn(() => true),
        isVisible: jest.fn(() => mockIsVisible),
        onVisibilityChange: jest.fn((callback: () => void) => {
            mockVisibilityCallbacks.add(callback);
            return () => {
                mockVisibilityCallbacks.delete(callback);
            };
        }),
    },
}));

const REPORT_ID = '123';
const REPORT_ACTION_ID = '456';
const CREATED = '2026-04-03 10:00:00.000';
const STREAM_SESSION_ID = 'stream-session-1';
const FINAL_RENDERED_HTML = '<comment>Server final response</comment>';
const SHORT_FINAL_RENDERED_HTML = '<comment>OK</comment>';
const LONG_FINAL_RENDERED_TEXT = Array.from({length: 12}, (_, index) => `Streaming response ${index}`).join(' ');
const LONG_FINAL_RENDERED_HTML = `<comment>${LONG_FINAL_RENDERED_TEXT}</comment>`;
const FOLLOWUP_LIST_HTML =
    '<followup-list source="concierge"><followup><followup-text>How do I get started?</followup-text><followup-response><p>Open your workspace settings.</p></followup-response></followup></followup-list>';
const CANONICAL_FINAL_TEXT = `Here are the total expenses per month in Expenses - ${Array.from({length: 12}, (_, index) => `month ${index} total $${index}`).join(' ')}`;

function getMockPusherSubscribe() {
    return jest.mocked(Pusher.subscribe);
}

function getFirstMessageText(reportAction: ReportAction | null): string | undefined {
    const message = reportAction?.message;

    if (!Array.isArray(message)) {
        return undefined;
    }

    return message.at(0)?.text;
}

function createDraftEvent(overrides: Partial<ConciergeDraftEvent> = {}): ConciergeDraftEvent {
    return {
        reportID: REPORT_ID,
        reportActionID: REPORT_ACTION_ID,
        streamSessionID: STREAM_SESSION_ID,
        sequence: 1,
        status: 'updated' as const,
        created: CREATED,
        ...overrides,
    };
}

function createReportAction(html: string, overrides: Partial<ReportAction> = {}): ReportAction {
    return {
        reportID: REPORT_ID,
        reportActionID: REPORT_ACTION_ID,
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
        person: [{style: 'strong', text: CONST.CONCIERGE_DISPLAY_NAME, type: 'TEXT'}],
        created: CREATED,
        message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html, text: html}],
        originalMessage: {html, whisperedTo: []},
        shouldShow: true,
        ...overrides,
    } as ReportAction;
}

function emitPusherEvent(eventType: string, event: ConciergeDraftEvent | ConciergeDraftEventsEvent) {
    const subscriptionCall = getMockPusherSubscribe().mock.calls.find(([, subscribedEventType]) => subscribedEventType === eventType);
    const callback = subscriptionCall?.[2];

    if (typeof callback !== 'function') {
        throw new Error(`Expected subscription callback for ${eventType}`);
    }

    callback(event);
}

function triggerVisibilityChange(isVisible: boolean) {
    mockIsVisible = isVisible;
    for (const callback of mockVisibilityCallbacks) {
        callback();
    }
}

// Exercise the local timer and reconcile every draft update with the saved action,
// as ReportActionsList does. Both use the real draft provider.
function useReconciledPendingResponse() {
    usePendingConciergeResponse(REPORT_ID);
    const state = useConciergeDraft();
    const {revealDraftFromReportAction} = useConciergeDraftActions();
    const [reportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`);
    const savedAction = reportActions?.[REPORT_ACTION_ID];

    useEffect(() => {
        if (!state.draftReportAction || !savedAction) {
            return;
        }
        revealDraftFromReportAction(savedAction);
    }, [state.draftReportAction, savedAction, revealDraftFromReportAction]);

    return {...state, savedAction};
}

function wrapper({children}: PropsWithChildren) {
    return (
        <AgentZeroStatusProvider reportID={REPORT_ID}>
            <ConciergeDraftProvider reportID={REPORT_ID}>{children}</ConciergeDraftProvider>
        </AgentZeroStatusProvider>
    );
}

describe('ConciergeDraftContext', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        getMockPusherSubscribe().mockClear();
        mockIsVisible = true;
        mockVisibilityCallbacks.clear();
        setCachedDraft(REPORT_ID, null);
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, REPORT_ID);
        await waitForBatchedUpdates();
    });

    afterEach(async () => {
        setCachedDraft(REPORT_ID, null);
        jest.restoreAllMocks();
        await Onyx.clear();
    });

    it('streams Concierge drafts in a reply nested under a Concierge thread', async () => {
        // Given a reply thread whose parent is a Concierge thread, so only its grandparent is the Concierge DM
        await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, '999');
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}700`, {reportID: '700', parentReportID: '999'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, parentReportID: '700'});
        await waitForBatchedUpdates();

        // When the nested reply mounts
        renderHook(() => useConciergeDraft(), {wrapper});
        await waitForBatchedUpdates();

        // Then it listens for Concierge drafts, so the answer streams in there too
        expect(getMockPusherSubscribe()).toHaveBeenCalled();
    });

    it('streams a reply under a tracked expense without remounting the feed when processing starts or stops', async () => {
        // Given a reply thread under an expense in the user's self DM
        const userAccountID = 1234;
        const participant = {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS};
        await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, '999');
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}800`, {reportID: '800', chatType: CONST.REPORT.CHAT_TYPE.SELF_DM});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}700`, {reportID: '700', parentReportID: '800'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
            reportID: REPORT_ID,
            parentReportID: '700',
            participants: {[userAccountID]: participant, [CONST.ACCOUNT_ID.CONCIERGE]: participant},
        });
        await waitForBatchedUpdates();
        const mounted = jest.fn();
        const {result, unmount} = renderHook(
            () => {
                useEffect(() => {
                    mounted();
                }, []);
                const [actions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`);
                return useReportActionsListData({sortedVisibleReportActions: Object.values(actions ?? {}), linkedReportActionID: undefined, unreadMarkerReportActionID: null});
            },
            {wrapper},
        );
        expect(getMockPusherSubscribe()).not.toHaveBeenCalled();

        // When the server starts processing a reply in the open thread
        const indicatorKey = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${REPORT_ID}` as const;
        const indicator = {agentZeroProcessingRequestIndicator: {[CONST.ACCOUNT_ID.CONCIERGE]: 'Thinking...'}};
        await act(async () => {
            await Onyx.merge(indicatorKey, indicator);
            await waitForBatchedUpdates();
        });

        // Then the existing feed starts listening for drafts
        expect(getMockPusherSubscribe()).toHaveBeenCalledWith(`private-report-${REPORT_ID}`, Pusher.TYPE.CONCIERGE_DRAFT_EVENTS, expect.any(Function));
        expect(mounted).toHaveBeenCalledTimes(1);

        // When the whole answer arrives in one batch
        const start = createDraftEvent({status: 'started', bodyHTML: '<comment>H</comment>'});
        act(() => {
            emitPusherEvent(Pusher.TYPE.CONCIERGE_DRAFT_EVENTS, {
                events: [start, createDraftEvent({sequence: 80, bodyHTML: SHORT_FINAL_RENDERED_HTML}), createDraftEvent({sequence: 116, status: 'completed'})],
            });
        });

        // Then only the first part is visible at first
        expect(getFirstMessageText(result.current.listData.at(0) ?? null)).not.toBe('OK');

        // When the indicator clears before the saved reply arrives
        await act(async () => {
            await Onyx.merge(indicatorKey, {agentZeroProcessingRequestIndicator: null});
            await waitForBatchedUpdates();
        });

        // Then the draft finishes revealing without disappearing
        await waitFor(() => expect(result.current.isDraftPendingCompletion).toBe(false));
        expect(getFirstMessageText(result.current.listData.at(0) ?? null)).toBe('OK');

        // When Onyx delivers the saved reply
        const savedAction = createReportAction(SHORT_FINAL_RENDERED_HTML);
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[REPORT_ACTION_ID]: savedAction});
            await waitForBatchedUpdates();
        });

        // Then the saved reply replaces the draft
        await waitFor(() => expect(result.current.draftReportActionID).toBeUndefined());
        expect(result.current.listData).toEqual([savedAction]);

        // When another turn starts and an old batch arrives
        getMockPusherSubscribe().mockClear();
        await act(async () => {
            await Onyx.merge(indicatorKey, indicator);
            await waitForBatchedUpdates();
        });
        act(() => emitPusherEvent(Pusher.TYPE.CONCIERGE_DRAFT_EVENTS, {events: [start]}));

        // Then a late batch cannot replace the saved reply
        expect(result.current.listData).toEqual([savedAction]);
        expect(result.current.draftReportActionID).toBeUndefined();
        expect(mounted).toHaveBeenCalledTimes(1);
        unmount();
    });

    it('resumes the cached reveal after remount and applies the cached final HTML', async () => {
        // Given a cached draft that was still revealing the final HTML when the chat unmounted
        const visibleDraft = applyConciergeDraftEvent(null, createDraftEvent({finalRenderedHTML: '<comment>Server</comment>'}), REPORT_ID);
        if (!visibleDraft) {
            throw new Error('Expected visible draft to be created');
        }
        setCachedDraft(REPORT_ID, {
            ...visibleDraft,
            pusherTargetEvent: createDraftEvent({sequence: 2, finalRenderedHTML: FINAL_RENDERED_HTML}),
        });

        // When the provider remounts
        const {result, unmount} = renderHook(() => useConciergeDraft(), {wrapper});

        // Then the cached reveal finishes with the final HTML
        await waitFor(() => {
            expect(getCachedDraft(REPORT_ID)?.status).toBe('completed');
            expect(getFirstMessageText(result.current.draftReportAction)).toBe('Server final response');
        });

        unmount();
    });

    it('trickles finalRenderedHTML-only Pusher events before completing the draft', async () => {
        const {result, unmount} = renderHook(() => useConciergeDraft(), {wrapper});

        await waitFor(() => {
            expect(Pusher.subscribe).toHaveBeenCalledTimes(6);
        });

        jest.useFakeTimers();
        try {
            act(() => {
                emitPusherEvent(
                    Pusher.TYPE.CONCIERGE_DRAFT_STARTED,
                    createDraftEvent({
                        status: 'started',
                        finalRenderedHTML: LONG_FINAL_RENDERED_HTML,
                    }),
                );
            });

            const initialText = getFirstMessageText(result.current.draftReportAction);
            expect(initialText?.length).toBeGreaterThan(0);
            expect(initialText).not.toBe(LONG_FINAL_RENDERED_TEXT);
            expect(result.current.isDraftPendingCompletion).toBe(true);

            act(() => {
                jest.advanceTimersByTime(15_100);
            });

            expect(getFirstMessageText(result.current.draftReportAction)).toBe(LONG_FINAL_RENDERED_TEXT);
            expect(result.current.isDraftPendingCompletion).toBe(false);
        } finally {
            unmount();
            jest.useRealTimers();
        }
    });

    it('catches up the HTML reveal from elapsed time when visibility returns', async () => {
        // Given a long reply that is revealing while the tab is visible
        let now = 1000;
        jest.spyOn(Date, 'now').mockImplementation(() => now);
        const {result, unmount} = renderHook(() => useConciergeDraft(), {wrapper});

        await waitFor(() => {
            expect(Pusher.subscribe).toHaveBeenCalledTimes(6);
        });

        act(() => {
            emitPusherEvent(Pusher.TYPE.CONCIERGE_DRAFT_STARTED, createDraftEvent({status: 'started', finalRenderedHTML: LONG_FINAL_RENDERED_HTML}));
        });
        expect(getFirstMessageText(result.current.draftReportAction)).not.toBe(LONG_FINAL_RENDERED_TEXT);

        // When the tab is hidden for longer than the reveal and then shown again
        act(() => {
            triggerVisibilityChange(false);
        });
        now += 16_000;
        act(() => {
            triggerVisibilityChange(true);
        });

        // Then the whole reply is shown at once instead of waiting for throttled timers
        expect(getFirstMessageText(result.current.draftReportAction)).toBe(LONG_FINAL_RENDERED_TEXT);
        expect(result.current.isDraftPendingCompletion).toBe(false);

        unmount();
    });

    it('reveals the server HTML of a streamed draft update and completes it with the saved reply', async () => {
        // Given a draft update that carries the HTML the server made for it next to its Markdown
        const {result, unmount} = renderHook(() => ({state: useConciergeDraft(), actions: useConciergeDraftActions()}), {wrapper});

        await waitFor(() => {
            expect(Pusher.subscribe).toHaveBeenCalledTimes(6);
        });

        jest.useFakeTimers();
        try {
            // When the update arrives and its reveal runs to the end
            act(() => {
                emitPusherEvent(
                    Pusher.TYPE.CONCIERGE_DRAFT_STARTED,
                    createDraftEvent({
                        status: 'started',
                        bodyMarkdown: `## ${LONG_FINAL_RENDERED_TEXT}`,
                        bodyHTML: LONG_FINAL_RENDERED_HTML,
                    }),
                );
            });
            act(() => {
                jest.advanceTimersByTime(15_100);
            });

            // Then the draft shows the server HTML instead of the Markdown, and waits for the saved reply to complete
            expect(getFirstMessageText(result.current.state.draftReportAction)).toBe(LONG_FINAL_RENDERED_TEXT);
            expect(result.current.state.isDraftPendingCompletion).toBe(true);

            // When the saved reply arrives with the same HTML
            act(() => {
                result.current.actions.revealDraftFromReportAction(createReportAction(LONG_FINAL_RENDERED_HTML));
            });

            // Then the draft completes without revealing the reply again
            expect(getFirstMessageText(result.current.state.draftReportAction)).toBe(LONG_FINAL_RENDERED_TEXT);
            expect(result.current.state.isDraftPendingCompletion).toBe(false);
        } finally {
            unmount();
            jest.useRealTimers();
        }
    });

    it('keeps revealing the next streamed update after one with entities finishes, and completes on a content-free completion', async () => {
        // Given a streamed update with a character that the reveal stages serialize as an entity
        const firstText = `It’s ${LONG_FINAL_RENDERED_TEXT}`;
        const secondText = `${firstText} ${LONG_FINAL_RENDERED_TEXT}`;
        const {result, unmount} = renderHook(() => useConciergeDraft(), {wrapper});
        await waitFor(() => expect(Pusher.subscribe).toHaveBeenCalledTimes(6));
        jest.useFakeTimers();

        try {
            act(() => emitPusherEvent(Pusher.TYPE.CONCIERGE_DRAFT_UPDATED, createDraftEvent({sequence: 1, bodyHTML: `<comment>${firstText}</comment>`})));
            act(() => jest.advanceTimersByTime(15_100));
            expect(getFirstMessageText(result.current.draftReportAction)).toBe(firstText);

            // When the next update arrives after the first one is fully visible
            act(() => emitPusherEvent(Pusher.TYPE.CONCIERGE_DRAFT_UPDATED, createDraftEvent({sequence: 2, bodyHTML: `<comment>${secondText}</comment>`})));
            act(() => jest.advanceTimersByTime(80));

            // Then it reveals from where the first update ended, instead of showing everything at once
            expect(getFirstMessageText(result.current.draftReportAction)).not.toBe(secondText);
            expect(getFirstMessageText(result.current.draftReportAction)).toContain(firstText);

            // When the reveal finishes and the server then sends a content-free completion
            act(() => jest.advanceTimersByTime(15_100));
            expect(result.current.isDraftPendingCompletion).toBe(true);
            act(() => emitPusherEvent(Pusher.TYPE.CONCIERGE_DRAFT_COMPLETED, createDraftEvent({sequence: 3, status: 'completed'})));

            // Then the draft completes without waiting for the saved reply, and the completion is cached for a remount
            expect(result.current.isDraftPendingCompletion).toBe(false);
            expect(getFirstMessageText(result.current.draftReportAction)).toBe(secondText);
            expect(getCachedDraft(REPORT_ID)?.pusherTerminalEvent?.sequence).toBe(3);
        } finally {
            unmount();
            jest.useRealTimers();
        }
    });

    it('reveals short finalRenderedHTML-only Pusher events immediately', async () => {
        const {result, unmount} = renderHook(() => useConciergeDraft(), {wrapper});

        await waitFor(() => {
            expect(Pusher.subscribe).toHaveBeenCalledTimes(6);
        });

        act(() => {
            emitPusherEvent(
                Pusher.TYPE.CONCIERGE_DRAFT_STARTED,
                createDraftEvent({
                    status: 'started',
                    finalRenderedHTML: SHORT_FINAL_RENDERED_HTML,
                }),
            );
        });

        expect(getFirstMessageText(result.current.draftReportAction)).toBe('OK');
        expect(result.current.isDraftPendingCompletion).toBe(false);

        unmount();
    });

    it('does not show a draft from events without HTML', async () => {
        // Given a mounted draft provider
        const {result, unmount} = renderHook(() => useConciergeDraft(), {wrapper});

        await waitFor(() => {
            expect(Pusher.subscribe).toHaveBeenCalledTimes(6);
        });

        // When draft events arrive with Markdown only
        act(() => {
            emitPusherEvent(Pusher.TYPE.CONCIERGE_DRAFT_STARTED, createDraftEvent({status: 'started', bodyMarkdown: 'Hello'}));
            emitPusherEvent(Pusher.TYPE.CONCIERGE_DRAFT_EVENTS, {events: [createDraftEvent({sequence: 2, bodyMarkdown: 'Hello world'})]});
        });

        // Then no draft is shown, so the saved reply appears on its own
        expect(result.current.draftReportAction).toBeNull();
        expect(getCachedDraft(REPORT_ID)).toBeNull();

        unmount();
    });

    it('ignores stale draft chunks that arrive after a content-free completion', async () => {
        const {result, unmount} = renderHook(() => useConciergeDraft(), {wrapper});

        await waitFor(() => {
            expect(Pusher.subscribe).toHaveBeenCalledTimes(6);
        });

        act(() => {
            emitPusherEvent(
                Pusher.TYPE.CONCIERGE_DRAFT_COMPLETED,
                createDraftEvent({
                    sequence: 356,
                    status: 'completed',
                    finalRenderedHTML: undefined,
                }),
            );
        });
        expect(result.current.draftReportAction).toBeNull();

        act(() => {
            emitPusherEvent(Pusher.TYPE.CONCIERGE_DRAFT_STARTED, createDraftEvent({sequence: 1, status: 'started', bodyHTML: '<comment>Here</comment>'}));
        });

        expect(result.current.draftReportAction).toBeNull();
        expect(getCachedDraft(REPORT_ID)).toBeNull();

        unmount();
    });

    it.each([
        ['cleared', Pusher.TYPE.CONCIERGE_DRAFT_EVENTS],
        ['failed', Pusher.TYPE.CONCIERGE_DRAFT_FAILED],
    ] as const)('ignores a late draft start after a %s event', async (status, eventType) => {
        // Given a chat that is listening for drafts and has not seen this reply start.
        const streamSessionID = `interrupted-${status}`;
        const initialHook = renderHook(() => useConciergeDraft(), {wrapper});
        await waitFor(() => expect(Pusher.subscribe).toHaveBeenCalledTimes(6));

        // When the ending arrives and the user reopens the chat before the delayed start.
        const ending = createDraftEvent({streamSessionID, sequence: 2, status});
        act(() => emitPusherEvent(eventType, eventType === Pusher.TYPE.CONCIERGE_DRAFT_EVENTS ? {events: [ending]} : ending));
        initialHook.unmount();
        getMockPusherSubscribe().mockClear();
        const {result, unmount} = renderHook(() => useConciergeDraft(), {wrapper});
        await waitFor(() => expect(Pusher.subscribe).toHaveBeenCalledTimes(6));
        act(() => emitPusherEvent(Pusher.TYPE.CONCIERGE_DRAFT_EVENTS, {events: [createDraftEvent({streamSessionID, status: 'started', bodyHTML: '<comment>Late draft</comment>'})]}));

        // Then the draft stays hidden.
        expect(result.current.draftReportAction).toBeNull();
        expect(getCachedDraft(REPORT_ID)).toBeNull();

        unmount();
    });

    it('clears the draft in both views of the same report', async () => {
        // Given a report with a draft visible in two mounted views.
        const streamSessionID = 'interrupted-in-two-views';
        const firstView = renderHook(() => useConciergeDraft(), {wrapper});
        const secondView = renderHook(() => useConciergeDraft(), {wrapper});
        await waitFor(() => expect(Pusher.subscribe).toHaveBeenCalledTimes(12));
        const subscriptions = getMockPusherSubscribe().mock.calls.filter(([, eventType]) => eventType === Pusher.TYPE.CONCIERGE_DRAFT_EVENTS);
        const emitToBothViews = (event: ConciergeDraftEvent) => {
            act(() => {
                for (const [, , callback] of subscriptions) {
                    callback?.({events: [event]});
                }
            });
        };
        const start = createDraftEvent({streamSessionID, status: 'started', bodyHTML: '<comment>Draft</comment>'});
        emitToBothViews(start);
        expect(firstView.result.current.draftReportAction).toBeTruthy();
        expect(secondView.result.current.draftReportAction).toBeTruthy();

        // When both subscribers receive the same clear event.
        const ending = createDraftEvent({streamSessionID, sequence: 2, status: 'cleared'});
        emitToBothViews(ending);

        // Then both views retire the draft.
        expect(firstView.result.current.draftReportAction).toBeNull();
        expect(secondView.result.current.draftReportAction).toBeNull();
        firstView.unmount();
        secondView.unmount();
    });

    it('ignores delayed lower-sequence chunks after an active draft receives a content-free completion', async () => {
        // Given a draft that is revealing a streamed update
        const {result, unmount} = renderHook(() => useConciergeDraft(), {wrapper});

        await waitFor(() => {
            expect(Pusher.subscribe).toHaveBeenCalledTimes(6);
        });

        act(() => {
            emitPusherEvent(Pusher.TYPE.CONCIERGE_DRAFT_UPDATED, createDraftEvent({sequence: 1, bodyHTML: '<comment>Here</comment>'}));
        });
        expect(result.current.draftReportAction).not.toBeNull();

        // When a content-free completion arrives, followed by an older chunk

        act(() => {
            emitPusherEvent(
                Pusher.TYPE.CONCIERGE_DRAFT_COMPLETED,
                createDraftEvent({
                    sequence: 3,
                    status: 'completed',
                    finalRenderedHTML: undefined,
                }),
            );
        });

        await waitFor(() => {
            expect(getCachedDraft(REPORT_ID)?.pusherTerminalEvent?.sequence).toBe(3);
        });

        act(() => {
            emitPusherEvent(Pusher.TYPE.CONCIERGE_DRAFT_UPDATED, createDraftEvent({sequence: 2, bodyHTML: '<comment>Wrong delayed chunk</comment>'}));
        });

        // Then the older chunk is ignored
        expect(getFirstMessageText(result.current.draftReportAction)).not.toBe('Wrong delayed chunk');
        expect(getCachedDraft(REPORT_ID)?.pusherTargetEvent?.finalRenderedHTML).toBe('<comment>Here</comment>');

        unmount();
    });

    it('ignores delayed lower-sequence chunks after a batched content-free completion', async () => {
        // Given a batch with a streamed update and a content-free completion
        const {result, unmount} = renderHook(() => useConciergeDraft(), {wrapper});

        await waitFor(() => {
            expect(Pusher.subscribe).toHaveBeenCalledTimes(6);
        });

        act(() => {
            emitPusherEvent(Pusher.TYPE.CONCIERGE_DRAFT_EVENTS, {
                events: [
                    createDraftEvent({sequence: 1, status: 'started', bodyHTML: '<comment>Here</comment>'}),
                    createDraftEvent({
                        sequence: 3,
                        status: 'completed',
                        finalRenderedHTML: undefined,
                    }),
                ],
            });
        });

        expect(result.current.draftReportAction).not.toBeNull();
        expect(getCachedDraft(REPORT_ID)?.pusherTerminalEvent?.sequence).toBe(3);

        // When an older chunk arrives late
        act(() => {
            emitPusherEvent(Pusher.TYPE.CONCIERGE_DRAFT_UPDATED, createDraftEvent({sequence: 2, bodyHTML: '<comment>Wrong delayed chunk</comment>'}));
        });

        // Then it is ignored
        expect(getFirstMessageText(result.current.draftReportAction)).not.toBe('Wrong delayed chunk');
        expect(getCachedDraft(REPORT_ID)?.pusherTargetEvent?.finalRenderedHTML).toBe('<comment>Here</comment>');

        unmount();
    });

    it.each(['missing', 'content-free'])('reveals a matching persisted report action with a %s completion event', async (completionEvent) => {
        // Given a streamed draft whose saved reply differs from it
        const bodyHTML = '<comment>Draft &lt;client team&gt;</comment>';
        const finalText = `${CANONICAL_FINAL_TEXT} <client team>`;
        const finalRenderedHTML = `<comment>${CANONICAL_FINAL_TEXT} &lt;client team&gt;</comment>`;
        const {result, unmount} = renderHook(
            () => ({
                actions: useConciergeDraftActions(),
                state: useConciergeDraft(),
            }),
            {wrapper},
        );

        try {
            await waitFor(() => {
                expect(Pusher.subscribe).toHaveBeenCalledTimes(6);
            });
            jest.useFakeTimers();

            act(() => {
                emitPusherEvent(Pusher.TYPE.CONCIERGE_DRAFT_UPDATED, createDraftEvent({bodyHTML}));
            });
            act(() => {
                jest.advanceTimersByTime(100);
            });
            expect(getCachedDraft(REPORT_ID)?.pusherTargetEvent?.finalRenderedHTML).toBe(bodyHTML);

            // When completion is missing or has no content, the saved action supplies the final HTML
            if (completionEvent === 'content-free') {
                act(() => {
                    emitPusherEvent(
                        Pusher.TYPE.CONCIERGE_DRAFT_COMPLETED,
                        createDraftEvent({
                            sequence: 356,
                            status: 'completed',
                            finalRenderedHTML: undefined,
                        }),
                    );
                });
            }

            expect(result.current.state.isDraftPendingCompletion).toBe(true);
            const streamedText = getFirstMessageText(result.current.state.draftReportAction) ?? '';
            expect(streamedText).not.toBe(finalText);

            act(() => {
                result.current.actions.revealDraftFromReportAction(createReportAction(finalRenderedHTML));
            });

            // Then the saved reply keeps the text already on screen and reveals the rest in the same action
            expect(getFirstMessageText(result.current.state.draftReportAction)?.length).toBeGreaterThanOrEqual(streamedText.length);
            act(() => {
                jest.advanceTimersByTime(15_100);
            });
            expect(getFirstMessageText(result.current.state.draftReportAction)).toBe(finalText);
            expect(getReportActionHtml(result.current.state.draftReportAction)).toBe(finalRenderedHTML);
            expect(result.current.state.draftReportAction?.reportActionID).toBe(REPORT_ACTION_ID);
            expect(result.current.state.isDraftPendingCompletion).toBe(false);
        } finally {
            unmount();
            jest.useRealTimers();
        }
    });

    it('completes a pending draft from a matching persisted action with identical HTML', async () => {
        // Given a fully revealed draft whose terminal completion event never arrived
        const {result, unmount} = renderHook(
            () => ({
                actions: useConciergeDraftActions(),
                state: useConciergeDraft(),
            }),
            {wrapper},
        );

        try {
            await waitFor(() => {
                expect(Pusher.subscribe).toHaveBeenCalledTimes(6);
            });
            jest.useFakeTimers();

            act(() => {
                emitPusherEvent(Pusher.TYPE.CONCIERGE_DRAFT_UPDATED, createDraftEvent({bodyHTML: SHORT_FINAL_RENDERED_HTML}));
                jest.advanceTimersByTime(1_000);
            });

            expect(getFirstMessageText(result.current.state.draftReportAction)).toBe('OK');
            expect(result.current.state.isDraftPendingCompletion).toBe(true);

            // When the saved action provides the same content as the last streamed update
            act(() => {
                result.current.actions.revealDraftFromReportAction(createReportAction(SHORT_FINAL_RENDERED_HTML));
            });

            // Then the durable reply completes the draft without requiring another Pusher event
            expect(getFirstMessageText(result.current.state.draftReportAction)).toBe('OK');
            expect(result.current.state.isDraftPendingCompletion).toBe(false);
        } finally {
            unmount();
            jest.useRealTimers();
        }
    });

    it('continues from the streamed text when the saved reply is formatted differently', async () => {
        // Given a draft whose markup differs from the saved reply, streaming faster than it can reveal, as fast models do
        const bodyHTML = `<p>Three benefits:</p><ol><li><b>Cash back:</b> ${LONG_FINAL_RENDERED_TEXT}</li><li><b>Spend control:</b> ${LONG_FINAL_RENDERED_TEXT}</li></ol>`;
        const finalRenderedHTML = `Three benefits:<ol><li><strong>Cash back:</strong> ${LONG_FINAL_RENDERED_TEXT}</li><li><strong>Spend control:</strong> ${LONG_FINAL_RENDERED_TEXT}</li></ol>`;
        const getVisibleText = (reportAction: ReportAction | null) => (getReportActionHtml(reportAction) ?? '').replaceAll(/<[^>]+>/g, '');
        const {result, unmount} = renderHook(() => ({actions: useConciergeDraftActions(), state: useConciergeDraft()}), {wrapper});

        try {
            await waitFor(() => expect(Pusher.subscribe).toHaveBeenCalledTimes(6));
            jest.useFakeTimers();
            act(() => emitPusherEvent(Pusher.TYPE.CONCIERGE_DRAFT_STARTED, createDraftEvent({bodyHTML, status: 'started'})));
            act(() => jest.advanceTimersByTime(2_000));
            const streamedText = getVisibleText(result.current.state.draftReportAction);

            // When the saved reply, rendered as an HTML list, lands before the draft finished revealing
            act(() => result.current.actions.revealDraftFromReportAction(createReportAction(finalRenderedHTML)));

            // Then the text already on screen stays there instead of the reply replaying from its first character
            expect(getVisibleText(result.current.state.draftReportAction).length).toBeGreaterThanOrEqual(streamedText.length);
            expect(result.current.state.isDraftPendingCompletion).toBe(true);

            // And the rest of the saved reply is revealed
            act(() => jest.advanceTimersByTime(2_000));
            expect(getReportActionHtml(result.current.state.draftReportAction)).toBe(finalRenderedHTML);
            expect(result.current.state.isDraftPendingCompletion).toBe(false);
        } finally {
            unmount();
            jest.useRealTimers();
        }
    });

    it('applies ordered batched Pusher draft events', async () => {
        // Given a mounted draft provider
        const {result, unmount} = renderHook(() => useConciergeDraft(), {wrapper});

        await waitFor(() => {
            expect(Pusher.subscribe).toHaveBeenCalledTimes(6);
        });

        // When a batch with two ordered updates arrives
        act(() => {
            emitPusherEvent(Pusher.TYPE.CONCIERGE_DRAFT_EVENTS, {
                events: [
                    createDraftEvent({sequence: 1, status: 'started', bodyHTML: '<comment>H</comment>'}),
                    createDraftEvent({sequence: 2, status: 'updated', bodyHTML: '<comment>Hello</comment>'}),
                ],
            });
        });

        // Then the draft reveals the newest update in the batch
        expect(result.current.draftReportAction).not.toBeNull();
        await waitFor(() => {
            expect(getCachedDraft(REPORT_ID)?.pusherTargetEvent?.finalRenderedHTML).toBe('<comment>Hello</comment>');
            expect(getCachedDraft(REPORT_ID)?.pusherTargetEvent?.sequence).toBe(2);
        });

        unmount();
    });

    it('reveals short finalRenderedHTML-only batched Pusher draft events immediately', async () => {
        const {result, unmount} = renderHook(() => useConciergeDraft(), {wrapper});

        await waitFor(() => {
            expect(Pusher.subscribe).toHaveBeenCalledTimes(6);
        });

        act(() => {
            emitPusherEvent(Pusher.TYPE.CONCIERGE_DRAFT_EVENTS, {
                events: [
                    createDraftEvent({
                        status: 'started',
                        finalRenderedHTML: SHORT_FINAL_RENDERED_HTML,
                    }),
                ],
            });
        });

        expect(getFirstMessageText(result.current.draftReportAction)).toBe('OK');
        expect(result.current.isDraftPendingCompletion).toBe(false);

        unmount();
    });

    it.each([SHORT_FINAL_RENDERED_HTML, LONG_FINAL_RENDERED_HTML])('preserves canonical HTML when a reply finishes: %s', async (bodyHTML) => {
        // Given HTML whose self-closing tags and entities change during reveal tokenization.
        const html = `${bodyHTML}<br/><p>Jack &amp; Jill&#39;s expenses</p>`;
        const {result, unmount} = renderHook(() => useConciergeDraft(), {wrapper});
        await waitFor(() => expect(Pusher.subscribe).toHaveBeenCalledTimes(6));
        jest.useFakeTimers();

        try {
            // When the reply finishes revealing, its HTML must match the saved action so the list can retire the draft.
            act(() => emitPusherEvent(Pusher.TYPE.CONCIERGE_DRAFT_STARTED, createDraftEvent({status: 'started', finalRenderedHTML: html})));
            act(() => jest.advanceTimersByTime(15_100));

            // Then completion retains the exact server HTML, including its original serialization.
            expect(result.current.isDraftPendingCompletion).toBe(false);
            expect(getReportActionHtml(result.current.draftReportAction)).toBe(html);
        } finally {
            unmount();
            jest.useRealTimers();
        }
    });

    it('reveals complete followups only when the answer finishes', async () => {
        // Given a reply with followups that contain a long hidden pregenerated answer.
        const followups = FOLLOWUP_LIST_HTML.replace('Open your workspace settings.', LONG_FINAL_RENDERED_TEXT.repeat(10));
        const html = `${LONG_FINAL_RENDERED_HTML}${followups}`;
        const {result, unmount} = renderHook(() => useConciergeDraft(), {wrapper});
        await waitFor(() => expect(Pusher.subscribe).toHaveBeenCalledTimes(6));
        jest.useFakeTimers();

        try {
            // When the answer is still revealing, its buttons must not expose partially revealed responses.
            act(() => emitPusherEvent(Pusher.TYPE.CONCIERGE_DRAFT_STARTED, createDraftEvent({status: 'started', finalRenderedHTML: html})));
            act(() => jest.advanceTimersByTime(8_000));

            // Then only the answer body is revealed until the full message can be displayed.
            expect(result.current.isDraftPendingCompletion).toBe(true);
            expect(getReportActionHtml(result.current.draftReportAction)).not.toContain('<followup-list');
            act(() => jest.advanceTimersByTime(8_000));
            expect(result.current.isDraftPendingCompletion).toBe(false);
            expect(getReportActionHtml(result.current.draftReportAction)).toBe(html);
        } finally {
            unmount();
            jest.useRealTimers();
        }
    });

    it('retires a completed draft when a followup is selected and allows the next reply to stream', async () => {
        // Given a completed cached reply, including HTML normalized by an older reveal implementation.
        const html = `${LONG_FINAL_RENDERED_HTML}<br/>${FOLLOWUP_LIST_HTML}`;
        setCachedDraft(
            REPORT_ID,
            applyConciergeDraftEvent(
                null,
                createDraftEvent({
                    status: 'completed',
                    finalRenderedHTML: html.replace('<br/>', '<br>'),
                }),
                REPORT_ID,
            ),
        );
        const {result, unmount} = renderHook(() => ({state: useConciergeDraft(), actions: useConciergeDraftActions()}), {wrapper});
        await waitFor(() => expect(Pusher.subscribe).toHaveBeenCalledTimes(6));
        jest.useFakeTimers();

        try {
            // When selecting a followup changes only the saved message's followup markup.
            const selectedHTML = html.replace('<followup-list source="concierge">', '<followup-list selected>');
            act(() => result.current.actions.revealDraftFromReportAction(createReportAction(selectedHTML)));

            // Then the list can use the saved answer immediately, without replaying the old draft.
            expect(result.current.state.draftReportAction).toBeNull();
            expect(result.current.state.isDraftPendingCompletion).toBe(false);
            expect(getCachedDraft(REPORT_ID)).toBeNull();

            // Delayed updates cannot recreate the cleared draft, through either subscription path.
            const lateEvent = createDraftEvent({sequence: 2, bodyHTML: '<comment>Old answer</comment>'});
            act(() => emitPusherEvent(Pusher.TYPE.CONCIERGE_DRAFT_UPDATED, lateEvent));
            expect(result.current.state.draftReportAction).toBeNull();
            act(() => emitPusherEvent(Pusher.TYPE.CONCIERGE_DRAFT_EVENTS, {events: [lateEvent]}));
            expect(result.current.state.draftReportAction).toBeNull();
            expect(getCachedDraft(REPORT_ID)).toBeNull();

            // And a new answer still starts its own stream normally.
            act(() =>
                emitPusherEvent(
                    Pusher.TYPE.CONCIERGE_DRAFT_STARTED,
                    createDraftEvent({
                        status: 'started',
                        bodyHTML: '<comment>New answer</comment>',
                        reportActionID: '789',
                        streamSessionID: 'next-stream',
                    }),
                ),
            );
            expect(result.current.state.draftReportAction?.reportActionID).toBe('789');
            expect(result.current.state.isDraftPendingCompletion).toBe(true);
        } finally {
            unmount();
            jest.useRealTimers();
        }
    });

    it('appends followups to an already revealed body without restarting it', async () => {
        // Given a fully visible body waiting for the saved message and its followups.
        const {result, unmount} = renderHook(() => ({state: useConciergeDraft(), actions: useConciergeDraftActions()}), {wrapper});
        await waitFor(() => expect(Pusher.subscribe).toHaveBeenCalledTimes(6));
        jest.useFakeTimers();

        try {
            act(() =>
                result.current.actions.dispatchLocalDraftEvent(
                    createDraftEvent({
                        finalRenderedHTML: LONG_FINAL_RENDERED_HTML,
                    }),
                ),
            );

            // When the saved message adds followups, no answer text remains to animate.
            const html = `${LONG_FINAL_RENDERED_HTML}${FOLLOWUP_LIST_HTML}`;
            act(() => result.current.actions.revealDraftFromReportAction(createReportAction(html)));

            // Then followups appear immediately and the answer remains fully visible.
            expect(getReportActionHtml(result.current.state.draftReportAction)).toBe(html);
            expect(result.current.state.isDraftPendingCompletion).toBe(false);
        } finally {
            unmount();
            jest.useRealTimers();
        }
    });

    it.each([
        {name: 'followups added during the reveal', sanitizeLink: false, arrivalMS: 400},
        {name: 'link attributes changed during the reveal', sanitizeLink: true, arrivalMS: 400},
        {name: 'link attributes changed near completion', sanitizeLink: true, arrivalMS: 5109},
    ])('finishes the local reveal when the server reply arrives: $name', async ({sanitizeLink, arrivalMS}) => {
        // Given a long pregenerated followup running through the real local reveal hook.
        const html = `<p><a href="https://help.expensify.com/">Help</a> ${'This answer has already started revealing. '.repeat(12)}</p>`;
        // The API's HTML sanitizer adds these attributes to links before Auth saves the answer.
        const savedBody = sanitizeLink ? html.replace('href="https://help.expensify.com/"', 'href="https://help.expensify.com/" target="_blank" rel="noreferrer noopener"') : html;
        const savedHTML = `${savedBody}${FOLLOWUP_LIST_HTML}`;
        const {result, unmount} = renderHook(useReconciledPendingResponse, {wrapper});
        await waitFor(() => expect(Pusher.subscribe).toHaveBeenCalledTimes(6));
        jest.useFakeTimers();

        try {
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.PENDING_CONCIERGE_RESPONSE}${REPORT_ID}`, {
                    reportAction: createReportAction(html),
                    displayAfter: Date.now(),
                });
            });
            act(() => jest.advanceTimersByTime(1));
            for (let elapsed = 80; elapsed <= arrivalMS; elapsed += 80) {
                act(() => jest.advanceTimersByTime(80));
            }
            act(() => jest.advanceTimersByTime(arrivalMS % 80));
            let previousLength = getFirstMessageText(result.current.draftReportAction)?.length ?? 0;
            expect(previousLength).toBeGreaterThan(0);

            // When the matching saved action arrives before the local animation finishes.
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[REPORT_ACTION_ID]: createReportAction(savedHTML)});
            });

            // Then early arrivals keep the visible text and continue at the local timer's cadence.
            if (arrivalMS === 400) {
                expect(getFirstMessageText(result.current.draftReportAction)?.length).toBe(previousLength);
            }
            for (let elapsed = 80; elapsed <= 2000; elapsed += 80) {
                act(() => jest.advanceTimersByTime(80));
                if (arrivalMS !== 400 || !result.current.isDraftPendingCompletion) {
                    continue;
                }
                const visibleLength = getFirstMessageText(result.current.draftReportAction)?.length ?? 0;
                expect(visibleLength).toBeGreaterThan(previousLength);
                expect(getReportActionHtml(result.current.draftReportAction)).not.toContain('<followup-list');
                previousLength = visibleLength;
            }

            // And even late arrivals finish, retiring the draft so the saved answer and buttons can render.
            expect(result.current.isDraftPendingCompletion).toBe(false);
            expect(result.current.draftReportAction).toBeNull();
            expect(getCachedDraft(REPORT_ID)).toBeNull();
            expect(getReportActionHtml(result.current.savedAction)).toBe(savedHTML);
        } finally {
            unmount();
            jest.useRealTimers();
        }
    });
});
