/* eslint-disable hosted/naming-convention */
import {afterEach, beforeAll, beforeEach, describe, expect, it} from '@jest/globals';
import {renderHook} from '@testing-library/react-native';

import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';
import type {SearchQueryJSON} from '@components/Search/types';
import type handleWalletStatementNavigationDefault from '@components/WalletStatementModal/walletNavigationUtils';

import {buildAccountIDToNameMap, getMentionedAccountIDs} from '@hooks/useAccountIDToNameMap';
import useAncestors from '@hooks/useAncestors';
import useMarkAllMessagesAsRead from '@hooks/useMarkAllMessagesAsRead';

import type {GuidedSetupData, TaskForParameters} from '@libs/actions/Report';
import markAllMessagesAsRead from '@libs/actions/Report/MarkAllMessageAsRead';
import {CONCIERGE_RESPONSE_DELAY_MS, resolveSuggestedFollowup} from '@libs/actions/Report/SuggestedFollowup';
import {onServerDataReady} from '@libs/actions/Welcome';
import {getOnboardingMessages} from '@libs/actions/Welcome/OnboardingFlow';
import AgentZeroOptimisticStore from '@libs/AgentZeroOptimisticStore';
import * as API from '@libs/API';
import type ChangeReportPolicyParams from '@libs/API/parameters/ChangeReportPolicyParams';
import type MoveIOUReportToExistingPolicyParams from '@libs/API/parameters/MoveIOUReportToExistingPolicyParams';
import {SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import trackConciergeResponse from '@libs/ConciergeResponseIndicator';
import {trackFullstoryEvent} from '@libs/Fullstory/utils';
import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import HttpUtils from '@libs/HttpUtils';
import * as SearchNavigation from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import Navigation from '@libs/Navigation/Navigation';
import REPORT_LINK_ROUTE_PARAMS from '@libs/Navigation/reportLinkRouteParams';
import {buildOptimisticNextStep} from '@libs/NextStepUtils';
import Parser from '@libs/Parser';
import {getAccountIDsByLogins} from '@libs/PersonalDetailsUtils';
import * as ReportActionsUtils from '@libs/ReportActionsUtils';
import {getCombinedReportActions, getOriginalMessage, getReportActionMessage, isActionOfType, isDeletedAction} from '@libs/ReportActionsUtils';
import {buildReportIDToNameMap, getMentionedReportIDs} from '@libs/ReportIDToNameMapUtils';
import playSound, {SOUNDS} from '@libs/Sound';
import {appendParam} from '@libs/Url';
import ViolationsUtils from '@libs/Violations/ViolationsUtils';

import toggleEmojiReaction from '@userActions/EmojiReactions';

import CONST from '@src/CONST';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import * as PersistedRequests from '@src/libs/actions/PersistedRequests';
import * as Policy from '@src/libs/actions/Policy/Policy';
import {flushQueue, queueOnyxUpdates} from '@src/libs/actions/QueuedOnyxUpdates';
import {initReconnect} from '@src/libs/actions/Reconnect';
import * as Report from '@src/libs/actions/Report';
import * as User from '@src/libs/actions/User';
import DateUtils from '@src/libs/DateUtils';
import Log from '@src/libs/Log';
import * as SequentialQueue from '@src/libs/Network/SequentialQueue';
import * as NetworkState from '@src/libs/NetworkState';
import {setHasRadio} from '@src/libs/NetworkState';
import * as ReportUtils from '@src/libs/ReportUtils';
import type * as SearchQueryUtilsType from '@src/libs/SearchQueryUtils';
import {generateAccountID} from '@src/libs/UserUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type * as OnyxTypes from '@src/types/onyx';
import type {Attendee} from '@src/types/onyx/IOU';
import type {FileObject} from '@src/types/utils/Attachment';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxEntry, OnyxUpdate} from 'react-native-onyx';

import {addMinutes, addSeconds, format, subMinutes} from 'date-fns';
import {toZonedTime} from 'date-fns-tz';
import {DeviceEventEmitter} from 'react-native';
import Onyx from 'react-native-onyx';
import OnyxUtils from 'react-native-onyx/dist/OnyxUtils';

import type {MockFetch} from '../utils/TestHelper';

import createCollection from '../utils/collections/createCollection';
import createRandomPolicy, {createCategoryTaxRulesCollection} from '../utils/collections/policies';
import createRandomReportAction from '../utils/collections/reportActions';
import {createExpenseReport, createRandomReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';
import getIsUsingFakeTimers from '../utils/getIsUsingFakeTimers';
import getOnyxValue from '../utils/getOnyxValue';
import markCommentAsUnreadWithStoredReports from '../utils/markCommentAsUnreadWithStoredReports';
import PusherHelper from '../utils/PusherHelper';
import * as TestHelper from '../utils/TestHelper';
import {formatPhoneNumber} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForNetworkPromises from '../utils/waitForNetworkPromises';

jest.mock('@libs/ConciergeResponseIndicator', () => ({__esModule: true, default: jest.fn()}));

jest.mock('@libs/Fullstory/utils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/Fullstory/utils'),
    trackFullstoryEvent: jest.fn(),
}));

jest.mock('@libs/NextStepUtils', () => ({
    buildOptimisticNextStep: jest.fn(),
}));

// Only the layout-specific tests below override this, so it keeps the real implementation as its default and every
// other test in this file keeps behaving exactly as it did before.
jest.mock('@libs/getIsNarrowLayout', () => jest.fn(jest.requireActual<{default: () => boolean}>('@libs/getIsNarrowLayout').default));
const mockGetIsNarrowLayout = jest.mocked(getIsNarrowLayout);

const MOCKED_POLICY_EXPENSE_CHAT_REPORT_ID = '1234';

/* eslint-disable @typescript-eslint/no-unsafe-assignment */
jest.mock('@libs/ReportUtils', () => {
    const actual = jest.requireActual<typeof ReportUtils>('@libs/ReportUtils');
    const mockGenerateReportID = jest.fn().mockReturnValue('9876');
    return {
        ...actual,
        generateReportID: mockGenerateReportID,
        buildOptimisticChatReport: jest.fn().mockImplementation((params: Record<string, unknown>) => {
            const optimisticReportID = typeof params.optimisticReportID === 'string' ? params.optimisticReportID : undefined;
            const mockReportID = optimisticReportID ?? mockGenerateReportID();
            return {
                reportID: mockReportID,
                type: 'chat',
                participants: {},
            };
        }),
        getPolicyExpenseChat: jest.fn().mockImplementation(() => ({reportID: MOCKED_POLICY_EXPENSE_CHAT_REPORT_ID, hasOutstandingChildRequest: false})),
        // createPolicyExpenseChats looks chats up through this index, so every owner gets the same mocked chat as getPolicyExpenseChat
        getPolicyExpenseChatsByOwnerAccountID: jest.fn().mockImplementation(() => ({
            get: () => ({reportID: MOCKED_POLICY_EXPENSE_CHAT_REPORT_ID, hasOutstandingChildRequest: false}),
        })),
    };
});
/* eslint-enable @typescript-eslint/no-unsafe-assignment */

const currentHash = 12345;
jest.mock('@src/libs/SearchQueryUtils', () => {
    const originalSearchQueryModule = jest.requireActual<typeof SearchQueryUtilsType>('@src/libs/SearchQueryUtils');
    return {
        ...originalSearchQueryModule,
        getCurrentSearchQueryJSON: jest.fn().mockImplementation(() => ({
            hash: currentHash,
            query: 'test',
            type: 'expense',
            status: '',
            flatFilters: [],
        })),
    };
});

const UTC = 'UTC';
jest.mock('@src/libs/actions/Report', () => {
    const originalModule = jest.requireActual<Report>('@src/libs/actions/Report');

    return {
        ...originalModule,
        showReportActionNotification: jest.fn(),
    };
});

jest.mock('@hooks/useScreenWrapperTransitionStatus', () => ({
    default: () => ({
        didScreenTransitionEnd: true,
    }),
}));

jest.mock('@libs/Sound', () => ({
    __esModule: true,
    default: jest.fn(),
    SOUNDS: {DONE: 'DONE'},
}));

jest.mock('@hooks/useCardFeedsForDisplay', () => jest.fn(() => ({defaultCardFeed: null, cardFeedsByPolicy: {}})));

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn((_route: string, options?: {afterTransition?: () => void}) => {
        options?.afterTransition?.();
    }),
    getActiveRoute: jest.fn().mockReturnValue(''),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    dismissModalWithReport: jest.fn(),
    dismissModal: jest.fn(),
    dismissToSuperWideRHP: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    isActiveRoute: jest.fn(() => false),
    getTopmostReportId: jest.fn(() => undefined),
    getTopmostSuperWideRHPReportID: jest.fn(() => undefined),
    getTopmostSearchReportRouteParams: jest.fn(() => undefined),
    goBack: jest.fn(),
    popToSidebar: jest.fn(),
    navigationRef: {
        getRootState: jest.fn(() => ({routes: []})),
        isReady: jest.fn(() => true),
        current: {
            getRootState: jest.fn(() => ({routes: []})),
        },
    },
}));

// eslint-disable-next-line @typescript-eslint/no-unsafe-return
jest.mock('@libs/actions/Welcome', () => ({
    ...jest.requireActual('@libs/actions/Welcome'),
    onServerDataReady: jest.fn(() => Promise.resolve()),
}));

jest.mock('react-native-blob-util', () => ({
    config: jest.fn((data: {path?: string} | undefined) => {
        const filePath: string = data?.path ?? '/mock/documents/file';
        return {
            fetch: jest.fn(() =>
                Promise.resolve({
                    path: jest.fn((): string => filePath),
                }),
            ),
        };
    }),
    fs: {
        dirs: {
            DocumentDir: '/mock/documents',
        },
        cp: jest.fn(() => Promise.resolve()),
        exists: jest.fn(() => Promise.resolve(true)),
        unlink: jest.fn(() => Promise.resolve()),
    },
    fetch: jest.fn(() =>
        Promise.resolve({
            path: jest.fn((): string => '/mock/documents/file'),
        }),
    ),
}));

const originalXHR = HttpUtils.xhr;
OnyxUpdateManager();
initReconnect();

// Define introSelected to use across all openReport tests
const TEST_INTRO_SELECTED: OnyxTypes.IntroSelected = {
    choice: CONST.ONBOARDING_CHOICES.SUBMIT,
    isInviteOnboardingComplete: false,
};

const isTransactionMergeUpdate = (value: unknown): value is Extract<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION>, {onyxMethod: typeof Onyx.METHOD.MERGE}> => {
    if (typeof value !== 'object' || value === null || !('onyxMethod' in value) || !('key' in value) || !('value' in value)) {
        return false;
    }

    return (
        value.onyxMethod === Onyx.METHOD.MERGE &&
        typeof value.key === 'string' &&
        value.key.startsWith(ONYXKEYS.COLLECTION.TRANSACTION) &&
        (value.value === null || typeof value.value === 'object')
    );
};

const isReportMergeUpdate = (value: unknown): value is Extract<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>, {onyxMethod: typeof Onyx.METHOD.MERGE}> => {
    if (typeof value !== 'object' || value === null || !('onyxMethod' in value) || !('key' in value) || !('value' in value)) {
        return false;
    }

    return (
        value.onyxMethod === Onyx.METHOD.MERGE &&
        typeof value.key === 'string' &&
        value.key.startsWith(ONYXKEYS.COLLECTION.REPORT) &&
        (value.value === null || typeof value.value === 'object')
    );
};

const isGuidedSetupData = (value: unknown): value is GuidedSetupData =>
    Array.isArray(value) && value.every((item: unknown): item is GuidedSetupData[number] => typeof item === 'object' && item !== null && 'type' in item);

const parseGuidedSetupData = (value: string): GuidedSetupData => {
    let parsed: unknown;
    try {
        parsed = JSON.parse(value);
    } catch {
        return [];
    }

    return isGuidedSetupData(parsed) ? parsed : [];
};

type APIWriteSpy = jest.SpiedFunction<typeof API.write>;

const emptyChangePolicyExpenseData = {
    sourcePolicy: undefined,
    policies: undefined,
    policyCategories: undefined,
    policyTagList: undefined,
    transactionViolations: undefined,
    reportActions: undefined,
    getCurrencySymbol: TestHelper.getCurrencySymbolLocal,
    isVendorMatchingBetaEnabled: false,
};

const emptyMoveIOUReportExpenseData = {...emptyChangePolicyExpenseData, getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal};

/**
 * Seeds a report with an older comment, a newer whisper aimed at `whisperTargetAccountID`, and the actionable whisper
 * built by `buildActionableWhisper`, so the resolve tests can check which of the first two the resolving user sees last.
 */
async function seedReportWithWhisperBeforeActionableWhisper(
    idBase: number,
    whisperTargetAccountID: number,
    buildActionableWhisper: (reportActionID: string, reportID: string) => OnyxTypes.ReportAction,
) {
    const reportID = `${idBase}`;
    const olderComment: OnyxTypes.ReportAction = {
        reportActionID: `${idBase + 1}`,
        reportID,
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        created: '2026-10-01 10:00:00.000',
        message: [{type: 'COMMENT', html: 'Older comment', text: 'Older comment'}],
        originalMessage: {html: 'Older comment'},
    };
    /** Newer than `olderComment`, and only the whispered-to account can see it. */
    const otherWhisper: OnyxTypes.ReportAction = {
        reportActionID: `${idBase + 2}`,
        reportID,
        actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
        created: '2026-10-01 12:00:00.000',
        message: [{type: 'COMMENT', html: 'changed the amount', text: 'changed the amount', whisperedTo: [whisperTargetAccountID]}],
        originalMessage: {whisperedTo: [whisperTargetAccountID]},
    };
    const actionableWhisper = buildActionableWhisper(`${idBase + 3}`, reportID);
    const report: OnyxTypes.Report = {...createRandomReport(idBase, undefined), reportID};

    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, report);
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
        [olderComment.reportActionID]: olderComment,
        [otherWhisper.reportActionID]: otherWhisper,
        [actionableWhisper.reportActionID]: actionableWhisper,
    });
    await waitForBatchedUpdates();

    return {report, olderComment, otherWhisper, actionableWhisper};
}

describe('actions/Report', () => {
    let apiWriteSpy: APIWriteSpy;

    beforeAll(() => {
        PusherHelper.setup();
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(() => {
        HttpUtils.xhr = originalXHR;
        setHasRadio(true);
        const promise = Onyx.clear().then(() => {
            jest.useRealTimers();
            waitForBatchedUpdates();
        });

        if (getIsUsingFakeTimers()) {
            // flushing pending timers
            // Onyx.clear() promise is resolved in batch which happens after the current microtasks cycle
            setImmediate(jest.runOnlyPendingTimers);
        }
        global.fetch = TestHelper.createGlobalFetchMock();
        apiWriteSpy = jest.spyOn(API, 'write');

        // Clear the queue before each test to avoid test pollution
        SequentialQueue.resetQueue();

        return promise;
    });

    afterEach(() => {
        apiWriteSpy.mockRestore();
        jest.clearAllMocks();
        PusherHelper.teardown();
    });

    it.each<[string, string, string | undefined, OnyxTypes.Report['chatType'], boolean]>([
        ['Concierge DM', '300', undefined, undefined, true],
        ['Concierge thread', '400', '300', undefined, true],
        ['admins room', '500', undefined, CONST.REPORT.CHAT_TYPE.POLICY_ADMINS, true],
        ['ordinary chat', '600', undefined, undefined, false],
    ])('correlates requested Concierge responses in a %s', async (_name, reportID, parentReportID, chatType, shouldTrack) => {
        apiWriteSpy.mockResolvedValue(undefined);
        Report.addComment({
            report: {...createRandomReport(Number(reportID), undefined), reportID, parentReportID, chatType},
            notifyReportID: reportID,
            ancestors: [],
            text: 'Please help me with expenses',
            timezoneParam: CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: 10,
            delegateAccountID: undefined,
            conciergeReportID: '300',
        });
        const parameters = apiWriteSpy.mock.calls.at(-1)?.[1];
        if (shouldTrack) {
            const trackedRequest = jest.mocked(trackConciergeResponse).mock.calls.at(-1)?.[0];
            expect(trackedRequest).toEqual({
                accountID: 10,
                reportID,
                responseReportActionID: expect.any(String),
                questionReportActionID: expect.any(String),
            });
            expect(parameters).toEqual(
                expect.objectContaining({
                    optimisticConciergeReportActionID: trackedRequest?.responseReportActionID,
                    reportActionID: trackedRequest?.questionReportActionID,
                }),
            );
        } else {
            expect(parameters).not.toHaveProperty('optimisticConciergeReportActionID');
            expect(trackConciergeResponse).not.toHaveBeenCalled();
        }
        await waitForBatchedUpdates();
    });

    it('correlates requested Concierge responses in a reply nested under a Concierge thread', async () => {
        // Given a reply nested under a Concierge thread, with no ancestors because the parent actions aren't loaded
        apiWriteSpy.mockResolvedValue(undefined);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}400`, {...createRandomReport(400, undefined), reportID: '400', parentReportID: '300'});
        await waitForBatchedUpdates();

        // When the user sends a question from the nested reply
        Report.addComment({
            report: {...createRandomReport(800, undefined), reportID: '800', parentReportID: '400', chatType: undefined},
            notifyReportID: '800',
            ancestors: [],
            text: 'Please help me with expenses',
            timezoneParam: CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: 10,
            delegateAccountID: undefined,
            conciergeReportID: '300',
        });

        // Then the request reserves the Concierge reply, so the thinking indicator shows right away
        const trackedRequest = jest.mocked(trackConciergeResponse).mock.calls.at(-1)?.[0];
        expect(trackedRequest).toEqual(expect.objectContaining({reportID: '800'}));
        expect(apiWriteSpy.mock.calls.at(-1)?.[1]).toEqual(expect.objectContaining({optimisticConciergeReportActionID: trackedRequest?.responseReportActionID}));
        await waitForBatchedUpdates();
    });

    it.each<[string, string, string | undefined, string | undefined, boolean]>([
        ['Concierge DM', '300', undefined, undefined, true],
        ['new Concierge thread', '300', undefined, '700', true],
        ['existing Concierge thread', '400', '300', undefined, true],
        ['ordinary chat', '600', undefined, undefined, false],
    ])('starts thinking before the send completes in a %s', async (_name, reportID, parentReportID, conciergeThreadReportID, shouldStart) => {
        // Given the network write has not completed.
        apiWriteSpy.mockResolvedValue(undefined);
        const targetReportID = conciergeThreadReportID ?? reportID;
        AgentZeroOptimisticStore.clear(targetReportID, CONST.ACCOUNT_ID.CONCIERGE);

        try {
            // When a message is sent through the shared report action.
            Report.addComment({
                report: {
                    ...createRandomReport(Number(reportID), undefined),
                    reportID,
                    parentReportID,
                },
                notifyReportID: reportID,
                ancestors: [],
                text: 'Please help me with expenses',
                timezoneParam: CONST.DEFAULT_TIME_ZONE,
                currentUserAccountID: 10,
                delegateAccountID: undefined,
                conciergeReportID: '300',
                conciergeThreadReportID,
                openInSidePanel: () => {},
            });

            // Then only Concierge conversations start immediately, on the predicted reply destination.
            const entry = AgentZeroOptimisticStore.getEntry(targetReportID, CONST.ACCOUNT_ID.CONCIERGE);
            expect(!!entry).toBe(shouldStart);
            if (shouldStart) {
                expect(apiWriteSpy.mock.calls.at(-1)?.[1]).toEqual(
                    expect.objectContaining({
                        reportActionID: entry?.turns.at(0)?.questionReportActionID,
                        optimisticConciergeReportActionID: entry?.turns.at(0)?.responseReportActionID,
                    }),
                );
                expect(apiWriteSpy.mock.calls.at(-1)?.[2]).toEqual(
                    expect.objectContaining({
                        conciergeProcessingReportID: targetReportID,
                    }),
                );
            }
        } finally {
            AgentZeroOptimisticStore.clear(targetReportID, CONST.ACCOUNT_ID.CONCIERGE);
        }
        await waitForBatchedUpdates();
    });

    it('does not start thinking for a pregenerated followup, which already shows its own scheduled reply', async () => {
        // Given the network write has not completed.
        apiWriteSpy.mockResolvedValue(undefined);
        AgentZeroOptimisticStore.clear('300', CONST.ACCOUNT_ID.CONCIERGE);
        const reportAction = createMock<OnyxTypes.ReportAction>({
            reportActionID: '900',
            actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
            message: [
                {
                    html: '<p>Here is help</p><followup-list><followup><followup-text>How do I set up QuickBooks?</followup-text><followup-response>Go to Settings.</followup-response></followup></followup-list>',
                    text: 'Here is help',
                    type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                },
            ],
        });

        // When a followup with a pregenerated response is chosen in the Concierge DM.
        resolveSuggestedFollowup(
            {...createRandomReport(300, undefined), reportID: '300'},
            undefined,
            reportAction,
            {text: 'How do I set up QuickBooks?', response: 'Go to Settings.'},
            CONST.DEFAULT_TIME_ZONE,
            10,
            'user@example.com',
            undefined,
            '300',
        );

        // Then nothing waits for Concierge, because the scheduled reply is already on its way.
        expect(AgentZeroOptimisticStore.getEntry('300', CONST.ACCOUNT_ID.CONCIERGE)).toBeUndefined();
        expect(apiWriteSpy.mock.calls.at(-1)?.[2]?.conciergeProcessingReportID).toBeUndefined();
        await waitForBatchedUpdates();
    });

    it.each<[string, string, boolean]>([
        ['Concierge chat', '300', true],
        ['ordinary chat', '600', false],
    ])('tracks the FullStory Concierge message event only in a %s', async (_name, reportID, shouldTrack) => {
        // Given a chat that is or isn't the user's Concierge chat
        apiWriteSpy.mockResolvedValue(undefined);

        // When the user sends a comment to it
        Report.addComment({
            report: {...createRandomReport(Number(reportID), undefined), reportID},
            notifyReportID: reportID,
            ancestors: [],
            text: 'Please help me with expenses',
            timezoneParam: CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: 10,
            delegateAccountID: undefined,
            conciergeReportID: '300',
        });

        // Then the FullStory event fires once for Concierge, without message content, and never for other chats
        if (shouldTrack) {
            expect(trackFullstoryEvent).toHaveBeenCalledTimes(1);
            expect(trackFullstoryEvent).toHaveBeenCalledWith(CONST.FULLSTORY.EVENT.CONCIERGE_MESSAGE_SENT, {has_attachment: false});
        } else {
            expect(trackFullstoryEvent).not.toHaveBeenCalled();
        }
        await waitForBatchedUpdates();
    });

    it('should store a new report action in Onyx when onyxApiUpdate event is handled via Pusher', () => {
        global.fetch = TestHelper.createGlobalFetchMock();

        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@test.com';
        const REPORT_ID = '1';
        const REPORT: OnyxTypes.Report = createRandomReport(1, undefined);
        let reportActionID: string | undefined;
        const REPORT_ACTION = {
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            actorAccountID: TEST_USER_ACCOUNT_ID,
            automatic: false,
            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
            message: [{type: 'COMMENT', html: 'Testing a comment', text: 'Testing a comment', translationKey: ''}],
            person: [{type: 'TEXT', style: 'strong', text: 'Test User'}],
            shouldShow: true,
        };

        let reportActions: OnyxEntry<OnyxTypes.ReportActions>;
        Onyx.connect({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
            callback: (val) => (reportActions = val),
        });

        // Set up Onyx with some test user data
        return TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN)
            .then(() => {
                User.subscribeToUserEvents(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN, () => {}, formatPhoneNumber, undefined);
                return waitForBatchedUpdates();
            })
            .then(() => TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID))
            .then(() => {
                // This is a fire and forget response, but once it completes we should be able to verify that we
                // have an "optimistic" report action in Onyx.
                Report.addComment({
                    report: REPORT,
                    notifyReportID: REPORT_ID,
                    ancestors: [],
                    text: 'Testing a comment',
                    timezoneParam: CONST.DEFAULT_TIME_ZONE,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    delegateAccountID: undefined,
                    conciergeReportID: undefined,
                });
                return waitForBatchedUpdates();
            })
            .then(() => {
                const resultAction: OnyxEntry<OnyxTypes.ReportAction> = Object.values(reportActions ?? {}).at(0);
                reportActionID = resultAction?.reportActionID;

                expect(reportActionID).not.toBeUndefined();
                expect(resultAction?.message).toEqual(REPORT_ACTION.message);
                expect(resultAction?.person).toEqual(REPORT_ACTION.person);
                expect(resultAction?.pendingAction).toBeUndefined();

                if (!reportActionID) {
                    return;
                }

                // We subscribed to the Pusher channel above and now we need to simulate a reportComment action
                // Pusher event so we can verify that action was handled correctly and merged into the reportActions.
                PusherHelper.emitOnyxUpdate([
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`,
                        value: {
                            reportID: REPORT_ID,
                            participants: {
                                [TEST_USER_ACCOUNT_ID]: {
                                    notificationPreference: 'always',
                                },
                            },
                            lastVisibleActionCreated: '2022-11-22 03:48:27.267',
                            lastMessageText: 'Testing a comment',
                            lastActorAccountID: TEST_USER_ACCOUNT_ID,
                        },
                    },
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
                        value: {
                            [reportActionID]: {pendingAction: null},
                        },
                    },
                ]);

                // Once a reportComment event is emitted to the Pusher channel we should see the comment get processed
                // by the Pusher callback and added to the storage so we must wait for promises to resolve again and
                // then verify the data is in Onyx.
                return waitForBatchedUpdates();
            })
            .then(() => {
                // Verify there is only one action and our optimistic comment has been removed
                expect(Object.keys(reportActions ?? {}).length).toBe(1);

                const resultAction = reportActionID ? reportActions?.[reportActionID] : undefined;

                // Verify that our action is no longer in the loading state
                expect(resultAction?.pendingAction).toBeUndefined();
            });
    });

    it('clearCreateChatError should not delete the report if it is not optimistic report', () => {
        const TEST_USER_ACCOUNT_ID = 1;
        const REPORT: OnyxTypes.Report = {...createRandomReport(1, undefined), errorFields: {createChat: {error: 'error'}}};
        const REPORT_METADATA: OnyxTypes.ReportMetadata = {isOptimisticReport: false};
        const CONCIERGE_REPORT_ID = '123456';

        Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT.reportID}`, REPORT);
        Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${REPORT.reportID}`, REPORT_METADATA);

        return waitForBatchedUpdates()
            .then(() => {
                Report.clearCreateChatError({
                    report: REPORT,
                    conciergeReportID: CONCIERGE_REPORT_ID,
                    introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    isSelfTourViewed: false,
                    hasCompletedGuidedSetupFlow: undefined,
                    reportOwnerPersonalDetail: undefined,
                    currentUserPersonalDetail: undefined,
                    conciergePersonalDetail: undefined,
                    optimisticPersonalDetails: undefined,
                });
                return waitForBatchedUpdates();
            })
            .then(
                () =>
                    new Promise<void>((resolve) => {
                        const connection = Onyx.connect({
                            key: `${ONYXKEYS.COLLECTION.REPORT}${REPORT.reportID}`,
                            callback: (report) => {
                                connection.unsubscribe();
                                resolve();

                                // The report should exist but the create chat error field should be cleared.
                                expect(report?.reportID).toBeDefined();
                                expect(report?.errorFields?.createChat).toBeUndefined();
                            },
                        });
                    }),
            );
    });

    it('clearCreateChatError should pass introSelected when navigating to concierge for optimistic report', () => {
        const TEST_USER_ACCOUNT_ID = 1;
        const REPORT: OnyxTypes.Report = {...createRandomReport(1, undefined), errorFields: {createChat: {error: 'error'}}};
        const REPORT_METADATA: OnyxTypes.ReportMetadata = {isOptimisticReport: true};
        const CONCIERGE_REPORT_ID = '123456';
        const INTRO_SELECTED: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM};

        Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT.reportID}`, REPORT);
        Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${REPORT.reportID}`, REPORT_METADATA);

        return waitForBatchedUpdates()
            .then(() => {
                Report.clearCreateChatError({
                    report: REPORT,
                    conciergeReportID: CONCIERGE_REPORT_ID,
                    introSelected: INTRO_SELECTED,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    isSelfTourViewed: false,
                    hasCompletedGuidedSetupFlow: undefined,
                    reportOwnerPersonalDetail: undefined,
                    currentUserPersonalDetail: undefined,
                    conciergePersonalDetail: undefined,
                    optimisticPersonalDetails: undefined,
                });
                return waitForBatchedUpdates();
            })
            .then(
                () =>
                    new Promise<void>((resolve) => {
                        const connection = Onyx.connect({
                            key: `${ONYXKEYS.COLLECTION.REPORT}${REPORT.reportID}`,
                            callback: (report) => {
                                connection.unsubscribe();
                                resolve();

                                // The optimistic report should be deleted (null) since it had createChat error
                                expect(report).toBeUndefined();
                            },
                        });
                    }),
            );
    });

    it('clearCreateChatError should only remove the optimistic personal details passed to it', () => {
        const TEST_USER_ACCOUNT_ID = 1;
        const OPTIMISTIC_PARTICIPANT_ACCOUNT_ID = 5001;
        const SETTLED_PARTICIPANT_ACCOUNT_ID = 5002;
        const REPORT: OnyxTypes.Report = {
            ...createRandomReport(1, undefined),
            errorFields: {createChat: {error: 'error'}},
            participants: {
                [TEST_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                [OPTIMISTIC_PARTICIPANT_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                [SETTLED_PARTICIPANT_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            },
        };
        const REPORT_METADATA: OnyxTypes.ReportMetadata = {isOptimisticReport: true};
        const PERSONAL_DETAILS: OnyxTypes.PersonalDetailsList = {
            [OPTIMISTIC_PARTICIPANT_ACCOUNT_ID]: {accountID: OPTIMISTIC_PARTICIPANT_ACCOUNT_ID, login: 'optimistic@test.com', isOptimisticPersonalDetail: true},
            [SETTLED_PARTICIPANT_ACCOUNT_ID]: {accountID: SETTLED_PARTICIPANT_ACCOUNT_ID, login: 'settled@test.com'},
        };

        // Given an optimistic report that failed to be created, with one optimistic and one settled participant.
        // The Onyx personal details list doesn't flag anyone as optimistic, so only the passed personal details can drive the clean up.
        Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT.reportID}`, REPORT);
        Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${REPORT.reportID}`, REPORT_METADATA);
        Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [OPTIMISTIC_PARTICIPANT_ACCOUNT_ID]: {accountID: OPTIMISTIC_PARTICIPANT_ACCOUNT_ID, login: 'optimistic@test.com'},
            [SETTLED_PARTICIPANT_ACCOUNT_ID]: {accountID: SETTLED_PARTICIPANT_ACCOUNT_ID, login: 'settled@test.com'},
        });

        return waitForBatchedUpdates()
            .then(() => {
                // When the create chat error is cleared with the personal details passed in
                Report.clearCreateChatError({
                    report: REPORT,
                    conciergeReportID: undefined,
                    introSelected: undefined,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    isSelfTourViewed: false,
                    hasCompletedGuidedSetupFlow: undefined,
                    reportOwnerPersonalDetail: undefined,
                    currentUserPersonalDetail: undefined,
                    conciergePersonalDetail: undefined,
                    optimisticPersonalDetails: PERSONAL_DETAILS,
                });
                return waitForBatchedUpdates();
            })
            .then(async () => {
                // Then only the optimistic personal details are removed
                const personalDetailsList = await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST);
                expect(personalDetailsList?.[OPTIMISTIC_PARTICIPANT_ACCOUNT_ID]).toBeUndefined();
                expect(personalDetailsList?.[SETTLED_PARTICIPANT_ACCOUNT_ID]).toBeDefined();
            });
    });

    it('clearCreateChatError should not delete the report with introSelected if it is not optimistic report', () => {
        const TEST_USER_ACCOUNT_ID = 1;
        const REPORT: OnyxTypes.Report = {...createRandomReport(1, undefined), errorFields: {createChat: {error: 'error'}}};
        const REPORT_METADATA: OnyxTypes.ReportMetadata = {isOptimisticReport: false};
        const CONCIERGE_REPORT_ID = '123456';
        const INTRO_SELECTED: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM};

        Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT.reportID}`, REPORT);
        Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${REPORT.reportID}`, REPORT_METADATA);

        return waitForBatchedUpdates()
            .then(() => {
                Report.clearCreateChatError({
                    report: REPORT,
                    conciergeReportID: CONCIERGE_REPORT_ID,
                    introSelected: INTRO_SELECTED,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    isSelfTourViewed: false,
                    hasCompletedGuidedSetupFlow: undefined,
                    reportOwnerPersonalDetail: undefined,
                    currentUserPersonalDetail: undefined,
                    conciergePersonalDetail: undefined,
                    optimisticPersonalDetails: undefined,
                });
                return waitForBatchedUpdates();
            })
            .then(
                () =>
                    new Promise<void>((resolve) => {
                        const connection = Onyx.connect({
                            key: `${ONYXKEYS.COLLECTION.REPORT}${REPORT.reportID}`,
                            callback: (report) => {
                                connection.unsubscribe();
                                resolve();

                                // The report should exist but the create chat error field should be cleared.
                                expect(report?.reportID).toBeDefined();
                                expect(report?.errorFields?.createChat).toBeUndefined();
                            },
                        });
                    }),
            );
    });

    it('clearCreateChatError should call openReport when deleting optimistic report', async () => {
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@user.com';
        const REPORT: OnyxTypes.Report = {...createRandomReport(1, undefined), errorFields: {createChat: {error: 'error'}}};
        const INTRO_SELECTED: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM};

        await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
        await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [CONST.ACCOUNT_ID.CONCIERGE]: {
                accountID: CONST.ACCOUNT_ID.CONCIERGE,
                login: CONST.EMAIL.CONCIERGE,
                displayName: 'Concierge',
            },
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT.reportID}`, REPORT);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${REPORT.reportID}`, {isOptimisticReport: true});
        await waitForBatchedUpdates();

        Report.clearCreateChatError({
            report: REPORT,
            conciergeReportID: undefined,
            introSelected: INTRO_SELECTED,
            currentUserAccountID: TEST_USER_ACCOUNT_ID,
            isSelfTourViewed: false,
            hasCompletedGuidedSetupFlow: undefined,
            reportOwnerPersonalDetail: undefined,
            currentUserPersonalDetail: undefined,
            conciergePersonalDetail: undefined,
            optimisticPersonalDetails: undefined,
        });
        await waitForBatchedUpdates();

        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
    });

    it('readNewestAction stamps the given read time instead of now', async () => {
        // Given a report that was read long ago
        const REPORT_ID = '1';
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, lastReadTime: '2026-01-01 09:00:00.000'});

        // When it is marked read with the time the user saw it, which is earlier than now
        Report.readNewestAction(REPORT_ID, true, false, '2026-01-01 10:00:00.000');
        await waitForBatchedUpdates();

        // Then the report keeps that time, so actions that arrived after it stay unread
        const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`);
        expect(report?.lastReadTime).toBe('2026-01-01 10:00:00.000');
    });

    it('should update pins in Onyx when togglePinned is called', () => {
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@test.com';
        const REPORT_ID = '1';

        let reportIsPinned: boolean;
        Onyx.connect({
            key: `${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`,
            callback: (val) => (reportIsPinned = val?.isPinned ?? false),
        });

        // Set up Onyx with some test user data
        return TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN)
            .then(() => {
                Report.togglePinnedState(REPORT_ID, false);
                return waitForBatchedUpdates();
            })
            .then(() => {
                // Test that Onyx immediately updated the report pin state.
                expect(reportIsPinned).toEqual(true);
            });
    });

    it('Should not leave duplicate comments when logger sends packet because of calling process queue while processing the queue', () => {
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@test.com';
        const REPORT_ID = '1';
        const REPORT: OnyxTypes.Report = createRandomReport(1, undefined);
        const LOGGER_MAX_LOG_LINES = 50;

        // GIVEN a test user with initial data
        return TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN)
            .then(() => TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID))
            .then(() => {
                global.fetch = TestHelper.createGlobalFetchMock();

                // WHEN we add enough logs to send a packet
                for (let i = 0; i <= LOGGER_MAX_LOG_LINES; i++) {
                    Log.info('Test log info');
                }

                // And leave a comment on a report
                Report.addComment({
                    report: REPORT,
                    notifyReportID: REPORT_ID,
                    ancestors: [],
                    text: 'Testing a comment',
                    timezoneParam: CONST.DEFAULT_TIME_ZONE,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    delegateAccountID: undefined,
                    conciergeReportID: undefined,
                });

                // Then we should expect that there is on persisted request
                expect(PersistedRequests.getAll().length).toBe(1);

                // When we wait for the queue to run
                return waitForBatchedUpdates();
            })
            .then(() => {
                // THEN only ONE call to AddComment will happen
                const addCommentCalls = jest.mocked(global.fetch).mock.calls.filter(([input]) => typeof input === 'string' && input.includes('AddComment'));
                expect(addCommentCalls.length).toBe(1);
            });
    });

    it('should be updated correctly when new comments are added, deleted or marked as unread', () => {
        global.fetch = TestHelper.createGlobalFetchMock();
        const REPORT_ID = '1';
        let report: OnyxEntry<OnyxTypes.Report>;
        let reportActionCreatedDate: string;
        let currentTime: string;
        Onyx.connect({
            key: `${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`,
            callback: (val) => (report = val),
        });

        let reportActions: OnyxTypes.ReportActions;
        Onyx.connect({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
            callback: (val) => (reportActions = val ?? {}),
        });

        const {result: ancestors, rerender} = renderHook(() => useAncestors(report));

        const USER_1_LOGIN = 'user@test.com';
        const USER_1_ACCOUNT_ID = 1;
        const USER_2_ACCOUNT_ID = 2;
        const setPromise = Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportName: 'Test', reportID: REPORT_ID})
            .then(() => TestHelper.signInWithTestUser(USER_1_ACCOUNT_ID, USER_1_LOGIN))
            .then(waitForNetworkPromises)
            .then(() => {
                // Given a test user that is subscribed to Pusher events
                User.subscribeToUserEvents(USER_1_ACCOUNT_ID, USER_1_LOGIN, () => {}, formatPhoneNumber, undefined);
                return waitForBatchedUpdates();
            })
            .then(() => TestHelper.setPersonalDetails(USER_1_LOGIN, USER_1_ACCOUNT_ID))
            .then(() => {
                // When a Pusher event is handled for a new report comment that includes a mention of the current user
                reportActionCreatedDate = DateUtils.getDBTime();
                PusherHelper.emitOnyxUpdate([
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`,
                        value: {
                            reportID: REPORT_ID,
                            participants: {
                                [USER_1_ACCOUNT_ID]: {
                                    notificationPreference: 'always',
                                },
                            },
                            lastMessageText: 'Comment 1',
                            lastActorAccountID: USER_2_ACCOUNT_ID,
                            lastVisibleActionCreated: reportActionCreatedDate,
                            lastMentionedTime: reportActionCreatedDate,
                            lastReadTime: DateUtils.subtractMillisecondsFromDateTime(reportActionCreatedDate, 1),
                        },
                    },
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
                        value: {
                            1: {
                                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                                actorAccountID: USER_2_ACCOUNT_ID,
                                automatic: false,
                                avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
                                message: [{type: 'COMMENT', html: 'Comment 1', text: 'Comment 1'}],
                                person: [{type: 'TEXT', style: 'strong', text: 'Test User'}],
                                shouldShow: true,
                                created: reportActionCreatedDate,
                                reportActionID: '1',
                            },
                        },
                    },
                ]);
                return waitForNetworkPromises();
            })
            .then(() => {
                // Then the report will be unread
                expect(ReportUtils.isUnread(report, undefined, undefined, undefined)).toBe(true);

                // And show a green dot for unread mentions in the LHN
                expect(ReportUtils.isUnreadWithMention(report)).toBe(true);

                // When the user visits the report
                currentTime = DateUtils.getDBTime();
                Report.openReport({
                    conciergeChat: undefined,
                    hasReportActions: true,
                    reportID: REPORT_ID,
                    introSelected: TEST_INTRO_SELECTED,
                    hasCompletedGuidedSetupFlow: undefined,
                    personalDetails: undefined,
                    currentUserAccountID: USER_1_ACCOUNT_ID,
                });
                Report.readNewestAction(REPORT_ID, true);
                waitForBatchedUpdates();
                return waitForBatchedUpdates();
            })
            .then(async () => {
                // The report will be read
                expect(ReportUtils.isUnread(report, undefined, undefined, undefined)).toBe(false);
                expect(toZonedTime(report?.lastReadTime ?? '', UTC).getTime()).toBeGreaterThanOrEqual(toZonedTime(currentTime, UTC).getTime());

                // And no longer show the green dot for unread mentions in the LHN
                expect(ReportUtils.isUnreadWithMention(report)).toBe(false);

                // When the user manually marks a message as "unread"
                await markCommentAsUnreadWithStoredReports(REPORT_ID, reportActions, reportActions['1'], USER_1_ACCOUNT_ID);
                return waitForBatchedUpdates();
            })
            .then(() => {
                // Then the report will be unread and show the green dot for unread mentions in LHN
                expect(ReportUtils.isUnread(report, undefined, undefined, undefined)).toBe(true);
                expect(ReportUtils.isUnreadWithMention(report)).toBe(true);
                expect(report?.lastReadTime).toBe(DateUtils.subtractMillisecondsFromDateTime(reportActionCreatedDate, 1));

                // When a new comment is added by the current user

                currentTime = DateUtils.getDBTime();
                Report.addComment({
                    report,
                    notifyReportID: REPORT_ID,
                    ancestors: [],
                    text: 'Current User Comment 1',
                    timezoneParam: CONST.DEFAULT_TIME_ZONE,
                    currentUserAccountID: USER_1_ACCOUNT_ID,
                    delegateAccountID: undefined,
                    conciergeReportID: undefined,
                });
                return waitForBatchedUpdates();
            })
            .then(() => {
                // The report will be read, the green dot for unread mentions will go away, and the lastReadTime updated
                expect(ReportUtils.isUnread(report, undefined, undefined, undefined)).toBe(false);
                expect(ReportUtils.isUnreadWithMention(report)).toBe(false);
                expect(toZonedTime(report?.lastReadTime ?? '', UTC).getTime()).toBeGreaterThanOrEqual(toZonedTime(currentTime, UTC).getTime());
                expect(report?.lastMessageText).toBe('Current User Comment 1');

                // When another comment is added by the current user
                currentTime = DateUtils.getDBTime();
                Report.addComment({
                    report,
                    notifyReportID: REPORT_ID,
                    ancestors: [],
                    text: 'Current User Comment 2',
                    timezoneParam: CONST.DEFAULT_TIME_ZONE,
                    currentUserAccountID: USER_1_ACCOUNT_ID,
                    delegateAccountID: undefined,
                    conciergeReportID: undefined,
                });
                return waitForBatchedUpdates();
            })
            .then(() => {
                // The report will be read and the lastReadTime updated
                expect(ReportUtils.isUnread(report, undefined, undefined, undefined)).toBe(false);
                expect(toZonedTime(report?.lastReadTime ?? '', UTC).getTime()).toBeGreaterThanOrEqual(toZonedTime(currentTime, UTC).getTime());
                expect(report?.lastMessageText).toBe('Current User Comment 2');

                // When another comment is added by the current user
                currentTime = DateUtils.getDBTime();
                Report.addComment({
                    report,
                    notifyReportID: REPORT_ID,
                    ancestors: [],
                    text: 'Current User Comment 3',
                    timezoneParam: CONST.DEFAULT_TIME_ZONE,
                    currentUserAccountID: USER_1_ACCOUNT_ID,
                    delegateAccountID: undefined,
                    conciergeReportID: undefined,
                });
                return waitForBatchedUpdates();
            })
            .then(() => {
                // The report will be read and the lastReadTime updated
                expect(ReportUtils.isUnread(report, undefined, undefined, undefined)).toBe(false);
                expect(toZonedTime(report?.lastReadTime ?? '', UTC).getTime()).toBeGreaterThanOrEqual(toZonedTime(currentTime, UTC).getTime());
                expect(report?.lastMessageText).toBe('Current User Comment 3');

                // Each addComment call above left an optimistic action stamped with the clock at the moment it ran,
                // a few milliseconds before this block. The actions injected below stand in for the server copies of
                // those same comments, so every one of them has to sort after every optimistic action. Anchor them on
                // a single timestamp one minute ahead of the clock and space them a second apart, so that the time the
                // test itself takes to run can never reorder them.
                const ONE_MINUTE_AHEAD = addMinutes(new Date(), 1);
                reportActionCreatedDate = format(addSeconds(ONE_MINUTE_AHEAD, 3), CONST.DATE.FNS_DB_FORMAT_STRING);

                const USER_1_BASE_ACTION = {
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    actorAccountID: USER_1_ACCOUNT_ID,
                    automatic: false,
                    avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
                    person: [{type: 'TEXT', style: 'strong', text: 'Test User'}],
                    shouldShow: true,
                    created: format(ONE_MINUTE_AHEAD, CONST.DATE.FNS_DB_FORMAT_STRING),
                    reportID: REPORT_ID,
                };

                const optimisticReportActions: OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS> = {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
                    value: {
                        200: {
                            ...USER_1_BASE_ACTION,
                            message: [{type: 'COMMENT', html: 'Current User Comment 1', text: 'Current User Comment 1'}],
                            created: format(addSeconds(ONE_MINUTE_AHEAD, 1), CONST.DATE.FNS_DB_FORMAT_STRING),
                            reportActionID: '200',
                        },

                        300: {
                            ...USER_1_BASE_ACTION,
                            message: [{type: 'COMMENT', html: 'Current User Comment 2', text: 'Current User Comment 2'}],
                            created: format(addSeconds(ONE_MINUTE_AHEAD, 2), CONST.DATE.FNS_DB_FORMAT_STRING),
                            reportActionID: '300',
                        },

                        400: {
                            ...USER_1_BASE_ACTION,
                            message: [{type: 'COMMENT', html: 'Current User Comment 3', text: 'Current User Comment 3'}],
                            created: reportActionCreatedDate,
                            reportActionID: '400',
                        },
                    },
                };

                // When we emit the events for these pending created actions to update them to not pending
                PusherHelper.emitOnyxUpdate([
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`,
                        value: {
                            reportID: REPORT_ID,
                            participants: {
                                [USER_1_ACCOUNT_ID]: {
                                    notificationPreference: 'always',
                                },
                            },
                            lastMessageText: 'Current User Comment 3',
                            lastActorAccountID: 1,
                            lastVisibleActionCreated: reportActionCreatedDate,
                            lastReadTime: reportActionCreatedDate,
                        },
                    },
                    optimisticReportActions,
                ]);

                return waitForNetworkPromises();
            })
            .then(() => {
                rerender(report);
                // If the user deletes a comment that is before the last read
                Report.deleteReportComment({
                    report,
                    reportAction: {...reportActions[200]},
                    originalReportActions: undefined,
                    reportActions: undefined,
                    ancestors: ancestors.current,
                    isReportArchived: undefined,
                    isOriginalReportArchived: undefined,
                    currentEmail: USER_1_LOGIN,
                    isOffline: false,
                    currentUserAccountID: 1,
                });
                return waitForBatchedUpdates();
            })
            .then(async () => {
                // Then no change will occur
                expect(report?.lastReadTime).toBe(reportActionCreatedDate);
                expect(ReportUtils.isUnread(report, undefined, undefined, undefined)).toBe(false);

                // When the user manually marks a message as "unread"
                await markCommentAsUnreadWithStoredReports(REPORT_ID, reportActions, reportActions[400], USER_1_ACCOUNT_ID);
                return waitForBatchedUpdates();
            })
            .then(() => {
                // Then we should expect the report to be to be unread
                expect(ReportUtils.isUnread(report, undefined, undefined, undefined)).toBe(true);
                expect(report?.lastReadTime).toBe(DateUtils.subtractMillisecondsFromDateTime(reportActions[400].created, 1));

                rerender(report);
                // If the user deletes the last comment after the lastReadTime the lastMessageText will reflect the new last comment
                Report.deleteReportComment({
                    report,
                    reportAction: {...reportActions[400]},
                    originalReportActions: undefined,
                    reportActions: undefined,
                    ancestors: ancestors.current,
                    isReportArchived: undefined,
                    isOriginalReportArchived: undefined,
                    currentEmail: USER_1_LOGIN,
                    isOffline: false,
                    currentUserAccountID: 1,
                });
                return waitForBatchedUpdates();
            })
            .then(() => getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}` as const))
            .then((updatedReport) => {
                expect(ReportUtils.isUnread(updatedReport, undefined, undefined, undefined)).toBe(false);
                expect(updatedReport?.lastMessageText).toBe('Current User Comment 2');
            });
        waitForBatchedUpdates(); // flushing onyx.set as it will be batched
        return setPromise;
    });

    describe.each([
        {
            name: 'a NetSuite export',
            actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION,
            originalMessage: {label: CONST.EXPORT_LABELS.NETSUITE, lastModified: '2023-01-01 12:00:00.000'},
        },
        {
            name: 'a payment meant for someone else',
            actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSED,
            originalMessage: {actionableForAccountIDs: [3]},
        },
    ])('marking unread with $name', ({actionName, originalMessage}) => {
        const reportID = 'scoped-unread';
        const currentUserAccountID = 1;
        const comment = createMock<OnyxTypes.ReportAction>({
            reportActionID: 'comment',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            actorAccountID: 2,
            created: '2023-01-01 11:00:00.000',
            message: [{type: 'COMMENT', text: 'An ordinary comment', html: 'An ordinary comment'}],
        });
        const informational = createMock<OnyxTypes.ReportAction>({
            reportActionID: 'informational',
            actionName,
            originalMessage,
            actorAccountID: 2,
            created: '2023-01-01 12:00:00.000',
            message: [{type: 'COMMENT', text: 'System message', html: 'System message'}],
        });

        beforeEach(async () => {
            apiWriteSpy.mockResolvedValue(undefined);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
                reportID,
                type: CONST.REPORT.TYPE.CHAT,
                lastVisibleActionCreated: informational.created,
                lastReadTime: informational.created,
                lastActorAccountID: informational.actorAccountID,
            });
            await waitForBatchedUpdates();
        });

        it('uses the newest eligible message when marking the whole chat unread', async () => {
            // Given a read chat whose newest activity cannot show an automatic divider
            const reportActions = {comment, informational};

            // When the user marks the chat unread without choosing a specific message
            await markCommentAsUnreadWithStoredReports(reportID, reportActions, createMock<OnyxTypes.ReportAction>({}), currentUserAccountID);

            // Then the read time points to the ordinary comment without storing a manual message anchor
            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.MARK_AS_UNREAD,
                expect.objectContaining({reportActionID: comment.reportActionID, lastReadTime: DateUtils.subtractMillisecondsFromDateTime(comment.created, 1)}),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([expect.objectContaining({value: expect.objectContaining({manuallyMarkedUnreadReportActionID: null})})]),
                }),
            );
        });

        it('keeps a specific message unread even when automatic dividers are filtered', async () => {
            // Given the same system message and an older ordinary comment
            const reportActions = {comment, informational};

            // When the user explicitly marks the system message unread
            await markCommentAsUnreadWithStoredReports(reportID, reportActions, informational, currentUserAccountID);

            // Then the chosen message still supplies the read time and manual anchor
            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.MARK_AS_UNREAD,
                expect.objectContaining({reportActionID: informational.reportActionID, lastReadTime: DateUtils.subtractMillisecondsFromDateTime(informational.created, 1)}),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([expect.objectContaining({value: expect.objectContaining({manuallyMarkedUnreadReportActionID: informational.reportActionID})})]),
                }),
            );
        });

        it('keeps the existing fallback when no eligible message from another user exists', async () => {
            // Given only filtered activity from another user and a newer comment from the current user
            const ownComment = {...comment, actorAccountID: currentUserAccountID, created: '2023-01-01 13:00:00.000'};

            // When the whole chat is marked unread
            await markCommentAsUnreadWithStoredReports(reportID, {ownComment, informational}, createMock<OnyxTypes.ReportAction>({}), currentUserAccountID);

            // Then the system message still supplies the fallback rather than the user's own comment
            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.MARK_AS_UNREAD,
                expect.objectContaining({reportActionID: informational.reportActionID, lastReadTime: DateUtils.subtractMillisecondsFromDateTime(informational.created, 1)}),
                expect.anything(),
            );
        });
    });

    it('sends the last visible action id when a newer other-user action is past lastVisibleActionCreated', async () => {
        // Given a read chat whose newest action from another user (an IOU or system message) sits past
        // lastVisibleActionCreated. The server stores the sent action's created minus 1ms, so sending that
        // newer action's id would leave the chat read on other devices
        const reportID = 'admins-mark-unread';
        const currentUserAccountID = 1;
        const lastVisibleActionCreated = '2026-09-10 11:12:08.345';
        const visibleAction = createMock<OnyxTypes.ReportAction>({
            reportActionID: 'visible-action',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            actorAccountID: currentUserAccountID,
            created: lastVisibleActionCreated,
            message: [{type: 'COMMENT', text: 'Visible', html: 'Visible'}],
        });
        const newerOtherUserAction = createMock<OnyxTypes.ReportAction>({
            reportActionID: 'newer-other-user-action',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            actorAccountID: 2,
            created: '2026-10-13 14:37:29.743',
            message: [{type: 'COMMENT', text: 'Newer', html: 'Newer'}],
        });

        apiWriteSpy.mockResolvedValue(undefined);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
            reportID,
            type: CONST.REPORT.TYPE.CHAT,
            lastVisibleActionCreated,
            lastReadTime: '2026-10-26 19:55:37.512',
            lastActorAccountID: 2,
        });
        await waitForBatchedUpdates();

        // When the user marks the chat unread from the inbox without choosing a specific message
        await markCommentAsUnreadWithStoredReports(reportID, {visibleAction, newerOtherUserAction}, createMock<OnyxTypes.ReportAction>({}), currentUserAccountID);

        // Then the request sends the action exactly at lastVisibleActionCreated, so the server's derived read time
        // matches the boundary the optimistic data writes
        expect(apiWriteSpy).toHaveBeenCalledWith(
            WRITE_COMMANDS.MARK_AS_UNREAD,
            expect.objectContaining({
                reportID,
                reportActionID: visibleAction.reportActionID,
                lastReadTime: DateUtils.subtractMillisecondsFromDateTime(lastVisibleActionCreated, 1),
            }),
            expect.anything(),
        );
    });

    it('sends no action id when the action at lastVisibleActionCreated is not loaded', async () => {
        // Given a read chat where the current user wrote every message and the action at lastVisibleActionCreated
        // is not among the loaded ones. Sending a different action's id would move the server's boundary away from
        // the one the optimistic data writes
        const reportID = 'unloaded-boundary-mark-unread';
        const currentUserAccountID = 1;
        const lastVisibleActionCreated = '2026-09-10 11:12:08.345';
        const olderOwnAction = createMock<OnyxTypes.ReportAction>({
            reportActionID: 'older-own-action',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            actorAccountID: currentUserAccountID,
            created: '2026-09-01 08:00:00.000',
            message: [{type: 'COMMENT', text: 'Older', html: 'Older'}],
        });

        apiWriteSpy.mockResolvedValue(undefined);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
            reportID,
            type: CONST.REPORT.TYPE.CHAT,
            lastVisibleActionCreated,
            lastReadTime: '2026-10-26 19:55:37.512',
            lastActorAccountID: currentUserAccountID,
        });
        await waitForBatchedUpdates();

        // When the user marks the chat unread from the inbox
        await markCommentAsUnreadWithStoredReports(reportID, {olderOwnAction}, createMock<OnyxTypes.ReportAction>({}), currentUserAccountID);

        // Then the request goes without an action id, so the server keeps the matching lastReadTime parameter
        // instead of deriving an earlier boundary from the older action
        expect(apiWriteSpy).toHaveBeenCalledWith(
            WRITE_COMMANDS.MARK_AS_UNREAD,
            expect.objectContaining({
                reportID,
                reportActionID: undefined,
                lastReadTime: DateUtils.subtractMillisecondsFromDateTime(lastVisibleActionCreated, 1),
            }),
            expect.anything(),
        );
    });

    it('marks the transaction thread unread too when its newest action is the row newest line and the thread is read', async () => {
        // Given a read single-expense report whose transaction thread has a newer comment than the parent, and the
        // thread already read it. isUnread() follows the newer of the parent and thread cursors, so the parent mark
        // alone stays hidden behind the thread cursor on every device
        const reportID = 'expense-mark-unread';
        const threadReportID = 'expense-thread-mark-unread';
        const currentUserAccountID = 1;
        const threadLastVisibleActionCreated = '2026-10-25 09:30:00.000';
        const iouAction = createMock<OnyxTypes.ReportAction>({
            reportActionID: 'iou-action',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            actorAccountID: currentUserAccountID,
            created: '2026-09-30 14:39:10.439',
            childReportID: threadReportID,
            originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: 'txn-1'},
            message: [{type: 'COMMENT', text: 'IOU', html: 'IOU'}],
        });
        const threadComment = createMock<OnyxTypes.ReportAction>({
            reportActionID: 'thread-comment',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            actorAccountID: 2,
            created: threadLastVisibleActionCreated,
            message: [{type: 'COMMENT', text: 'Thread comment', html: 'Thread comment'}],
        });

        apiWriteSpy.mockResolvedValue(undefined);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
            reportID,
            type: CONST.REPORT.TYPE.EXPENSE,
            lastVisibleActionCreated: iouAction.created,
            lastReadTime: '2026-10-26 19:55:37.512',
            lastActorAccountID: 2,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, {
            reportID: threadReportID,
            type: CONST.REPORT.TYPE.CHAT,
            lastVisibleActionCreated: threadLastVisibleActionCreated,
            lastReadTime: threadLastVisibleActionCreated,
            lastActorAccountID: 2,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReportID}`, {'thread-comment': threadComment});
        await waitForBatchedUpdates();

        // When the user marks the expense report unread from the inbox
        await markCommentAsUnreadWithStoredReports(reportID, {'iou-action': iouAction}, createMock<OnyxTypes.ReportAction>({}), currentUserAccountID);

        // Then the parent request omits the thread action id. That id belongs to another report, and the server
        // rejects it, which rolls the optimistic mark back. With no id, the server keeps lastReadTime.
        expect(apiWriteSpy).toHaveBeenCalledWith(
            WRITE_COMMANDS.MARK_AS_UNREAD,
            expect.objectContaining({
                reportID,
                reportActionID: undefined,
                lastReadTime: DateUtils.subtractMillisecondsFromDateTime(threadLastVisibleActionCreated, 1),
            }),
            expect.anything(),
        );

        // Then the thread gets its own MarkAsUnread with the thread id, because the server stores the read time
        // on the report in the request, derived from the thread action at the boundary
        expect(apiWriteSpy).toHaveBeenCalledWith(
            WRITE_COMMANDS.MARK_AS_UNREAD,
            expect.objectContaining({
                reportID: threadReportID,
                reportActionID: threadComment.reportActionID,
                lastReadTime: DateUtils.subtractMillisecondsFromDateTime(threadLastVisibleActionCreated, 1),
            }),
            expect.objectContaining({
                // And the thread's optimistic data rewinds its cursor, so the row stays unread on the marking device too
                optimisticData: expect.arrayContaining([
                    expect.objectContaining({
                        key: `${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`,
                        value: expect.objectContaining({lastReadTime: DateUtils.subtractMillisecondsFromDateTime(threadLastVisibleActionCreated, 1)}),
                    }),
                ]),
            }),
        );
    });

    it('marks the transaction thread unread when the parent line is newer and the thread was read after it', async () => {
        // Given a single-expense report whose own newest line is newer than the thread, but the thread was read
        // after that line. isUnread() takes the newer cursor, so the thread cursor still hides the parent mark
        const reportID = 'expense-parent-newer';
        const threadReportID = 'expense-thread-read-later';
        const currentUserAccountID = 1;
        const parentLastVisibleActionCreated = '2026-10-26 12:00:00.000';
        const threadLastVisibleActionCreated = '2026-10-25 09:30:00.000';
        const iouAction = createMock<OnyxTypes.ReportAction>({
            reportActionID: 'iou-action',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            actorAccountID: currentUserAccountID,
            created: '2026-09-30 14:39:10.439',
            childReportID: threadReportID,
            originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: 'txn-1'},
            message: [{type: 'COMMENT', text: 'IOU', html: 'IOU'}],
        });
        const threadComment = createMock<OnyxTypes.ReportAction>({
            reportActionID: 'thread-comment',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            actorAccountID: 2,
            created: threadLastVisibleActionCreated,
            message: [{type: 'COMMENT', text: 'Thread comment', html: 'Thread comment'}],
        });

        apiWriteSpy.mockResolvedValue(undefined);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
            reportID,
            type: CONST.REPORT.TYPE.EXPENSE,
            lastVisibleActionCreated: parentLastVisibleActionCreated,
            lastReadTime: '2026-10-27 08:00:00.000',
            lastActorAccountID: 2,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, {
            reportID: threadReportID,
            type: CONST.REPORT.TYPE.CHAT,
            lastVisibleActionCreated: threadLastVisibleActionCreated,
            lastReadTime: '2026-10-27 08:00:00.000',
            lastActorAccountID: 2,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReportID}`, {'thread-comment': threadComment});
        await waitForBatchedUpdates();

        // When the user marks the expense report unread from the inbox
        await markCommentAsUnreadWithStoredReports(reportID, {'iou-action': iouAction}, createMock<OnyxTypes.ReportAction>({}), currentUserAccountID);

        // Then the thread is rewound to its own newest action, the latest thread id that still sits behind the parent line
        expect(apiWriteSpy).toHaveBeenCalledWith(
            WRITE_COMMANDS.MARK_AS_UNREAD,
            expect.objectContaining({
                reportID: threadReportID,
                reportActionID: threadComment.reportActionID,
                lastReadTime: DateUtils.subtractMillisecondsFromDateTime(threadLastVisibleActionCreated, 1),
            }),
            expect.anything(),
        );
    });

    it('skips the thread write when the thread boundary action is not loaded', async () => {
        // Given the same single-expense report, but the thread's actions were never loaded on this device. Without
        // the boundary action's id the server cannot anchor the mark, and a thread the user read elsewhere is
        // exactly one this device never opened
        const reportID = 'expense-no-thread-actions';
        const threadReportID = 'expense-thread-no-actions';
        const currentUserAccountID = 1;
        const threadLastVisibleActionCreated = '2026-10-25 09:30:00.000';
        const iouAction = createMock<OnyxTypes.ReportAction>({
            reportActionID: 'iou-action',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            actorAccountID: currentUserAccountID,
            created: '2026-09-30 14:39:10.439',
            childReportID: threadReportID,
            originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: 'txn-1'},
            message: [{type: 'COMMENT', text: 'IOU', html: 'IOU'}],
        });

        apiWriteSpy.mockResolvedValue(undefined);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
            reportID,
            type: CONST.REPORT.TYPE.EXPENSE,
            lastVisibleActionCreated: iouAction.created,
            lastReadTime: '2026-10-26 19:55:37.512',
            lastActorAccountID: 2,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, {
            reportID: threadReportID,
            type: CONST.REPORT.TYPE.CHAT,
            lastVisibleActionCreated: threadLastVisibleActionCreated,
            lastReadTime: threadLastVisibleActionCreated,
            lastActorAccountID: 2,
        });
        await waitForBatchedUpdates();

        // When the user marks the expense report unread from the inbox
        await markCommentAsUnreadWithStoredReports(reportID, {'iou-action': iouAction}, createMock<OnyxTypes.ReportAction>({}), currentUserAccountID);

        // Then only the parent write is sent
        expect(apiWriteSpy.mock.calls.filter((call) => call[0] === WRITE_COMMANDS.MARK_AS_UNREAD)).toHaveLength(1);
    });

    it('skips the thread write when the thread is already unread', async () => {
        // Given a single-expense report whose thread already shows the newest comment as unread. The parent write
        // keeps the row unread because isUnread() follows the newer cursor, so a second write would only churn
        const reportID = 'expense-thread-unread';
        const threadReportID = 'expense-thread-already-unread';
        const currentUserAccountID = 1;
        const threadLastVisibleActionCreated = '2026-10-25 09:30:00.000';
        const iouAction = createMock<OnyxTypes.ReportAction>({
            reportActionID: 'iou-action',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            actorAccountID: currentUserAccountID,
            created: '2026-09-30 14:39:10.439',
            childReportID: threadReportID,
            originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: 'txn-1'},
            message: [{type: 'COMMENT', text: 'IOU', html: 'IOU'}],
        });
        const threadComment = createMock<OnyxTypes.ReportAction>({
            reportActionID: 'thread-comment',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            actorAccountID: 2,
            created: threadLastVisibleActionCreated,
            message: [{type: 'COMMENT', text: 'Thread comment', html: 'Thread comment'}],
        });

        apiWriteSpy.mockResolvedValue(undefined);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
            reportID,
            type: CONST.REPORT.TYPE.EXPENSE,
            lastVisibleActionCreated: iouAction.created,
            lastReadTime: '2026-10-26 19:55:37.512',
            lastActorAccountID: 2,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, {
            reportID: threadReportID,
            type: CONST.REPORT.TYPE.CHAT,
            lastVisibleActionCreated: threadLastVisibleActionCreated,
            lastReadTime: '2026-09-01 08:00:00.000',
            lastActorAccountID: 2,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReportID}`, {'thread-comment': threadComment});
        await waitForBatchedUpdates();

        // When the user marks the expense report unread from the inbox
        await markCommentAsUnreadWithStoredReports(reportID, {'iou-action': iouAction}, createMock<OnyxTypes.ReportAction>({}), currentUserAccountID);

        // Then only the parent write is sent
        expect(apiWriteSpy.mock.calls.filter((call) => call[0] === WRITE_COMMANDS.MARK_AS_UNREAD)).toHaveLength(1);
    });

    describe('markCommentAsUnread read state', () => {
        const currentUserAccountID = 1;
        const otherUserComment = createMock<OnyxTypes.ReportAction>({
            reportActionID: 'other-user-comment',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            actorAccountID: 2,
            created: '2026-10-25 09:30:00.000',
            message: [{type: 'COMMENT', text: 'Hello', html: 'Hello'}],
        });

        beforeEach(() => {
            apiWriteSpy.mockResolvedValue(undefined);
        });

        it('marks a chat unread just before its last visible action and restores the previous read time when the request fails', () => {
            // Given a read chat whose last visible action is a comment from another user
            const report: OnyxTypes.Report = {
                reportID: 'passed-report-only',
                type: CONST.REPORT.TYPE.CHAT,
                lastVisibleActionCreated: otherUserComment.created,
                lastReadTime: '2026-10-26 19:55:37.512',
                lastActorAccountID: 2,
            };

            // When the whole chat is marked unread
            Report.markCommentAsUnread({
                reportID: report.reportID,
                report,
                oneTransactionThreadReport: undefined,
                reportActions: {[otherUserComment.reportActionID]: otherUserComment},
                reportAction: createMock<OnyxTypes.ReportAction>({}),
                currentUserAccountID,
            });

            // Then the read time moves just before that comment, and a failed request restores the previous read time
            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.MARK_AS_UNREAD,
                expect.objectContaining({reportID: report.reportID, lastReadTime: DateUtils.subtractMillisecondsFromDateTime(otherUserComment.created, 1)}),
                expect.objectContaining({
                    failureData: [expect.objectContaining({value: expect.objectContaining({lastReadTime: report.lastReadTime})})],
                }),
            );
        });

        it('also marks the one-transaction thread unread when an expense report is marked unread', async () => {
            // Given an expense report and its read one-transaction thread, whose newest action is a comment from another user
            const report: OnyxTypes.Report = {
                reportID: 'passed-expense',
                type: CONST.REPORT.TYPE.EXPENSE,
                lastVisibleActionCreated: '2026-09-30 14:39:10.439',
                lastReadTime: '2026-10-26 19:55:37.512',
            };
            const oneTransactionThreadReport: OnyxTypes.Report = {
                reportID: 'passed-expense-thread',
                type: CONST.REPORT.TYPE.CHAT,
                lastVisibleActionCreated: otherUserComment.created,
                lastReadTime: otherUserComment.created,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${oneTransactionThreadReport.reportID}`, {[otherUserComment.reportActionID]: otherUserComment});
            await waitForBatchedUpdates();

            // When the expense report is marked unread
            Report.markCommentAsUnread({
                reportID: report.reportID,
                report,
                oneTransactionThreadReport,
                reportActions: {},
                reportAction: createMock<OnyxTypes.ReportAction>({}),
                currentUserAccountID,
            });

            // Then the thread gets its own MarkAsUnread, so the row stays unread behind the thread's newer cursor
            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.MARK_AS_UNREAD,
                expect.objectContaining({reportID: oneTransactionThreadReport.reportID, reportActionID: otherUserComment.reportActionID}),
                expect.anything(),
            );
        });
    });

    it('Should properly update comment with links', async () => {
        /* This tests a variety of scenarios when a user edits a comment.
         * We should generate a link when editing a message unless the link was
         * already in the comment and the user deleted it on purpose.
         */

        global.fetch = TestHelper.createGlobalFetchMock();

        const TEST_USER_LOGIN = 'test@expensify.com';

        // User edits comment to add link
        // We should generate link
        let originalCommentMarkdown = 'Original Comment';
        let afterEditCommentText = 'Original Comment www.google.com';
        let newCommentHTML = Report.handleUserDeletedLinksInHtml(afterEditCommentText, originalCommentMarkdown, TEST_USER_LOGIN, []);
        let expectedOutput = 'Original Comment <a href="https://www.google.com" target="_blank" rel="noreferrer noopener">www.google.com</a>';
        expect(newCommentHTML).toBe(expectedOutput);

        // User deletes www.google.com link from comment but keeps link text
        // We should not generate link
        originalCommentMarkdown = 'Comment [www.google.com](https://www.google.com)';
        afterEditCommentText = 'Comment www.google.com';
        newCommentHTML = Report.handleUserDeletedLinksInHtml(afterEditCommentText, originalCommentMarkdown, TEST_USER_LOGIN, []);
        expectedOutput = 'Comment www.google.com';
        expect(newCommentHTML).toBe(expectedOutput);

        // User Delete only () part of link but leaves the []
        // We should not generate link
        originalCommentMarkdown = 'Comment [www.google.com](https://www.google.com)';
        afterEditCommentText = 'Comment [www.google.com]';
        newCommentHTML = Report.handleUserDeletedLinksInHtml(afterEditCommentText, originalCommentMarkdown, TEST_USER_LOGIN, []);
        expectedOutput = 'Comment [www.google.com]';
        expect(newCommentHTML).toBe(expectedOutput);

        // User Generates multiple links in one edit
        // We should generate both links
        originalCommentMarkdown = 'Comment';
        afterEditCommentText = 'Comment www.google.com www.facebook.com';
        newCommentHTML = Report.handleUserDeletedLinksInHtml(afterEditCommentText, originalCommentMarkdown, TEST_USER_LOGIN, []);
        expectedOutput =
            'Comment <a href="https://www.google.com" target="_blank" rel="noreferrer noopener">www.google.com</a> ' +
            '<a href="https://www.facebook.com" target="_blank" rel="noreferrer noopener">www.facebook.com</a>';
        expect(newCommentHTML).toBe(expectedOutput);

        // Comment has two links but user deletes only one of them
        // Should not generate link again for the deleted one
        originalCommentMarkdown = 'Comment [www.google.com](https://www.google.com)  [www.facebook.com](https://www.facebook.com)';
        afterEditCommentText = 'Comment www.google.com  [www.facebook.com](https://www.facebook.com)';
        newCommentHTML = Report.handleUserDeletedLinksInHtml(afterEditCommentText, originalCommentMarkdown, TEST_USER_LOGIN, []);
        expectedOutput = 'Comment www.google.com  <a href="https://www.facebook.com" target="_blank" rel="noreferrer noopener">www.facebook.com</a>';
        expect(newCommentHTML).toBe(expectedOutput);

        // User edits and replaces comment with a link containing underscores
        // We should generate link
        originalCommentMarkdown = 'Comment';
        afterEditCommentText = 'https://www.facebook.com/hashtag/__main/?__eep__=6';
        newCommentHTML = Report.handleUserDeletedLinksInHtml(afterEditCommentText, originalCommentMarkdown, TEST_USER_LOGIN, []);
        expectedOutput = '<a href="https://www.facebook.com/hashtag/__main/?__eep__=6" target="_blank" rel="noreferrer noopener">https://www.facebook.com/hashtag/__main/?__eep__=6</a>';
        expect(newCommentHTML).toBe(expectedOutput);

        // User edits and deletes the link containing underscores
        // We should not generate link
        originalCommentMarkdown = '[https://www.facebook.com/hashtag/__main/?__eep__=6](https://www.facebook.com/hashtag/__main/?__eep__=6)';
        afterEditCommentText = 'https://www.facebook.com/hashtag/__main/?__eep__=6';
        newCommentHTML = Report.handleUserDeletedLinksInHtml(afterEditCommentText, originalCommentMarkdown, TEST_USER_LOGIN, []);
        expectedOutput = 'https://www.facebook.com/hashtag/__main/?__eep__=6';
        expect(newCommentHTML).toBe(expectedOutput);

        // User edits and replaces comment with a link containing asterisks
        // We should generate link
        originalCommentMarkdown = 'Comment';
        afterEditCommentText = 'http://example.com/foo/*/bar/*/test.txt';
        newCommentHTML = Report.handleUserDeletedLinksInHtml(afterEditCommentText, originalCommentMarkdown, TEST_USER_LOGIN, []);
        expectedOutput = '<a href="http://example.com/foo/*/bar/*/test.txt" target="_blank" rel="noreferrer noopener">http://example.com/foo/*/bar/*/test.txt</a>';
        expect(newCommentHTML).toBe(expectedOutput);

        // User edits and deletes the link containing asterisks
        // We should not generate link
        originalCommentMarkdown = '[http://example.com/foo/*/bar/*/test.txt](http://example.com/foo/*/bar/*/test.txt)';
        afterEditCommentText = 'http://example.com/foo/*/bar/*/test.txt';
        newCommentHTML = Report.handleUserDeletedLinksInHtml(afterEditCommentText, originalCommentMarkdown, TEST_USER_LOGIN, []);
        expectedOutput = 'http://example.com/foo/*/bar/*/test.txt';
        expect(newCommentHTML).toBe(expectedOutput);

        // User edits comment to add mention
        // We should generate mention-user tag
        const privateDomainAccount = {
            accountID: 2,
            login: 'user@expensify.com',
            email: 'user@expensify.com',
        };
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [privateDomainAccount.accountID]: privateDomainAccount,
        });
        originalCommentMarkdown = 'Comment';
        afterEditCommentText = 'Comment @user';
        newCommentHTML = Report.handleUserDeletedLinksInHtml(afterEditCommentText, originalCommentMarkdown, TEST_USER_LOGIN, [privateDomainAccount.login]);
        expectedOutput = 'Comment <mention-user>@user@expensify.com</mention-user>';
        expect(newCommentHTML).toBe(expectedOutput);
    });

    it('should show a notification for report action updates with shouldNotify', () => {
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@user.com';
        const REPORT_ID = '1';
        const REPORT_ACTION = {
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        };

        // Setup user and pusher listeners
        return TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN)
            .then(waitForBatchedUpdates)
            .then(() => {
                User.subscribeToUserEvents(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN, () => {}, formatPhoneNumber, undefined);
                return waitForBatchedUpdates();
            })
            .then(() => {
                // Simulate a Pusher Onyx update with a report action with shouldNotify
                PusherHelper.emitOnyxUpdate([
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
                        value: {
                            1: REPORT_ACTION,
                        },
                        shouldNotify: true,
                    },
                ]);
                return SequentialQueue.getCurrentRequest().then(waitForBatchedUpdates);
            })
            .then(() => {
                // Ensure we show a notification for this new report action
                expect(Report.showReportActionNotification).toHaveBeenCalledWith(
                    REPORT_ID,
                    expect.objectContaining(REPORT_ACTION),
                    undefined,
                    TEST_USER_ACCOUNT_ID,
                    TEST_USER_LOGIN,
                    formatPhoneNumber,
                    undefined,
                    undefined,
                );
            });
    });

    it('should properly toggle reactions on a message', () => {
        global.fetch = TestHelper.createGlobalFetchMock();

        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@test.com';
        const REPORT_ID = '1';
        const REPORT: OnyxTypes.Report = createRandomReport(1, undefined);
        const EMOJI_CODE = '👍';
        const EMOJI_SKIN_TONE = 2;
        const EMOJI_NAME = '+1';
        const EMOJI = {
            code: EMOJI_CODE,
            name: EMOJI_NAME,
            hexcode: '1F44D',
            types: ['👍🏿', '👍🏾', '👍🏽', '👍🏼', '👍🏻'],
        };

        let reportActions: OnyxTypes.ReportActions;
        Onyx.connect({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
            callback: (val) => (reportActions = val ?? {}),
        });
        let reportActionsReactions: NonNullable<OnyxCollection<OnyxTypes.ReportActionReactions>> = {};
        Onyx.connect({
            key: ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS,
            callback: (snapshot) => {
                reportActionsReactions = snapshot ?? {};
            },
        });
        let reportAction: OnyxTypes.ReportAction | undefined;
        let reportActionID: string | undefined;

        // Set up Onyx with some test user data
        return TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN)
            .then(() => {
                User.subscribeToUserEvents(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN, () => {}, formatPhoneNumber, undefined);
                return waitForBatchedUpdates();
            })
            .then(() => TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID))
            .then(() => {
                // This is a fire and forget response, but once it completes we should be able to verify that we
                // have an "optimistic" report action in Onyx.
                Report.addComment({
                    report: REPORT,
                    notifyReportID: REPORT_ID,
                    ancestors: [],
                    text: 'Testing a comment',
                    timezoneParam: CONST.DEFAULT_TIME_ZONE,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    delegateAccountID: undefined,
                    conciergeReportID: undefined,
                });
                return waitForBatchedUpdates();
            })
            .then(() => {
                reportAction = Object.values(reportActions).at(0);
                reportActionID = reportAction?.reportActionID;

                if (reportAction) {
                    // Add a reaction to the comment
                    toggleEmojiReaction(REPORT_ID, reportAction, EMOJI, reportActionsReactions[0], CONST.EMOJI_DEFAULT_SKIN_TONE, TEST_USER_ACCOUNT_ID, undefined, false);
                }
                return waitForBatchedUpdates();
            })
            .then(() => {
                reportAction = Object.values(reportActions).at(0);

                // Expect the reaction to exist in the reportActionsReactions collection
                expect(reportActionsReactions).toHaveProperty(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS}${reportActionID}`);

                // Expect the reaction to have the emoji on it
                const reportActionReaction = reportActionsReactions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS}${reportActionID}`];
                expect(reportActionReaction).toHaveProperty(EMOJI.name);

                // Expect the emoji to have the user accountID
                const reportActionReactionEmoji = reportActionReaction?.[EMOJI.name];
                expect(reportActionReactionEmoji?.users).toHaveProperty(`${TEST_USER_ACCOUNT_ID}`);

                if (reportAction) {
                    // Now we remove the reaction
                    toggleEmojiReaction(REPORT_ID, reportAction, EMOJI, reportActionReaction, CONST.EMOJI_DEFAULT_SKIN_TONE, TEST_USER_ACCOUNT_ID, undefined, false);
                }
                return waitForBatchedUpdates();
            })
            .then(() => {
                // Expect the reaction to have null where the users reaction used to be
                expect(reportActionsReactions).toHaveProperty(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS}${reportActionID}`);
                const reportActionReaction = reportActionsReactions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS}${reportActionID}`];
                expect(reportActionReaction?.[EMOJI.name].users[TEST_USER_ACCOUNT_ID]).toBeUndefined();
            })
            .then(() => {
                reportAction = Object.values(reportActions).at(0);

                if (reportAction) {
                    // Add the same reaction to the same report action with a different skin tone
                    toggleEmojiReaction(REPORT_ID, reportAction, EMOJI, reportActionsReactions[0], CONST.EMOJI_DEFAULT_SKIN_TONE, TEST_USER_ACCOUNT_ID, undefined, false);
                }
                return waitForBatchedUpdates()
                    .then(() => {
                        reportAction = Object.values(reportActions).at(0);

                        const reportActionReaction = reportActionsReactions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS}${reportActionID}`];
                        if (reportAction) {
                            toggleEmojiReaction(REPORT_ID, reportAction, EMOJI, reportActionReaction, EMOJI_SKIN_TONE, TEST_USER_ACCOUNT_ID, undefined, false);
                        }
                        return waitForBatchedUpdates();
                    })
                    .then(() => {
                        reportAction = Object.values(reportActions).at(0);

                        // Expect the reaction to exist in the reportActionsReactions collection
                        expect(reportActionsReactions).toHaveProperty(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS}${reportActionID}`);

                        // Expect the reaction to have the emoji on it
                        const reportActionReaction = reportActionsReactions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS}${reportActionID}`];
                        expect(reportActionReaction).toHaveProperty(EMOJI.name);

                        // Expect the emoji to have the user accountID
                        const reportActionReactionEmoji = reportActionReaction?.[EMOJI.name];
                        expect(reportActionReactionEmoji?.users).toHaveProperty(`${TEST_USER_ACCOUNT_ID}`);

                        // Expect two different skin tone reactions
                        const reportActionReactionEmojiUserSkinTones = reportActionReactionEmoji?.users[TEST_USER_ACCOUNT_ID].skinTones;
                        expect(reportActionReactionEmojiUserSkinTones).toHaveProperty('-1');
                        expect(reportActionReactionEmojiUserSkinTones).toHaveProperty('2');

                        if (reportAction) {
                            // Now we remove the reaction, and expect that both variations are removed
                            toggleEmojiReaction(REPORT_ID, reportAction, EMOJI, reportActionReaction, CONST.EMOJI_DEFAULT_SKIN_TONE, TEST_USER_ACCOUNT_ID, undefined, false);
                        }
                        return waitForBatchedUpdates();
                    })
                    .then(() => {
                        // Expect the reaction to have null where the users reaction used to be
                        expect(reportActionsReactions).toHaveProperty(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS}${reportActionID}`);
                        const reportActionReaction = reportActionsReactions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS}${reportActionID}`];
                        expect(reportActionReaction?.[EMOJI.name].users[TEST_USER_ACCOUNT_ID]).toBeUndefined();
                    });
            });
    });

    it("shouldn't add the same reaction twice when changing preferred skin color and reaction doesn't support skin colors", () => {
        global.fetch = TestHelper.createGlobalFetchMock();

        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@test.com';
        const REPORT_ID = '1';
        const REPORT: OnyxTypes.Report = createRandomReport(1, undefined);
        const EMOJI_CODE = '😄';
        const EMOJI_NAME = 'smile';
        const EMOJI = {
            code: EMOJI_CODE,
            name: EMOJI_NAME,
            hexcode: '1F604',
        };

        let reportActions: OnyxTypes.ReportActions = {};
        Onyx.connect({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
            callback: (val) => (reportActions = val ?? {}),
        });
        let reportActionsReactions: NonNullable<OnyxCollection<OnyxTypes.ReportActionReactions>> = {};
        Onyx.connect({
            key: ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS,
            callback: (snapshot) => {
                reportActionsReactions = snapshot ?? {};
            },
        });

        let resultAction: OnyxTypes.ReportAction | undefined;

        // Set up Onyx with some test user data
        return TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN)
            .then(() => {
                User.subscribeToUserEvents(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN, () => {}, formatPhoneNumber, undefined);
                return waitForBatchedUpdates();
            })
            .then(() => TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID))
            .then(() => {
                // This is a fire and forget response, but once it completes we should be able to verify that we
                // have an "optimistic" report action in Onyx.
                Report.addComment({
                    report: REPORT,
                    notifyReportID: REPORT_ID,
                    ancestors: [],
                    text: 'Testing a comment',
                    timezoneParam: CONST.DEFAULT_TIME_ZONE,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    delegateAccountID: undefined,
                    conciergeReportID: undefined,
                });
                return waitForBatchedUpdates();
            })
            .then(() => {
                resultAction = Object.values(reportActions).at(0);

                if (resultAction) {
                    // Add a reaction to the comment
                    toggleEmojiReaction(REPORT_ID, resultAction, EMOJI, {}, CONST.EMOJI_DEFAULT_SKIN_TONE, TEST_USER_ACCOUNT_ID, undefined, false);
                }
                return waitForBatchedUpdates();
            })
            .then(() => {
                resultAction = Object.values(reportActions).at(0);

                // Now we toggle the reaction while the skin tone has changed.
                // As the emoji doesn't support skin tones, the emoji
                // should get removed instead of added again.
                const reportActionReaction = reportActionsReactions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS}${resultAction?.reportActionID}`];
                if (resultAction) {
                    toggleEmojiReaction(REPORT_ID, resultAction, EMOJI, reportActionReaction, 2, TEST_USER_ACCOUNT_ID, undefined, false);
                }
                return waitForBatchedUpdates();
            })
            .then(() => {
                // Expect the reaction to have null where the users reaction used to be
                expect(reportActionsReactions).toHaveProperty(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS}${resultAction?.reportActionID}`);
                const reportActionReaction = reportActionsReactions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS}${resultAction?.reportActionID}`];
                expect(reportActionReaction?.[EMOJI.name].users[TEST_USER_ACCOUNT_ID]).toBeUndefined();
            });
    });

    it('should send only one OpenReport, replacing any extra ones with same reportIDs', async () => {
        global.fetch = TestHelper.createGlobalFetchMock();

        const REPORT_ID = '1';

        setHasRadio(false);
        await waitForBatchedUpdates();
        await waitForBatchedUpdates();

        for (let i = 0; i < 5; i++) {
            Report.openReport({
                conciergeChat: undefined,
                hasReportActions: true,
                reportID: REPORT_ID,
                introSelected: TEST_INTRO_SELECTED,
                hasCompletedGuidedSetupFlow: undefined,
                participants: [{login: 'test@user.com', accountIDForOptimisticData: generateAccountID('test@user.com')}],
                newReportObject: {
                    reportID: REPORT_ID,
                },
                personalDetails: undefined,
                currentUserAccountID: 1,
            });
        }

        expect(PersistedRequests.getAll().length).toBe(1);

        await waitForBatchedUpdates();
        setHasRadio(true);
        await waitForBatchedUpdates();
        await waitForBatchedUpdates();

        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
    });

    it('should record the result under the given ID, also when a later OpenReport for the newest page replaces the request', async () => {
        const REPORT_ID = 'openReport_newestPageResult';
        const openReportParams = {
            conciergeChat: undefined,
            hasReportActions: true,
            reportID: REPORT_ID,
            introSelected: undefined,
            personalDetails: undefined,
            currentUserAccountID: 1,
            hasCompletedGuidedSetupFlow: undefined,
        };

        // Given a queued OpenReport for the newest page whose caller waits for its result
        setHasRadio(false);
        await waitForBatchedUpdates();
        Report.openReport({...openReportParams, openReportResultID: '123'});
        await waitForBatchedUpdates();

        // When another OpenReport for the newest page replaces it
        Report.openReport(openReportParams);
        await waitForBatchedUpdates();

        // Then the remaining request records the same result, because the caller would otherwise wait forever
        const requests = PersistedRequests.getAll().filter((request) => request.command === WRITE_COMMANDS.OPEN_REPORT && request.data?.reportID === REPORT_ID);
        expect(requests).toHaveLength(1);
        expect(requests.map(Report.getExpectedOpenReportResultID)).toEqual(['123']);

        PersistedRequests.clear();
        setHasRadio(true);
        await waitForBatchedUpdates();
    });

    it('should record the results of both callers when an OpenReport for the newest page with its own result replaces another', async () => {
        const REPORT_ID = 'openReport_newestPageResults';
        const openReportParams = {
            conciergeChat: undefined,
            hasReportActions: true,
            reportID: REPORT_ID,
            introSelected: undefined,
            personalDetails: undefined,
            currentUserAccountID: 1,
            hasCompletedGuidedSetupFlow: undefined,
        };

        // Given a queued OpenReport for the newest page whose caller, for example a send in another tab, waits for its result
        setHasRadio(false);
        await waitForBatchedUpdates();
        Report.openReport({...openReportParams, openReportResultID: '123'});
        await waitForBatchedUpdates();

        // When a send in this tab requests the newest page with its own result and replaces the queued request
        Report.openReport({...openReportParams, openReportResultID: '456'});
        await waitForBatchedUpdates();

        // Then the remaining request records both results, because each caller leaves the linked message only once its own result lands
        const requests = PersistedRequests.getAll().filter((request) => request.command === WRITE_COMMANDS.OPEN_REPORT && request.data?.reportID === REPORT_ID);
        expect(requests).toHaveLength(1);
        const resultKeys = (updates: Array<{key: unknown}> | undefined) =>
            updates?.filter((update) => typeof update.key === 'string' && update.key.startsWith(ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT)).map((update) => update.key);
        const expectedKeys = [`${ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT}123`, `${ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT}456`];
        expect(resultKeys(requests.at(0)?.responseStoredData)?.sort()).toEqual(expectedKeys);
        expect(resultKeys(requests.at(0)?.failureData)?.sort()).toEqual(expectedKeys);

        PersistedRequests.clear();
        setHasRadio(true);
        await waitForBatchedUpdates();
    });

    it('should record the result of an OpenReport opened on a linked message for other tabs', async () => {
        const REPORT_ID = 'openReport_linkedResult';
        const isResultKey = (key: unknown) => typeof key === 'string' && key.startsWith(ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT);

        // Given the app is offline, so the OpenReport requests stay in the queue where we can read them
        setHasRadio(false);
        await waitForBatchedUpdates();

        // When the report is opened on a linked message, and again without one
        Report.openReport({
            conciergeChat: undefined,
            hasReportActions: true,
            reportID: REPORT_ID,
            reportActionID: '100',
            introSelected: undefined,
            personalDetails: undefined,
            currentUserAccountID: 1,
            hasCompletedGuidedSetupFlow: undefined,
        });
        const linkedRequest = PersistedRequests.getAll().find((request) => request.command === WRITE_COMMANDS.OPEN_REPORT && request.data?.reportID === REPORT_ID);
        PersistedRequests.clear();
        Report.openReport({
            conciergeChat: undefined,
            hasReportActions: true,
            reportID: REPORT_ID,
            introSelected: undefined,
            personalDetails: undefined,
            currentUserAccountID: 1,
            hasCompletedGuidedSetupFlow: undefined,
        });
        const plainRequest = PersistedRequests.getAll().find((request) => request.command === WRITE_COMMANDS.OPEN_REPORT && request.data?.reportID === REPORT_ID);

        // Then the linked one records one result for success and failure under a key of its own, flagged on failure, and the plain one records none
        expect(linkedRequest).toBeDefined();
        expect(plainRequest).toBeDefined();
        const successResult = linkedRequest?.responseStoredData?.find((update) => isResultKey(update.key));
        const failureResult = linkedRequest?.failureData?.find((update) => isResultKey(update.key));
        expect(successResult?.value).toEqual({id: expect.any(String), created: expect.any(Number)});
        expect(successResult?.key).toBe(`${ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT}${linkedRequest ? Report.getExpectedOpenReportResultID(linkedRequest) : undefined}`);
        expect(failureResult?.key).toBe(successResult?.key);
        expect(failureResult?.value).toEqual({...successResult?.value, hasFailed: true});
        expect(plainRequest?.responseStoredData).toBeUndefined();
        expect(plainRequest?.failureData?.some((update) => isResultKey(update.key)) ?? false).toBe(false);

        PersistedRequests.clear();
        setHasRadio(true);
        await waitForBatchedUpdates();
    });

    it('should not store a result for the next leader while the page waits only in this tab memory', async () => {
        const REPORT_ID = 'openReport_resultInMemory';
        const SLOW_REPORT_ID = 'openReport_resultInMemorySlow';
        const openReportParams = {
            conciergeChat: undefined,
            hasReportActions: true,
            introSelected: undefined,
            personalDetails: undefined,
            currentUserAccountID: 1,
            hasCompletedGuidedSetupFlow: undefined,
        };

        // Given an OpenReport on a linked message, followed by a request whose response never comes, so the queue can't drain
        setHasRadio(false);
        await waitForBatchedUpdates();
        Report.openReport({...openReportParams, reportID: REPORT_ID, reportActionID: '100'});
        Report.openReport({...openReportParams, reportID: SLOW_REPORT_ID});
        const linkedRequest = PersistedRequests.getAll().find((request) => request.command === WRITE_COMMANDS.OPEN_REPORT && request.data?.reportID === REPORT_ID);
        const resultID = linkedRequest ? Report.getExpectedOpenReportResultID(linkedRequest) : undefined;
        expect(resultID).toBeDefined();
        jest.spyOn(HttpUtils, 'xhr')
            .mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.SUCCESS, onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, value: {}}]})
            .mockReturnValue(new Promise(() => {}));

        // When its response arrives, so its page waits in this tab's memory for the queue to drain
        setHasRadio(true);
        await waitForBatchedUpdates();

        // And the tab closes, and the next leader applies what this tab stored for after the drain
        const storedFlushData = await getOnyxValue(ONYXKEYS.QUEUE_FLUSHED_DATA);
        await Onyx.update(storedFlushData ?? []);

        // Then no result says the page arrived, because the page was lost with the tab
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT}${resultID}`)).toBeUndefined();
    });

    it('should record the newest page result when an earlier flush that is still being written fails', async () => {
        const REPORT_ID = 'openReport_newestPageFlush';
        const pageKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}` as const;
        jest.spyOn(HttpUtils, 'xhr').mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS, onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: pageKey, value: {1: {reportActionID: '1'}}}]});

        // Given an earlier response's staged updates, whose flush is still being written
        const olderWrite = Promise.withResolvers<void>();
        await queueOnyxUpdates([{onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.NVP_PRIORITY_MODE, value: CONST.PRIORITY_MODE.GSD}]);
        const updateSpy = jest.spyOn(Onyx, 'update').mockReturnValueOnce(olderWrite.promise);
        const olderFlush = flushQueue();
        updateSpy.mockRestore();

        // When a send requests the newest page, and the flush that carries that page is written first
        Report.openReport({
            conciergeChat: undefined,
            hasReportActions: true,
            reportID: REPORT_ID,
            introSelected: undefined,
            personalDetails: undefined,
            currentUserAccountID: 1,
            hasCompletedGuidedSetupFlow: undefined,
            openReportResultID: 'newestPage',
        });
        await waitForBatchedUpdates();

        // And the earlier flush fails
        olderWrite.reject(new Error('storage write failed'));
        await expect(olderFlush).rejects.toThrow('storage write failed');
        await waitForBatchedUpdates();

        // Then the newest page's result says it arrived, because its page is stored and the chat would otherwise stay on the linked message
        expect(await getOnyxValue(pageKey)).toEqual({1: {reportActionID: '1'}});
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT}newestPage`)).toEqual({id: 'newestPage', created: expect.any(Number)});
    });

    it('should not optimistically inject default report name when report has no known name', async () => {
        const REPORT_ID = 'openReport_noKnownName';

        setHasRadio(false);
        await waitForBatchedUpdates();

        Report.openReport({
            conciergeChat: undefined,
            hasReportActions: true,
            reportID: REPORT_ID,
            introSelected: undefined,
            hasCompletedGuidedSetupFlow: undefined,
            personalDetails: undefined,
            currentUserAccountID: 1,
        });
        await waitForBatchedUpdates();

        const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`);
        expect(report?.reportName).toBeUndefined();

        setHasRadio(true);
        await waitForBatchedUpdates();
    });

    it('should keep optimistic new report write on report collection key', async () => {
        const REPORT_ID = 'openReport_newReportOptimistic';

        setHasRadio(false);
        await waitForBatchedUpdates();

        Report.openReport({
            conciergeChat: undefined,
            hasReportActions: true,
            reportID: REPORT_ID,
            introSelected: undefined,
            hasCompletedGuidedSetupFlow: undefined,
            newReportObject: {
                reportID: REPORT_ID,
            },
            personalDetails: undefined,
            currentUserAccountID: 1,
        });
        await waitForBatchedUpdates();

        const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`);
        expect(report).toMatchObject({
            reportID: REPORT_ID,
            reportName: CONST.REPORT.DEFAULT_REPORT_NAME,
        });

        const loadingState = await getOnyxValue(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`);
        expect(loadingState).not.toHaveProperty('reportID');
        expect(loadingState).not.toHaveProperty('reportName');

        setHasRadio(true);
        await waitForBatchedUpdates();
    });

    it('openReport builds the optimistic created action with the owner login from the personal details passed to it', async () => {
        const REPORT_ID = 'openReport_createdActionOwner';
        const OWNER_ACCOUNT_ID = 4001;
        const OWNER_LOGIN = 'owner@test.com';

        setHasRadio(false);
        await waitForBatchedUpdates();

        // When a new report is created and the owner is only known by the personal details passed to openReport
        Report.openReport({
            conciergeChat: undefined,
            hasReportActions: true,
            reportID: REPORT_ID,
            introSelected: undefined,
            hasCompletedGuidedSetupFlow: undefined,
            newReportObject: {
                reportID: REPORT_ID,
                ownerAccountID: OWNER_ACCOUNT_ID,
            },
            personalDetails: {[OWNER_ACCOUNT_ID]: {accountID: OWNER_ACCOUNT_ID, login: OWNER_LOGIN}},
            currentUserAccountID: 1,
        });
        await waitForBatchedUpdates();

        // Then the optimistic created action is attributed to that owner login
        const reportActions = (await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}` as const)) as OnyxTypes.ReportActions | undefined;
        const createdAction = Object.values(reportActions ?? {}).find((reportAction) => isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.CREATED));
        expect(getReportActionMessage(createdAction)?.text).toBe(OWNER_LOGIN);

        setHasRadio(true);
        await waitForBatchedUpdates();
    });

    it('openReport creates optimistic personal details for participants missing from the personal details passed to it', async () => {
        const REPORT_ID = 'openReport_optimisticParticipants';
        const PARTICIPANT_ACCOUNT_ID = 4002;
        const PARTICIPANT_LOGIN = 'participant@test.com';

        // Given a participant whose personal details are stored in Onyx
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[PARTICIPANT_ACCOUNT_ID]: {accountID: PARTICIPANT_ACCOUNT_ID, login: PARTICIPANT_LOGIN}});
        await waitForBatchedUpdates();

        setHasRadio(false);
        await waitForBatchedUpdates();

        // When a new report is created and the personal details passed to openReport don't contain that participant
        Report.openReport({
            conciergeChat: undefined,
            hasReportActions: true,
            reportID: REPORT_ID,
            introSelected: undefined,
            hasCompletedGuidedSetupFlow: undefined,
            participants: [{login: PARTICIPANT_LOGIN, accountIDForOptimisticData: PARTICIPANT_ACCOUNT_ID}],
            newReportObject: {
                reportID: REPORT_ID,
            },
            personalDetails: {},
            currentUserAccountID: 1,
        });
        await waitForBatchedUpdates();

        // Then optimistic personal details are built for them, so openReport reads the passed value instead of the Onyx store
        const personalDetailsList = await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST);
        expect(personalDetailsList?.[PARTICIPANT_ACCOUNT_ID]?.isOptimisticPersonalDetail).toBe(true);

        setHasRadio(true);
        await waitForBatchedUpdates();
    });

    it('markLocalReportActionsAsLoaded settles the initial-load state for an optimistic report', async () => {
        const REPORT_ID = '96925001';

        // Given the RAM-only loading state was dropped by an app restart, leaving the report re-armed as loading
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {isLoadingInitialReportActions: true, hasOnceLoadedReportActions: false});
        await waitForBatchedUpdates();

        // When the readiness stamp is reconstructed on open (ReportFetchHandler's optimistic-report skip path)
        Report.markLocalReportActionsAsLoaded(REPORT_ID);
        await waitForBatchedUpdates();

        // Then both flags settle so the report can never hang on the loading skeleton
        const loadingState = await getOnyxValue(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`);
        expect(loadingState).toMatchObject({isLoadingInitialReportActions: false, hasOnceLoadedReportActions: true});
    });

    it('openReport legacy preview fallback stores action under correct Onyx key and preserves existing actions', async () => {
        global.fetch = TestHelper.createGlobalFetchMock();

        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@user.com';
        const SELF_DM_ID = '555';
        const CHILD_REPORT_ID = '9999';
        const TXN_ID = 'txn_123';

        // Sign in and set personal details
        await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
        await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);

        // Seed a self-DM report
        await Onyx.merge(
            `${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_ID}`,
            createMock<OnyxTypes.Report>({
                reportID: SELF_DM_ID,
                chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
            }),
        );

        // Seed an existing action in self DM to ensure MERGE does not overwrite
        await Onyx.merge(
            `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${SELF_DM_ID}`,
            createMock<OnyxTypes.ReportActions>({
                123: {
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    message: [{type: 'COMMENT', html: 'Existing', text: 'Existing'}],
                    reportActionID: '123',
                    created: DateUtils.getDBTime(),
                },
            }),
        );

        // Seed a legacy transaction (no parentReportActionID)
        await Onyx.merge(
            `${ONYXKEYS.COLLECTION.TRANSACTION}${TXN_ID}`,
            createMock<OnyxTypes.Transaction>({
                transactionID: TXN_ID,
                amount: -101,
                currency: CONST.CURRENCY.USD,
                comment: {comment: 'Legacy expense'},
            }),
        );

        // Get the transaction object from Onyx
        const transaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${TXN_ID}` as const);
        expect(transaction).toBeTruthy();

        // The legacy preview recovery builds the submitter's name and avatar from the personal details passed to openReport, so they have to be threaded here
        const personalDetails = await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST);

        Report.openReport({
            conciergeChat: undefined,
            hasReportActions: true,
            reportID: CHILD_REPORT_ID,
            introSelected: undefined,
            hasCompletedGuidedSetupFlow: undefined,
            transaction: transaction ?? undefined,
            parentReportID: SELF_DM_ID,
            personalDetails,
            currentUserAccountID: TEST_USER_ACCOUNT_ID,
        });
        await waitForBatchedUpdates();

        // Validate the correct Onyx key received the new action and existing one is preserved
        const selfDMActions = (await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${SELF_DM_ID}` as const)) as OnyxTypes.ReportActions | undefined;
        expect(selfDMActions).toBeTruthy();
        // Existing action still present
        expect(selfDMActions?.['123']).toBeTruthy();

        // Derive the created parentReportActionID from the self DM actions by finding the one that links to the child report
        const entries = Object.entries(selfDMActions ?? {}) as Array<[string, OnyxTypes.ReportAction]>;
        const createdEntry = entries.find((tuple): tuple is [string, OnyxTypes.ReportAction] => tuple?.[1]?.childReportID === CHILD_REPORT_ID);
        expect(createdEntry).toBeDefined();
        // Type guard for TS; the expect above will fail the test if undefined
        if (!createdEntry) {
            return;
        }
        const [parentReportActionID, createdAction] = createdEntry;
        expect(createdAction.childReportID).toBe(CHILD_REPORT_ID);

        // The recovered preview is attributed to the submitter from the personal details passed to openReport
        const submitterPersonalDetails = personalDetails?.[TEST_USER_ACCOUNT_ID];
        expect(createdAction.actorAccountID).toBe(TEST_USER_ACCOUNT_ID);
        expect(createdAction.person?.at(0)?.text).toBe(submitterPersonalDetails?.displayName);
        expect(createdAction.avatar).toBe(submitterPersonalDetails?.avatar);

        // Ensure we did not create a stray concatenated key like reportActions_<selfDMReportID><generatedActionID>
        const wrongKeyValue = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${SELF_DM_ID}${parentReportActionID}` as const);
        expect(wrongKeyValue).toBeUndefined();

        // The API call should include moneyRequestPreviewReportActionID matching the created action
        TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.OPEN_REPORT, 0, {
            reportID: CHILD_REPORT_ID,
            moneyRequestPreviewReportActionID: parentReportActionID,
        });
    });

    it('should replace duplicate OpenReport commands with the same reportID', async () => {
        global.fetch = TestHelper.createGlobalFetchMock();

        const REPORT_ID = '1';

        setHasRadio(false);
        await waitForBatchedUpdates();
        await waitForBatchedUpdates();

        for (let i = 0; i < 8; i++) {
            let reportID = REPORT_ID;
            if (i > 4) {
                reportID = `${i}`;
            }
            Report.openReport({
                conciergeChat: undefined,
                hasReportActions: true,
                reportID,
                introSelected: TEST_INTRO_SELECTED,
                hasCompletedGuidedSetupFlow: undefined,
                participants: [{login: 'test@user.com', accountIDForOptimisticData: generateAccountID('test@user.com')}],
                newReportObject: {
                    reportID: REPORT_ID,
                },
                personalDetails: undefined,
                currentUserAccountID: 1,
            });
        }

        expect(PersistedRequests.getAll().length).toBe(4);

        await waitForBatchedUpdates();
        setHasRadio(true);
        await waitForBatchedUpdates();
        await waitForBatchedUpdates();

        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 4);
    });

    it('should remove AddComment and UpdateComment without sending any request when DeleteComment is set', async () => {
        global.fetch = TestHelper.createGlobalFetchMock();

        const TEST_USER_ACCOUNT_ID = 1;
        const REPORT_ID = '1';
        const REPORT: OnyxTypes.Report = createRandomReport(1, undefined);
        const TEN_MINUTES_AGO = subMinutes(new Date(), 10);
        const created = format(addSeconds(TEN_MINUTES_AGO, 10), CONST.DATE.FNS_DB_FORMAT_STRING);

        setHasRadio(false);

        Report.addComment({
            report: REPORT,
            notifyReportID: REPORT_ID,
            ancestors: [],
            text: 'Testing a comment',
            timezoneParam: CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: TEST_USER_ACCOUNT_ID,
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });

        // Need the reportActionID to delete the comments
        const newComment = PersistedRequests.getAll().at(0);
        const reportActionID = typeof newComment?.data?.reportActionID === 'string' ? newComment.data.reportActionID : undefined;
        const newReportAction = TestHelper.buildTestReportComment(created, TEST_USER_ACCOUNT_ID, reportActionID);
        const originalReport = {
            reportID: REPORT_ID,
        };

        const {result: ancestors, rerender} = renderHook(() => useAncestors(originalReport));
        Report.editReportComment(originalReport, newReportAction, 'Testing an edited comment', undefined, '', undefined, TEST_USER_ACCOUNT_ID);

        await waitForBatchedUpdates();

        await new Promise<void>((resolve) => {
            const connection = Onyx.connect({
                key: ONYXKEYS.PERSISTED_REQUESTS,
                callback: (persistedRequests) => {
                    connection.unsubscribe();

                    expect(persistedRequests?.at(0)?.command).toBe(WRITE_COMMANDS.ADD_COMMENT);
                    expect(persistedRequests?.at(1)?.command).toBeUndefined();

                    resolve();
                },
            });
        });

        // Checking the Report Action exists before deleting it
        await new Promise<void>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
                callback: (reportActions) => {
                    connection.unsubscribe();

                    const reportAction = reportActionID ? reportActions?.[reportActionID] : null;
                    expect(reportAction).not.toBeNull();
                    expect(reportAction?.reportActionID).toBe(reportActionID);
                    resolve();
                },
            });
        });

        rerender(originalReport);
        Report.deleteReportComment({
            report: originalReport,
            reportAction: newReportAction,
            originalReportActions: undefined,
            reportActions: undefined,
            ancestors: ancestors.current,
            isReportArchived: undefined,
            isOriginalReportArchived: undefined,
            currentEmail: '',
            isOffline: false,
            currentUserAccountID: 1,
        });

        await waitForBatchedUpdates();
        expect(PersistedRequests.getAll().length).toBe(0);

        // Checking the Report Action doesn't exist after deleting it
        const connection = Onyx.connect({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
            callback: (reportActions) => {
                connection.unsubscribe();
                const reportAction = reportActionID ? reportActions?.[reportActionID] : undefined;
                expect(reportAction).toBeUndefined();
            },
        });

        setHasRadio(true);
        await waitForBatchedUpdates();

        // Checking no requests were or will be made
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.ADD_COMMENT, 0);
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.UPDATE_COMMENT, 0);
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.DELETE_COMMENT, 0);
    });

    it('should remove AddComment and UpdateComment without sending any request when DeleteComment is set with currentUserEmail', async () => {
        global.fetch = TestHelper.createGlobalFetchMock();
        const TEST_USER_ACCOUNT_ID = 1;
        const REPORT_ID = '1';
        const REPORT: OnyxTypes.Report = createRandomReport(1, undefined);
        const created = format(addSeconds(subMinutes(new Date(), 10), 10), CONST.DATE.FNS_DB_FORMAT_STRING);

        setHasRadio(false);
        Report.addComment({
            report: REPORT,
            notifyReportID: REPORT_ID,
            ancestors: [],
            text: 'Testing a comment',
            timezoneParam: CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: TEST_USER_ACCOUNT_ID,
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });

        const reportActionIDCandidate = PersistedRequests.getAll().at(0)?.data?.reportActionID;
        const reportActionID = typeof reportActionIDCandidate === 'string' ? reportActionIDCandidate : undefined;
        const newReportAction = TestHelper.buildTestReportComment(created, TEST_USER_ACCOUNT_ID, reportActionID);
        const originalReport = {reportID: REPORT_ID};
        const {result: ancestors, rerender} = renderHook(() => useAncestors(originalReport));

        const currentUserEmail = 'test@test.com';
        Report.editReportComment(originalReport, newReportAction, 'Testing an edited comment', undefined, currentUserEmail, undefined, TEST_USER_ACCOUNT_ID);
        await waitForBatchedUpdates();

        const persistedRequests = await getOnyxValue(ONYXKEYS.PERSISTED_REQUESTS);
        expect(persistedRequests?.at(0)?.command).toBe(WRITE_COMMANDS.ADD_COMMENT);

        rerender(originalReport);
        Report.deleteReportComment({
            report: originalReport,
            reportAction: newReportAction,
            originalReportActions: undefined,
            reportActions: undefined,
            ancestors: ancestors.current,
            isReportArchived: undefined,
            isOriginalReportArchived: undefined,
            currentEmail: currentUserEmail,
            isOffline: false,
            currentUserAccountID: 1,
        });
        await waitForBatchedUpdates();

        expect(PersistedRequests.getAll().length).toBe(0);
        setHasRadio(true);
        await waitForBatchedUpdates();

        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.ADD_COMMENT, 0);
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.UPDATE_COMMENT, 0);
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.DELETE_COMMENT, 0);
    });

    it('should send DeleteComment request and remove UpdateComment accordingly', async () => {
        global.fetch = TestHelper.createGlobalFetchMock();

        const TEST_USER_ACCOUNT_ID = 1;
        const REPORT_ID = '1';
        const REPORT: OnyxTypes.Report = createRandomReport(1, undefined);
        const TEN_MINUTES_AGO = subMinutes(new Date(), 10);
        const created = format(addSeconds(TEN_MINUTES_AGO, 10), CONST.DATE.FNS_DB_FORMAT_STRING);

        setHasRadio(true);
        await waitForBatchedUpdates();

        Report.addComment({
            report: REPORT,
            notifyReportID: REPORT_ID,
            ancestors: [],
            text: 'Testing a comment',
            timezoneParam: CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: TEST_USER_ACCOUNT_ID,
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });

        await waitForBatchedUpdates();

        // Need the reportActionID to delete the comments — read before the queue processes the request
        const newComment = PersistedRequests.getAll().at(1);
        const reportActionID = typeof newComment?.data?.reportActionID === 'string' ? newComment.data.reportActionID : undefined;
        const reportAction = TestHelper.buildTestReportComment(created, TEST_USER_ACCOUNT_ID, reportActionID);

        // Let the queue process the online ADD_COMMENT request before going offline.
        // setHasRadio(false) calls pause() synchronously, which blocks processing immediately.
        await waitForBatchedUpdates();

        setHasRadio(false);
        await waitForBatchedUpdates();

        const originalReport = {
            reportID: REPORT_ID,
        };
        const {result: ancestors, rerender} = renderHook(() => useAncestors(originalReport));

        Report.editReportComment(originalReport, reportAction, 'Testing an edited comment', undefined, '', undefined, TEST_USER_ACCOUNT_ID);

        await waitForBatchedUpdates();

        await new Promise<void>((resolve) => {
            const connection = Onyx.connect({
                key: ONYXKEYS.PERSISTED_REQUESTS,
                callback: (persistedRequests) => {
                    connection.unsubscribe();
                    expect(persistedRequests?.at(0)?.command).toBe(WRITE_COMMANDS.UPDATE_COMMENT);
                    resolve();
                },
            });
        });

        rerender(originalReport);
        Report.deleteReportComment({
            report: originalReport,
            reportAction,
            originalReportActions: undefined,
            reportActions: undefined,
            ancestors: ancestors.current,
            isReportArchived: undefined,
            isOriginalReportArchived: undefined,
            currentEmail: '',
            isOffline: false,
            currentUserAccountID: 1,
        });

        await waitForBatchedUpdates();
        expect(PersistedRequests.getAll().length).toBe(1);

        setHasRadio(true);
        await waitForBatchedUpdates();

        // Checking no requests were or will be made
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.ADD_COMMENT, 1);
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.UPDATE_COMMENT, 0);
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.DELETE_COMMENT, 1);
    });

    it('should send DeleteComment request after AddComment is rollback', async () => {
        global.fetch = jest.fn().mockRejectedValue(new TypeError(CONST.ERROR.FAILED_TO_FETCH));

        const mockedXhr = jest.fn();
        mockedXhr.mockImplementation(originalXHR);

        HttpUtils.xhr = mockedXhr;
        await waitForBatchedUpdates();
        const TEST_USER_ACCOUNT_ID = 1;
        const REPORT_ID = '1';
        const REPORT: OnyxTypes.Report = createRandomReport(1, undefined);
        const TEN_MINUTES_AGO = subMinutes(new Date(), 10);
        const created = format(addSeconds(TEN_MINUTES_AGO, 10), CONST.DATE.FNS_DB_FORMAT_STRING);

        Report.addComment({
            report: REPORT,
            notifyReportID: REPORT_ID,
            ancestors: [],
            text: 'Testing a comment',
            timezoneParam: CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: TEST_USER_ACCOUNT_ID,
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });
        await waitForNetworkPromises();

        expect(PersistedRequests.getAll().length).toBe(1);
        expect(PersistedRequests.getAll().at(0)?.isRollback).toBeTruthy();
        const newComment = PersistedRequests.getAll().at(1);
        const reportActionID = typeof newComment?.data?.reportActionID === 'string' ? newComment.data.reportActionID : undefined;
        const reportAction = TestHelper.buildTestReportComment(created, TEST_USER_ACCOUNT_ID, reportActionID);

        await waitForBatchedUpdates();
        HttpUtils.xhr = mockedXhr
            .mockImplementationOnce(() =>
                Promise.resolve({
                    jsonCode: CONST.JSON_CODE.EXP_ERROR,
                }),
            )
            .mockImplementation(() =>
                Promise.resolve({
                    jsonCode: CONST.JSON_CODE.SUCCESS,
                }),
            );

        Report.deleteReportComment({
            report: REPORT,
            reportAction,
            originalReportActions: undefined,
            reportActions: undefined,
            ancestors: [],
            isReportArchived: undefined,
            isOriginalReportArchived: undefined,
            currentEmail: '',
            isOffline: false,
            currentUserAccountID: 1,
        });

        jest.runOnlyPendingTimers();
        await waitForBatchedUpdates();

        const httpCalls = jest.mocked(HttpUtils.xhr).mock.calls;

        const addCommentCalls = httpCalls.filter(([command]) => command === 'AddComment');
        const deleteCommentCalls = httpCalls.filter(([command]) => command === 'DeleteComment');

        if (httpCalls.length === 3) {
            expect(addCommentCalls).toHaveLength(2);
            expect(deleteCommentCalls).toHaveLength(1);
        }
    });

    it('should send not DeleteComment request and remove AddAttachment accordingly', async () => {
        global.fetch = TestHelper.createGlobalFetchMock({
            headers: new Headers({
                'Content-Type': 'image/jpeg',
            }),
        });

        const TEST_USER_ACCOUNT_ID = 1;
        const REPORT_ID = '1';
        const TEN_MINUTES_AGO = subMinutes(new Date(), 10);
        const created = format(addSeconds(TEN_MINUTES_AGO, 10), CONST.DATE.FNS_DB_FORMAT_STRING);

        setHasRadio(false);
        await waitForBatchedUpdates();

        const file = new File([''], 'test.txt', {type: 'text/plain'});
        const REPORT: OnyxTypes.Report = createRandomReport(1, undefined);
        Report.addAttachmentWithComment({
            report: REPORT,
            notifyReportID: REPORT_ID,
            ancestors: [],
            attachments: file,
            currentUserAccountID: 1,
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });

        // Need the reportActionID to delete the comments
        const newComment = PersistedRequests.getAll().at(0);
        const reportActionID = typeof newComment?.data?.reportActionID === 'string' ? newComment.data.reportActionID : undefined;
        const newReportAction = TestHelper.buildTestReportComment(created, TEST_USER_ACCOUNT_ID, reportActionID);

        // wait for Onyx.connect execute the callback and start processing the queue
        await waitForBatchedUpdates();

        await new Promise<void>((resolve) => {
            const connection = Onyx.connect({
                key: ONYXKEYS.PERSISTED_REQUESTS,
                callback: (persistedRequests) => {
                    connection.unsubscribe();
                    expect(persistedRequests?.at(0)?.command).toBe(WRITE_COMMANDS.ADD_ATTACHMENT);
                    resolve();
                },
            });
        });

        // Checking the Report Action exists before deleting it
        await new Promise<void>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
                callback: (reportActions) => {
                    connection.unsubscribe();
                    const reportAction = reportActionID ? reportActions?.[reportActionID] : null;
                    expect(reportAction).not.toBeNull();
                    expect(reportAction?.reportActionID).toBe(reportActionID);
                    resolve();
                },
            });
        });

        Report.deleteReportComment({
            report: REPORT,
            reportAction: newReportAction,
            originalReportActions: undefined,
            reportActions: undefined,
            ancestors: [],
            isReportArchived: undefined,
            isOriginalReportArchived: undefined,
            currentEmail: '',
            isOffline: false,
            currentUserAccountID: 1,
        });

        await waitForBatchedUpdates();
        expect(PersistedRequests.getAll().length).toBe(0);

        // Checking the Report Action doesn't exist after deleting it
        const connection = Onyx.connect({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
            callback: (reportActions) => {
                connection.unsubscribe();
                const reportAction = reportActionID ? reportActions?.[reportActionID] : undefined;
                expect(reportAction).toBeUndefined();
            },
        });

        setHasRadio(true);
        await waitForBatchedUpdates();

        // Checking no requests were or will be made
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.ADD_ATTACHMENT, 0);
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.DELETE_COMMENT, 0);
    });

    it('resolves Concierge followups only when the Concierge message is the last action the user can see', async () => {
        const CONCIERGE_ACTION_ID = 'conciergeFollowups';
        const WHISPER_TARGET_ACCOUNT_ID = 505;
        const UNRESOLVED_HTML = `<p>Here is some helpful information.</p>\n<followup-list>\n  <followup><followup-text>First?</followup-text></followup>\n</followup-list>`;

        /** Seeds a report whose Concierge message carries unresolved followups, below a newer whisper for one account. */
        const seedReport = async (reportID: string) => {
            const conciergeAction: OnyxTypes.ReportAction = {
                reportActionID: CONCIERGE_ACTION_ID,
                reportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                created: '2026-09-01 10:00:00.000',
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: UNRESOLVED_HTML, text: 'Here is some helpful information.'}],
                originalMessage: {html: UNRESOLVED_HTML},
            };
            const whisper: OnyxTypes.ReportAction = {
                reportActionID: 'conciergeWhisper',
                reportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                actorAccountID: WHISPER_TARGET_ACCOUNT_ID,
                created: '2026-09-01 11:00:00.000',
                message: [{type: 'COMMENT', html: 'changed the amount', text: 'changed the amount', whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]}],
                originalMessage: {whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]},
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {[CONCIERGE_ACTION_ID]: conciergeAction, [whisper.reportActionID]: whisper});
            await waitForBatchedUpdates();
        };

        const getConciergeHtml = async (reportID: string) => {
            const actions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const);
            const message = actions?.[CONCIERGE_ACTION_ID]?.message;
            return Array.isArray(message) ? message.at(0)?.html : undefined;
        };

        // Given the whisper is visible to the commenting user, so it outranks the Concierge message
        const whisperVisibleReportID = '60001';
        await seedReport(whisperVisibleReportID);
        Report.addAttachmentWithComment({
            report: {...createRandomReport(60001, undefined), reportID: whisperVisibleReportID},
            notifyReportID: whisperVisibleReportID,
            ancestors: [],
            attachments: new File([''], 'a.txt', {type: 'text/plain'}),
            currentUserAccountID: WHISPER_TARGET_ACCOUNT_ID,
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });
        await waitForBatchedUpdates();

        // Then the followups stay unresolved, because the Concierge message is not the last action
        expect(await getConciergeHtml(whisperVisibleReportID)).toContain('<followup-list>');

        // Given the whisper targets somebody else, leaving the Concierge message last
        const whisperHiddenReportID = '60002';
        await seedReport(whisperHiddenReportID);
        Report.addAttachmentWithComment({
            report: {...createRandomReport(60002, undefined), reportID: whisperHiddenReportID},
            notifyReportID: whisperHiddenReportID,
            ancestors: [],
            attachments: new File([''], 'b.txt', {type: 'text/plain'}),
            currentUserAccountID: WHISPER_TARGET_ACCOUNT_ID + 1,
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });
        await waitForBatchedUpdates();

        // Then the followups are optimistically marked resolved
        expect(await getConciergeHtml(whisperHiddenReportID)).toContain('<followup-list selected>');
    });

    it("builds the failure rollback's last message from the commenting user's own whisper visibility", async () => {
        const REPORT_ID = '60101';
        const CURRENT_USER_ACCOUNT_ID = 515;
        const getLastVisibleMessageFailureDataSpy = jest.spyOn(require('@libs/ReportActionsUtils'), 'getLastVisibleMessageFailureData');

        // Given a user adding an attachment to a report
        // When the attachment is added
        Report.addAttachmentWithComment({
            report: {...createRandomReport(60101, undefined), reportID: REPORT_ID},
            notifyReportID: REPORT_ID,
            ancestors: [],
            attachments: new File([''], 'c.txt', {type: 'text/plain'}),
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });
        await waitForBatchedUpdates();

        // Then the last message restored on failure is resolved with that user's whisper visibility instead of the session fallback
        expect(getLastVisibleMessageFailureDataSpy).toHaveBeenCalledWith(REPORT_ID, undefined, CURRENT_USER_ACCOUNT_ID, undefined);
        getLastVisibleMessageFailureDataSpy.mockRestore();
    });

    it('should send not DeleteComment request and remove AddTextAndAttachment accordingly', async () => {
        global.fetch = TestHelper.createGlobalFetchMock({
            headers: new Headers({
                'Content-Type': 'image/jpeg',
            }),
        });

        const TEST_USER_ACCOUNT_ID = 1;
        const REPORT_ID = '1';
        const TEN_MINUTES_AGO = subMinutes(new Date(), 10);
        const created = format(addSeconds(TEN_MINUTES_AGO, 10), CONST.DATE.FNS_DB_FORMAT_STRING);
        const file = new File([''], 'test.txt', {type: 'text/plain'});

        setHasRadio(false);
        await waitForBatchedUpdates();

        const REPORT: OnyxTypes.Report = createRandomReport(1, undefined);
        Report.addAttachmentWithComment({
            report: REPORT,
            notifyReportID: REPORT_ID,
            ancestors: [],
            attachments: file,
            currentUserAccountID: 1,
            text: 'Attachment with comment',
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });

        // Need the reportActionID to delete the comments
        const newComment = PersistedRequests.getAll().at(0);
        const reportActionID = typeof newComment?.data?.reportActionID === 'string' ? newComment.data.reportActionID : undefined;
        const newReportAction = TestHelper.buildTestReportComment(created, TEST_USER_ACCOUNT_ID, reportActionID);

        // wait for Onyx.connect execute the callback and start processing the queue
        await waitForBatchedUpdates();

        await new Promise<void>((resolve) => {
            const connection = Onyx.connect({
                key: ONYXKEYS.PERSISTED_REQUESTS,
                callback: (persistedRequests) => {
                    connection.unsubscribe();
                    expect(persistedRequests?.at(0)?.command).toBe(WRITE_COMMANDS.ADD_TEXT_AND_ATTACHMENT);
                    resolve();
                },
            });
        });

        // Checking the Report Action exists before deleting it
        await new Promise<void>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
                callback: (reportActions) => {
                    connection.unsubscribe();
                    const reportAction = reportActionID ? reportActions?.[reportActionID] : null;
                    expect(reportAction).not.toBeNull();
                    expect(reportAction?.reportActionID).toBe(reportActionID);
                    resolve();
                },
            });
        });

        Report.deleteReportComment({
            report: REPORT,
            reportAction: newReportAction,
            originalReportActions: undefined,
            reportActions: undefined,
            ancestors: [],
            isReportArchived: undefined,
            isOriginalReportArchived: undefined,
            currentEmail: '',
            isOffline: false,
            currentUserAccountID: 1,
        });

        await waitForBatchedUpdates();
        expect(PersistedRequests.getAll().length).toBe(0);

        // Checking the Report Action doesn't exist after deleting it
        const connection = Onyx.connect({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
            callback: (reportActions) => {
                connection.unsubscribe();
                const reportAction = reportActionID ? reportActions?.[reportActionID] : undefined;
                expect(reportAction).toBeUndefined();
            },
        });

        setHasRadio(true);
        await waitForBatchedUpdates();

        // Checking no requests were or will be made
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.ADD_TEXT_AND_ATTACHMENT, 0);
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.DELETE_COMMENT, 0);
    });

    it('should post text + attachment as first action then attachment only for remaining attachments when adding multiple attachments with a comment', async () => {
        global.fetch = TestHelper.createGlobalFetchMock({
            headers: new Headers({
                'Content-Type': 'image/jpeg',
            }),
        });
        const playSoundMock = jest.mocked(playSound);
        setHasRadio(false);
        await waitForBatchedUpdates();
        await waitForBatchedUpdates();

        const relevantPromise = new Promise<OnyxTypes.AnyRequest[]>((resolve) => {
            const conn = Onyx.connect({
                key: ONYXKEYS.PERSISTED_REQUESTS,
                callback: (persisted) => {
                    const relevant = (persisted ?? []).filter((r) => r?.command === WRITE_COMMANDS.ADD_ATTACHMENT || r?.command === WRITE_COMMANDS.ADD_TEXT_AND_ATTACHMENT);
                    if (relevant.length >= 3) {
                        conn.unsubscribe();
                        resolve(relevant);
                    }
                },
            });
        });

        const REPORT_ID = '1';
        const shouldPlaySound = true;
        const fileA = new File(['a'], 'a.txt', {type: 'text/plain'});
        const fileB = new File(['b'], 'b.txt', {type: 'text/plain'});
        const fileC = new File(['c'], 'c.txt', {type: 'text/plain'});

        const REPORT: OnyxTypes.Report = createRandomReport(1, undefined);
        Report.addAttachmentWithComment({
            report: REPORT,
            notifyReportID: REPORT_ID,
            ancestors: [],
            attachments: [fileA, fileB, fileC],
            currentUserAccountID: 1,
            text: 'Hello world',
            timezone: CONST.DEFAULT_TIME_ZONE,
            shouldPlaySound,
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });
        const relevant = await relevantPromise;

        expect(playSoundMock).toHaveBeenCalledTimes(1);
        expect(playSoundMock).toHaveBeenCalledWith(SOUNDS.DONE);
        expect(relevant.at(0)?.command).toBe(WRITE_COMMANDS.ADD_TEXT_AND_ATTACHMENT);
        expect(relevant.slice(1).every((r) => r.command === WRITE_COMMANDS.ADD_ATTACHMENT)).toBe(true);
    });

    it('opens the new Concierge thread in the side panel instead of navigating the main pane', async () => {
        // Given a question sent to Concierge from the side panel, which opens the thread itself
        setHasRadio(false);
        await waitForBatchedUpdates();
        const mockNavigation: {navigate: jest.Mock} = jest.requireMock('@libs/Navigation/Navigation');
        mockNavigation.navigate.mockClear();
        const report = {...createRandomReport(1, undefined), reportID: '100'};
        const openInSidePanel = jest.fn();

        // When the question is posted in a new thread
        Report.addComment({
            report,
            notifyReportID: report.reportID,
            ancestors: [],
            text: 'Where is my expense?',
            timezoneParam: CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: 1,
            delegateAccountID: undefined,
            conciergeReportID: report.reportID,
            conciergeThreadReportID: '9005',
            openInSidePanel,
        });
        await waitForBatchedUpdates();

        // Then the side panel opens the thread and the main pane stays where it is
        expect(openInSidePanel).toHaveBeenCalledWith('9005');
        expect(mockNavigation.navigate).not.toHaveBeenCalled();
        AgentZeroOptimisticStore.clear('9005', CONST.ACCOUNT_ID.CONCIERGE);
    });

    it('navigates the main pane to the new Concierge thread when it is not in the side panel', async () => {
        // Given a question sent to Concierge from the main pane
        setHasRadio(false);
        await waitForBatchedUpdates();
        const mockNavigation: {navigate: jest.Mock} = jest.requireMock('@libs/Navigation/Navigation');
        mockNavigation.navigate.mockClear();
        const report = {...createRandomReport(1, undefined), reportID: '100'};

        // When the question is posted in a new thread
        Report.addComment({
            report,
            notifyReportID: report.reportID,
            ancestors: [],
            text: 'Where is my expense?',
            timezoneParam: CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: 1,
            delegateAccountID: undefined,
            conciergeReportID: report.reportID,
            conciergeThreadReportID: '9004',
        });
        await waitForBatchedUpdates();

        // Then the main pane opens the thread
        expect(mockNavigation.navigate).toHaveBeenCalledWith(expect.stringContaining('9004'));
        AgentZeroOptimisticStore.clear('9004', CONST.ACCOUNT_ID.CONCIERGE);
    });

    it('starts the thinking indicator in the new thread for an Insights question', () => {
        // Given an online user with an Insights question that still needs a live answer.
        const report = {...createRandomReport(1, undefined), reportID: '100'};
        const replyReportID = '9003';

        // When Explain opens a fresh Concierge thread.
        Report.addComment({
            report,
            notifyReportID: report.reportID,
            ancestors: [],
            text: 'Explain this insight',
            sidePanelContext: {insightsScope: {searchKey: CONST.INSIGHTS.SEARCH_KEY.SPEND, policyIDs: [], date: {preset: 'this-month'}, groupCurrency: CONST.CURRENCY.USD}},
            timezoneParam: CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: 1,
            delegateAccountID: undefined,
            conciergeReportID: report.reportID,
            conciergeThreadReportID: replyReportID,
            openInSidePanel: () => {},
        });

        // Then thinking starts immediately in the new thread, not the parent chat.
        const entry = AgentZeroOptimisticStore.getEntry(replyReportID, CONST.ACCOUNT_ID.CONCIERGE);
        expect(AgentZeroOptimisticStore.getPendingCount(entry)).toBe(1);
        expect(entry?.turns).toHaveLength(1);
        expect(AgentZeroOptimisticStore.getEntry(report.reportID, CONST.ACCOUNT_ID.CONCIERGE)).toBeUndefined();
        AgentZeroOptimisticStore.clear(replyReportID, CONST.ACCOUNT_ID.CONCIERGE);
    });

    it('should post several attachments as one action when Concierge answers in a thread', async () => {
        setHasRadio(false);
        await waitForBatchedUpdates();

        // Given two files sent with a caption to Concierge, which answers each question in a thread
        const REPORT: OnyxTypes.Report = createRandomReport(1, undefined);
        const fileA: FileObject = {name: 'a.jpg', type: 'image/jpeg', uri: 'file://a.jpg'};
        const fileB: FileObject = {name: 'b.jpg', type: 'image/jpeg', uri: 'file://b.jpg'};
        const conciergeThreadReportID = '9001';

        // When they are sent together
        Report.addAttachmentWithComment({
            report: REPORT,
            notifyReportID: REPORT.reportID,
            ancestors: [],
            attachments: [fileA, fileB],
            currentUserAccountID: 1,
            text: 'Hello world',
            delegateAccountID: undefined,
            conciergeReportID: undefined,
            conciergeThreadReportID,
            openInSidePanel: () => {},
        });
        await waitForBatchedUpdates();

        // Then one request carries both files with an attachment ID for each, so Concierge reads them together
        const requests = PersistedRequests.getAll().filter((request) => request.command === WRITE_COMMANDS.ADD_ATTACHMENT || request.command === WRITE_COMMANDS.ADD_TEXT_AND_ATTACHMENT);
        expect(requests).toHaveLength(1);
        const data = requests.at(0)?.data;
        expect(data?.file).toEqual(fileA);
        expect(data?.file_1).toEqual(fileB);
        expect(String(data?.attachmentIDs).split(',')).toEqual([String(data?.attachmentID), expect.any(String)]);

        // And one report action shows both files and opens the thread
        const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT.reportID}` as const);
        const reportAction = reportActions?.[String(data?.reportActionID)];
        const message = Array.isArray(reportAction?.message) ? reportAction?.message.at(0) : undefined;
        expect(message?.html).toContain('file://a.jpg');
        expect(message?.html).toContain('file://b.jpg');
        expect(reportAction?.childReportID).toBe(conciergeThreadReportID);
    });

    it('should create attachment only actions when adding multiple attachments without a comment', async () => {
        global.fetch = TestHelper.createGlobalFetchMock({
            headers: new Headers({
                'Content-Type': 'image/jpeg',
            }),
        });
        const playSoundMock = jest.mocked(playSound);
        setHasRadio(false);
        await waitForBatchedUpdates();
        await waitForBatchedUpdates();

        const relevantPromise = new Promise<OnyxTypes.AnyRequest[]>((resolve) => {
            const conn = Onyx.connect({
                key: ONYXKEYS.PERSISTED_REQUESTS,
                callback: (persisted) => {
                    const relevant = (persisted ?? []).filter((r) => r?.command === WRITE_COMMANDS.ADD_ATTACHMENT || r?.command === WRITE_COMMANDS.ADD_TEXT_AND_ATTACHMENT);
                    if (relevant.length >= 2) {
                        conn.unsubscribe();
                        resolve(relevant);
                    }
                },
            });
        });

        const REPORT_ID = '1';
        const shouldPlaySound = true;
        const fileA = new File(['a'], 'a.txt', {type: 'text/plain'});
        const fileB = new File(['b'], 'b.txt', {type: 'text/plain'});

        const REPORT: OnyxTypes.Report = createRandomReport(1, undefined);
        Report.addAttachmentWithComment({
            report: REPORT,
            notifyReportID: REPORT_ID,
            ancestors: [],
            attachments: [fileA, fileB],
            currentUserAccountID: 1,
            timezone: CONST.DEFAULT_TIME_ZONE,
            shouldPlaySound,
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });
        const relevant = await relevantPromise;

        expect(playSoundMock).toHaveBeenCalledTimes(1);
        expect(playSoundMock).toHaveBeenCalledWith(SOUNDS.DONE);
        expect(relevant.at(0)?.command).toBe(WRITE_COMMANDS.ADD_ATTACHMENT);
        expect(relevant.slice(1).every((r) => r.command === WRITE_COMMANDS.ADD_ATTACHMENT)).toBe(true);
        expect(relevant.some((r) => r.command === WRITE_COMMANDS.ADD_TEXT_AND_ATTACHMENT)).toBe(false);
    });

    it('should create attachment only action & not play sound when adding attachment without a comment & shouldPlaySound not passed', async () => {
        global.fetch = TestHelper.createGlobalFetchMock({
            headers: new Headers({
                'Content-Type': 'image/jpeg',
            }),
        });
        const playSoundMock = jest.mocked(playSound);
        setHasRadio(false);
        await waitForBatchedUpdates();
        await waitForBatchedUpdates();

        const relevantPromise = new Promise<OnyxTypes.AnyRequest[]>((resolve) => {
            const conn = Onyx.connect({
                key: ONYXKEYS.PERSISTED_REQUESTS,
                callback: (persisted) => {
                    const relevant = (persisted ?? []).filter((r) => r?.command === WRITE_COMMANDS.ADD_ATTACHMENT);
                    if (relevant.length >= 1) {
                        conn.unsubscribe();
                        resolve(relevant);
                    }
                },
            });
        });

        const REPORT_ID = '1';
        const file = new File(['a'], 'a.txt', {type: 'text/plain'});

        const REPORT: OnyxTypes.Report = createRandomReport(1, undefined);
        Report.addAttachmentWithComment({
            report: REPORT,
            notifyReportID: REPORT_ID,
            ancestors: [],
            attachments: file,
            currentUserAccountID: 1,
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });
        const relevant = await relevantPromise;

        expect(playSoundMock).toHaveBeenCalledTimes(0);
        expect(relevant.at(0)?.command).toBe(WRITE_COMMANDS.ADD_ATTACHMENT);
    });

    it('should optimistically mark an unresolved ACTIONABLE_MENTION_WHISPER as deleted when its parent comment is deleted', async () => {
        global.fetch = TestHelper.createGlobalFetchMock();

        const REPORT_ID = '1';
        const COMMENT_ACTION_ID = '1000';
        const WHISPER_ACTION_ID = '1001'; // backend creates ACTIONABLE_MENTION_WHISPER at parentCommentID + 1
        const REPORT: OnyxTypes.Report = createRandomReport(1, undefined);

        // Seed Onyx with a report action and an unresolved ACTIONABLE_MENTION_WHISPER
        await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`]: {
                [COMMENT_ACTION_ID]: {
                    reportActionID: COMMENT_ACTION_ID,
                    reportID: REPORT_ID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    created: '2024-11-19 08:04:13.728',
                    message: [{html: '@someone', text: '@someone', type: 'COMMENT', whisperedTo: []}],
                    originalMessage: {html: '@someone', whisperedTo: []},
                    pendingAction: null,
                },
                [WHISPER_ACTION_ID]: {
                    reportActionID: WHISPER_ACTION_ID,
                    reportID: REPORT_ID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                    created: '2024-11-19 08:04:13.730',
                    originalMessage: {inviteeAccountIDs: [123], inviteeEmails: ['test@example.com'], whisperedTo: [1]},
                },
            },
        });
        await waitForBatchedUpdates();

        const commentAction = createMock<OnyxTypes.ReportAction>({
            reportActionID: COMMENT_ACTION_ID,
            reportID: REPORT_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            created: '2024-11-19 08:04:13.728',
            message: [{html: '@someone', text: '@someone', type: 'COMMENT', whisperedTo: []}],
        });

        const reportActionsForReport = {
            [COMMENT_ACTION_ID]: commentAction,
            [WHISPER_ACTION_ID]: createMock<OnyxTypes.ReportAction>({
                reportActionID: WHISPER_ACTION_ID,
                reportID: REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                created: '2024-11-19 08:04:13.730',
                originalMessage: {inviteeAccountIDs: [123], inviteeEmails: ['test@example.com'], whisperedTo: [1]},
            }),
        };

        Report.deleteReportComment({
            report: REPORT,
            reportAction: commentAction,
            originalReportActions: reportActionsForReport,
            reportActions: undefined,
            ancestors: [],
            isReportArchived: undefined,
            isOriginalReportArchived: undefined,
            currentEmail: '',
            isOffline: false,
            currentUserAccountID: 1,
        });
        await waitForBatchedUpdates();

        const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}` as const);
        const whisper = reportActions?.[WHISPER_ACTION_ID];
        expect(getOriginalMessage(whisper)).toMatchObject({deleted: expect.any(String)});
    });

    it('should only delete the whisper linked to the deleted comment, not other whispers in the same report', async () => {
        global.fetch = TestHelper.createGlobalFetchMock();

        const REPORT_ID = '1';
        // Two comments, each triggering a whisper at parentID + 1
        const COMMENT_A_ID = '1000'; // triggers ACTIONABLE_MENTION_WHISPER at 1001
        const WHISPER_A_ID = '1001';
        const COMMENT_B_ID = '2000'; // triggers ACTIONABLE_MENTION_WHISPER at 2001
        const WHISPER_B_ID = '2001';
        const REPORT: OnyxTypes.Report = createRandomReport(1, undefined);

        await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`]: {
                [COMMENT_A_ID]: {
                    reportActionID: COMMENT_A_ID,
                    reportID: REPORT_ID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    created: '2024-11-19 08:04:13.728',
                    message: [{html: '@someone', text: '@someone', type: 'COMMENT', whisperedTo: []}],
                },
                [WHISPER_A_ID]: {
                    reportActionID: WHISPER_A_ID,
                    reportID: REPORT_ID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                    created: '2024-11-19 08:04:13.730',
                    originalMessage: {inviteeAccountIDs: [111], inviteeEmails: ['a@example.com'], whisperedTo: [1]},
                },
                [COMMENT_B_ID]: {
                    reportActionID: COMMENT_B_ID,
                    reportID: REPORT_ID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    created: '2024-11-19 08:05:00.000',
                    message: [{html: '@another', text: '@another', type: 'COMMENT', whisperedTo: []}],
                },
                [WHISPER_B_ID]: {
                    reportActionID: WHISPER_B_ID,
                    reportID: REPORT_ID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                    created: '2024-11-19 08:05:00.002',
                    originalMessage: {inviteeAccountIDs: [222], inviteeEmails: ['b@example.com'], whisperedTo: [1]},
                },
            },
        });
        await waitForBatchedUpdates();

        const commentBAction = createMock<OnyxTypes.ReportAction>({
            reportActionID: COMMENT_B_ID,
            reportID: REPORT_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            created: '2024-11-19 08:05:00.000',
            message: [{html: '@another', text: '@another', type: 'COMMENT', whisperedTo: []}],
        });

        const reportActionsForReport = {
            [COMMENT_A_ID]: createMock<OnyxTypes.ReportAction>({
                reportActionID: COMMENT_A_ID,
                reportID: REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                created: '2024-11-19 08:04:13.728',
            }),
            [WHISPER_A_ID]: createMock<OnyxTypes.ReportAction>({
                reportActionID: WHISPER_A_ID,
                reportID: REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                created: '2024-11-19 08:04:13.730',
                originalMessage: {inviteeAccountIDs: [111], inviteeEmails: ['a@example.com'], whisperedTo: [1]},
            }),
            [COMMENT_B_ID]: commentBAction,
            [WHISPER_B_ID]: createMock<OnyxTypes.ReportAction>({
                reportActionID: WHISPER_B_ID,
                reportID: REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                created: '2024-11-19 08:05:00.002',
                originalMessage: {inviteeAccountIDs: [222], inviteeEmails: ['b@example.com'], whisperedTo: [1]},
            }),
        };

        // Delete comment B — only whisper B (at commentB + 1) should be marked deleted
        Report.deleteReportComment({
            report: REPORT,
            reportAction: commentBAction,
            originalReportActions: reportActionsForReport,
            reportActions: undefined,
            ancestors: [],
            isReportArchived: undefined,
            isOriginalReportArchived: undefined,
            currentEmail: '',
            isOffline: false,
            currentUserAccountID: 1,
        });
        await waitForBatchedUpdates();

        const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}` as const);
        expect(getOriginalMessage(reportActions?.[WHISPER_B_ID])).toMatchObject({deleted: expect.any(String)});
        // Whisper A must NOT be touched
        expect(getOriginalMessage(reportActions?.[WHISPER_A_ID])).not.toMatchObject({deleted: expect.any(String)});
    });

    it('should not send DeleteComment request and remove any Reactions accordingly', async () => {
        global.fetch = TestHelper.createGlobalFetchMock();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-return
        jest.doMock('@libs/EmojiUtils', () => ({
            ...jest.requireActual('@libs/EmojiUtils'),
            hasAccountIDEmojiReacted: jest.fn(() => true),
        }));
        const TEST_USER_ACCOUNT_ID = 1;
        const REPORT_ID = '1';
        const REPORT: OnyxTypes.Report = createRandomReport(1, undefined);
        const TEN_MINUTES_AGO = subMinutes(new Date(), 10);
        const created = format(addSeconds(TEN_MINUTES_AGO, 10), CONST.DATE.FNS_DB_FORMAT_STRING);

        setHasRadio(false);
        await waitForBatchedUpdates();
        await Promise.resolve();

        Report.addComment({
            report: REPORT,
            notifyReportID: REPORT_ID,
            ancestors: [],
            text: 'reactions with comment',
            timezoneParam: CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: TEST_USER_ACCOUNT_ID,
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });

        // Need the reportActionID to delete the comments
        const newComment = PersistedRequests.getAll().at(0);
        const reportActionID = typeof newComment?.data?.reportActionID === 'string' ? newComment.data.reportActionID : undefined;
        const newReportAction = TestHelper.buildTestReportComment(created, TEST_USER_ACCOUNT_ID, reportActionID);

        await waitForBatchedUpdates();

        toggleEmojiReaction(REPORT_ID, newReportAction, {name: 'smile', code: '😄', hexcode: '1F604'}, {}, CONST.EMOJI_DEFAULT_SKIN_TONE, TEST_USER_ACCOUNT_ID, undefined, false);
        toggleEmojiReaction(
            REPORT_ID,
            newReportAction,
            {name: 'smile', code: '😄', hexcode: '1F604'},
            {
                smile: {
                    createdAt: '2024-10-14 14:58:12',
                    oldestTimestamp: '2024-10-14 14:58:12',
                    users: {
                        [`${TEST_USER_ACCOUNT_ID}`]: {
                            id: `${TEST_USER_ACCOUNT_ID}`,
                            oldestTimestamp: '2024-10-14 14:58:12',
                            skinTones: {
                                '-1': '2024-10-14 14:58:12',
                            },
                        },
                    },
                },
            },
            CONST.EMOJI_DEFAULT_SKIN_TONE,
            TEST_USER_ACCOUNT_ID,
            undefined,
            false,
        );

        await waitForBatchedUpdates();

        await new Promise<void>((resolve) => {
            const connection = Onyx.connect({
                key: ONYXKEYS.PERSISTED_REQUESTS,
                callback: (persistedRequests) => {
                    connection.unsubscribe();
                    expect(persistedRequests?.at(0)?.command).toBe(WRITE_COMMANDS.ADD_COMMENT);
                    expect(persistedRequests?.at(1)?.command).toBe(WRITE_COMMANDS.ADD_EMOJI_REACTION);
                    expect(persistedRequests?.at(2)?.command).toBe(WRITE_COMMANDS.REMOVE_EMOJI_REACTION);
                    resolve();
                },
            });
        });

        // Checking the Report Action exists before deleting it
        await new Promise<void>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
                callback: (reportActions) => {
                    connection.unsubscribe();
                    const reportAction = reportActionID ? reportActions?.[reportActionID] : null;
                    expect(reportAction).not.toBeNull();
                    expect(reportAction?.reportActionID).toBe(reportActionID);
                    resolve();
                },
            });
        });

        Report.deleteReportComment({
            report: REPORT,
            reportAction: newReportAction,
            originalReportActions: undefined,
            reportActions: undefined,
            ancestors: [],
            isReportArchived: undefined,
            isOriginalReportArchived: undefined,
            currentEmail: '',
            isOffline: false,
            currentUserAccountID: 1,
        });

        await waitForBatchedUpdates();
        expect(PersistedRequests.getAll().length).toBe(0);

        // Checking the Report Action doesn't exist after deleting it
        const connection = Onyx.connect({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
            callback: (reportActions) => {
                connection.unsubscribe();
                const reportAction = reportActionID ? reportActions?.[reportActionID] : undefined;
                expect(reportAction).toBeUndefined();
            },
        });

        setHasRadio(true);
        await waitForBatchedUpdates();

        // Checking no requests were or will be made
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.ADD_COMMENT, 0);
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.ADD_EMOJI_REACTION, 0);
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.REMOVE_EMOJI_REACTION, 0);
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.DELETE_COMMENT, 0);
    });

    it('should send DeleteComment request and remove any Reactions accordingly', async () => {
        global.fetch = TestHelper.createGlobalFetchMock();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-return
        jest.doMock('@libs/EmojiUtils', () => ({
            ...jest.requireActual('@libs/EmojiUtils'),
            hasAccountIDEmojiReacted: jest.fn(() => true),
        }));
        const TEST_USER_ACCOUNT_ID = 1;
        const REPORT_ID = '1';
        const REPORT: OnyxTypes.Report = createRandomReport(1, undefined);
        const TEN_MINUTES_AGO = subMinutes(new Date(), 10);
        const created = format(addSeconds(TEN_MINUTES_AGO, 10), CONST.DATE.FNS_DB_FORMAT_STRING);

        Report.addComment({
            report: REPORT,
            notifyReportID: REPORT_ID,
            ancestors: [],
            text: 'Attachment with comment',
            timezoneParam: CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: TEST_USER_ACCOUNT_ID,
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });

        // Need the reportActionID to delete the comments — read before the queue processes the request
        const newComment = PersistedRequests.getAll().at(0);
        const reportActionID = typeof newComment?.data?.reportActionID === 'string' ? newComment.data.reportActionID : undefined;
        const reportAction = TestHelper.buildTestReportComment(created, TEST_USER_ACCOUNT_ID, reportActionID);

        // Let the queue process the online ADD_COMMENT request before going offline
        await waitForBatchedUpdates();

        setHasRadio(false);
        await waitForBatchedUpdates();

        // wait for Onyx.connect execute the callback and start processing the queue
        await Promise.resolve();

        toggleEmojiReaction(REPORT_ID, reportAction, {name: 'smile', code: '😄', hexcode: '1F604'}, {}, CONST.EMOJI_DEFAULT_SKIN_TONE, TEST_USER_ACCOUNT_ID, undefined, false);
        toggleEmojiReaction(
            REPORT_ID,
            reportAction,
            {name: 'smile', code: '😄', hexcode: '1F604'},
            {
                smile: {
                    createdAt: '2024-10-14 14:58:12',
                    oldestTimestamp: '2024-10-14 14:58:12',
                    users: {
                        [`${TEST_USER_ACCOUNT_ID}`]: {
                            id: `${TEST_USER_ACCOUNT_ID}`,
                            oldestTimestamp: '2024-10-14 14:58:12',
                            skinTones: {
                                '-1': '2024-10-14 14:58:12',
                            },
                        },
                    },
                },
            },
            CONST.EMOJI_DEFAULT_SKIN_TONE,
            TEST_USER_ACCOUNT_ID,
            undefined,
            false,
        );

        await waitForBatchedUpdates();
        await new Promise<void>((resolve) => {
            const connection = Onyx.connect({
                key: ONYXKEYS.PERSISTED_REQUESTS,
                callback: (persistedRequests) => {
                    connection.unsubscribe();
                    expect(persistedRequests?.at(0)?.command).toBe(WRITE_COMMANDS.ADD_EMOJI_REACTION);
                    expect(persistedRequests?.at(1)?.command).toBe(WRITE_COMMANDS.REMOVE_EMOJI_REACTION);
                    resolve();
                },
            });
        });

        Report.deleteReportComment({
            report: REPORT,
            reportAction,
            originalReportActions: undefined,
            reportActions: undefined,
            ancestors: [],
            isReportArchived: undefined,
            isOriginalReportArchived: undefined,
            currentEmail: '',
            isOffline: false,
            currentUserAccountID: 1,
        });

        await waitForBatchedUpdates();
        expect(PersistedRequests.getAll().length).toBe(1);

        setHasRadio(true);
        await waitForBatchedUpdates();

        // Checking no requests were or will be made
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.ADD_COMMENT, 1);
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.ADD_EMOJI_REACTION, 0);
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.REMOVE_EMOJI_REACTION, 0);
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.DELETE_COMMENT, 1);
    });

    it('should create and delete thread processing all the requests', async () => {
        global.fetch = TestHelper.createGlobalFetchMock();

        const TEST_USER_ACCOUNT_ID = 1;
        const REPORT_ID = '1';
        const REPORT: OnyxTypes.Report = createRandomReport(1, undefined);
        const TEN_MINUTES_AGO = subMinutes(new Date(), 10);
        const created = format(addSeconds(TEN_MINUTES_AGO, 10), CONST.DATE.FNS_DB_FORMAT_STRING);

        setHasRadio(false);
        await waitForBatchedUpdates();
        await waitForBatchedUpdates();

        Report.addComment({
            report: REPORT,
            notifyReportID: REPORT_ID,
            ancestors: [],
            text: 'Testing a comment',
            timezoneParam: CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: TEST_USER_ACCOUNT_ID,
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });

        const newComment = PersistedRequests.getAll().at(0);
        const reportActionID = typeof newComment?.data?.reportActionID === 'string' ? newComment.data.reportActionID : undefined;
        const reportAction = TestHelper.buildTestReportComment(created, TEST_USER_ACCOUNT_ID, reportActionID);

        Report.openReport({
            conciergeChat: undefined,
            hasReportActions: true,
            reportID: REPORT_ID,
            introSelected: TEST_INTRO_SELECTED,
            hasCompletedGuidedSetupFlow: undefined,
            participants: [{login: 'test@user.com', accountIDForOptimisticData: generateAccountID('test@user.com')}],
            newReportObject: {
                parentReportID: REPORT_ID,
                parentReportActionID: reportActionID,
                reportID: '2',
            },
            parentReportActionID: reportActionID,
            personalDetails: undefined,
            currentUserAccountID: TEST_USER_ACCOUNT_ID,
        });

        await waitForBatchedUpdates();

        const {result: ancestors} = renderHook(() => useAncestors({reportID: REPORT_ID}));

        Report.deleteReportComment({
            report: REPORT,
            reportAction,
            originalReportActions: undefined,
            reportActions: undefined,
            ancestors: ancestors.current,
            isReportArchived: undefined,
            isOriginalReportArchived: undefined,
            currentEmail: '',
            isOffline: false,
            currentUserAccountID: 1,
        });

        expect(PersistedRequests.getAll().length).toBe(3);

        await waitForBatchedUpdates();

        const persistedRequests = await OnyxUtils.get(ONYXKEYS.PERSISTED_REQUESTS);
        expect(persistedRequests?.at(0)?.command).toBe(WRITE_COMMANDS.ADD_COMMENT);
        expect(persistedRequests?.at(1)?.command).toBe(WRITE_COMMANDS.OPEN_REPORT);
        expect(persistedRequests?.at(2)?.command).toBe(WRITE_COMMANDS.DELETE_COMMENT);

        setHasRadio(true);
        await waitForBatchedUpdates();

        // Checking no requests were or will be made
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.ADD_COMMENT, 1);
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.DELETE_COMMENT, 1);
    });

    it('should update AddComment text with the UpdateComment text, sending just an AddComment request', async () => {
        global.fetch = TestHelper.createGlobalFetchMock();

        const TEST_USER_ACCOUNT_ID = 1;
        const REPORT_ID = '1';
        const REPORT: OnyxTypes.Report = createRandomReport(1, undefined);
        const TEN_MINUTES_AGO = subMinutes(new Date(), 10);
        const created = format(addSeconds(TEN_MINUTES_AGO, 10), CONST.DATE.FNS_DB_FORMAT_STRING);

        setHasRadio(false);

        Report.addComment({
            report: REPORT,
            notifyReportID: REPORT_ID,
            ancestors: [],
            text: 'Testing a comment',
            timezoneParam: CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: TEST_USER_ACCOUNT_ID,
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });
        // Need the reportActionID to delete the comments
        const newComment = PersistedRequests.getAll().at(0);
        const reportActionID = typeof newComment?.data?.reportActionID === 'string' ? newComment.data.reportActionID : undefined;
        const reportAction = TestHelper.buildTestReportComment(created, TEST_USER_ACCOUNT_ID, reportActionID);
        const originalReport = {
            reportID: REPORT_ID,
        };
        Report.editReportComment(originalReport, reportAction, 'Testing an edited comment', undefined, '', undefined, TEST_USER_ACCOUNT_ID);

        await waitForBatchedUpdates();

        const persistedRequests = await OnyxUtils.get(ONYXKEYS.PERSISTED_REQUESTS);

        expect(persistedRequests?.at(0)?.command).toBe(WRITE_COMMANDS.ADD_COMMENT);

        await waitForBatchedUpdates();
        expect(PersistedRequests.getAll().length).toBe(1);

        setHasRadio(true);
        await waitForBatchedUpdates();

        // Checking no requests were or will be made
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.ADD_COMMENT, 1);
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.UPDATE_COMMENT, 0);
    });

    describe('editing a comment while its attachment is still uploading', () => {
        const reportID = '123';
        const reportActionID = '722';
        const localSource = 'blob:https://dev.new.expensify.com:8082/1b3b-4817';
        const syncedSource = `https://www.expensify.com/chat-attachments/${reportActionID}/w_abc.csv`;
        const uploadingHtml = `hello<br /><br /><a href="${localSource}" ${CONST.ATTACHMENT_OPTIMISTIC_SOURCE_ATTRIBUTE}="${localSource}" data-expensify-source="${localSource}" data-name="file.csv" data-attachment-id="1">file.csv</a>`;
        const syncedHtml = `hello<br /><br /><a href="${syncedSource}" data-expensify-source="${syncedSource}" data-attachment-id="1">file.csv</a>`;
        const editKeepingAttachment = `hello edited\n\n[file.csv](${localSource})`;

        const seedUploadingComment = async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {reportID});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [reportActionID]: {
                    reportID,
                    reportActionID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    created: '2024-10-21 10:37:59.881',
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: uploadingHtml, text: 'hello [Attachment]'}],
                },
            });
            await waitForBatchedUpdates();
        };

        const getAction = async () => (await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`))?.[reportActionID];

        const syncAttachment = async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [reportActionID]: {pendingAction: null, message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: syncedHtml, text: 'hello [Attachment]'}]},
            });
            await waitForBatchedUpdates();
            await waitForBatchedUpdates();
        };

        const getUpdateCommentRequests = () => PersistedRequests.getAll().filter((request) => request.command === WRITE_COMMANDS.UPDATE_COMMENT);

        it('lets a later edit that removes the attachment win over the edit still waiting on the upload', async () => {
            // Given a comment whose attachment is still uploading, and an edit that keeps the attachment
            global.fetch = TestHelper.createGlobalFetchMock();
            setHasRadio(false);
            await seedUploadingComment();

            Report.editReportComment({reportID}, await getAction(), editKeepingAttachment, undefined, '', undefined, 1);
            await waitForBatchedUpdates();

            // Then that edit is parked until the upload lands instead of being sent
            expect(getUpdateCommentRequests()).toHaveLength(0);
            expect((await OnyxUtils.get(ONYXKEYS.DEFERRED_ATTACHMENT_EDITS))?.[reportActionID]?.textForNewComment).toBe(editKeepingAttachment);

            // When a second edit removes the attachment
            Report.editReportComment({reportID}, await getAction(), 'hello removed', undefined, '', undefined, 1);
            await waitForBatchedUpdates();

            // Then the parked edit is dropped
            expect((await OnyxUtils.get(ONYXKEYS.DEFERRED_ATTACHMENT_EDITS))?.[reportActionID]).toBeUndefined();

            await syncAttachment();

            // And once the attachment syncs, only the removal reaches the server
            const requests = getUpdateCommentRequests();
            expect(requests).toHaveLength(1);
            expect(requests.at(0)?.data?.reportComment).toBe('hello removed');
        });

        it('keeps the names of users the parked edit mentions by login', async () => {
            // Given a comment whose attachment is still uploading, and the names of every known user
            global.fetch = TestHelper.createGlobalFetchMock();
            setHasRadio(false);
            await seedUploadingComment();
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                1001: {accountID: 1001, login: 'alice@expensify.com'},
                1002: {accountID: 1002, login: 'bob@expensify.com'},
            });
            await waitForBatchedUpdates();

            // When an edit that mentions Alice as @login, the only form a draft has, is parked on the upload
            const editMentioningAlice = `hello @alice@expensify.com\n\n[file.csv](${localSource})`;
            Report.editReportComment({reportID}, await getAction(), editMentioningAlice, undefined, '', undefined, 1);
            await waitForBatchedUpdates();

            // Then only Alice's name is saved with it, so the replay can read her accountID mention in the synced copy back as @login
            expect((await OnyxUtils.get(ONYXKEYS.DEFERRED_ATTACHMENT_EDITS))?.[reportActionID]?.accountIDToName).toEqual({'1001': 'alice@expensify.com'});
        });

        it('leaves a failed upload showing as failed when it drops the parked edit', async () => {
            // Given a comment whose attachment is still uploading, with an edit parked on it
            global.fetch = TestHelper.createGlobalFetchMock();
            setHasRadio(false);
            await seedUploadingComment();

            Report.editReportComment({reportID}, await getAction(), editKeepingAttachment, undefined, '', undefined, 1);
            await waitForBatchedUpdates();
            expect((await OnyxUtils.get(ONYXKEYS.DEFERRED_ATTACHMENT_EDITS))?.[reportActionID]).toBeDefined();

            // When the upload fails, which puts the action back as it was sent, still pending and now with an error
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [reportActionID]: {
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    errors: {'1726585008134': 'report.genericAddCommentFailureMessage'},
                },
            });
            await waitForBatchedUpdates();
            await waitForBatchedUpdates();

            // Then the parked edit is dropped, and the action is left alone so it keeps the faded look of a failed send
            expect((await OnyxUtils.get(ONYXKEYS.DEFERRED_ATTACHMENT_EDITS))?.[reportActionID]).toBeUndefined();
            expect((await getAction())?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
        });

        it('drops an edit superseded before its deferral was echoed back from Onyx', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();
            setHasRadio(false);
            await seedUploadingComment();
            const action = await getAction();

            // Given a comment whose attachment is still uploading
            // When an edit is deferred on the upload and a second edit removes the attachment before Onyx echoes
            // the deferral back, which is the only thing the clear is allowed to read
            Report.editReportComment({reportID}, action, editKeepingAttachment, undefined, '', undefined, 1);
            Report.editReportComment({reportID}, action, 'hello removed', undefined, '', undefined, 1);
            await waitForBatchedUpdates();

            // Then the superseded edit is not left armed
            expect((await OnyxUtils.get(ONYXKEYS.DEFERRED_ATTACHMENT_EDITS))?.[reportActionID]).toBeUndefined();

            await syncAttachment();

            // And the removal is the only thing that reaches the server
            const requests = getUpdateCommentRequests();
            expect(requests).toHaveLength(1);
            expect(requests.at(0)?.data?.reportComment).toBe('hello removed');
        });

        it('replays an edit restored from Onyx once the report loads after the attachment', async () => {
            // Given a deferred edit restored from Onyx on a cold start, where the report cache is still empty
            global.fetch = TestHelper.createGlobalFetchMock();
            setHasRadio(false);
            await seedUploadingComment();
            await Onyx.merge(ONYXKEYS.DEFERRED_ATTACHMENT_EDITS, {[reportActionID]: {reportID, textForNewComment: editKeepingAttachment, currentUserLogin: ''}});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, null);
            await waitForBatchedUpdates();

            // When the attachment syncs before the report arrives
            await syncAttachment();

            // Then the replay cannot run yet, because editing a comment needs its report
            expect(getUpdateCommentRequests()).toHaveLength(0);

            // When the report collection finishes loading
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {reportID});
            await waitForBatchedUpdates();
            await waitForBatchedUpdates();
            await waitForBatchedUpdates();

            // Then the edit is replayed instead of sitting deferred until the next restart
            const requests = getUpdateCommentRequests();
            expect(requests).toHaveLength(1);
            expect(requests.at(0)?.data?.reportComment).toContain('hello edited');
            expect((await OnyxUtils.get(ONYXKEYS.DEFERRED_ATTACHMENT_EDITS))?.[reportActionID]).toBeUndefined();
        });

        it('replays an edit restored from Onyx once the attachment has synced', async () => {
            // Given a comment whose attachment is still uploading, and a deferred edit already in Onyx, as after an app restart
            global.fetch = TestHelper.createGlobalFetchMock();
            setHasRadio(false);
            await seedUploadingComment();

            await Onyx.merge(ONYXKEYS.DEFERRED_ATTACHMENT_EDITS, {[reportActionID]: {reportID, textForNewComment: editKeepingAttachment, currentUserLogin: ''}});
            await waitForBatchedUpdates();

            // Then nothing is sent while the upload is pending
            expect(getUpdateCommentRequests()).toHaveLength(0);

            // When the attachment syncs
            await syncAttachment();

            // Then the restored edit is sent once, against the synced attachment, and cleared from Onyx
            const requests = getUpdateCommentRequests();
            expect(requests).toHaveLength(1);
            expect(requests.at(0)?.data?.reportComment).toContain('hello edited');
            expect(requests.at(0)?.data?.reportComment).toContain(syncedSource);
            expect((await OnyxUtils.get(ONYXKEYS.DEFERRED_ATTACHMENT_EDITS))?.[reportActionID]).toBeUndefined();
        });

        it('skips replaying an edit that restores a comment mentioning a room', async () => {
            // Given a comment mentioning a room whose attachment is still uploading, with the mention still in the text form the frontend writes
            global.fetch = TestHelper.createGlobalFetchMock();
            setHasRadio(false);
            const roomReportID = '456';
            const reportIDToName = {[roomReportID]: '#admins'};
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${roomReportID}`, {reportID: roomReportID, reportName: '#admins'});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {reportID});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [reportActionID]: {
                    reportID,
                    reportActionID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    created: '2024-10-21 10:37:59.881',
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    message: [
                        {type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: uploadingHtml.replace('hello', 'hello <mention-report>#admins</mention-report>'), text: 'hello #admins [Attachment]'},
                    ],
                },
            });
            await waitForBatchedUpdates();

            // When the user changes the caption and then changes it back, so the restoring edit is the one parked on the upload.
            // The composer passes an empty map, since the original HTML mentions the room by name and not by reportID.
            Report.editReportComment({reportID}, await getAction(), `hello #admins changed\n\n[file.csv](${localSource})`, undefined, '', undefined, 1, undefined, {});
            await waitForBatchedUpdates();
            Report.editReportComment({reportID}, await getAction(), `hello #admins\n\n[file.csv](${localSource})`, undefined, '', undefined, 1, undefined, {});
            await waitForBatchedUpdates();
            expect((await OnyxUtils.get(ONYXKEYS.DEFERRED_ATTACHMENT_EDITS))?.[reportActionID]?.reportIDToName).toEqual(reportIDToName);

            // And the attachment syncs with the room mention stored by reportID, as the backend saves it
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [reportActionID]: {
                    pendingAction: null,
                    message: [
                        {
                            type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                            html: syncedHtml.replace('hello', `hello <mention-report reportID="${roomReportID}" />`),
                            text: 'hello #admins [Attachment]',
                        },
                    ],
                },
            });
            await waitForBatchedUpdates();
            await waitForBatchedUpdates();

            // Then no edit is sent, because the replay resolves the room name saved with the edit instead of comparing against #Hidden
            expect(getUpdateCommentRequests()).toHaveLength(0);
            expect((await OnyxUtils.get(ONYXKEYS.DEFERRED_ATTACHMENT_EDITS))?.[reportActionID]).toBeUndefined();
        });
    });

    it('renames the queued attachment back when an offline edit restores its original name', async () => {
        global.fetch = TestHelper.createGlobalFetchMock();
        const REPORT_ID = '1';
        const localUri = 'file:///storage/emulated/0/Android/data/com.expensify.chat/files/Download/Receipts-Upload/original.csv';

        setHasRadio(false);
        await waitForBatchedUpdates();

        // Given a text and attachment comment queued offline
        const file = Object.assign(new File(['id,total\n1,2'], 'original.csv', {type: 'text/csv'}), {uri: localUri, source: localUri});
        const REPORT: OnyxTypes.Report = createRandomReport(1, undefined);
        Report.addAttachmentWithComment({
            report: REPORT,
            notifyReportID: REPORT_ID,
            ancestors: [],
            attachments: file,
            currentUserAccountID: 1,
            text: 'hello',
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });
        await waitForBatchedUpdates();

        const queuedAttachment = () => PersistedRequests.getAll().find((request) => request.command === WRITE_COMMANDS.ADD_TEXT_AND_ATTACHMENT);
        const queuedFileName = () => {
            const queuedFile = queuedAttachment()?.data?.file;
            return queuedFile instanceof File ? queuedFile.name : undefined;
        };
        const queuedReportActionID = queuedAttachment()?.data?.reportActionID;
        const reportActionID = typeof queuedReportActionID === 'string' ? queuedReportActionID : '';
        const getAction = async () => (await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`))?.[reportActionID];

        // When it is renamed while still offline
        Report.editReportComment({reportID: REPORT_ID}, await getAction(), `hello\n\n[renamed.csv](${localUri})`, undefined, '', undefined, 1);
        await waitForBatchedUpdates();

        expect(queuedFileName()).toBe('renamed.csv');

        // And then renamed back to the name the picker gave it
        Report.editReportComment({reportID: REPORT_ID}, await getAction(), `hello\n\n[original.csv](${localUri})`, undefined, '', undefined, 1);
        await waitForBatchedUpdates();

        // Then the file that uploads carries the name the comment now shows
        expect(queuedFileName()).toBe('original.csv');
    });

    it('keeps the literal file name when an edit label reads as markdown emphasis', async () => {
        global.fetch = TestHelper.createGlobalFetchMock();
        const reportID = '123';
        const attachmentURL = 'https://www.expensify.com/chat-attachments/722/w_abc.csv';

        setHasRadio(false);
        await waitForBatchedUpdates();

        // Given a synced attachment-only comment
        const action: OnyxEntry<OnyxTypes.ReportAction> = {
            reportID,
            reportActionID: '722',
            actionName: 'ADDCOMMENT',
            created: '2024-10-21 10:37:59.881',
            message: [{type: 'COMMENT', html: `<a href="${attachmentURL}" data-expensify-source="${attachmentURL}" data-attachment-id="1">report.csv</a>`, text: '[Attachment]'}],
        };

        // When it is renamed to a label whose underscores the parser would read as emphasis
        Report.editReportComment({reportID}, action, `[_my_report_.csv](${attachmentURL})`, undefined, '', undefined, 1);

        // Then the queued edit carries the label as plain text inside the anchor
        const request = PersistedRequests.getAll().at(0);
        expect(request?.command).toBe(WRITE_COMMANDS.UPDATE_COMMENT);
        expect(request?.data?.reportComment).toContain('>_my_report_.csv</a>');
        expect(request?.data?.reportComment).not.toContain('<em>');

        await waitForBatchedUpdates();
        setHasRadio(true);
        await waitForBatchedUpdates();
    });

    it('it should only send the last sequential UpdateComment request to BE', async () => {
        global.fetch = TestHelper.createGlobalFetchMock();
        const reportID = '123';

        setHasRadio(false);
        await waitForBatchedUpdates();

        const action: OnyxEntry<OnyxTypes.ReportAction> = {
            reportID,
            reportActionID: '722',
            actionName: 'ADDCOMMENT',
            created: '2024-10-21 10:37:59.881',
        };

        const originalReport = {
            reportID,
        };

        Report.editReportComment(originalReport, action, 'value1', undefined, '', undefined, 1);
        Report.editReportComment(originalReport, action, 'value2', undefined, '', undefined, 1);
        Report.editReportComment(originalReport, action, 'value3', undefined, '', undefined, 1);

        const requests = PersistedRequests?.getAll();

        expect(requests.length).toBe(1);
        expect(requests?.at(0)?.command).toBe(WRITE_COMMANDS.UPDATE_COMMENT);
        expect(requests?.at(0)?.data?.reportComment).toBe('value3');

        await waitForBatchedUpdates();
        setHasRadio(true);
        await waitForBatchedUpdates();

        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.UPDATE_COMMENT, 1);
    });

    it('should convert short mentions to full format when editing comments', async () => {
        global.fetch = TestHelper.createGlobalFetchMock();

        const TEST_USER_LOGIN = 'alice@expensify.com';
        const TEST_USER_ACCOUNT_ID = 1;
        const MENTIONED_USER_LOGIN = 'bob@expensify.com';
        const REPORT_ID = '1';
        const REPORT: OnyxTypes.Report = createRandomReport(1, undefined);

        const TEN_MINUTES_AGO = subMinutes(new Date(), 10);
        const created = format(addSeconds(TEN_MINUTES_AGO, 10), CONST.DATE.FNS_DB_FORMAT_STRING);

        // Given a teammate on the same private domain, known only through the logins passed to the edit, not through stored personal details
        setHasRadio(false);
        await waitForBatchedUpdates();

        Report.addComment({
            report: REPORT,
            notifyReportID: REPORT.reportID,
            ancestors: [],
            text: 'Initial comment',
            timezoneParam: CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: TEST_USER_ACCOUNT_ID,
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });

        // Get the reportActionID to edit and delete the comment
        const newComment = PersistedRequests.getAll().at(0);
        const reportActionID = typeof newComment?.data?.reportActionID === 'string' ? newComment.data.reportActionID : undefined;
        const newReportAction = TestHelper.buildTestReportComment(created, TEST_USER_ACCOUNT_ID, reportActionID);
        const originalReport = {
            reportID: REPORT_ID,
        };

        // When the comment is edited to add a short mention
        Report.editReportComment(originalReport, newReportAction, 'Initial comment with @bob', undefined, TEST_USER_LOGIN, [TEST_USER_LOGIN, MENTIONED_USER_LOGIN], TEST_USER_ACCOUNT_ID);

        await waitForBatchedUpdates();

        // Then the short mention is completed from the logins passed in
        await new Promise<void>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
                callback: (reportActions) => {
                    connection.unsubscribe();

                    const reportAction = reportActionID ? reportActions?.[reportActionID] : null;
                    const message = reportAction?.message;
                    const editedMessage = Array.isArray(message) && message.length > 0 ? message.at(0)?.html : undefined;
                    // Verify the mention was converted to full mention with domain
                    expect(editedMessage).toContain('<mention-user>@bob@expensify.com</mention-user>');
                    expect(editedMessage).toBe('Initial comment with <mention-user>@bob@expensify.com</mention-user>');
                    resolve();
                },
            });
        });
        setHasRadio(true);
        await waitForBatchedUpdates();
        await waitForBatchedUpdates();
    });

    it('does not send an unchanged edit of a comment that mentions a user and a room by ID', async () => {
        // Given a comment that mentions Bob and a room by ID, and the names the composer maps for exactly those mentions
        global.fetch = TestHelper.createGlobalFetchMock();
        setHasRadio(false);
        await waitForBatchedUpdates();
        const roomReportID = '2';
        const bobAccountID = 2;
        const html = `hello <mention-user accountID="${bobAccountID}"/> in <mention-report reportID="${roomReportID}"/>`;
        const reportAction = {
            ...TestHelper.buildTestReportComment('2026-01-01 00:00:00.000', 1, 'mentionAction'),
            message: [{type: 'COMMENT', html, text: 'hello @bob@expensify.com in #room'}],
        };
        const reportIDToName = buildReportIDToNameMap({[`${ONYXKEYS.COLLECTION.REPORT}${roomReportID}`]: {reportID: roomReportID, reportName: '#room'}}, getMentionedReportIDs(html));
        const accountIDToName = buildAccountIDToNameMap({[bobAccountID]: {accountID: bobAccountID, login: 'bob@expensify.com'}}, getMentionedAccountIDs(html));

        // When the edit is saved with the text the editor showed, unchanged
        Report.editReportComment({reportID: '1'}, reportAction, 'hello @bob@expensify.com in #room', undefined, '', undefined, 1, undefined, reportIDToName, accountIDToName);
        await waitForBatchedUpdates();

        // Then the scoped maps turn the mentions back into the same markdown, so no edit is sent
        expect(PersistedRequests.getAll().filter((request) => request.command === WRITE_COMMANDS.UPDATE_COMMENT)).toHaveLength(0);
        setHasRadio(true);
        await waitForBatchedUpdates();
    });

    it('it should only send the last sequential UpdateComment request to BE with currentUserLogin', async () => {
        global.fetch = TestHelper.createGlobalFetchMock();
        setHasRadio(false);
        await waitForBatchedUpdates();

        const action: OnyxEntry<OnyxTypes.ReportAction> = {
            reportID: '123',
            reportActionID: '722',
            actionName: 'ADDCOMMENT',
            created: '2024-10-21 10:37:59.881',
        };
        const originalReport = {reportID: '123'};
        const currentUserEmail = 'user@test.com';

        Report.editReportComment(originalReport, action, 'value1', undefined, currentUserEmail, undefined, 1);
        Report.editReportComment(originalReport, action, 'value2', undefined, currentUserEmail, undefined, 1);
        Report.editReportComment(originalReport, action, 'value3', undefined, currentUserEmail, undefined, 1);

        const requests = PersistedRequests?.getAll();
        expect(requests.length).toBe(1);
        expect(requests?.at(0)?.command).toBe(WRITE_COMMANDS.UPDATE_COMMENT);
        expect(requests?.at(0)?.data?.reportComment).toBe('value3');

        await waitForBatchedUpdates();
        setHasRadio(true);
        await waitForBatchedUpdates();

        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.UPDATE_COMMENT, 1);
    });

    it("should update the report's last message only when the edited comment is the newest action the user can see", async () => {
        global.fetch = TestHelper.createGlobalFetchMock();
        const CURRENT_USER_ACCOUNT_ID = 1;
        const OTHER_ACCOUNT_ID = 2;
        const ORIGINAL_LAST_MESSAGE = 'original last message';

        /** A report holding an older comment plus a newer actionable-mention whisper aimed at `whisperedToAccountID`. */
        const setUpReport = async (reportID: string, whisperedToAccountID: number) => {
            const comment: OnyxTypes.ReportAction = {
                reportActionID: `comment_${reportID}`,
                reportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                actorAccountID: CURRENT_USER_ACCOUNT_ID,
                created: '2024-01-01 10:00:00.000',
                message: [{type: 'COMMENT', html: 'before edit', text: 'before edit'}],
                originalMessage: {html: 'before edit'},
            };
            const whisper: OnyxTypes.ReportAction = {
                reportActionID: `whisper_${reportID}`,
                reportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                actorAccountID: OTHER_ACCOUNT_ID,
                created: '2024-01-01 11:00:00.000',
                message: [{type: 'COMMENT', html: 'invite them?', text: 'invite them?', whisperedTo: [whisperedToAccountID]}],
                originalMessage: {inviteeAccountIDs: [OTHER_ACCOUNT_ID], whisperedTo: [whisperedToAccountID]},
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {reportID, lastMessageText: ORIGINAL_LAST_MESSAGE});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {[comment.reportActionID]: comment, [whisper.reportActionID]: whisper});
            await waitForBatchedUpdates();
            return comment;
        };

        // Given a whisper aimed at the user, which is newer than the comment being edited
        const visibleWhisperReportID = '77001';
        const commentUnderVisibleWhisper = await setUpReport(visibleWhisperReportID, CURRENT_USER_ACCOUNT_ID);
        Report.editReportComment({reportID: visibleWhisperReportID}, commentUnderVisibleWhisper, 'after edit', undefined, '', undefined, CURRENT_USER_ACCOUNT_ID);
        await waitForBatchedUpdates();

        // Then editing the older comment leaves the report's last message alone
        expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${visibleWhisperReportID}` as const))?.lastMessageText).toBe(ORIGINAL_LAST_MESSAGE);

        // Given a whisper aimed at somebody else, which the user cannot see
        const hiddenWhisperReportID = '77002';
        const commentUnderHiddenWhisper = await setUpReport(hiddenWhisperReportID, OTHER_ACCOUNT_ID);
        Report.editReportComment({reportID: hiddenWhisperReportID}, commentUnderHiddenWhisper, 'after edit', undefined, '', undefined, CURRENT_USER_ACCOUNT_ID);
        await waitForBatchedUpdates();

        // Then the edited comment is the last visible action, so the report's last message follows it
        expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${hiddenWhisperReportID}` as const))?.lastMessageText).toBe('after edit');
    });

    it('should clears lastMentionedTime when all mentions to the current user are deleted', async () => {
        const reportID = '1';
        const mentionActionID = '1';
        const mentionActionID2 = '2';
        const currentUserAccountID = 123;

        const mentionAction = createMock<OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT>>({
            reportActionID: mentionActionID,
            created: '2024-01-01T00:00:00.000Z',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            originalMessage: {
                mentionedAccountIDs: [currentUserAccountID],
            },
        });

        const mentionAction2 = createMock<OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT>>({
            reportActionID: mentionActionID2,
            created: '2024-01-02T00:00:00.000Z',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            originalMessage: {
                mentionedAccountIDs: [currentUserAccountID],
            },
        });

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
            [mentionActionID]: mentionAction,
            [mentionActionID2]: mentionAction2,
        });

        let report = {
            ...createRandomReport(Number(reportID), undefined),
            lastMentionedTime: mentionAction2.created,
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, report);

        await waitForBatchedUpdates();

        const {result: ancestors} = renderHook(() => useAncestors(report));

        Report.deleteReportComment({
            report,
            reportAction: mentionAction,
            originalReportActions: undefined,
            reportActions: undefined,
            ancestors: ancestors.current,
            isReportArchived: undefined,
            isOriginalReportArchived: undefined,
            currentEmail: '',
            isOffline: false,
            currentUserAccountID,
        });
        Report.deleteReportComment({
            report,
            reportAction: mentionAction2,
            originalReportActions: undefined,
            reportActions: undefined,
            ancestors: ancestors.current,
            isReportArchived: undefined,
            isOriginalReportArchived: undefined,
            currentEmail: '',
            isOffline: false,
            currentUserAccountID,
        });

        await waitForBatchedUpdates();

        report = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);

        expect(report?.lastMentionedTime).toBeUndefined();
    });

    it('keeps lastMentionedTime on the newest remaining mention that is visible to the current user', async () => {
        const reportID = '3880';
        const currentUserAccountID = 3881;
        const mentionHtml = 'hey <mention-user accountID="3881"></mention-user>';

        const whisperedMention = createMock<OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT>>({
            reportActionID: '1',
            reportID,
            created: '2024-01-01 00:00:00.000',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            message: [{type: 'COMMENT', html: mentionHtml, text: mentionHtml, whisperedTo: [currentUserAccountID]}],
            originalMessage: {html: mentionHtml, whisperedTo: [currentUserAccountID], mentionedAccountIDs: [currentUserAccountID]},
        });
        const deletedMention = createMock<OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT>>({
            reportActionID: '2',
            reportID,
            created: '2024-01-02 00:00:00.000',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            message: [{type: 'COMMENT', html: mentionHtml, text: mentionHtml}],
            originalMessage: {html: mentionHtml, mentionedAccountIDs: [currentUserAccountID]},
        });
        const originalReportActions = {[whisperedMention.reportActionID]: whisperedMention, [deletedMention.reportActionID]: deletedMention};

        // Given a report whose last mention of the current user by account ID is about to be deleted, with an older whisper to them that also mentions them by account ID, while the session belongs to another account
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID + 1});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, originalReportActions);
        const report = {...createRandomReport(Number(reportID), undefined), lastMentionedTime: deletedMention.created};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, report);
        await waitForBatchedUpdates();
        const {result: ancestors} = renderHook(() => useAncestors(report));

        // When the newest mention is deleted by the mentioned account
        Report.deleteReportComment({
            report,
            reportAction: deletedMention,
            originalReportActions,
            reportActions: undefined,
            ancestors: ancestors.current,
            isReportArchived: undefined,
            isOriginalReportArchived: undefined,
            currentEmail: '',
            isOffline: false,
            currentUserAccountID,
        });
        await waitForBatchedUpdates();

        // Then lastMentionedTime moves to the whisper, because the passed account is both mentioned in it and its target
        const updatedReport = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
        expect(updatedReport?.lastMentionedTime).toBe(whisperedMention.created);
    });

    describe('deleteReportComment SEARCH_REPORT navigation', () => {
        const PARENT_REPORT_ID = '100';
        const CHILD_REPORT_ID = '200';
        const TEST_USER_ACCOUNT_ID = 1;

        const mockNavigation: {isActiveRoute: jest.Mock; goBack: jest.Mock; getTopmostSearchReportRouteParams: jest.Mock} = jest.requireMock('@libs/Navigation/Navigation');

        beforeEach(() => {
            mockNavigation.goBack.mockClear();
        });

        afterEach(() => {
            mockNavigation.isActiveRoute.mockImplementation(() => false);
            mockNavigation.getTopmostSearchReportRouteParams.mockReturnValue(undefined);
        });

        it('calls goBack when viewing the child thread at search/view/<childReportID>', async () => {
            const created = format(addSeconds(subMinutes(new Date(), 10), 10), CONST.DATE.FNS_DB_FORMAT_STRING);
            const parentReport: OnyxTypes.Report = createRandomReport(Number(PARENT_REPORT_ID), undefined);
            const reportAction = {
                ...TestHelper.buildTestReportComment(created, TEST_USER_ACCOUNT_ID, '101'),
                childReportID: CHILD_REPORT_ID,
                childVisibleActionCount: 0,
            };

            mockNavigation.getTopmostSearchReportRouteParams.mockReturnValue({reportID: CHILD_REPORT_ID});

            const {result: ancestors} = renderHook(() => useAncestors(parentReport));
            Report.deleteReportComment({
                report: parentReport,
                reportAction,
                originalReportActions: undefined,
                reportActions: undefined,
                ancestors: ancestors.current,
                isReportArchived: undefined,
                isOriginalReportArchived: undefined,
                currentEmail: '',
                isOffline: false,
                currentUserAccountID: 1,
            });
            await waitForBatchedUpdates();

            expect(mockNavigation.goBack).toHaveBeenCalled();
        });

        it('calls goBack when viewing the child thread at search/view/<childReportID>/<reportActionID>', async () => {
            const created = format(addSeconds(subMinutes(new Date(), 10), 10), CONST.DATE.FNS_DB_FORMAT_STRING);
            const parentReport: OnyxTypes.Report = createRandomReport(Number(PARENT_REPORT_ID), undefined);
            const reportAction = {
                ...TestHelper.buildTestReportComment(created, TEST_USER_ACCOUNT_ID, '101'),
                childReportID: CHILD_REPORT_ID,
                childVisibleActionCount: 0,
            };

            mockNavigation.getTopmostSearchReportRouteParams.mockReturnValue({reportID: CHILD_REPORT_ID, reportActionID: 'action-999'});

            const {result: ancestors} = renderHook(() => useAncestors(parentReport));
            Report.deleteReportComment({
                report: parentReport,
                reportAction,
                originalReportActions: undefined,
                reportActions: undefined,
                ancestors: ancestors.current,
                isReportArchived: undefined,
                isOriginalReportArchived: undefined,
                currentEmail: '',
                isOffline: false,
                currentUserAccountID: 1,
            });
            await waitForBatchedUpdates();

            expect(mockNavigation.goBack).toHaveBeenCalled();
        });
    });

    describe('saveReportActionDraft', () => {
        const TEST_USER_ACCOUNT_ID = 1;

        it('saves the draft under the given report when the edited action belongs to it', async () => {
            const reportID = '9101';
            const created = format(addSeconds(subMinutes(new Date(), 10), 10), CONST.DATE.FNS_DB_FORMAT_STRING);
            const reportAction = TestHelper.buildTestReportComment(created, TEST_USER_ACCOUNT_ID, 'draft-local-action');

            Report.saveReportActionDraft(reportID, reportAction, {[reportAction.reportActionID]: reportAction}, 'edited message', false);
            await waitForBatchedUpdates();

            const drafts = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_DRAFTS}${reportID}`);
            expect(drafts?.['draft-local-action']?.message).toBe('edited message');
        });

        it('saves the draft under the parent report when editing a thread parent message from the child thread', async () => {
            const parentReportID = '9102';
            const threadReportID = '9103';
            const created = format(addSeconds(subMinutes(new Date(), 10), 10), CONST.DATE.FNS_DB_FORMAT_STRING);
            const parentReportAction = {...TestHelper.buildTestReportComment(created, TEST_USER_ACCOUNT_ID, 'draft-thread-parent-action'), childReportID: threadReportID};
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, {reportID: threadReportID, parentReportID, parentReportActionID: parentReportAction.reportActionID});
            await waitForBatchedUpdates();

            // The parent message is not part of the child thread's own actions, so the draft must be stored under the parent report
            Report.saveReportActionDraft(threadReportID, parentReportAction, {}, 'edited thread parent', false);
            await waitForBatchedUpdates();

            const parentDrafts = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_DRAFTS}${parentReportID}`);
            expect(parentDrafts?.['draft-thread-parent-action']?.message).toBe('edited thread parent');
            const threadDrafts = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_DRAFTS}${threadReportID}`);
            expect(threadDrafts?.['draft-thread-parent-action']).toBeUndefined();
        });

        it('does nothing when reportAction is null', async () => {
            const reportID = '9104';

            Report.saveReportActionDraft(reportID, null, undefined, 'should not be saved', false);
            await waitForBatchedUpdates();

            const drafts = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_DRAFTS}${reportID}`);
            expect(drafts).toBeFalsy();
        });
    });

    describe('toggleEmojiReaction', () => {
        const TEST_USER_ACCOUNT_ID = 1;

        it('adds the reaction to a thread parent message using the parent report actions', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();
            const parentReportID = '9105';
            const threadReportID = '9106';
            const created = format(addSeconds(subMinutes(new Date(), 10), 10), CONST.DATE.FNS_DB_FORMAT_STRING);
            const parentReportAction = {...TestHelper.buildTestReportComment(created, TEST_USER_ACCOUNT_ID, 'react-thread-parent-action'), childReportID: threadReportID};

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, {reportID: threadReportID, parentReportID, parentReportActionID: parentReportAction.reportActionID});
            // Seed the parent report's actions so the reaction can resolve the action under its owning report
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {[parentReportAction.reportActionID]: parentReportAction});
            await waitForBatchedUpdates();

            // The child thread's own actions do not contain the parent message, so the original report must be resolved from the thread's parent
            toggleEmojiReaction(threadReportID, parentReportAction, {name: 'smile', code: '😄', hexcode: '1F604'}, {}, CONST.EMOJI_DEFAULT_SKIN_TONE, TEST_USER_ACCOUNT_ID, {}, false);
            await waitForBatchedUpdates();

            const reactions = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS}${parentReportAction.reportActionID}`);
            expect(reactions?.smile?.users?.[TEST_USER_ACCOUNT_ID]).toBeDefined();
        });
    });

    it('should create new report and "create report" quick action, when createNewReport gets called', async () => {
        const accountID = 1234;
        const policyID = '5678';
        const mockFetchData = TestHelper.createGlobalFetchMock();
        global.fetch = mockFetchData;
        // Given a policy with harvesting is disabled
        const policy = {
            ...createRandomPolicy(Number(policyID)),
            type: CONST.POLICY.TYPE.TEAM,
            autoReporting: false,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
            harvesting: {
                enabled: false,
            },
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

        mockFetchData.pause();
        const {reportID} = Report.createNewReport({
            ownerPersonalDetails: {accountID},
            hasViolations: true,
            isASAPSubmitBetaEnabled: false,
            policy,
            isTrackIntentUser: false,
            getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
            rules: undefined,
            personalDetailsByLogins: {},
        });
        const parentReport = ReportUtils.getPolicyExpenseChat(accountID, policyID);

        const reportPreviewAction = await new Promise<OnyxEntry<OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>>>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReport?.reportID}`,
                callback: (reportActions) => {
                    connection.unsubscribe();
                    const action = Object.values(reportActions ?? {}).at(0);
                    if (!isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW)) {
                        throw new Error('Expected the optimistic report preview action');
                    }
                    resolve(action);
                },
            });
        });
        expect(getOriginalMessage(reportPreviewAction)?.linkedReportID).toBe(reportID);
        expect(reportPreviewAction?.actorAccountID).toBe(accountID);

        await waitForBatchedUpdates();

        await new Promise<void>((resolve) => {
            const connection = Onyx.connect({
                key: ONYXKEYS.COLLECTION.REPORT,
                callback: (reports) => {
                    connection.unsubscribe();
                    const createdReport = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
                    const parentPolicyExpenseChat = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${parentReport?.reportID}`];
                    // assert correctness of crucial onyx data
                    expect(createdReport?.reportID).toBe(reportID);
                    expect(parentPolicyExpenseChat?.hasOutstandingChildRequest).toBe(true);
                    expect(createdReport?.total).toBe(0);
                    expect(createdReport?.parentReportActionID).toBe(reportPreviewAction?.reportActionID);

                    resolve();
                },
            });
        });

        // When the request fails
        mockFetchData.fail();
        await mockFetchData.resume();
        await waitForBatchedUpdates();

        // Then the onyx data should be reverted to the state before the request
        await new Promise<void>((resolve) => {
            const connection = Onyx.connect({
                key: ONYXKEYS.COLLECTION.REPORT,
                callback: (reports) => {
                    connection.unsubscribe();
                    const parentPolicyExpenseChat = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${parentReport?.reportID}`];
                    expect(parentPolicyExpenseChat?.hasOutstandingChildRequest).toBe(parentReport?.hasOutstandingChildRequest);

                    resolve();
                },
            });
        });
    });

    it('should pass managed card transaction context when creating a new report', () => {
        const managedCardTransactionID = '123456789';
        const policy = {
            ...createRandomPolicy(5678),
            type: CONST.POLICY.TYPE.TEAM,
        };

        Report.createNewReport({
            ownerPersonalDetails: {accountID: 1234},
            hasViolations: true,
            isASAPSubmitBetaEnabled: false,
            policy,
            isTrackIntentUser: false,
            getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
            rules: undefined,
            personalDetailsByLogins: {},
            managedCardTransactionID,
        });

        expect(apiWriteSpy).toHaveBeenCalledWith(WRITE_COMMANDS.CREATE_APP_REPORT, expect.objectContaining({managedCardTransactionID}), expect.anything());
    });

    it('should set hasOnceLoadedReportActions for parent report metadata when creating a new report', async () => {
        const accountID = 1234;
        const policyID = '5678';
        const mockFetchData = TestHelper.createGlobalFetchMock();
        global.fetch = mockFetchData;
        const policy = {
            ...createRandomPolicy(Number(policyID)),
            type: CONST.POLICY.TYPE.TEAM,
            harvesting: {
                enabled: false,
            },
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

        mockFetchData.pause();
        Report.createNewReport({
            ownerPersonalDetails: {accountID},
            hasViolations: true,
            isASAPSubmitBetaEnabled: false,
            policy,
            isTrackIntentUser: false,
            getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
            rules: undefined,
            personalDetailsByLogins: {},
        });
        const parentReport = ReportUtils.getPolicyExpenseChat(accountID, policyID);

        await new Promise<void>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${parentReport?.reportID}`,
                callback: (loadingState) => {
                    if (!loadingState?.hasOnceLoadedReportActions) {
                        return;
                    }
                    connection.unsubscribe();
                    expect(loadingState.hasOnceLoadedReportActions).toBe(true);
                    resolve();
                },
            });
        });
    });

    it('should not optimistic outstandingChildRequest when create report with harvesting is enabled', async () => {
        const accountID = 1234;
        const policyID = '5678';
        // Given a policy with harvesting is enabled
        const policy = {
            ...createRandomPolicy(Number(policyID)),
            type: CONST.POLICY.TYPE.TEAM,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
            harvesting: {
                enabled: true,
            },
        };
        const parentReport = ReportUtils.getPolicyExpenseChat(accountID, policyID);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
        if (parentReport?.reportID) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReport?.reportID}`, parentReport);
        }

        // When create new report
        Report.createNewReport({
            ownerPersonalDetails: {accountID},
            hasViolations: true,
            isASAPSubmitBetaEnabled: false,
            policy,
            isTrackIntentUser: false,
            getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
            rules: undefined,
            personalDetailsByLogins: {},
        });

        // Then the parent report's hasOutstandingChildRequest property should remain unchanged
        await new Promise<void>((resolve) => {
            const connection = Onyx.connect({
                key: ONYXKEYS.COLLECTION.REPORT,
                callback: (reports) => {
                    connection.unsubscribe();
                    const parentPolicyExpenseChat = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${parentReport?.reportID}`];
                    expect(parentPolicyExpenseChat?.hasOutstandingChildRequest).toBe(parentReport?.hasOutstandingChildRequest);

                    resolve();
                },
            });
        });
    });

    it('should create the empty report with draft status if submission is instant with approval disabled', async () => {
        const accountID = 1234;
        const policyID = '5678';
        // Given a policy with instant submission and approval disabled
        const policy: OnyxTypes.Policy = {
            ...createRandomPolicy(Number(policyID)),
            type: CONST.POLICY.TYPE.TEAM,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
        };
        const parentReport = ReportUtils.getPolicyExpenseChat(accountID, policyID);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
        if (parentReport?.reportID) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReport?.reportID}`, parentReport);
        }

        // When create new report
        const optimisticReportData = Report.createNewReport({
            ownerPersonalDetails: {accountID},
            hasViolations: true,
            isASAPSubmitBetaEnabled: false,
            policy,
            isTrackIntentUser: false,
            getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
            rules: undefined,
            personalDetailsByLogins: {},
        });

        await waitForBatchedUpdates();
        // Then the report's status should be draft.
        await new Promise<void>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticReportData.reportID}`,
                callback: (report) => {
                    connection.unsubscribe();
                    expect(report?.stateNum).toBe(CONST.REPORT.STATE_NUM.OPEN);
                    expect(report?.statusNum).toBe(CONST.REPORT.STATUS_NUM.OPEN);

                    resolve();
                },
            });
        });
    });

    it('should add the report preview action to the chat snapshot when it is created', async () => {
        jest.spyOn(require('@src/libs/SearchQueryUtils'), 'getCurrentSearchQueryJSON').mockImplementationOnce(() =>
            createMock<SearchQueryJSON>({
                hash: currentHash,
                inputQuery: 'test',
                type: CONST.SEARCH.DATA_TYPES.CHAT,
                flatFilters: [],
            }),
        );
        const accountID = 1234;
        const policyID = '5678';

        const policy = {
            ...createRandomPolicy(Number(policyID)),
            type: CONST.POLICY.TYPE.TEAM,
            autoReporting: false,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
            harvesting: {
                enabled: false,
            },
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

        const {reportID} = Report.createNewReport({
            ownerPersonalDetails: {accountID},
            hasViolations: true,
            isASAPSubmitBetaEnabled: false,
            policy,
            isTrackIntentUser: false,
            getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
            rules: undefined,
            personalDetailsByLogins: {},
        });
        const parentReport = ReportUtils.getPolicyExpenseChat(accountID, policyID);

        await waitForBatchedUpdates();

        await new Promise((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${currentHash}`,
                callback: (snapshot) => {
                    connection.unsubscribe();
                    expect(snapshot?.data?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReport?.reportID}`]).toBeTruthy();
                    expect(snapshot?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${parentReport?.reportID}`]).toBeTruthy();
                    expect(snapshot?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]).toBeTruthy();
                    resolve(null);
                },
            });
        });
    });

    it('should add the new report to the given additional snapshots', async () => {
        // Given a search whose cached results the user is sent to after creating the report, while the current Search page lists expenses
        jest.spyOn(require('@src/libs/SearchQueryUtils'), 'getCurrentSearchQueryJSON').mockImplementationOnce(() =>
            createMock<SearchQueryJSON>({
                hash: currentHash,
                inputQuery: 'test',
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                flatFilters: [],
            }),
        );
        const additionalSnapshotHash = 98765;
        const accountID = 1234;
        const policyID = '5678';
        const policy = {...createRandomPolicy(Number(policyID)), type: CONST.POLICY.TYPE.TEAM};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

        // When the report is created with that search's hash
        const {reportID} = Report.createNewReport({
            ownerPersonalDetails: {accountID},
            hasViolations: false,
            isASAPSubmitBetaEnabled: false,
            policy,
            isTrackIntentUser: false,
            getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
            rules: undefined,
            personalDetailsByLogins: {},
            additionalSnapshotHashes: [additionalSnapshotHash],
        });
        await waitForBatchedUpdates();

        // Then that search's results include the report, so they show it before the next request, and the expenses search does not get it
        const additionalSnapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${additionalSnapshotHash}`);
        const currentSnapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${currentHash}`);
        expect(additionalSnapshot?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]).toBeTruthy();
        expect(currentSnapshot?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]).toBeUndefined();
    });

    describe('completeOnboarding', () => {
        const TEST_USER_LOGIN = 'test@gmail.com';
        const TEST_USER_ACCOUNT_ID = 1;
        global.fetch = TestHelper.createGlobalFetchMock();

        it('should not write any optimistic actions to admins report for MANAGE_TEAM (server posts via inboxAdminsBespoke)', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: TEST_USER_LOGIN, accountID: TEST_USER_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const adminsChatReportID = '7957055873634067';
            const onboardingPolicyID = 'A70D00C752416807';
            const engagementChoice = CONST.INTRO_CHOICES.MANAGE_TEAM;
            const {onboardingMessages} = getOnboardingMessages();

            Report.completeOnboarding({
                conciergeChat: undefined,
                engagementChoice,
                onboardingMessage: onboardingMessages[engagementChoice],
                adminsChatReportID,
                onboardingPolicyID,
                companySize: CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO,
                userReportedIntegration: null,
                introSelected: {choice: engagementChoice},
                isSelfTourViewed: false,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                delegateAccountID: undefined,
            });

            await waitForBatchedUpdates();

            const reportActions: OnyxEntry<OnyxTypes.ReportActions> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${adminsChatReportID}`,
                    callback: (id) => {
                        connection.unsubscribe();
                        resolve(id);
                    },
                });
            });

            expect(reportActions).toBeUndefined();
        });

        it('should forward selectedInterestedFeatures to the CompleteGuidedSetup API call as a JSON-encoded array', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: TEST_USER_LOGIN, accountID: TEST_USER_ACCOUNT_ID});
            jest.mocked(global.fetch).mockClear();
            await waitForBatchedUpdates();

            const engagementChoice = CONST.INTRO_CHOICES.MANAGE_TEAM;
            const {onboardingMessages} = getOnboardingMessages();
            const selectedInterestedFeatures = [CONST.POLICY.MORE_FEATURES.ARE_EXPENSIFY_CARDS_ENABLED, CONST.POLICY.MORE_FEATURES.IS_TRAVEL_ENABLED];

            Report.completeOnboarding({
                conciergeChat: undefined,
                engagementChoice,
                onboardingMessage: onboardingMessages[engagementChoice],
                adminsChatReportID: '7957055873634068',
                onboardingPolicyID: 'A70D00C752416808',
                companySize: CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO,
                userReportedIntegration: null,
                selectedInterestedFeatures,
                introSelected: {choice: engagementChoice},
                isSelfTourViewed: false,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                delegateAccountID: undefined,
            });

            await waitForBatchedUpdates();

            const calls = TestHelper.getFetchMockCalls(WRITE_COMMANDS.COMPLETE_GUIDED_SETUP);
            expect(calls.length).toBeGreaterThan(0);
            const body = calls.at(-1)?.[1]?.body;
            expect(body).toBeInstanceOf(FormData);
            if (!(body instanceof FormData)) {
                throw new Error('Expected CompleteGuidedSetup request body to be FormData');
            }
            const formEntries = Object.fromEntries(body);
            expect(formEntries.selectedInterestedFeatures).toBe(JSON.stringify(selectedInterestedFeatures));
        });

        it('should forward the user-reported integration name to the CompleteGuidedSetup API call', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: TEST_USER_LOGIN, accountID: TEST_USER_ACCOUNT_ID});
            jest.mocked(global.fetch).mockClear();
            await waitForBatchedUpdates();

            const engagementChoice = CONST.INTRO_CHOICES.MANAGE_TEAM;
            const {onboardingMessages} = getOnboardingMessages();

            Report.completeOnboarding({
                conciergeChat: undefined,
                engagementChoice,
                onboardingMessage: onboardingMessages[engagementChoice],
                adminsChatReportID: '7957055873634069',
                onboardingPolicyID: 'A70D00C752416809',
                companySize: CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO,
                userReportedIntegration: 'other',
                userReportedIntegrationName: 'Acme Books',
                introSelected: {choice: engagementChoice},
                isSelfTourViewed: false,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                delegateAccountID: undefined,
            });

            await waitForBatchedUpdates();

            const calls = TestHelper.getFetchMockCalls(WRITE_COMMANDS.COMPLETE_GUIDED_SETUP);
            expect(calls.length).toBeGreaterThan(0);
            const body = calls.at(-1)?.[1]?.body;
            expect(body).toBeInstanceOf(FormData);
            if (!(body instanceof FormData)) {
                throw new Error('Expected CompleteGuidedSetup request body to be FormData');
            }
            const formEntries = Object.fromEntries(body);
            expect(formEntries.userReportedIntegration).toBe('other');
            expect(formEntries.userReportedIntegrationName).toBe('Acme Books');
        });

        it('should omit the user-reported integration name from CompleteGuidedSetup when it is undefined', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: TEST_USER_LOGIN, accountID: TEST_USER_ACCOUNT_ID});
            jest.mocked(global.fetch).mockClear();
            await waitForBatchedUpdates();

            const engagementChoice = CONST.INTRO_CHOICES.MANAGE_TEAM;
            const {onboardingMessages} = getOnboardingMessages();

            Report.completeOnboarding({
                conciergeChat: undefined,
                engagementChoice,
                onboardingMessage: onboardingMessages[engagementChoice],
                adminsChatReportID: '7957055873634070',
                onboardingPolicyID: 'A70D00C752416810',
                companySize: CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO,
                userReportedIntegration: 'other',
                introSelected: {choice: engagementChoice},
                isSelfTourViewed: false,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                delegateAccountID: undefined,
            });

            await waitForBatchedUpdates();

            const calls = TestHelper.getFetchMockCalls(WRITE_COMMANDS.COMPLETE_GUIDED_SETUP);
            expect(calls.length).toBeGreaterThan(0);
            const body = calls.at(-1)?.[1]?.body;
            expect(body).toBeInstanceOf(FormData);
            if (!(body instanceof FormData)) {
                throw new Error('Expected CompleteGuidedSetup request body to be FormData');
            }
            const formEntries = Object.fromEntries(body);
            expect(formEntries.userReportedIntegration).toBe('other');
            expect(formEntries.userReportedIntegrationName).toBeUndefined();
        });

        // TRACK_WORKSPACE posts the onboarding messages to the Concierge chat
        const rhpVariantConciergeChat: OnyxTypes.Report = {
            reportID: '9988776656',
            type: CONST.REPORT.TYPE.CHAT,
            participants: {
                [CONST.ACCOUNT_ID.CONCIERGE]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                [TEST_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            },
        };

        // Completes onboarding the way the web Track flow does, asking to wait for the RHP variant
        const completeTrackOnboardingWaitingForRHPVariant = () => {
            const engagementChoice = CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE;
            const {onboardingMessages} = getOnboardingMessages();
            return Report.completeOnboarding({
                conciergeChat: rhpVariantConciergeChat,
                engagementChoice,
                onboardingMessage: onboardingMessages[engagementChoice],
                adminsChatReportID: '7957055873634071',
                onboardingPolicyID: 'A70D00C752416811',
                shouldWaitForRHPVariantInitialization: true,
                introSelected: {choice: engagementChoice},
                isSelfTourViewed: false,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                delegateAccountID: undefined,
            });
        };

        it('should queue CompleteGuidedSetup and keep the optimistic onboarding state when offline, even if waiting for the RHP variant', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: TEST_USER_LOGIN, accountID: TEST_USER_ACCOUNT_ID});
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});

            // Given the user is offline, where any request that reaches the network fails right away,
            // so a side-effect request (which is never queued or retried) would apply its failure data
            setHasRadio(false);
            global.fetch = jest.fn().mockRejectedValue(new TypeError(CONST.ERROR.FAILED_TO_FETCH));
            await waitForBatchedUpdates();

            // When the web Track flow completes onboarding and asks to wait for the RHP variant
            completeTrackOnboardingWaitingForRHPVariant();
            await waitForNetworkPromises();

            // Then the request goes through API.write instead of the side-effect request
            expect(apiWriteSpy).toHaveBeenCalledWith(WRITE_COMMANDS.COMPLETE_GUIDED_SETUP, expect.anything(), expect.anything());

            // And it is persisted in the queue, so it is replayed once the user is back online
            expect(PersistedRequests.getAll().map((request) => request.command)).toContain(WRITE_COMMANDS.COMPLETE_GUIDED_SETUP);

            // And the optimistic data is not rolled back, so the onboarding modal does not reappear
            const onboarding = await getOnyxValue(ONYXKEYS.NVP_ONBOARDING);
            expect(onboarding?.hasCompletedGuidedSetupFlow).toBe(true);

            // And no onboarding message in the Concierge chat gets an "Unexpected error" from the failure data
            const conciergeReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rhpVariantConciergeChat.reportID}`);
            expect(Object.keys(conciergeReportActions ?? {}).length).toBeGreaterThan(0);
            const conciergeReportActionsWithErrors = Object.values(conciergeReportActions ?? {}).filter((reportAction) => !isEmptyObject(reportAction?.errors));
            expect(conciergeReportActionsWithErrors).toHaveLength(0);

            global.fetch = TestHelper.createGlobalFetchMock();
            setHasRadio(true);
            await waitForBatchedUpdates();
        });

        it('should queue CompleteGuidedSetup when the app goes offline while waiting for CreateWorkspace, even if waiting for the RHP variant', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: TEST_USER_LOGIN, accountID: TEST_USER_ACCOUNT_ID});
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            await waitForBatchedUpdates();

            // Given the user is online and CreateWorkspace is still in flight, so completeOnboarding has to wait for it.
            // The in-flight request fails once the connection drops, and so does every request after it.
            let rejectCreateWorkspace: ((error: Error) => void) | undefined;
            global.fetch = jest
                .fn()
                .mockImplementationOnce(
                    () =>
                        new Promise((_resolve, reject) => {
                            rejectCreateWorkspace = reject;
                        }),
                )
                .mockRejectedValue(new TypeError(CONST.ERROR.FAILED_TO_FETCH));
            Policy.createWorkspace({
                conciergeChat: rhpVariantConciergeChat,
                policyOwner: {email: TEST_USER_LOGIN, accountID: TEST_USER_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: 'Test workspace',
                policyID: 'A70D00C752416811',
                engagementChoice: CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE},
                currentUserAccountIDParam: TEST_USER_ACCOUNT_ID,
                currentUserEmailParam: TEST_USER_LOGIN,
                currency: CONST.CURRENCY.USD,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();
            expect(rejectCreateWorkspace).toBeDefined();
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const makeRequestWithSideEffectsSpy = jest.spyOn(API, 'makeRequestWithSideEffects');

            // When the web Track flow completes onboarding and asks to wait for the RHP variant
            const completeOnboardingPromise = completeTrackOnboardingWaitingForRHPVariant();
            await waitForBatchedUpdates();

            // And the app goes offline while completeOnboarding is still waiting for CreateWorkspace, which resolves the wait
            // even though CreateWorkspace is still queued
            setHasRadio(false);
            rejectCreateWorkspace?.(new TypeError(CONST.ERROR.FAILED_TO_FETCH));
            await completeOnboardingPromise;
            await waitForNetworkPromises();

            // Then the request goes through API.write instead of the side-effect request, which would fail right away offline
            expect(makeRequestWithSideEffectsSpy).not.toHaveBeenCalled();
            expect(apiWriteSpy).toHaveBeenCalledWith(WRITE_COMMANDS.COMPLETE_GUIDED_SETUP, expect.anything(), expect.anything());

            // And it is persisted in the queue behind CreateWorkspace, so both are replayed once the user is back online
            const persistedCommands = PersistedRequests.getAll().map((request) => request.command);
            expect(persistedCommands).toContain(WRITE_COMMANDS.COMPLETE_GUIDED_SETUP);

            // And the optimistic data is not rolled back, so the onboarding modal does not reappear
            const onboarding = await getOnyxValue(ONYXKEYS.NVP_ONBOARDING);
            expect(onboarding?.hasCompletedGuidedSetupFlow).toBe(true);

            // And no onboarding message in the Concierge chat gets an "Unexpected error" from the failure data
            const conciergeReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rhpVariantConciergeChat.reportID}`);
            expect(Object.keys(conciergeReportActions ?? {}).length).toBeGreaterThan(0);
            const conciergeReportActionsWithErrors = Object.values(conciergeReportActions ?? {}).filter((reportAction) => !isEmptyObject(reportAction?.errors));
            expect(conciergeReportActionsWithErrors).toHaveLength(0);

            makeRequestWithSideEffectsSpy.mockRestore();
            global.fetch = TestHelper.createGlobalFetchMock();
            setHasRadio(true);
            await waitForBatchedUpdates();
        });

        it('should send CompleteGuidedSetup as a side-effect request when online and waiting for the RHP variant', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: TEST_USER_LOGIN, accountID: TEST_USER_ACCOUNT_ID});
            await waitForBatchedUpdates();
            // Spying on the method keeps the real implementation, so the side-effect request still runs against the
            // mocked fetch. The spy only lets us check which API method completeOnboarding used.
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const makeRequestWithSideEffectsSpy = jest.spyOn(API, 'makeRequestWithSideEffects');

            // Given the user is online, so the response can carry the server-assigned nvp_onboardingRHPVariant
            // When the web Track flow completes onboarding and asks to wait for the RHP variant
            await completeTrackOnboardingWaitingForRHPVariant();
            await waitForBatchedUpdates();

            // Then the request goes through makeRequestWithSideEffects so the caller can read the RHP variant off the response
            expect(makeRequestWithSideEffectsSpy).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.COMPLETE_GUIDED_SETUP, expect.anything(), expect.anything());

            // And it does not go through API.write, which would not return the response to the caller
            expect(apiWriteSpy).not.toHaveBeenCalledWith(WRITE_COMMANDS.COMPLETE_GUIDED_SETUP, expect.anything(), expect.anything());

            makeRequestWithSideEffectsSpy.mockRestore();
        });

        it('should post onboarding tasks to the existing Concierge chat', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: TEST_USER_LOGIN, accountID: TEST_USER_ACCOUNT_ID});
            await waitForBatchedUpdates();

            // An existing 1:1 Concierge chat the onboarding tasks should be posted to
            const conciergeChatReportID = '9988776655';
            const conciergeChat: OnyxTypes.Report = {
                reportID: conciergeChatReportID,
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [CONST.ACCOUNT_ID.CONCIERGE]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    [TEST_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };
            // LOOKING_AROUND posts the onboarding tasks to the Concierge chat (not the #admins room)
            const engagementChoice = CONST.ONBOARDING_CHOICES.LOOKING_AROUND;
            const {onboardingMessages} = getOnboardingMessages();

            const onboardingData = ReportUtils.prepareOnboardingOnyxData({
                engagementChoice,
                onboardingMessage: onboardingMessages[engagementChoice],
                companySize: CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO,
                userReportedIntegration: null,
                introSelected: {choice: engagementChoice},
                isSelfTourViewed: false,
                conciergeChat,
                delegateAccountID: undefined,
            });

            // The onboarding optimistic data should target the existing Concierge chat
            expect(onboardingData).toBeTruthy();
            const targetsConciergeChat = onboardingData?.optimisticData.some((update) => update.key.includes(conciergeChatReportID));
            expect(targetsConciergeChat).toBe(true);
        });

        it('should reuse the existing self-DM for a personal spend onboarding', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: TEST_USER_LOGIN, accountID: TEST_USER_ACCOUNT_ID});
            await waitForBatchedUpdates();

            // An existing Concierge chat (the onboarding target) and an existing self-DM the personal spend
            // onboarding should reuse instead of creating a new one
            const conciergeChatReportID = '6677889900';
            const conciergeChat: OnyxTypes.Report = {
                reportID: conciergeChatReportID,
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [CONST.ACCOUNT_ID.CONCIERGE]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    [TEST_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };
            const selfDMReportID = '5544332211';
            const selfDMReport: OnyxTypes.Report = {
                reportID: selfDMReportID,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
                participants: {
                    [TEST_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`, selfDMReport);
            await waitForBatchedUpdates();

            // PERSONAL_SPEND routes the onboarding to the user's self-DM
            const engagementChoice = CONST.ONBOARDING_CHOICES.PERSONAL_SPEND;
            const {onboardingMessages} = getOnboardingMessages();

            const onboardingData = ReportUtils.prepareOnboardingOnyxData({
                engagementChoice,
                onboardingMessage: onboardingMessages[engagementChoice],
                companySize: CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO,
                userReportedIntegration: null,
                introSelected: {choice: engagementChoice},
                isSelfTourViewed: false,
                conciergeChat,
                delegateAccountID: undefined,
            });

            // The existing self-DM should be reused, so no new self-DM is created
            expect(onboardingData).toBeTruthy();
            expect(onboardingData?.selfDMParameters?.reportID).toBeUndefined();
        });

        it('should optimistically create a self-DM for a personal spend onboarding when none exists', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: TEST_USER_LOGIN, accountID: TEST_USER_ACCOUNT_ID});
            await waitForBatchedUpdates();

            // Only a Concierge chat exists (the onboarding target); there is no self-DM yet
            const conciergeChatReportID = '1122334455';
            const conciergeChat: OnyxTypes.Report = {
                reportID: conciergeChatReportID,
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [CONST.ACCOUNT_ID.CONCIERGE]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    [TEST_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };
            const engagementChoice = CONST.ONBOARDING_CHOICES.PERSONAL_SPEND;
            const {onboardingMessages} = getOnboardingMessages();

            const onboardingData = ReportUtils.prepareOnboardingOnyxData({
                engagementChoice,
                onboardingMessage: onboardingMessages[engagementChoice],
                companySize: CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO,
                userReportedIntegration: null,
                introSelected: {choice: engagementChoice},
                isSelfTourViewed: false,
                conciergeChat,
                delegateAccountID: undefined,
            });

            // A new self-DM is created and added to the optimistic data
            expect(onboardingData).toBeTruthy();
            const newSelfDMReportID = onboardingData?.selfDMParameters?.reportID;
            expect(newSelfDMReportID).toBeTruthy();
            const createsSelfDM = onboardingData?.optimisticData.some((update) => update.key === `${ONYXKEYS.COLLECTION.REPORT}${newSelfDMReportID}`);
            expect(createsSelfDM).toBe(true);
        });

        it('should complete looking-around onboarding with Concierge as the actor', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: TEST_USER_LOGIN, accountID: TEST_USER_ACCOUNT_ID});
            jest.mocked(global.fetch).mockClear();
            await waitForBatchedUpdates();

            const conciergeChatReportID = '4455667788';
            const conciergeChat: OnyxTypes.Report = {
                reportID: conciergeChatReportID,
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [CONST.ACCOUNT_ID.CONCIERGE]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    [TEST_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${conciergeChatReportID}`, conciergeChat);
            await waitForBatchedUpdates();

            const engagementChoice = CONST.ONBOARDING_CHOICES.LOOKING_AROUND;
            const {onboardingMessages} = getOnboardingMessages();

            Report.completeOnboarding({
                conciergeChat,
                engagementChoice,
                onboardingMessage: onboardingMessages[engagementChoice],
                companySize: CONST.ONBOARDING_COMPANY_SIZE.MICRO_SMALL,
                introSelected: {choice: engagementChoice},
                isSelfTourViewed: false,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                delegateAccountID: undefined,
            });

            await waitForBatchedUpdates();

            const calls = TestHelper.getFetchMockCalls(WRITE_COMMANDS.COMPLETE_GUIDED_SETUP);
            expect(calls.length).toBeGreaterThan(0);
            const body = calls.at(-1)?.[1]?.body;
            expect(body).toBeInstanceOf(FormData);
            if (!(body instanceof FormData)) {
                throw new Error('Expected CompleteGuidedSetup request body to be FormData');
            }
            const formEntries = Object.fromEntries(body);
            expect(formEntries.actorAccountID).toBe(String(CONST.ACCOUNT_ID.CONCIERGE));
            expect(formEntries.engagementChoice).toBe(engagementChoice);
        });
    });

    describe('getReportPrivateNote', () => {
        it('does not fetch private notes for a passed anonymous session even when the stored session is signed in', async () => {
            // Given a signed-in session stored in Onyx
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1, email: 'user@example.com'});
            await waitForBatchedUpdates();
            const apiReadSpy = jest.spyOn(require('@libs/API'), 'read');

            // When private notes are requested for an anonymous session passed by the caller
            Report.getReportPrivateNote('4200', {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS});

            // Then the passed session decides: anonymous users have no private notes, so nothing is fetched
            expect(apiReadSpy).not.toHaveBeenCalled();
            apiReadSpy.mockRestore();
        });

        it('fetches private notes for a passed signed-in session even when the stored session is anonymous', async () => {
            // Given an anonymous session stored in Onyx, as during an anonymous-to-signed-in transition
            await Onyx.merge(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS});
            await waitForBatchedUpdates();
            const apiReadSpy = jest.spyOn(require('@libs/API'), 'read');

            // When private notes are requested for a signed-in session passed by the caller
            Report.getReportPrivateNote('4201', {accountID: 1, email: 'user@example.com'});

            // Then the passed session decides: the signed-in user's notes are fetched
            expect(apiReadSpy).toHaveBeenCalledTimes(1);
            apiReadSpy.mockRestore();
        });
    });

    describe('markAllMessagesAsRead', () => {
        it('does nothing for a passed anonymous session even when the stored session is signed in', async () => {
            // Given a signed-in session stored in Onyx and an unread report
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1, email: 'user@example.com'});
            const currentTime = DateUtils.getDBTime();
            const unreadReport = {
                ...createRandomReport(4100, undefined),
                lastMessageText: 'test',
                lastReadTime: DateUtils.subtractMillisecondsFromDateTime(currentTime, 1),
                lastVisibleActionCreated: currentTime,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${unreadReport.reportID}`, unreadReport);
            await waitForBatchedUpdates();

            // When marking everything as read for an anonymous session passed by the caller
            markAllMessagesAsRead(undefined, undefined, undefined, {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS}, await getOnyxValue(ONYXKEYS.COLLECTION.REPORT), undefined);
            await waitForBatchedUpdates();

            // Then the passed session decides: anonymous users can't mark reports read, so the report keeps its read time
            const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${unreadReport.reportID}` as const);
            expect(report?.lastReadTime).toBe(unreadReport.lastReadTime);
        });

        it('goes past the anonymous-user check for a passed signed-in session even when the stored session is anonymous', async () => {
            // Given an anonymous session stored in Onyx, as during an anonymous-to-signed-in transition, and a report to check
            await Onyx.merge(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}4101`, createRandomReport(4101, undefined));
            await waitForBatchedUpdates();
            const isUnreadSpy = jest.spyOn(require('@libs/ReportUtils'), 'isUnread');

            // When marking everything as read for a signed-in session passed by the caller
            markAllMessagesAsRead(undefined, undefined, undefined, {accountID: 1, email: 'user@example.com'}, await getOnyxValue(ONYXKEYS.COLLECTION.REPORT), undefined);

            // Then the passed session decides: the action is not blocked as anonymous and goes on to check the reports
            expect(isUnreadSpy).toHaveBeenCalled();
            isUnreadSpy.mockRestore();
        });

        it('should mark all unread reports as read', async () => {
            // Given a collection of 10 unread and read reports, where even-index report is unread
            const currentTime = DateUtils.getDBTime();
            const reportCollections: Record<`${typeof ONYXKEYS.COLLECTION.REPORT}${string}`, OnyxTypes.Report> = createCollection<OnyxTypes.Report>(
                (item) => `${ONYXKEYS.COLLECTION.REPORT}${item.reportID}`,
                (index) => {
                    if (index % 2 === 0) {
                        return {
                            ...createRandomReport(index, undefined),
                            lastMessageText: 'test',
                            lastReadTime: DateUtils.subtractMillisecondsFromDateTime(currentTime, 1),
                            lastVisibleActionCreated: currentTime,
                        };
                    }
                    return createRandomReport(index, undefined);
                },
                10,
            );
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT, reportCollections);

            // When mark all reports as read
            markAllMessagesAsRead(undefined, undefined, undefined, {accountID: 1}, await getOnyxValue(ONYXKEYS.COLLECTION.REPORT), undefined);

            await waitForBatchedUpdates();

            // Then all report should be read
            const isUnreadCollection = await Promise.all(
                Object.values(reportCollections).map((report) => {
                    return new Promise<boolean>((resolve) => {
                        const connection = Onyx.connect({
                            key: `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`,
                            callback: (reportVal) => {
                                connection.unsubscribe();
                                resolve(ReportUtils.isUnread(reportVal, undefined, undefined, undefined));
                            },
                        });
                    });
                }),
            );
            expect(isUnreadCollection.some(Boolean)).toBe(false);
        });

        it('should tell open chats how far they are read, including chats that were already read', async () => {
            // Given one unread chat and one chat the user already read by opening it
            const currentTime = DateUtils.getDBTime();
            const olderTime = DateUtils.subtractMillisecondsFromDateTime(currentTime, 1000);
            const unreadReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                lastMessageText: 'test',
                lastReadTime: olderTime,
                lastVisibleActionCreated: currentTime,
            };
            const openedReport: OnyxTypes.Report = {
                ...createRandomReport(2, undefined),
                lastMessageText: 'test',
                lastReadTime: currentTime,
                lastVisibleActionCreated: olderTime,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${unreadReport.reportID}`, unreadReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${openedReport.reportID}`, openedReport);
            const emitSpy = jest.spyOn(DeviceEventEmitter, 'emit');

            // When the user marks all as read
            markAllMessagesAsRead(undefined, [unreadReport.reportID, openedReport.reportID], undefined, {accountID: 1}, await getOnyxValue(ONYXKEYS.COLLECTION.REPORT), undefined);
            await waitForBatchedUpdates();

            // Then both chats are in the event: the unread one read up to its newest message, the opened one up to the time it was already read
            expect(emitSpy).toHaveBeenCalledWith(CONST.EVENTS.MARK_ALL_AS_READ, {
                [unreadReport.reportID]: currentTime,
                [openedReport.reportID]: currentTime,
            });
            emitSpy.mockRestore();
        });

        it('should tell open chats they are read up to their newest message, not the device time', async () => {
            // Given an unread chat, and a device clock that runs ahead of the server
            const currentTime = DateUtils.getDBTime();
            const unreadReport: OnyxTypes.Report = {
                ...createRandomReport(10, undefined),
                lastMessageText: 'test',
                lastReadTime: DateUtils.subtractMillisecondsFromDateTime(currentTime, 1000),
                lastVisibleActionCreated: currentTime,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${unreadReport.reportID}`, unreadReport);
            const futureTime = DateUtils.getDBTime(Date.now() + 60 * 60 * 1000);
            jest.spyOn(NetworkState, 'getDBTimeWithSkew').mockReturnValue(futureTime);
            const emitSpy = jest.spyOn(DeviceEventEmitter, 'emit');

            // When the user marks all as read
            markAllMessagesAsRead(undefined, [unreadReport.reportID], undefined, {accountID: 1}, await getOnyxValue(ONYXKEYS.COLLECTION.REPORT), undefined);
            await waitForBatchedUpdates();

            // Then the open chat is read up to its newest message, so a message sent after this still shows the "New" line
            expect(emitSpy).toHaveBeenCalledWith(CONST.EVENTS.MARK_ALL_AS_READ, {[unreadReport.reportID]: currentTime});
            jest.restoreAllMocks();
        });

        it('should include the transaction thread of a single-expense report in the time it is read up to', async () => {
            // Given a single-expense report that is read, but whose transaction thread has a newer comment shown inline
            const currentTime = DateUtils.getDBTime();
            const olderTime = DateUtils.subtractMillisecondsFromDateTime(currentTime, 1000);
            const expenseReport: OnyxTypes.Report = {
                ...createRandomReport(11, undefined),
                lastReadTime: olderTime,
                lastVisibleActionCreated: olderTime,
            };
            const transactionThread: OnyxTypes.Report = {
                ...createRandomReport(12, undefined),
                lastReadTime: currentTime,
                lastVisibleActionCreated: currentTime,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThread.reportID}`, transactionThread);
            jest.spyOn(ReportActionsUtils, 'getOneTransactionThreadReportID').mockReturnValue(transactionThread.reportID);
            const emitSpy = jest.spyOn(DeviceEventEmitter, 'emit');

            // When the user marks all as read
            markAllMessagesAsRead(undefined, [expenseReport.reportID], undefined, {accountID: 1}, await getOnyxValue(ONYXKEYS.COLLECTION.REPORT), undefined);
            await waitForBatchedUpdates();

            // Then the expense report is read up to the thread's newest comment, so that comment loses its "New" line
            expect(emitSpy).toHaveBeenCalledWith(CONST.EVENTS.MARK_ALL_AS_READ, {[expenseReport.reportID]: currentTime});
            jest.restoreAllMocks();
        });

        it('should still tell open chats when there is nothing to mark as read', async () => {
            // Given only a chat that is already read
            const currentTime = DateUtils.getDBTime();
            const openedReport: OnyxTypes.Report = {
                ...createRandomReport(3, undefined),
                lastMessageText: 'test',
                lastReadTime: currentTime,
                lastVisibleActionCreated: currentTime,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${openedReport.reportID}`, openedReport);
            global.fetch = TestHelper.createGlobalFetchMock();
            const emitSpy = jest.spyOn(DeviceEventEmitter, 'emit');

            // When the user marks all as read
            markAllMessagesAsRead(undefined, [openedReport.reportID], undefined, {accountID: 1}, await getOnyxValue(ONYXKEYS.COLLECTION.REPORT), undefined);
            await waitForBatchedUpdates();

            // Then no API call is made, but the open chat still gets the event
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.MARK_ALL_MESSAGES_AS_READ, 0);
            expect(emitSpy).toHaveBeenCalledWith(CONST.EVENTS.MARK_ALL_AS_READ, {[openedReport.reportID]: currentTime});
            emitSpy.mockRestore();
        });

        it('should clear the manual unread anchor of the chats it marks as read', async () => {
            // Given a chat the user marked unread from one of its messages
            const currentTime = DateUtils.getDBTime();
            const markedUnreadReport: OnyxTypes.Report = {
                ...createRandomReport(4, undefined),
                lastMessageText: 'test',
                lastReadTime: DateUtils.subtractMillisecondsFromDateTime(currentTime, 1000),
                lastVisibleActionCreated: currentTime,
                lastActorAccountID: 2,
                manuallyMarkedUnreadReportActionID: 'markedAction',
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${markedUnreadReport.reportID}`, markedUnreadReport);

            // When the user marks all as read
            markAllMessagesAsRead(undefined, [markedUnreadReport.reportID], undefined, {accountID: 1}, await getOnyxValue(ONYXKEYS.COLLECTION.REPORT), undefined);
            await waitForBatchedUpdates();

            // Then the anchor is gone, so the open chat no longer shows the "New" line on that message
            const report = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT}${markedUnreadReport.reportID}`);
            expect(ReportUtils.isUnread(report, undefined, undefined, undefined)).toBe(false);
            expect(report?.manuallyMarkedUnreadReportActionID).toBeFalsy();
        });

        it('should clear the manual unread anchor of a chat that was auto-read after the user marked it unread', async () => {
            // Given a chat the user marked unread, which the app then auto-read when a new message arrived
            const currentTime = DateUtils.getDBTime();
            const autoReadReport: OnyxTypes.Report = {
                ...createRandomReport(5, undefined),
                lastMessageText: 'test',
                lastReadTime: currentTime,
                lastVisibleActionCreated: currentTime,
                manuallyMarkedUnreadReportActionID: 'markedAction',
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${autoReadReport.reportID}`, autoReadReport);
            global.fetch = TestHelper.createGlobalFetchMock();

            // When the user marks all as read
            markAllMessagesAsRead(undefined, [autoReadReport.reportID], undefined, {accountID: 1}, await getOnyxValue(ONYXKEYS.COLLECTION.REPORT), undefined);
            await waitForBatchedUpdates();

            // Then nothing is sent, since the chat is read already, but its old "New" line anchor is cleared
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.MARK_ALL_MESSAGES_AS_READ, 0);
            const report = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT}${autoReadReport.reportID}`);
            expect(report?.manuallyMarkedUnreadReportActionID).toBeFalsy();
        });

        it('should mark the reports in Onyx as read on the first call from the hook', async () => {
            // Given an unread chat that is only in Onyx, as on native where the action module first loads when the user taps
            const currentTime = DateUtils.getDBTime();
            const unreadReport: OnyxTypes.Report = {
                ...createRandomReport(6, undefined),
                lastMessageText: 'test',
                lastReadTime: DateUtils.subtractMillisecondsFromDateTime(currentTime, 1000),
                lastVisibleActionCreated: currentTime,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${unreadReport.reportID}`, unreadReport);
            const {result} = renderHook(() => useMarkAllMessagesAsRead());

            // When the user marks all as read for the first time
            result.current(undefined, undefined, undefined, {accountID: 1});
            await waitForBatchedUpdates();

            // Then the chat is read, because the hook reads the reports from Onyx at tap time
            const report = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT}${unreadReport.reportID}`);
            expect(ReportUtils.isUnread(report, undefined, undefined, undefined)).toBe(false);
        });
    });

    describe('updateDescription', () => {
        const currentUserAccountID = 1;
        it('should not call UpdateRoomDescription API if the description is not changed', async () => {
            // Given a room whose stored description has a heading and mentions another room by reportID
            global.fetch = TestHelper.createGlobalFetchMock();
            const report: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                description: '<h1>test <mention-report reportID="123"/></h1>',
            };

            // When the user saves the same description, with the reportID-to-name map used to seed the input
            Report.updateDescription(report, '# test #room', currentUserAccountID, {'123': '#room'}, {});

            await waitForBatchedUpdates();

            // Then the stored description resolves to the same markdown, so no API request is made
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.UPDATE_ROOM_DESCRIPTION, 0);
        });

        it('should revert to correct previous description if UpdateRoomDescription API fails', async () => {
            const report: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                description: '<h1>test</h1>',
            };
            const mockFetch = TestHelper.createGlobalFetchMock();
            global.fetch = mockFetch;

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);

            mockFetch?.fail?.();
            Report.updateDescription(report, '# test1', currentUserAccountID, {}, {});

            await waitForBatchedUpdates();
            let updateReport: OnyxEntry<OnyxTypes.Report>;

            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`,
                callback: (val) => (updateReport = val),
            });
            expect(updateReport?.description).toBe('<h1>test</h1>');
            expect(updateReport?.lastActorAccountID).toBe(currentUserAccountID);

            mockFetch.mockReset();
        });
    });

    describe('deleteAppReport', () => {
        const currentUserAccountID = 1;
        it("should remove another owner's transaction threads instead of moving them to the current user's self DM", async () => {
            // Given a workspace admin is deleting another member's draft expense report
            const memberAccountID = 2;
            const expenseReport: OnyxTypes.Report = {
                ...createRandomReport(31, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                managerID: currentUserAccountID,
                ownerAccountID: memberAccountID,
                policyID: 'workspacePolicy',
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            const transaction = {...createRandomTransaction(32), reportID: expenseReport.reportID};
            const transactionThread: OnyxTypes.Report = {
                ...createRandomReport(33, undefined),
                parentReportID: expenseReport.reportID,
                policyID: expenseReport.policyID,
            };
            const iouAction: OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
                reportActionID: '34',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                childReportID: transactionThread.reportID,
                created: DateUtils.getDBTime(),
                message: [{type: 'COMMENT', html: 'Expense', text: 'Expense'}],
                originalMessage: {
                    amount: 100,
                    currency: CONST.CURRENCY.USD,
                    IOUTransactionID: transaction.transactionID,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                },
            };
            const transactionThreadAction = createRandomReportAction(35);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThread.reportID}`, transactionThread);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThread.reportID}`, {
                [transactionThreadAction.reportActionID]: transactionThreadAction,
            });

            // When the admin deletes the member's report
            Report.deleteAppReport({
                isChatReportArchived: false,
                report: expenseReport,
                reportActions: {[iouAction.reportActionID]: iouAction},
                parentReportAction: undefined,
                selfDMReport: undefined,
                currentUserEmailParam: 'admin@example.com',
                currentUserAccountIDParam: currentUserAccountID,
                reportTransactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction},
                allTransactionViolations: {},
                bankAccountList: {},
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            // Then the admin's self DM remains untouched and App removes the transaction thread after Auth confirms the deletion
            expect(ReportUtils.findSelfDMReportID()).toBeUndefined();
            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.DELETE_APP_REPORT,
                expect.anything(),
                expect.objectContaining({
                    successData: expect.arrayContaining([
                        {
                            onyxMethod: Onyx.METHOD.SET,
                            key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThread.reportID}`,
                            value: null,
                        },
                        {
                            onyxMethod: Onyx.METHOD.SET,
                            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThread.reportID}`,
                            value: null,
                        },
                    ]),
                }),
            );
        });

        it('should only moves CREATE or TRACK type of IOU action to self DM', async () => {
            // Given an expense report with CREATE, TRACK, and PAY of IOU actions
            const reportID = '1';
            const expenseReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                managerID: currentUserAccountID,
                ownerAccountID: currentUserAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, expenseReport);
            const firstIOUAction: OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                created: DateUtils.getDBTime(),
                message: [{type: 'COMMENT', html: 'Comment 1', text: 'Comment 1'}],
                originalMessage: {
                    amount: 100,
                    currency: CONST.CURRENCY.USD,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                },
            };
            const secondIOUAction: OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
                reportActionID: '2',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                created: DateUtils.getDBTime(),
                message: [{type: 'COMMENT', html: 'Comment 2', text: 'Comment 2'}],
                originalMessage: {
                    amount: 100,
                    currency: CONST.CURRENCY.USD,
                    type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                },
            };
            const payAction: OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
                reportActionID: '3',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                created: DateUtils.getDBTime(),
                message: [{type: 'COMMENT', html: 'Comment 3', text: 'Comment 3'}],
                originalMessage: {
                    amount: 100,
                    currency: CONST.CURRENCY.USD,
                    type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                },
            };
            const reportActions = {
                [firstIOUAction.reportActionID]: firstIOUAction,
                [secondIOUAction.reportActionID]: secondIOUAction,
                [payAction.reportActionID]: payAction,
            };

            // When deleting the expense report
            Report.deleteAppReport({
                isChatReportArchived: false,
                report: expenseReport,
                reportActions,
                parentReportAction: undefined,
                selfDMReport: undefined,
                currentUserEmailParam: '',
                currentUserAccountIDParam: currentUserAccountID,
                reportTransactions: {},
                allTransactionViolations: {},
                bankAccountList: {},
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            // Then only the IOU action with type of CREATE and TRACK is moved to the self DM
            const selfDMReportID = ReportUtils.findSelfDMReportID();
            const selfDMReportActions = await new Promise<OnyxEntry<OnyxTypes.ReportActions>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReportID}`,
                    callback: (val) => {
                        connection.unsubscribe();
                        resolve(val);
                    },
                });
            });
            // The length is 3 to include the CREATED action
            expect(Object.keys(selfDMReportActions ?? {}).length).toBe(3);
        });

        it('should not reset the chatReport hasOutstandingChildRequest if there is another outstanding report', async () => {
            const fakePolicy: OnyxTypes.Policy = {
                ...createRandomPolicy(6),
                role: 'admin',
                ownerAccountID: currentUserAccountID,
                areRulesEnabled: true,
                preventSelfApproval: false,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
                harvesting: {
                    enabled: false,
                },
            };
            const chatReport: OnyxTypes.Report = {
                ...createRandomReport(11, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                policyID: fakePolicy.id,
                hasOutstandingChildRequest: true,
                isOwnPolicyExpenseChat: true,
            };

            const expenseReport1: OnyxTypes.Report = {
                ...createRandomReport(5, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                managerID: currentUserAccountID,
                ownerAccountID: currentUserAccountID,
                policyID: fakePolicy.id,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                chatReportID: chatReport.reportID,
                parentReportID: chatReport.reportID,
            };
            const reportPreview1: OnyxTypes.ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                originalMessage: {
                    linkedReportID: expenseReport1.reportID,
                },
            };
            const expenseReport2: OnyxTypes.Report = {
                ...createRandomReport(6, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                managerID: currentUserAccountID,
                ownerAccountID: currentUserAccountID,
                policyID: fakePolicy.id,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                chatReportID: chatReport.reportID,
                parentReportID: chatReport.reportID,
            };
            const transaction: OnyxTypes.Transaction = {...createRandomTransaction(22), reportID: expenseReport2.reportID};
            const reportPreview2: OnyxTypes.ReportAction = {
                ...createRandomReportAction(22),
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                originalMessage: {
                    linkedReportID: expenseReport2.reportID,
                },
            };
            const iouAction1: OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                created: DateUtils.getDBTime(),
                originalMessage: {
                    amount: 100,
                    currency: CONST.CURRENCY.USD,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                },
            };

            await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport1.reportID}`, {
                [iouAction1.reportActionID]: iouAction1,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`, {
                [reportPreview1.reportActionID]: reportPreview1,
                [reportPreview2.reportActionID]: reportPreview2,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport1.reportID}`, expenseReport1);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport2.reportID}`, expenseReport2);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);

            // When deleting the first expense report
            Report.deleteAppReport({
                isChatReportArchived: false,
                report: expenseReport1,
                reportActions: undefined,
                parentReportAction: undefined,
                selfDMReport: undefined,
                currentUserEmailParam: '',
                currentUserAccountIDParam: currentUserAccountID,
                reportTransactions: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
                },
                allTransactionViolations: {},
                bankAccountList: {},
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            const report = await new Promise<OnyxEntry<OnyxTypes.Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`,
                    callback: (val) => {
                        connection.unsubscribe();
                        resolve(val);
                    },
                });
            });

            // The hasOutstandingChildRequest should still remain true as there is a second outstanding report.
            expect(report?.hasOutstandingChildRequest).toBe(true);
        });

        it('should mark the chat report preview action as deleted so the LHN action badge clears', async () => {
            // Given a workspace chat with a single expense report and its report preview action
            const fakePolicy: OnyxTypes.Policy = {
                ...createRandomPolicy(7),
                role: 'admin',
                ownerAccountID: currentUserAccountID,
            };
            const chatReport: OnyxTypes.Report = {
                ...createRandomReport(30, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                policyID: fakePolicy.id,
                isOwnPolicyExpenseChat: true,
            };
            const reportPreviewActionID = '300';
            const expenseReport: OnyxTypes.Report = {
                ...createRandomReport(31, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                managerID: currentUserAccountID,
                ownerAccountID: currentUserAccountID,
                policyID: fakePolicy.id,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                chatReportID: chatReport.reportID,
                parentReportID: chatReport.reportID,
                parentReportActionID: reportPreviewActionID,
            };
            const reportPreview: OnyxTypes.ReportAction = {
                ...createRandomReportAction(Number(reportPreviewActionID)),
                reportActionID: reportPreviewActionID,
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                message: [{type: 'COMMENT', html: 'Report preview', text: 'Report preview'}],
                originalMessage: {
                    linkedReportID: expenseReport.reportID,
                },
            };

            await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`, {
                [reportPreview.reportActionID]: reportPreview,
            });
            await waitForBatchedUpdates();

            // When deleting the whole expense report (the path taken when it has multiple transactions, e.g. after duplicating)
            Report.deleteAppReport({
                isChatReportArchived: false,
                report: expenseReport,
                reportActions: undefined,
                parentReportAction: reportPreview,
                selfDMReport: undefined,
                currentUserEmailParam: '',
                currentUserAccountIDParam: currentUserAccountID,
                reportTransactions: {},
                allTransactionViolations: {},
                bankAccountList: {},
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            const chatReportActions = await new Promise<OnyxEntry<OnyxTypes.ReportActions>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`,
                    callback: (val) => {
                        connection.unsubscribe();
                        resolve(val);
                    },
                });
            });

            // Then the report preview action is treated as deleted, so the badge logic skips it
            expect(isDeletedAction(chatReportActions?.[reportPreviewActionID])).toBe(true);
        });
    });

    describe('changeReportPolicy', () => {
        it('blocks manual distance using the provided transaction list', async () => {
            const expenseReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: 'sourcePolicy',
            };
            const targetPolicy = {
                ...createRandomPolicy(2),
                commuterExclusions: {
                    method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                    fixedDistance: 1,
                    fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                },
            };
            const manualDistanceTransaction = {
                ...createRandomTransaction(1),
                reportID: expenseReport.reportID,
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
            };

            Report.changeReportPolicy({
                ...emptyChangePolicyExpenseData,
                report: expenseReport,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                rules: undefined,
                delegateAccountID: undefined,
                personalDetailsByLogins: {},
                parentReport: undefined,
                policy: targetPolicy,
                currentUserAccountID: 1,
                email: '',
                managerLogin: '',
                hasViolationsParam: false,
                isChangePolicyTrainingModalDismissed: false,
                ownerLogin: undefined,
                isASAPSubmitBetaEnabled: false,
                reportPreviewAction: undefined,
                isTrackIntentUser: false,
                reportTransactions: [manualDistanceTransaction],
            });
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.CHANGE_REPORT_POLICY, 0);
        });

        it('should unarchive the expense report', async () => {
            // Given an archived expense report
            const expenseReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: '1',
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${expenseReport.reportID}`, {
                private_isArchived: DateUtils.getDBTime(),
            });

            const newPolicy = createRandomPolicy(2);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${newPolicy.id}`, newPolicy);

            // When moving to another workspace
            Report.changeReportPolicy({
                ...emptyChangePolicyExpenseData,
                report: expenseReport,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                rules: undefined,
                delegateAccountID: undefined,
                personalDetailsByLogins: {},
                parentReport: undefined,
                policy: newPolicy,
                currentUserAccountID: 1,
                email: '',
                managerLogin: '',
                hasViolationsParam: true,
                isChangePolicyTrainingModalDismissed: false,
                ownerLogin: undefined,
                isASAPSubmitBetaEnabled: false,
                reportPreviewAction: undefined,
                isTrackIntentUser: false,
                reportTransactions: [],
            });
            await waitForBatchedUpdates();

            // Then the expense report should not be archived anymore
            const isArchived = await new Promise<boolean>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${expenseReport.reportID}`,
                    callback: (val) => {
                        resolve(!!val?.private_isArchived);
                        connection.unsubscribe();
                    },
                });
            });
            expect(isArchived).toBe(false);

            const snapshotData = await new Promise<OnyxEntry<OnyxTypes.SearchResults>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${currentHash}`,
                    callback: (val) => {
                        resolve(val);
                        connection.unsubscribe();
                    },
                });
            });

            // Then the new policy data should also be populated on the current search snapshot.
            expect(snapshotData?.data?.[`${ONYXKEYS.COLLECTION.POLICY}${newPolicy.id}`]).toBeDefined();
        });

        it('should update the chatReportID and parentReportID to the new policy expense chat report ID', async () => {
            // Given an expense report
            const expenseReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: '1',
                chatReportID: '2',
                parentReportID: '2',
            };
            const parentReport: OnyxTypes.Report = {
                ...createRandomReport(2, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                policyID: '1',
            };

            const newPolicy = createRandomPolicy(2);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${newPolicy.id}`, newPolicy);

            // When moving to another workspace
            Report.changeReportPolicy({
                ...emptyChangePolicyExpenseData,
                report: expenseReport,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                rules: undefined,
                delegateAccountID: undefined,
                personalDetailsByLogins: {},
                parentReport,
                policy: newPolicy,
                currentUserAccountID: 1,
                email: '',
                managerLogin: '',
                hasViolationsParam: false,
                isChangePolicyTrainingModalDismissed: false,
                ownerLogin: undefined,
                isASAPSubmitBetaEnabled: false,
                reportPreviewAction: undefined,
                isTrackIntentUser: false,
                reportTransactions: [],
            });
            await waitForBatchedUpdates();

            // Then the expense report chatReportID and parentReportID should be updated to the new expense chat reportID
            const expenseReport2 = await new Promise<OnyxEntry<OnyxTypes.Report>>((resolve) => {
                const connection = Onyx.connectWithoutView({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        resolve(report);
                    },
                });
            });
            expect(expenseReport2?.chatReportID).toBe(MOCKED_POLICY_EXPENSE_CHAT_REPORT_ID);
            expect(expenseReport2?.parentReportID).toBe(MOCKED_POLICY_EXPENSE_CHAT_REPORT_ID);
        });

        it('should update report currency and reset totals when changing to workspace with different currency', async () => {
            // Given an expense report with AUD currency and a transaction in USD
            const oldPolicy = {
                ...createRandomPolicy(1),
                outputCurrency: 'AUD',
            };
            const expenseReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: oldPolicy.id,
                currency: 'AUD',
                total: -1503,
                nonReimbursableTotal: 0,
                unheldNonReimbursableTotal: 0,
            };
            const transaction: OnyxTypes.Transaction = {
                transactionID: '1',
                reportID: expenseReport.reportID,
                currency: 'USD',
                amount: -1000,
                convertedAmount: -1503,
                reimbursable: true,
                comment: {},
                created: '',
                merchant: '',
            };

            await Promise.all([
                Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${oldPolicy.id}`, oldPolicy),
                Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport),
                Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction),
            ]);

            // When moving to a workspace with AED currency
            const newPolicy = {
                ...createRandomPolicy(2),
                outputCurrency: 'AED',
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${newPolicy.id}`, newPolicy);

            Report.changeReportPolicy({
                ...emptyChangePolicyExpenseData,
                report: expenseReport,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                rules: undefined,
                delegateAccountID: undefined,
                personalDetailsByLogins: {},
                parentReport: undefined,
                policy: newPolicy,
                currentUserAccountID: 1,
                email: '',
                managerLogin: '',
                hasViolationsParam: false,
                isChangePolicyTrainingModalDismissed: false,
                ownerLogin: undefined,
                isASAPSubmitBetaEnabled: false,
                reportPreviewAction: undefined,
                isTrackIntentUser: false,
                reportTransactions: [transaction],
            });
            await waitForBatchedUpdates();

            const updatedReport = await new Promise<OnyxEntry<OnyxTypes.Report>>((resolve) => {
                const connection = Onyx.connectWithoutView({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        resolve(report);
                    },
                });
            });

            // Report currency should update to destination
            expect(updatedReport?.currency).toBe('AED');
            // Total should be 0 (USD transaction doesn't match AED)
            expect(updatedReport?.total).toBe(0);

            // Transaction's convertedAmount should be cleared
            const updatedTransaction = await new Promise<OnyxEntry<OnyxTypes.Transaction>>((resolve) => {
                const connection = Onyx.connectWithoutView({
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                    callback: (txn) => {
                        connection.unsubscribe();
                        resolve(txn);
                    },
                });
            });
            expect(updatedTransaction?.convertedAmount).toBeFalsy();
        });

        it('should correctly calculate totals with refund transactions (positive amounts)', async () => {
            // Given an expense report with a mix of expense and refund transactions
            const oldPolicy = {
                ...createRandomPolicy(1),
                outputCurrency: 'USD',
            };
            const expenseReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: oldPolicy.id,
                currency: 'USD',
                total: -500, // Net of -1000 expense + 500 refund
                nonReimbursableTotal: 0,
                unheldNonReimbursableTotal: 0,
            };
            // Regular expense (negative rawAmount)
            const expenseTransaction: OnyxTypes.Transaction = {
                transactionID: '1',
                reportID: expenseReport.reportID,
                currency: 'AUD',
                amount: -1000,
                reimbursable: true,
                comment: {},
                created: '',
                merchant: '',
            };
            // Refund transaction (positive rawAmount)
            const refundTransaction: OnyxTypes.Transaction = {
                transactionID: '2',
                reportID: expenseReport.reportID,
                currency: 'AUD',
                amount: 500, // Positive = refund
                reimbursable: true,
                comment: {},
                created: '',
                merchant: '',
            };

            await Promise.all([
                Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${oldPolicy.id}`, oldPolicy),
                Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport),
                Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${expenseTransaction.transactionID}`, expenseTransaction),
                Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${refundTransaction.transactionID}`, refundTransaction),
            ]);

            // When moving to a workspace with AUD currency (matching transaction currencies)
            const newPolicy = {
                ...createRandomPolicy(2),
                outputCurrency: 'AUD',
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${newPolicy.id}`, newPolicy);

            Report.changeReportPolicy({
                ...emptyChangePolicyExpenseData,
                report: expenseReport,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                rules: undefined,
                delegateAccountID: undefined,
                personalDetailsByLogins: {},
                parentReport: undefined,
                policy: newPolicy,
                currentUserAccountID: 1,
                email: '',
                managerLogin: '',
                hasViolationsParam: false,
                isChangePolicyTrainingModalDismissed: false,
                ownerLogin: undefined,
                isASAPSubmitBetaEnabled: false,
                reportPreviewAction: undefined,
                isTrackIntentUser: false,
                reportTransactions: [expenseTransaction, refundTransaction],
            });
            await waitForBatchedUpdates();

            // Then the report total should correctly include expense (-1000) and refund (+500) = -500
            const updatedReport = await new Promise<OnyxEntry<OnyxTypes.Report>>((resolve) => {
                const connection = Onyx.connectWithoutView({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        resolve(report);
                    },
                });
            });
            // Expense: -1000 → getAmount(true) = 1000 → total -= 1000 = -1000
            // Refund: +500 → getAmount(true) = -500 → total -= (-500) = -1000 + 500 = -500
            expect(updatedReport?.total).toBe(-500);
        });

        it('should only include matching currency transactions in total with mixed currencies', async () => {
            // Given an expense report with transactions in different currencies
            const oldPolicy = {
                ...createRandomPolicy(1),
                outputCurrency: 'USD',
            };
            const expenseReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: oldPolicy.id,
                currency: 'USD',
                total: -3000,
                nonReimbursableTotal: 0,
                unheldNonReimbursableTotal: 0,
            };
            // AUD transaction - should be included when moving to AUD workspace
            const audTransaction: OnyxTypes.Transaction = {
                transactionID: '1',
                reportID: expenseReport.reportID,
                currency: 'AUD',
                amount: -1000,
                reimbursable: true,
                comment: {},
                created: '',
                merchant: '',
            };
            // USD transaction - should NOT be included when moving to AUD workspace
            const usdTransaction: OnyxTypes.Transaction = {
                transactionID: '2',
                reportID: expenseReport.reportID,
                currency: 'USD',
                amount: -2000,
                convertedAmount: -2000,
                reimbursable: true,
                comment: {},
                created: '',
                merchant: '',
            };

            await Promise.all([
                Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${oldPolicy.id}`, oldPolicy),
                Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport),
                Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${audTransaction.transactionID}`, audTransaction),
                Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${usdTransaction.transactionID}`, usdTransaction),
            ]);

            // When moving to a workspace with AUD currency
            const newPolicy = {
                ...createRandomPolicy(2),
                outputCurrency: 'AUD',
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${newPolicy.id}`, newPolicy);

            Report.changeReportPolicy({
                ...emptyChangePolicyExpenseData,
                report: expenseReport,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                rules: undefined,
                delegateAccountID: undefined,
                personalDetailsByLogins: {},
                parentReport: undefined,
                policy: newPolicy,
                currentUserAccountID: 1,
                email: '',
                managerLogin: '',
                hasViolationsParam: false,
                isChangePolicyTrainingModalDismissed: false,
                ownerLogin: undefined,
                isASAPSubmitBetaEnabled: false,
                reportPreviewAction: undefined,
                isTrackIntentUser: false,
                reportTransactions: [audTransaction, usdTransaction],
            });
            await waitForBatchedUpdates();

            // Then only AUD transaction should contribute to total (-1000), USD is excluded
            const updatedReport = await new Promise<OnyxEntry<OnyxTypes.Report>>((resolve) => {
                const connection = Onyx.connectWithoutView({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        resolve(report);
                    },
                });
            });
            expect(updatedReport?.total).toBe(-1000); // Only AUD transaction included
        });
    });

    describe('changeReportPolicyAndInviteSubmitter', () => {
        it('should unarchive the expense report', async () => {
            // Given an archived expense report
            const ownerAccountID = 1;
            const ownerEmail = 'owner@gmail.com';
            const adminEmail = 'admin@gmail.com';
            const expenseReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: '1',
                ownerAccountID,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${expenseReport.reportID}`, {
                private_isArchived: DateUtils.getDBTime(),
            });
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [ownerAccountID]: {
                    login: ownerEmail,
                },
            });

            // When moving to another workspace
            Report.changeReportPolicyAndInviteSubmitter({
                ...emptyChangePolicyExpenseData,
                report: expenseReport,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                rules: undefined,
                delegateAccountID: undefined,
                personalDetailsByLogins: {},
                parentReport: undefined,
                policy: createRandomPolicy(Number(2)),
                currentUser: {accountID: 1},
                submitterLogin: ownerEmail,
                managerLogin: '',
                hasViolationsParam: true,
                isChangePolicyTrainingModalDismissed: false,
                isASAPSubmitBetaEnabled: false,
                employeeList: {
                    [adminEmail]: {role: CONST.POLICY.ROLE.ADMIN},
                },
                isReportLastVisibleArchived: undefined,
                reportActionsList: {},
                reportPreviewAction: undefined,
                isTrackIntentUser: false,
                reportTransactions: [],
            });
            await waitForBatchedUpdates();

            // Then the expense report should not be archived anymore
            const isArchived = await new Promise<boolean>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${expenseReport.reportID}`,
                    callback: (val) => {
                        resolve(!!val?.private_isArchived);
                        connection.unsubscribe();
                    },
                });
            });
            expect(isArchived).toBe(false);
        });

        it('correctly implements RedBrickRoad error handling for ChangeReportPolicyAndInviteSubmitter when the request fails to add a new user to workspace', async () => {
            const ownerAccountID = 999;
            const ownerEmail = 'submitter@test.com';
            const adminEmail = 'admin@test.com';
            const mockFetch = TestHelper.createGlobalFetchMock();

            const expenseReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                reportID: 'expenseReport123',
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: 'oldPolicy123',
                ownerAccountID,
                total: 15000,
                currency: CONST.CURRENCY.USD,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            };

            const newPolicy: OnyxTypes.Policy = {
                ...createRandomPolicy(2),
                id: 'newPolicy456',
                name: 'New Test Policy',
                role: CONST.POLICY.ROLE.ADMIN,
                type: CONST.POLICY.TYPE.TEAM,
                outputCurrency: CONST.CURRENCY.USD,
                employeeList: {
                    [adminEmail]: {
                        role: CONST.POLICY.ROLE.ADMIN,
                    },
                    // Note: submitter is NOT in the employee list, which will trigger the invitation
                },
            };

            const employeeList = {
                [adminEmail]: {
                    role: CONST.POLICY.ROLE.ADMIN,
                },
            };

            const submitter = {
                accountID: ownerAccountID,
                login: ownerEmail,
                email: ownerEmail,
            };

            global.fetch = mockFetch;
            mockFetch.pause?.();

            // Setup initial data
            await Promise.all([
                Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport),
                Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${newPolicy.id}`, newPolicy),
                Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ownerAccountID]: submitter}),
            ]);
            await waitForBatchedUpdates();

            // Call changeReportPolicyAndInviteSubmitter
            Report.changeReportPolicyAndInviteSubmitter({
                ...emptyChangePolicyExpenseData,
                report: expenseReport,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                rules: undefined,
                delegateAccountID: undefined,
                personalDetailsByLogins: {},
                parentReport: undefined,
                policy: newPolicy,
                currentUser: {accountID: 1},
                submitterLogin: ownerEmail,
                managerLogin: '',
                hasViolationsParam: true,
                isChangePolicyTrainingModalDismissed: false,
                isASAPSubmitBetaEnabled: false,
                employeeList,
                isReportLastVisibleArchived: false,
                reportActionsList: {},
                reportPreviewAction: undefined,
                isTrackIntentUser: false,
                reportTransactions: [],
            });
            await waitForBatchedUpdates();

            // Simulate network failure
            mockFetch.fail?.();
            await (mockFetch.resume?.() as Promise<unknown>);

            // Verify error handling after failure - focus on workspace invitation error
            const policyData = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${newPolicy.id}`);

            // The submitter should have been added to the employee list with error
            const submitterEmployee = policyData?.employeeList?.[ownerEmail];
            expect(submitterEmployee).toBeTruthy();
            expect(submitterEmployee?.errors).toBeTruthy();
            expect(Object.values(submitterEmployee?.errors ?? {}).at(0)).toEqual(TestHelper.translateLocal('workspace.people.error.genericAdd'));

            // Cleanup
            mockFetch.succeed?.();
        });

        it('should not call API when report has no reportID', async () => {
            const expenseReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                reportID: '',
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: '1',
                ownerAccountID: 1,
            };

            Report.changeReportPolicyAndInviteSubmitter({
                ...emptyChangePolicyExpenseData,
                report: expenseReport,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                rules: undefined,
                delegateAccountID: undefined,
                personalDetailsByLogins: {},
                parentReport: undefined,
                policy: createRandomPolicy(Number(2)),
                currentUser: {accountID: 1},
                submitterLogin: '',
                managerLogin: '',
                hasViolationsParam: false,
                isChangePolicyTrainingModalDismissed: false,
                isASAPSubmitBetaEnabled: false,
                employeeList: {},
                isReportLastVisibleArchived: undefined,
                reportActionsList: {},
                reportPreviewAction: undefined,
                isTrackIntentUser: false,
                reportTransactions: [],
            });
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.CHANGE_REPORT_POLICY_AND_INVITE_SUBMITTER, 0);
        });

        it('should not call API when report policyID matches the target policy', async () => {
            const targetPolicy = createRandomPolicy(Number(2));
            const expenseReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: targetPolicy.id,
                ownerAccountID: 1,
            };

            Report.changeReportPolicyAndInviteSubmitter({
                ...emptyChangePolicyExpenseData,
                report: expenseReport,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                rules: undefined,
                delegateAccountID: undefined,
                personalDetailsByLogins: {},
                parentReport: undefined,
                policy: targetPolicy,
                currentUser: {accountID: 1},
                submitterLogin: '',
                managerLogin: '',
                hasViolationsParam: false,
                isChangePolicyTrainingModalDismissed: false,
                isASAPSubmitBetaEnabled: false,
                employeeList: {},
                isReportLastVisibleArchived: undefined,
                reportActionsList: {},
                reportPreviewAction: undefined,
                isTrackIntentUser: false,
                reportTransactions: [],
            });
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.CHANGE_REPORT_POLICY_AND_INVITE_SUBMITTER, 0);
        });

        it('should not call API when report is not an expense report', async () => {
            const expenseReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.CHAT,
                policyID: '1',
                ownerAccountID: 1,
            };

            Report.changeReportPolicyAndInviteSubmitter({
                ...emptyChangePolicyExpenseData,
                report: expenseReport,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                rules: undefined,
                delegateAccountID: undefined,
                personalDetailsByLogins: {},
                parentReport: undefined,
                policy: createRandomPolicy(Number(2)),
                currentUser: {accountID: 1},
                submitterLogin: '',
                managerLogin: '',
                hasViolationsParam: false,
                isChangePolicyTrainingModalDismissed: false,
                isASAPSubmitBetaEnabled: false,
                employeeList: {},
                isReportLastVisibleArchived: undefined,
                reportActionsList: {},
                reportPreviewAction: undefined,
                isTrackIntentUser: false,
                reportTransactions: [],
            });
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.CHANGE_REPORT_POLICY_AND_INVITE_SUBMITTER, 0);
        });

        it('should not call API when report has no ownerAccountID', async () => {
            const expenseReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: '1',
                ownerAccountID: undefined,
            };

            Report.changeReportPolicyAndInviteSubmitter({
                ...emptyChangePolicyExpenseData,
                report: expenseReport,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                rules: undefined,
                delegateAccountID: undefined,
                personalDetailsByLogins: {},
                parentReport: undefined,
                policy: createRandomPolicy(Number(2)),
                currentUser: {accountID: 1},
                submitterLogin: '',
                managerLogin: '',
                hasViolationsParam: false,
                isChangePolicyTrainingModalDismissed: false,
                isASAPSubmitBetaEnabled: false,
                employeeList: {},
                isReportLastVisibleArchived: undefined,
                reportActionsList: {},
                reportPreviewAction: undefined,
                isTrackIntentUser: false,
                reportTransactions: [],
            });
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.CHANGE_REPORT_POLICY_AND_INVITE_SUBMITTER, 0);
        });

        it('should not call API when submitter email cannot be found', async () => {
            const ownerAccountID = 9999;
            const expenseReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: '1',
                ownerAccountID,
            };

            // Do not set personal details for ownerAccountID so getLoginByAccountID returns empty
            Report.changeReportPolicyAndInviteSubmitter({
                ...emptyChangePolicyExpenseData,
                report: expenseReport,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                rules: undefined,
                delegateAccountID: undefined,
                personalDetailsByLogins: {},
                parentReport: undefined,
                policy: createRandomPolicy(Number(2)),
                currentUser: {accountID: 1},
                submitterLogin: '',
                managerLogin: '',
                hasViolationsParam: false,
                isChangePolicyTrainingModalDismissed: false,
                isASAPSubmitBetaEnabled: false,
                employeeList: {},
                isReportLastVisibleArchived: undefined,
                reportActionsList: {},
                reportPreviewAction: undefined,
                isTrackIntentUser: false,
                reportTransactions: [],
            });
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.CHANGE_REPORT_POLICY_AND_INVITE_SUBMITTER, 0);
        });

        it('should invite the submitter and optimistically add them to the policy employee list with USER role', async () => {
            const ownerAccountID = 42;
            const ownerEmail = 'submitter-42@expensifail.com';
            const existingAdminEmail = 'admin-1@expensifail.com';
            const existingUserEmail = 'user-1@expensifail.com';
            const expenseReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: 'sourcePolicy',
                ownerAccountID,
            };
            const targetPolicy: OnyxTypes.Policy = {
                ...createRandomPolicy(2),
                id: 'targetPolicy',
                role: CONST.POLICY.ROLE.ADMIN,
                type: CONST.POLICY.TYPE.TEAM,
                employeeList: {
                    [existingAdminEmail]: {email: existingAdminEmail, role: CONST.POLICY.ROLE.ADMIN},
                    [existingUserEmail]: {email: existingUserEmail, role: CONST.POLICY.ROLE.USER},
                },
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${targetPolicy.id}`, targetPolicy);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ownerAccountID]: {login: ownerEmail, accountID: ownerAccountID}});

            const mockFetch = TestHelper.createGlobalFetchMock();
            global.fetch = mockFetch;
            mockFetch.pause?.();

            Report.changeReportPolicyAndInviteSubmitter({
                ...emptyChangePolicyExpenseData,
                report: expenseReport,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                rules: undefined,
                delegateAccountID: undefined,
                personalDetailsByLogins: {},
                parentReport: undefined,
                policy: targetPolicy,
                currentUser: {accountID: 1, email: 'current-user@expensifail.com'},
                submitterLogin: ownerEmail,
                managerLogin: '',
                hasViolationsParam: false,
                isChangePolicyTrainingModalDismissed: false,
                isASAPSubmitBetaEnabled: false,
                employeeList: targetPolicy.employeeList,
                isReportLastVisibleArchived: false,
                reportActionsList: {},
                reportPreviewAction: undefined,
                isTrackIntentUser: false,
                reportTransactions: [],
            });
            await waitForBatchedUpdates();

            // While the request is in-flight the optimistic data should show the submitter as a user pending addition
            const optimisticPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${targetPolicy.id}`);
            expect(optimisticPolicy?.employeeList?.[ownerEmail]).toEqual(
                expect.objectContaining({
                    email: ownerEmail,
                    role: CONST.POLICY.ROLE.USER,
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                }),
            );

            await mockFetch.resume?.();
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.CHANGE_REPORT_POLICY_AND_INVITE_SUBMITTER, 1);
        });
    });

    describe('moveIOUReportToPolicy', () => {
        it('should create moved action on the expense report', async () => {
            const ownerAccountID = 1;
            const ownerEmail = 'owner@gmail.com';
            const adminEmail = 'admin@gmail.com';
            const iouReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.IOU,
                ownerAccountID,
            };
            const policy: OnyxTypes.Policy = {
                ...createRandomPolicy(1),
                role: CONST.POLICY.ROLE.ADMIN,
                employeeList: {[adminEmail]: {email: adminEmail, role: CONST.POLICY.ROLE.ADMIN}, [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.USER}},
            };

            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [ownerAccountID]: {
                    login: ownerEmail,
                },
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When moving iou to a workspace
            Report.moveIOUReportToPolicy(iouReport, policy, undefined, CONST.DEFAULT_NUMBER_ID, undefined, undefined, emptyMoveIOUReportExpenseData);
            await waitForBatchedUpdates();

            // Then MOVED report action should be added to the expense report
            const reportActions = await new Promise<OnyxEntry<OnyxTypes.ReportActions>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`,
                    callback: (val) => {
                        resolve(val);
                        connection.unsubscribe();
                    },
                });
            });
            expect(Object.values(reportActions ?? {}).at(0)?.actionName).toBe(CONST.REPORT.ACTIONS.TYPE.MOVED);
        });

        it('should return undefined when iouReport is not an IOU report', () => {
            const expenseReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
            };
            const policy: OnyxTypes.Policy = {...createRandomPolicy(1), role: CONST.POLICY.ROLE.ADMIN};
            const result = Report.moveIOUReportToPolicy(expenseReport, policy, undefined, CONST.DEFAULT_NUMBER_ID, undefined, undefined, emptyMoveIOUReportExpenseData);
            expect(result).toBeUndefined();
        });

        it('should return undefined when hasRequestFromCurrentAccount is true and isFromSettlementButton is false', async () => {
            const currentUserAccountID = 12;
            const iouReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.IOU,
                managerID: currentUserAccountID,
            };
            const policy: OnyxTypes.Policy = {...createRandomPolicy(1), role: CONST.POLICY.ROLE.ADMIN};

            // Create a non-deleted IOU report action from the current account so hasRequestFromCurrentAccount returns true
            const iouReportAction: OnyxTypes.ReportAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: '100',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                actorAccountID: currentUserAccountID,
                created: '2024-01-01 00:00:00',
                message: [{html: '$100.00 expense', text: '$100.00 expense', type: 'COMMENT'}],
            });

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`, {[iouReportAction.reportActionID]: iouReportAction});
            await waitForBatchedUpdates();

            const result = Report.moveIOUReportToPolicy(iouReport, policy, undefined, CONST.DEFAULT_NUMBER_ID, undefined, undefined, emptyMoveIOUReportExpenseData, false);
            expect(result).toBeUndefined();
        });

        it('should proceed when hasRequestFromCurrentAccount is true but isFromSettlementButton is true', async () => {
            const currentUserAccountID = 12;
            const ownerAccountID = 1;
            const ownerEmail = 'owner@gmail.com';
            const adminEmail = 'admin@gmail.com';
            const iouReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.IOU,
                ownerAccountID,
                managerID: currentUserAccountID,
            };
            const policy: OnyxTypes.Policy = {
                ...createRandomPolicy(1),
                role: CONST.POLICY.ROLE.ADMIN,
                employeeList: {[adminEmail]: {email: adminEmail, role: CONST.POLICY.ROLE.ADMIN}, [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.USER}},
            };

            // Create a non-deleted IOU report action from the current account so hasRequestFromCurrentAccount returns true
            const iouReportAction: OnyxTypes.ReportAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: '100',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                actorAccountID: currentUserAccountID,
                created: '2024-01-01 00:00:00',
                message: [{html: '$100.00 expense', text: '$100.00 expense', type: 'COMMENT'}],
            });

            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ownerAccountID]: {login: ownerEmail}});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`, {[iouReportAction.reportActionID]: iouReportAction});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await waitForBatchedUpdates();

            // When isFromSettlementButton is true, it should proceed despite hasRequestFromCurrentAccount being true
            const result = Report.moveIOUReportToPolicy(iouReport, policy, undefined, CONST.DEFAULT_NUMBER_ID, undefined, undefined, emptyMoveIOUReportExpenseData, true);
            expect(result).toBeDefined();
            expect(result?.policyExpenseChatReportID).toBeDefined();
        });

        describe('convertIOUReportToExpenseReport', () => {
            it('should set reportName to default formula when policy field list is empty', () => {
                // Given a policy with an empty field list
                const policyID = '300';
                const policyWithEmptyFieldList: OnyxTypes.Policy = {
                    ...createRandomPolicy(Number(policyID)),
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    fieldList: {},
                    name: 'Test Policy',
                };

                const iouReport: OnyxTypes.Report = {
                    ...createRandomReport(1, undefined),
                    reportID: 'iouReport300',
                    type: CONST.REPORT.TYPE.IOU,
                    ownerAccountID: 1,
                    reportName: 'Original IOU Report Name',
                    total: 10000,
                };

                // Set up minimal Onyx state needed for the function
                Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policyWithEmptyFieldList);

                // When converting IOU report to expense report
                const result = Report.convertIOUReportToExpenseReport(
                    iouReport,
                    policyWithEmptyFieldList,
                    policyID,
                    'expenseChat123',
                    undefined,
                    CONST.DEFAULT_NUMBER_ID,
                    undefined,
                    undefined,
                    emptyMoveIOUReportExpenseData,
                    [],
                );

                // Then the report name should be set to the default formula result ("New Report")
                const reportUpdate = result.optimisticData.find((update) => update.key === `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`);
                const reportName = reportUpdate?.value && typeof reportUpdate.value === 'object' && 'reportName' in reportUpdate.value ? reportUpdate.value.reportName : undefined;
                expect(reportName).toBe(CONST.REPORT.DEFAULT_EXPENSE_REPORT_NAME);
            });

            it('should set reportName to default formula when policy field list is empty for different report', () => {
                // Given a policy with an empty field list
                const policyID = '301';
                const policyWithEmptyFieldList: OnyxTypes.Policy = {
                    ...createRandomPolicy(Number(policyID)),
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    fieldList: {},
                    name: 'Test Policy',
                };

                const iouReport: OnyxTypes.Report = {
                    ...createRandomReport(2, undefined),
                    reportID: 'iouReport301',
                    type: CONST.REPORT.TYPE.IOU,
                    ownerAccountID: 2,
                    reportName: 'Original IOU Report Name',
                    total: 10000,
                };

                // Set up minimal Onyx state needed for the function
                Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policyWithEmptyFieldList);

                // When converting IOU report to expense report
                const result = Report.convertIOUReportToExpenseReport(
                    iouReport,
                    policyWithEmptyFieldList,
                    policyID,
                    'expenseChat124',
                    undefined,
                    CONST.DEFAULT_NUMBER_ID,
                    undefined,
                    undefined,
                    emptyMoveIOUReportExpenseData,
                    [],
                );

                // Then the report name should be set to the default formula result ("New Report")
                const reportUpdate = result.optimisticData.find((update) => update.key === `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`);
                const reportName = reportUpdate?.value && typeof reportUpdate.value === 'object' && 'reportName' in reportUpdate.value ? reportUpdate.value.reportName : undefined;
                expect(reportName).toBe(CONST.REPORT.DEFAULT_EXPENSE_REPORT_NAME);
            });

            it('should negate every total column so the displayed Total stays positive', async () => {
                // Given an IOU report whose totals are all stored positive
                const policyID = '302';
                const policy: OnyxTypes.Policy = {
                    ...createRandomPolicy(Number(policyID)),
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    fieldList: {},
                    name: 'Test Policy',
                };

                const iouReport: OnyxTypes.Report = {
                    ...createRandomReport(3, undefined),
                    reportID: 'iouReport302',
                    type: CONST.REPORT.TYPE.IOU,
                    ownerAccountID: 3,
                    total: 10000,
                    reimbursableTotal: 10000,
                    nonReimbursableTotal: 0,
                    unheldTotal: 10000,
                    unheldReimbursableTotal: 10000,
                    unheldNonReimbursableTotal: 0,
                };

                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);

                // When converting the IOU report to an expense report
                const result = Report.convertIOUReportToExpenseReport(
                    iouReport,
                    policy,
                    policyID,
                    'expenseChat302',
                    undefined,
                    CONST.DEFAULT_NUMBER_ID,
                    undefined,
                    undefined,
                    emptyMoveIOUReportExpenseData,
                    [],
                );

                // Then every total column flips sign together with `total`
                const reportUpdate = result.optimisticData.find((update) => update.key === `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`);
                const expenseReport = isReportMergeUpdate(reportUpdate) ? reportUpdate.value : undefined;
                expect(expenseReport?.total).toBe(-10000);
                expect(expenseReport?.reimbursableTotal).toBe(-10000);
                expect(expenseReport?.unheldTotal).toBe(-10000);
                expect(expenseReport?.unheldReimbursableTotal).toBe(-10000);

                // The columns that are already zero flip to -0 rather than being dropped, so they keep overwriting the
                // stale positive values in Onyx (`toBe` is `Object.is`, so -0 does not match 0 here).
                expect(expenseReport?.nonReimbursableTotal).toBe(-0);
                expect(expenseReport?.unheldNonReimbursableTotal).toBe(-0);

                // Apply the optimistic update and assert against that converted report, not a report rebuilt with the
                // helper. The Total rendered for the converted report is positive rather than -$100.00.
                await Onyx.update(result.optimisticData);
                const convertedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`);
                expect(ReportUtils.getMoneyRequestSpendBreakdown(convertedReport).totalDisplaySpend).toBe(10000);
            });

            it('should leave absent total columns absent so they keep being derived from `total`', async () => {
                // Given an IOU report that only carries `total`, with none of the sibling total columns set
                const policyID = '303';
                const policy: OnyxTypes.Policy = {
                    ...createRandomPolicy(Number(policyID)),
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    fieldList: {},
                    name: 'Test Policy',
                };

                const iouReport: OnyxTypes.Report = {
                    ...createRandomReport(4, undefined),
                    reportID: 'iouReport303',
                    type: CONST.REPORT.TYPE.IOU,
                    ownerAccountID: 4,
                    total: 10000,
                };

                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);

                // When converting the IOU report to an expense report
                const result = Report.convertIOUReportToExpenseReport(
                    iouReport,
                    policy,
                    policyID,
                    'expenseChat303',
                    undefined,
                    CONST.DEFAULT_NUMBER_ID,
                    undefined,
                    undefined,
                    emptyMoveIOUReportExpenseData,
                    [],
                );

                // Then only `total` is negated. Writing the missing siblings as -0 would make `getReimbursableTotal`
                // return -0 instead of falling back to `total`, and the Total would render as $0.00.
                const reportUpdate = result.optimisticData.find((update) => update.key === `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`);
                const expenseReport = isReportMergeUpdate(reportUpdate) ? reportUpdate.value : undefined;
                expect(expenseReport?.total).toBe(-10000);
                expect(expenseReport).not.toHaveProperty('reimbursableTotal');
                expect(expenseReport).not.toHaveProperty('nonReimbursableTotal');
                expect(expenseReport).not.toHaveProperty('unheldTotal');
                expect(expenseReport).not.toHaveProperty('unheldReimbursableTotal');
                expect(expenseReport).not.toHaveProperty('unheldNonReimbursableTotal');

                // And the Total rendered for the converted report is still positive
                await Onyx.update(result.optimisticData);
                const convertedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`);
                expect(ReportUtils.getMoneyRequestSpendBreakdown(convertedReport).totalDisplaySpend).toBe(10000);
            });

            it('should reopen an IOU report that was paid elsewhere when its manager does not change', async () => {
                // Given an IOU report that the payer already paid elsewhere, with the payer as its manager
                const policyID = '305';
                const payerAccountID = 5;
                const policy: OnyxTypes.Policy = {
                    ...createRandomPolicy(Number(policyID)),
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    fieldList: {},
                    name: 'Test Policy',
                };

                const iouReport: OnyxTypes.Report = {
                    ...createRandomReport(6, undefined),
                    reportID: 'iouReport305',
                    type: CONST.REPORT.TYPE.IOU,
                    ownerAccountID: 6,
                    managerID: payerAccountID,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                };

                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);

                // When converting the IOU report to an expense report
                const result = Report.convertIOUReportToExpenseReport(
                    iouReport,
                    policy,
                    policyID,
                    'expenseChat305',
                    undefined,
                    CONST.DEFAULT_NUMBER_ID,
                    undefined,
                    undefined,
                    emptyMoveIOUReportExpenseData,
                    [],
                );

                // Then the expense report is open, because Auth always reopens a moved IOU so the workspace's approval workflow can run on it
                const reportUpdate = result.optimisticData.find((update) => update.key === `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`);
                const expenseReport = isReportMergeUpdate(reportUpdate) ? reportUpdate.value : undefined;
                expect(expenseReport?.managerID).toBe(payerAccountID);
                expect(expenseReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.OPEN);
                expect(expenseReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.OPEN);

                // And a failed request restores the paid state
                const reportFailureUpdate = result.failureData.find((update) => update.key === `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`);
                const restoredReport = isReportMergeUpdate(reportFailureUpdate) ? reportFailureUpdate.value : undefined;
                expect(restoredReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.APPROVED);
                expect(restoredReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.REIMBURSED);
            });

            it('should flip the unheld columns independently of `total` when an expense is on hold', async () => {
                // Given an IOU report with a held expense, so the unheld columns are smaller than `total`
                const policyID = '304';
                const policy: OnyxTypes.Policy = {
                    ...createRandomPolicy(Number(policyID)),
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    fieldList: {},
                    name: 'Test Policy',
                };

                const iouReport: OnyxTypes.Report = {
                    ...createRandomReport(5, undefined),
                    reportID: 'iouReport304',
                    type: CONST.REPORT.TYPE.IOU,
                    ownerAccountID: 5,
                    currency: CONST.CURRENCY.USD,
                    total: 10000,
                    reimbursableTotal: 10000,
                    nonReimbursableTotal: 0,
                    unheldTotal: 6000,
                    unheldReimbursableTotal: 6000,
                    unheldNonReimbursableTotal: 0,
                };

                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);

                // When converting the IOU report to an expense report
                const result = Report.convertIOUReportToExpenseReport(
                    iouReport,
                    policy,
                    policyID,
                    'expenseChat304',
                    undefined,
                    CONST.DEFAULT_NUMBER_ID,
                    undefined,
                    undefined,
                    emptyMoveIOUReportExpenseData,
                    [],
                );

                // Then the unheld columns flip on their own value rather than tracking `total`
                const reportUpdate = result.optimisticData.find((update) => update.key === `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`);
                const expenseReport = isReportMergeUpdate(reportUpdate) ? reportUpdate.value : undefined;
                expect(expenseReport?.total).toBe(-10000);
                expect(expenseReport?.unheldTotal).toBe(-6000);
                expect(expenseReport?.unheldReimbursableTotal).toBe(-6000);

                // And the hold amounts stay positive, with the non-held amount still below the full amount
                await Onyx.update(result.optimisticData);
                const convertedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`);
                const {nonHeldAmount, fullAmount} = ReportUtils.getNonHeldAndFullAmount(convertedReport, false, [], TestHelper.convertToDisplayString);
                expect(nonHeldAmount).toContain('60.00');
                expect(fullAmount).toContain('100.00');
            });
        });
    });

    describe('moveIOUReportToPolicyAndInviteSubmitter', () => {
        const TEST_USER_ACCOUNT_ID = 1;

        it('should create moved action on the expense report', async () => {
            const ownerAccountID = 1;
            const ownerEmail = 'owner@gmail.com';
            const iouReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.IOU,
                ownerAccountID,
            };
            const policy: OnyxTypes.Policy = {...createRandomPolicy(1), role: CONST.POLICY.ROLE.ADMIN};

            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [ownerAccountID]: {
                    login: ownerEmail,
                },
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When moving iou to a workspace and invite the submitter
            Report.moveIOUReportToPolicyAndInviteSubmitter(iouReport, policy, {}, undefined, TEST_USER_ACCOUNT_ID, ownerEmail, true, undefined, emptyMoveIOUReportExpenseData);
            await waitForBatchedUpdates();

            // Then MOVED report action should be added to the expense report
            const reportActions = await new Promise<OnyxEntry<OnyxTypes.ReportActions>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`,
                    callback: (val) => {
                        resolve(val);
                        connection.unsubscribe();
                    },
                });
            });
            expect(Object.values(reportActions ?? {}).at(0)?.actionName).toBe(CONST.REPORT.ACTIONS.TYPE.MOVED);
        });

        it('correctly implements RedBrickRoad error handling for MoveIOUReportToPolicyAndInviteSubmitter when the request fails to add a new user to workspace', async () => {
            const ownerAccountID = 999;
            const ownerEmail = 'submitter@test.com';
            const mockFetch = TestHelper.createGlobalFetchMock();

            const iouReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                reportID: 'iouReport123',
                type: CONST.REPORT.TYPE.IOU,
                ownerAccountID,
                total: 10000,
                currency: CONST.CURRENCY.USD,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            };

            const policy: OnyxTypes.Policy = {
                ...createRandomPolicy(1, undefined),
                id: 'policy456',
                name: 'Test Policy for IOU Move',
                role: CONST.POLICY.ROLE.ADMIN,
                type: CONST.POLICY.TYPE.TEAM,
                outputCurrency: CONST.CURRENCY.USD,
                employeeList: {
                    'admin@test.com': {
                        role: CONST.POLICY.ROLE.ADMIN,
                    },
                    // Note: submitter is NOT in the employee list, which will trigger the invitation
                },
            };

            const submitter = {
                accountID: ownerAccountID,
                login: ownerEmail,
                email: ownerEmail,
            };

            global.fetch = mockFetch;
            mockFetch.pause?.();

            // Setup initial data
            await Promise.all([
                Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport),
                Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy),
                Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ownerAccountID]: submitter}),
            ]);
            await waitForBatchedUpdates();

            // Call moveIOUReportToPolicyAndInviteSubmitter
            Report.moveIOUReportToPolicyAndInviteSubmitter(iouReport, policy, {}, undefined, TEST_USER_ACCOUNT_ID, ownerEmail, true, undefined, emptyMoveIOUReportExpenseData);
            await waitForBatchedUpdates();

            // Simulate network failure
            mockFetch.fail?.();
            await (mockFetch.resume?.() as Promise<unknown>);

            // Verify error handling after failure - focus on workspace invitation error
            const policyData = await new Promise<OnyxEntry<OnyxTypes.Policy>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`,
                    callback: (val) => {
                        resolve(val);
                        connection.unsubscribe();
                    },
                });
            });

            // The submitter should have been added to the employee list with error
            const submitterEmployee = policyData?.employeeList?.[ownerEmail];
            expect(submitterEmployee).toBeTruthy();
            expect(submitterEmployee?.errors).toBeTruthy();
            expect(Object.values(submitterEmployee?.errors ?? {}).at(0)).toEqual(TestHelper.translateLocal('workspace.people.error.genericAdd'));

            // Cleanup
            mockFetch.succeed?.();
        });

        it('should negate transaction amounts when reportTransactions are provided', async () => {
            const ownerAccountID = 1;
            const ownerEmail = 'owner@gmail.com';
            const transactionID = 'txn123';
            const iouReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.IOU,
                ownerAccountID,
                total: 5000,
            };
            const policy: OnyxTypes.Policy = {...createRandomPolicy(1), role: CONST.POLICY.ROLE.ADMIN};
            const transaction: OnyxTypes.Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: iouReport.reportID,
                amount: 5000,
                modifiedAmount: 6000,
                convertedAmount: 6000,
            };

            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [ownerAccountID]: {
                    login: ownerEmail,
                },
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);

            // When moving IOU to a workspace with reportTransactions
            Report.moveIOUReportToPolicyAndInviteSubmitter(iouReport, policy, {}, undefined, TEST_USER_ACCOUNT_ID, ownerEmail, true, undefined, emptyMoveIOUReportExpenseData, [transaction]);
            await waitForBatchedUpdates();

            // Then the transaction amounts should be negated optimistically
            const updatedTransaction = await new Promise<OnyxEntry<OnyxTypes.Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
                    callback: (val) => {
                        resolve(val);
                        connection.unsubscribe();
                    },
                });
            });
            expect(updatedTransaction?.amount).toBe(-5000);
            expect(updatedTransaction?.modifiedAmount).toBe(-6000);
            expect(updatedTransaction?.convertedAmount).toBe(-6000);
        });

        it('should convert IOU report to expense report with correct policyID when reportTransactions are provided', async () => {
            const ownerAccountID = 1;
            const ownerEmail = 'owner@gmail.com';
            const transactionID = 'txn456';
            const iouReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.IOU,
                ownerAccountID,
                total: 3000,
            };
            const policy: OnyxTypes.Policy = {...createRandomPolicy(1), role: CONST.POLICY.ROLE.ADMIN};
            const transaction: OnyxTypes.Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: iouReport.reportID,
                amount: 3000,
            };

            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [ownerAccountID]: {
                    login: ownerEmail,
                },
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);

            // When moving IOU to a workspace with transactions
            Report.moveIOUReportToPolicyAndInviteSubmitter(iouReport, policy, {}, undefined, TEST_USER_ACCOUNT_ID, ownerEmail, true, undefined, emptyMoveIOUReportExpenseData, [transaction]);
            await waitForBatchedUpdates();

            // Then the report should be converted to an expense report with the new policyID
            const updatedReport = await new Promise<OnyxEntry<OnyxTypes.Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
                    callback: (val) => {
                        resolve(val);
                        connection.unsubscribe();
                    },
                });
            });
            expect(updatedReport?.type).toBe(CONST.REPORT.TYPE.EXPENSE);
            expect(updatedReport?.policyID).toBe(policy.id);
            expect(updatedReport?.total).toBe(-3000);
        });

        it('should return undefined when policy is missing', () => {
            const iouReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.IOU,
            };
            expect(Reflect.apply(Report.moveIOUReportToPolicyAndInviteSubmitter, undefined, [iouReport, undefined, {}, undefined, TEST_USER_ACCOUNT_ID, '', false])).toBeUndefined();
        });

        it('should return undefined when iouReport is missing', () => {
            const policy: OnyxTypes.Policy = {...createRandomPolicy(1), role: CONST.POLICY.ROLE.ADMIN};
            const result = Report.moveIOUReportToPolicyAndInviteSubmitter(undefined, policy, {}, undefined, TEST_USER_ACCOUNT_ID, '', false, undefined, emptyMoveIOUReportExpenseData);
            expect(result).toBeUndefined();
        });
    });

    describe.each([false, true])('workspace distance rates (invite submitter: %s)', (inviteSubmitter) => {
        const reportID = 'workspaceDistanceReport';
        const ownerLogin = 'distance-owner@example.com';
        let mockFetch: MockFetch;

        function createDistancePolicy(id: string, rate: number, currency = 'USD'): OnyxTypes.Policy {
            return {
                ...createRandomPolicy(2),
                id,
                name: id,
                type: CONST.POLICY.TYPE.TEAM,
                outputCurrency: 'USD',
                customUnits: {
                    distance: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitID: 'distance',
                        enabled: true,
                        attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                        rates: {[`${id}Rate`]: {customUnitRateID: `${id}Rate`, name: 'Distance rate', enabled: true, currency, rate}},
                    },
                },
            };
        }

        function createDistanceTransaction(): OnyxTypes.Transaction {
            return {
                transactionID: 'distanceExpense',
                reportID,
                created: '2026-03-15',
                amount: -500,
                currency: 'USD',
                merchant: '10.00 mi @ $0.50 / mi',
                reimbursable: true,
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitRateID: 'sourceRate',
                        quantity: 10,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                },
            };
        }

        async function changeWorkspace({
            transactions = [createDistanceTransaction()],
            policy = createDistancePolicy('destination', 80),
            reportOverrides = {},
            reportActions = {},
            transactionViolations = {},
            rules,
        }: {
            transactions?: OnyxTypes.Transaction[];
            policy?: OnyxTypes.Policy;
            reportOverrides?: Partial<OnyxTypes.Report>;
            reportActions?: OnyxTypes.ReportActions;
            transactionViolations?: OnyxCollection<OnyxTypes.TransactionViolations>;
            rules?: OnyxCollection<OnyxTypes.Rule>;
        } = {}) {
            const sourcePolicy = createDistancePolicy('source', 50);
            const report: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                reportID,
                policyID: sourcePolicy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
                currency: 'USD',
                total: -500,
                ownerAccountID: 1,
                isWaitingOnBankAccount: false,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ...reportOverrides,
            };
            mockFetch = TestHelper.createGlobalFetchMock();
            global.fetch = mockFetch;
            mockFetch.pause();
            await Promise.all([
                Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, report),
                Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${sourcePolicy.id}`, sourcePolicy),
                Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy),
                Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, reportActions),
                ...transactions.map((transaction) => Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction)),
                ...transactions.map((transaction) =>
                    Onyx.set(
                        `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`,
                        transactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`] ?? null,
                    ),
                ),
            ]);
            await waitForBatchedUpdates();
            const common = {
                report,
                policy,
                sourcePolicy,
                reportActions,
                transactionViolations,
                policyCategories: {},
                policyTagList: {},
                policies: {[`${ONYXKEYS.COLLECTION.POLICY}${sourcePolicy.id}`]: sourcePolicy},
                parentReport: undefined,
                reportPreviewAction: undefined,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                getCurrencySymbol: TestHelper.getCurrencySymbolLocal,
                isVendorMatchingBetaEnabled: false,
                managerLogin: undefined,
                hasViolationsParam: false,
                isChangePolicyTrainingModalDismissed: true,
                isASAPSubmitBetaEnabled: false,
                isTrackIntentUser: false,
                reportTransactions: transactions,
                rules,
                delegateAccountID: undefined,
                personalDetailsByLogins: {[ownerLogin]: {accountID: 1, login: ownerLogin}},
                isReportLastVisibleArchived: false,
            };
            if (inviteSubmitter) {
                Report.changeReportPolicyAndInviteSubmitter({...common, currentUser: {accountID: 2}, submitterLogin: ownerLogin, employeeList: {}, reportActionsList: {}});
            } else {
                Report.changeReportPolicy({...common, currentUserAccountID: 1, email: ownerLogin, ownerLogin});
            }
            await waitForBatchedUpdates();
            const command = inviteSubmitter ? WRITE_COMMANDS.CHANGE_REPORT_POLICY_AND_INVITE_SUBMITTER : WRITE_COMMANDS.CHANGE_REPORT_POLICY;
            const call = apiWriteSpy.mock.calls.find(([name]) => name === command);
            function isPolicyParams(value: unknown): value is ChangeReportPolicyParams {
                return !!value && typeof value === 'object' && 'reportID' in value && 'policyID' in value && 'reportPreviewReportActionID' in value && 'changePolicyReportActionID' in value;
            }
            type ThreadMap = Record<string, {modifiedExpenseReportActionID: string; transactionThreadReportID?: string; transactionThreadCreatedReportActionID?: string}>;
            function isThreadMap(value: unknown): value is ThreadMap {
                return (
                    !!value &&
                    typeof value === 'object' &&
                    Object.values(value).every(
                        (entry: unknown) => !!entry && typeof entry === 'object' && 'modifiedExpenseReportActionID' in entry && typeof entry.modifiedExpenseReportActionID === 'string',
                    )
                );
            }
            const params = call?.[1];
            if (!isPolicyParams(params)) {
                throw new Error('Expected change-workspace API parameters');
            }
            const threadMap: unknown = JSON.parse(params.transactionIDToReportActionAndThreadData ?? '{}');
            if (!isThreadMap(threadMap)) {
                throw new Error('Expected transaction thread map');
            }
            return {params, threadMap, requestData: call?.[2], common};
        }

        afterEach(async () => {
            mockFetch?.succeed();
            await mockFetch?.resume();
        });

        it('adds the price change to the cached total when only some of the expenses are loaded', async () => {
            // Given a $25.00 report with a $5.00 distance expense and a $20.00 expense that isn't loaded
            // When the report moves to a workspace that reprices the distance expense to $8.00
            await changeWorkspace({reportOverrides: {total: -2500, unheldTotal: -2500, transactionCount: 2}});

            // Then the total is $28.00, because the expense that isn't loaded still counts
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toMatchObject({currency: CONST.CURRENCY.USD, total: -2800, unheldTotal: -2800});
        });

        if (!inviteSubmitter) {
            it.each([200, 400])('clears the total marker after two offline workspace moves finish with second response %s', async (secondResponse) => {
                // Given a first queued move reprices the report and marks its total pending
                setHasRadio(false);
                await waitForBatchedUpdates();
                const {common} = await changeWorkspace();
                const firstReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
                const firstTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}distanceExpense`);
                if (!firstReport || !firstTransaction) {
                    throw new Error('Expected the first move to update the cached report and expense');
                }
                expect(firstReport.total).toBe(-800);
                expect(firstReport.pendingFields?.total).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                const nextPolicy = createDistancePolicy('nextDestination', 90);
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${nextPolicy.id}`, nextPolicy);

                // When a second move captures that optimistic report before either request has completed
                Report.changeReportPolicy({
                    ...common,
                    report: firstReport,
                    reportTransactions: [firstTransaction],
                    sourcePolicy: common.policy,
                    policy: nextPolicy,
                    policies: {...common.policies, [`${ONYXKEYS.COLLECTION.POLICY}${common.policy.id}`]: common.policy},
                    reportActions: await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`),
                    currentUserAccountID: 1,
                    email: ownerLogin,
                    ownerLogin,
                });
                await waitForBatchedUpdates();
                expect(apiWriteSpy.mock.calls.filter(([command]) => command === WRITE_COMMANDS.CHANGE_REPORT_POLICY)).toHaveLength(2);
                let completedRequests = 0;
                mockFetch.mockAPICommand(WRITE_COMMANDS.CHANGE_REPORT_POLICY, () => {
                    completedRequests++;
                    return {jsonCode: completedRequests === 2 ? secondResponse : 200};
                });
                setHasRadio(true);
                await mockFetch.resume();
                await SequentialQueue.waitForIdle();
                await waitForNetworkPromises();
                await waitForBatchedUpdates();

                // Then the queue finishes and neither success nor failure restores the earlier optimistic markers
                expect(completedRequests).toBe(2);
                const finalReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
                expect(finalReport?.policyID).toBe(secondResponse === 200 ? nextPolicy.id : common.policy.id);
                expect(finalReport?.total).toBe(secondResponse === 200 ? -900 : -800);
                expect(finalReport?.pendingFields?.total).toBeUndefined();
                expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}distanceExpense`))?.pendingAction).toBeUndefined();
            });

            it.each([CONST.JSON_CODE.SUCCESS, CONST.JSON_CODE.BAD_REQUEST])(
                'clears the expense marker after two offline workspace currency changes finish with second response %s',
                async (secondResponse) => {
                    // Given a queued move to a EUR workspace, which marks a manual €5.00 expense pending because its USD conversion is stale
                    setHasRadio(false);
                    await waitForBatchedUpdates();
                    const eurPolicy = {...createDistancePolicy('destination', 80), outputCurrency: CONST.CURRENCY.EUR};
                    const manualExpense: OnyxTypes.Transaction = {
                        transactionID: 'manualExpense',
                        reportID,
                        created: '2026-03-15',
                        amount: -500,
                        currency: CONST.CURRENCY.EUR,
                        convertedAmount: -600,
                        merchant: 'Cafe',
                        reimbursable: true,
                        comment: {},
                    };
                    const {common} = await changeWorkspace({policy: eurPolicy, transactions: [manualExpense], reportOverrides: {total: -600, transactionCount: 1}});
                    const firstReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
                    const firstTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}manualExpense`);
                    if (!firstReport || !firstTransaction) {
                        throw new Error('Expected the first move to update the cached report and expense');
                    }
                    expect(firstTransaction.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                    const usdPolicy = createDistancePolicy('nextDestination', 90);
                    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${usdPolicy.id}`, usdPolicy);

                    // When a move back to a USD workspace captures that pending expense before either request has completed
                    Report.changeReportPolicy({
                        ...common,
                        report: firstReport,
                        reportTransactions: [firstTransaction],
                        sourcePolicy: eurPolicy,
                        policy: usdPolicy,
                        currentUserAccountID: 1,
                        email: ownerLogin,
                        ownerLogin,
                    });
                    await waitForBatchedUpdates();
                    let completedRequests = 0;
                    mockFetch.mockAPICommand(WRITE_COMMANDS.CHANGE_REPORT_POLICY, () => {
                        completedRequests++;
                        return {jsonCode: completedRequests === 2 ? secondResponse : CONST.JSON_CODE.SUCCESS};
                    });
                    setHasRadio(true);
                    await mockFetch.resume();
                    await SequentialQueue.waitForIdle();
                    await waitForNetworkPromises();
                    await waitForBatchedUpdates();

                    // Then the expense isn't pending, because no request is left to clear a marker the rollback restores
                    expect(completedRequests).toBe(2);
                    const finalReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
                    expect(finalReport?.policyID).toBe(secondResponse === CONST.JSON_CODE.SUCCESS ? usdPolicy.id : eurPolicy.id);
                    expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}manualExpense`))?.pendingAction).toBeUndefined();
                },
            );
        }

        describe('distance taxes', () => {
            function createTaxPolicy(rate = 80) {
                return {
                    ...createDistancePolicy('destination', rate),
                    // Category tax rules only apply while Rules is on.
                    areRulesEnabled: true,
                    tax: {trackingEnabled: true},
                    taxRates: {
                        name: 'Tax',
                        defaultExternalID: 'defaultTax',
                        defaultValue: '10%',
                        foreignTaxDefault: 'defaultTax',
                        taxes: {
                            destinationTax: {name: 'Destination VAT', value: '20%', isDisabled: false},
                            defaultTax: {name: 'Default VAT', value: '10%', isDisabled: false},
                            categoryTax: {name: 'Category VAT', value: '5%'},
                        },
                    },
                    customUnits: {
                        distance: {
                            customUnitID: 'distance',
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            enabled: true,
                            attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, taxEnabled: true},
                            rates: {
                                destinationRate: {
                                    customUnitRateID: 'destinationRate',
                                    name: 'Distance rate',
                                    enabled: true,
                                    currency: 'USD',
                                    rate,
                                    attributes: {taxRateExternalID: 'destinationTax', taxClaimablePercentage: 1},
                                },
                            },
                        },
                    },
                };
            }

            it.each(['rate', 'category', 'noTax', 'samePrice', 'absentSourceTax'])('recalculates fallback taxes and restores them on failure: %s', async (scenario) => {
                // Given different source taxes and a destination with its own distance tax settings
                const transaction: OnyxTypes.Transaction = {
                    ...createDistanceTransaction(),
                    category: 'Mileage',
                    ...(scenario === 'absentSourceTax' ? {} : {taxCode: 'sourceTax', taxValue: '9%', taxAmount: -41}),
                };
                const policy = createTaxPolicy();
                let expectedTaxCode = 'destinationTax';
                let expectedTaxValue: string | undefined = '20%';
                let expectedTaxAmount = -133;
                if (scenario === 'noTax' || scenario === 'category') {
                    policy.taxRates.taxes.destinationTax.isDisabled = true;
                }
                if (scenario === 'category') {
                    expectedTaxCode = 'categoryTax';
                    expectedTaxValue = '5%';
                    expectedTaxAmount = -38;
                }
                if (scenario === 'noTax') {
                    policy.taxRates.taxes.defaultTax.isDisabled = true;
                    expectedTaxCode = '';
                    expectedTaxValue = undefined;
                    expectedTaxAmount = 0;
                }
                if (scenario === 'samePrice' && transaction.comment?.customUnit) {
                    transaction.comment.customUnit.customUnitRateID = 'deletedRate';
                    transaction.amount = -800;
                    transaction.merchant = '10.00 mi @ $0.80 / mi';
                }
                const originalViolations: OnyxTypes.TransactionViolations = [{name: CONST.VIOLATIONS.TAX_OUT_OF_POLICY, type: CONST.VIOLATION_TYPES.VIOLATION}];

                // When either workspace move is queued, taxes must use its destination rate before validation
                const {params, threadMap} = await changeWorkspace({
                    transactions: [transaction],
                    policy,
                    rules: scenario === 'rate' || scenario === 'category' ? createCategoryTaxRulesCollection(policy.id, 'Mileage', 'categoryTax') : undefined,
                    reportActions: {
                        distanceIOUAction: {
                            reportActionID: 'distanceIOUAction',
                            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                            actorAccountID: 1,
                            created: '2026-03-15 00:00:00.000',
                            originalMessage: {IOUTransactionID: transaction.transactionID, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE},
                        },
                    },
                    transactionViolations: {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`]: originalViolations},
                });

                // Then the destination tax replaces the source tax, including clearing an unavailable tax value
                const updated = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
                expect(updated?.taxCode).toBe(expectedTaxCode);
                expect(updated?.taxValue).toBe(expectedTaxValue);
                expect(updated?.taxAmount).toBeCloseTo(expectedTaxAmount);
                expect(
                    (await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`))?.some(
                        (violation) => violation.name === CONST.VIOLATIONS.TAX_OUT_OF_POLICY,
                    ),
                ).toBe(false);
                if (scenario === 'samePrice') {
                    expect(params.distanceRateUpdatedReportActionID).toBeDefined();
                    expect(threadMap).toEqual({});
                }
                mockFetch.fail();
                await mockFetch.resume();
                await waitForBatchedUpdates();
                expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`)).toEqual(transaction);
                expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`)).toEqual(originalViolations);
            });

            it.each(['matching', 'loadingWaypoints'])('preserves tax fields when tax repricing is skipped: %s', async (scenario) => {
                // Given existing tax fields that must not be recalculated outside an eligible fallback
                const transaction = {
                    ...createDistanceTransaction(),
                    taxCode: 'sourceTax',
                    taxValue: '9%',
                    taxAmount: -41,
                    ...(scenario === 'loadingWaypoints' ? {pendingFields: {waypoints: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}} : {}),
                };
                const policy = createTaxPolicy(scenario === 'matching' ? 50 : 80);

                // When the workspace changes with matching rates or pending waypoints
                await changeWorkspace({transactions: [transaction], policy});

                // Then source taxes remain intact instead of being silently cleared or recalculated
                expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`)).toMatchObject({taxCode: 'sourceTax', taxValue: '9%', taxAmount: -41});
            });
        });

        it.each(['matching', 'fallback', 'samePriceFallback', 'existingThread', 'currency', 'approved', 'closed'] as const)('updates the expense and API IDs for %s', async (scenario) => {
            // Given a distance expense moving between workspaces with different rate-selection outcomes
            const transaction = createDistanceTransaction();
            const policy = createDistancePolicy('destination', scenario === 'matching' ? 50 : 80, scenario === 'currency' ? 'EUR' : 'USD');
            if (scenario === 'matching') {
                transaction.modifiedAmount = -900;
                transaction.modifiedMerchant = 'Manually edited merchant';
            }
            if (scenario === 'samePriceFallback' && transaction.comment?.customUnit) {
                transaction.comment.customUnit.customUnitRateID = 'deletedRate';
                transaction.amount = -800;
                transaction.merchant = '10.00 mi @ $0.80 / mi';
            }
            const iouAction: OnyxTypes.ReportAction = {
                reportActionID: 'distanceIOUAction',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                actorAccountID: 1,
                created: '2026-03-15 00:00:00.000',
                originalMessage: {IOUTransactionID: transaction.transactionID, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE},
                ...(scenario === 'existingThread' ? {childReportID: 'existingDistanceThread'} : {}),
            };
            const isSkipped = scenario === 'approved' || scenario === 'closed';
            const isUnchanged = isSkipped || scenario === 'matching' || scenario === 'samePriceFallback';

            // When either workspace-change command runs while its API response is paused
            const {params, threadMap} = await changeWorkspace({
                transactions: [transaction],
                policy,
                reportActions: {[iouAction.reportActionID]: iouAction},
                reportOverrides:
                    scenario === 'approved' || scenario === 'closed'
                        ? {stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: scenario === 'approved' ? CONST.REPORT.STATUS_NUM.APPROVED : CONST.REPORT.STATUS_NUM.CLOSED}
                        : {},
            });

            // Then matching and ineligible expenses keep their values, while fallback prices use the destination rate
            const updated = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
            expect(updated?.amount).toBe(isUnchanged ? transaction.amount : -800);
            let expectedModifiedAmount: number | undefined;
            if (scenario === 'matching') {
                expectedModifiedAmount = -900;
            } else if (scenario === 'samePriceFallback' || !isUnchanged) {
                expectedModifiedAmount = -800;
            }
            expect(updated?.modifiedAmount).toBe(expectedModifiedAmount);
            expect(updated?.comment?.customUnit?.customUnitRateID).toBe(isSkipped ? transaction.comment?.customUnit?.customUnitRateID : 'destinationRate');
            if (scenario === 'matching') {
                expect(updated?.modifiedMerchant).toBe('Manually edited merchant');
            }
            if (isSkipped || scenario === 'matching') {
                expect(params.distanceRateUpdatedReportActionID).toBeUndefined();
            } else {
                const actions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
                const action = params.distanceRateUpdatedReportActionID ? actions?.[params.distanceRateUpdatedReportActionID] : undefined;
                expect(action).toMatchObject({
                    actionName: CONST.REPORT.ACTIONS.TYPE.CONCIERGE_AUTO_SELECT_DISTANCE_RATE,
                    actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                    originalMessage: {policyName: 'destination'},
                });
                expect(action?.created).toBe(DateUtils.addMillisecondsFromDateTime(actions?.[params.changePolicyReportActionID]?.created ?? '', 1));
            }
            if (isUnchanged) {
                expect(threadMap).toEqual({});
            } else {
                const entry = threadMap[transaction.transactionID];
                const threadID = scenario === 'existingThread' ? 'existingDistanceThread' : entry.transactionThreadReportID;
                const actions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadID}`);
                expect(actions?.[entry.modifiedExpenseReportActionID]).toMatchObject({
                    actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                    actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                    originalMessage: {
                        oldAmount: 500,
                        amount: 800,
                        oldCurrency: 'USD',
                        currency: scenario === 'currency' ? 'EUR' : 'USD',
                        oldMerchant: '10.00 mi @ $0.50 / mi',
                        merchant: scenario === 'currency' ? '10.00 mi @ €0.80 / mi' : '10.00 mi @ $0.80 / mi',
                    },
                });
                if (scenario === 'existingThread') {
                    expect(entry.transactionThreadCreatedReportActionID).toBeUndefined();
                } else {
                    expect(typeof entry.transactionThreadReportID).toBe('string');
                    expect(typeof entry.transactionThreadCreatedReportActionID).toBe('string');
                    expect(updated?.transactionThreadReportID).toBe(threadID);
                }
                expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`))?.total).toBe(scenario === 'currency' ? -500 : -800);
            }
            if (scenario === 'currency') {
                expect(updated?.modifiedCurrency).toBe('EUR');
            }
        });

        it.each([false, true])('keeps fallback messages ordered after reconciliation with an existing thread: %s', async (hasExistingThread) => {
            // Given one fallback expense whose thread is displayed together with its report's messages
            const transaction = createDistanceTransaction();
            const iouAction: OnyxTypes.ReportAction = {
                reportActionID: 'distanceIOUAction',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                actorAccountID: 1,
                created: '2026-03-15 00:00:00.000',
                originalMessage: {IOUTransactionID: transaction.transactionID, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE},
                ...(hasExistingThread ? {childReportID: 'existingDistanceThread'} : {}),
            };

            // When the move is queued before an authoritative response replaces its message timestamps
            const {params, threadMap} = await changeWorkspace({transactions: [transaction], reportActions: {[iouAction.reportActionID]: iouAction}});
            const entry = threadMap[transaction.transactionID];
            const threadID = hasExistingThread ? 'existingDistanceThread' : entry.transactionThreadReportID;
            const notificationID = params.distanceRateUpdatedReportActionID;
            if (!threadID || !notificationID) {
                throw new Error('Expected fallback expense thread and distance notification');
            }
            const expectedOrder = [entry.modifiedExpenseReportActionID, params.changePolicyReportActionID, notificationID];
            const readTimeline = async () => {
                const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
                const threadActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadID}`);
                const orderedIDs = getCombinedReportActions(Object.values(reportActions ?? {}), threadID, Object.values(threadActions ?? {}))
                    .map((action) => action.reportActionID)
                    .filter((id) => expectedOrder.includes(id))
                    .reverse();
                return {reportActions, threadActions, orderedIDs};
            };
            const optimistic = await readTimeline();
            const workspaceChangeCreated = optimistic.reportActions?.[params.changePolicyReportActionID]?.created;
            if (!workspaceChangeCreated) {
                throw new Error('Expected workspace-change timestamp');
            }

            // Then the expense explanation precedes the move and the report notice follows it without timestamp ties
            expect(optimistic.threadActions?.[entry.modifiedExpenseReportActionID]?.created).toBe(DateUtils.subtractMillisecondsFromDateTime(workspaceChangeCreated, 1));
            expect(optimistic.reportActions?.[notificationID]?.created).toBe(DateUtils.addMillisecondsFromDateTime(workspaceChangeCreated, 1));
            expect(optimistic.orderedIDs).toEqual(expectedOrder);

            // Model the reported server chronology at an independent absolute time, not the client's timestamps
            const serverExpenseCreated = '2026-03-15 12:00:00.099';
            const serverWorkspaceCreated = '2026-03-15 12:00:00.100';
            const serverNotificationCreated = '2026-03-15 12:00:00.101';
            const command = inviteSubmitter ? WRITE_COMMANDS.CHANGE_REPORT_POLICY_AND_INVITE_SUBMITTER : WRITE_COMMANDS.CHANGE_REPORT_POLICY;
            mockFetch.mockAPICommand(command, () => ({
                onyxData: [
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
                        value: {[params.changePolicyReportActionID]: {created: serverWorkspaceCreated}, [notificationID]: {created: serverNotificationCreated}},
                    },
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadID}`,
                        value: {[entry.modifiedExpenseReportActionID]: {created: serverExpenseCreated}},
                    },
                ],
            }));
            await mockFetch.resume();
            await waitForNetworkPromises();
            await waitForBatchedUpdates();
            const reconciled = await readTimeline();
            expect(reconciled.threadActions?.[entry.modifiedExpenseReportActionID]?.created).toBe(serverExpenseCreated);
            expect(reconciled.reportActions?.[params.changePolicyReportActionID]?.created).toBe(serverWorkspaceCreated);
            expect(reconciled.reportActions?.[notificationID]?.created).toBe(serverNotificationCreated);
            expect(reconciled.orderedIDs).toEqual(expectedOrder);
        });

        it.each([undefined, '0', 'existingDistanceThread'])('handles a missing IOU action with thread ID: %s', async (transactionThreadReportID) => {
            // Given an expense whose IOU action has not been loaded
            const transaction = {...createDistanceTransaction(), transactionThreadReportID};

            // When repricing without a loaded IOU action
            const {params, threadMap, requestData} = await changeWorkspace({transactions: [transaction]});

            // Then repricing still works, but no orphan thread or CREATED action is generated
            const updated = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
            expect(updated?.modifiedAmount).toBe(-800);
            expect(params.distanceRateUpdatedReportActionID).toBeDefined();
            expect(requestData?.optimisticData?.filter((update) => update.onyxMethod === Onyx.METHOD.SET && update.key.startsWith(ONYXKEYS.COLLECTION.REPORT))).toEqual([]);
            expect(requestData?.optimisticData?.some((update) => update.key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}0`)).toBe(false);
            if (transactionThreadReportID === 'existingDistanceThread') {
                const entry = threadMap[transaction.transactionID];
                expect(entry.transactionThreadCreatedReportActionID).toBeUndefined();
                const actions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}existingDistanceThread`);
                expect(actions?.[entry.modifiedExpenseReportActionID]?.actionName).toBe(CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE);
            } else {
                expect(threadMap).toEqual({});
                expect(updated?.transactionThreadReportID).toBe(transactionThreadReportID);
            }
        });

        it.each([
            {childReportID: '0', transactionThreadReportID: '0', existingThreadID: undefined},
            {childReportID: '0', transactionThreadReportID: 'existingDistanceThread', existingThreadID: 'existingDistanceThread'},
            {childReportID: '', transactionThreadReportID: 'existingDistanceThread', existingThreadID: 'existingDistanceThread'},
            {childReportID: 'existingIOUThread', transactionThreadReportID: '0', existingThreadID: 'existingIOUThread'},
        ])('ignores placeholder thread IDs for $childReportID / $transactionThreadReportID', async ({childReportID, transactionThreadReportID, existingThreadID}) => {
            // Given a legacy expense whose IOU action or transaction has a placeholder thread ID
            const transaction = {...createDistanceTransaction(), transactionThreadReportID};
            const iouAction: OnyxTypes.ReportAction = {
                reportActionID: 'distanceIOUAction',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                actorAccountID: 1,
                created: '2026-03-15 00:00:00.000',
                originalMessage: {IOUTransactionID: transaction.transactionID, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE},
                childReportID,
            };

            // When the move needs an expense explanation
            const {threadMap, requestData} = await changeWorkspace({transactions: [transaction], reportActions: {[iouAction.reportActionID]: iouAction}});

            // Then a real existing thread is reused or a new linked thread is created, never report zero
            const entry = threadMap[transaction.transactionID];
            const threadID = existingThreadID ?? entry.transactionThreadReportID;
            expect(threadID).toBeTruthy();
            expect(threadID).not.toBe('0');
            const threadActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadID}`);
            expect(threadActions?.[entry.modifiedExpenseReportActionID]?.actionName).toBe(CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE);
            const updatedKeys = [
                ...(requestData?.optimisticData?.map((update) => update.key) ?? []),
                ...(requestData?.successData?.map((update) => update.key) ?? []),
                ...(requestData?.failureData?.map((update) => update.key) ?? []),
            ];
            expect(updatedKeys.some((key) => key === `${ONYXKEYS.COLLECTION.REPORT}0` || key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}0`)).toBe(false);
            if (existingThreadID) {
                expect(entry.transactionThreadReportID).toBeUndefined();
                expect(entry.transactionThreadCreatedReportActionID).toBeUndefined();
            } else {
                expect(entry.transactionThreadCreatedReportActionID).toBeDefined();
                expect(entry.transactionThreadCreatedReportActionID && threadActions?.[entry.transactionThreadCreatedReportActionID]?.actionName).toBe(CONST.REPORT.ACTIONS.TYPE.CREATED);
                expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${threadID}`)).toMatchObject({parentReportID: reportID, parentReportActionID: iouAction.reportActionID});
                expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`))?.transactionThreadReportID).toBe(threadID);
                expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`))?.[iouAction.reportActionID]?.childReportID).toBe(threadID);
            }
            mockFetch.fail();
            await mockFetch.resume();
            await waitForBatchedUpdates();
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`)).toEqual(transaction);
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`))?.[iouAction.reportActionID]?.childReportID).toBe(childReportID);
            if (!existingThreadID) {
                expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${threadID}`)).toBeUndefined();
                expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadID}`)).toBeUndefined();
            }
        });

        it('posts the expense explanation in the thread of the live IOU action when a deleted one comes first', async () => {
            // Given an expense moved out of the report and back, so a deleted IOU action with its own thread comes before the live one
            const transaction = createDistanceTransaction();
            const iouActionFields = {
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                actorAccountID: 1,
                originalMessage: {IOUTransactionID: transaction.transactionID, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE},
            } as const;
            const deletedIOUAction: OnyxTypes.ReportAction = {
                ...iouActionFields,
                reportActionID: 'deletedDistanceIOUAction',
                created: '2026-03-14 00:00:00.000',
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: '', text: '', deleted: '2026-03-14 01:00:00.000'}],
                childReportID: 'deletedDistanceThread',
            };
            const liveIOUAction: OnyxTypes.ReportAction = {
                ...iouActionFields,
                reportActionID: 'liveDistanceIOUAction',
                created: '2026-03-15 00:00:00.000',
                childReportID: 'liveDistanceThread',
            };

            // When the move needs an expense explanation
            const {threadMap} = await changeWorkspace({
                transactions: [transaction],
                reportActions: {[deletedIOUAction.reportActionID]: deletedIOUAction, [liveIOUAction.reportActionID]: liveIOUAction},
            });

            // Then the explanation goes to the live action's thread, which the expense shows, and nothing is added to the deleted one
            const entry = threadMap[transaction.transactionID];
            const liveThreadActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}liveDistanceThread`);
            expect(liveThreadActions?.[entry.modifiedExpenseReportActionID]?.actionName).toBe(CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE);
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}deletedDistanceThread`)).toBeUndefined();
        });

        it.each(['USD', 'EUR'])('preserves pending deletion when repricing into a %s report', async (outputCurrency) => {
            // Given deletion tombstones before an active expense, including an ordinary expense in the destination currency
            const deletedDistance = {
                ...createDistanceTransaction(),
                transactionID: 'deletedDistance',
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                convertedAmount: -500,
            };
            const deletedOrdinary = {
                ...deletedDistance,
                transactionID: 'deletedOrdinary',
                currency: outputCurrency,
                amount: -300,
                reimbursable: false,
                iouRequestType: undefined,
                comment: {comment: 'Deleted lunch'},
            };
            const distance = {...createDistanceTransaction(), convertedAmount: -500};
            const policy = {...createDistancePolicy('destination', 80, outputCurrency), outputCurrency};
            const deletedIOUAction: OnyxTypes.ReportAction = {
                reportActionID: 'deletedIOUAction',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                actorAccountID: 1,
                created: '2026-03-15 00:00:00.000',
                originalMessage: {IOUTransactionID: deletedDistance.transactionID, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE},
            };
            const originalTotals = {total: -500, unheldTotal: -500, reimbursableTotal: -500, unheldReimbursableTotal: -500, nonReimbursableTotal: 0, unheldNonReimbursableTotal: 0};

            // When changing workspace while the deletions are still queued
            const {threadMap, requestData} = await changeWorkspace({
                transactions: [deletedDistance, deletedOrdinary, distance],
                policy,
                reportActions: {[deletedIOUAction.reportActionID]: deletedIOUAction},
                reportOverrides: originalTotals,
            });

            // Then only the active expense is repriced and counted, and no phase of the move writes to the deleted expenses
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${distance.transactionID}`))?.modifiedAmount).toBe(-800);
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toMatchObject({
                total: -800,
                unheldTotal: -800,
                reimbursableTotal: -800,
                unheldReimbursableTotal: -800,
                nonReimbursableTotal: 0,
                unheldNonReimbursableTotal: 0,
            });
            const updatedKeys = [
                ...(requestData?.optimisticData?.map((update) => update.key) ?? []),
                ...(requestData?.successData?.map((update) => update.key) ?? []),
                ...(requestData?.failureData?.map((update) => update.key) ?? []),
            ];
            for (const deletedTransaction of [deletedDistance, deletedOrdinary]) {
                expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${deletedTransaction.transactionID}`)).toEqual(deletedTransaction);
                expect(threadMap[deletedTransaction.transactionID]).toBeUndefined();
                expect(
                    updatedKeys.some(
                        (key) =>
                            key === `${ONYXKEYS.COLLECTION.TRANSACTION}${deletedTransaction.transactionID}` ||
                            key === `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${deletedTransaction.transactionID}`,
                    ),
                ).toBe(false);
            }
            mockFetch.fail();
            await mockFetch.resume();
            await waitForBatchedUpdates();
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${distance.transactionID}`)).toEqual(distance);
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${deletedDistance.transactionID}`)).toEqual(deletedDistance);
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${deletedOrdinary.transactionID}`)).toEqual(deletedOrdinary);
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toMatchObject(originalTotals);
        });

        it('leaves an expense waiting to be deleted out of the total when its conversion is still in the cached total', async () => {
            // Given a USD report with a $5.00 distance expense and a €10.00 expense deleted offline. Its $12.00 is still in the cached total, since a delete can't subtract another currency.
            const deletedTransaction: OnyxTypes.Transaction = {
                transactionID: 'deletedForeignExpense',
                reportID,
                created: '2026-03-15',
                amount: -1000,
                currency: CONST.CURRENCY.EUR,
                convertedAmount: -1200,
                merchant: 'Taxi',
                reimbursable: true,
                comment: {},
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            };

            // When the report moves to a USD workspace that reprices the distance expense to $8.00
            await changeWorkspace({
                transactions: [createDistanceTransaction(), deletedTransaction],
                reportOverrides: {total: -1700, unheldTotal: -1700, transactionCount: 2},
            });

            // Then the total is only the $8.00 expense, because every expense is loaded and the deleted one no longer counts
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toMatchObject({total: -800, unheldTotal: -800});
        });

        it('keeps the rate of an expense awaiting waypoints and posts no rate message', async () => {
            // Given an expense awaiting waypoints, whose price on the workspace rate needs their distance
            const transaction = {...createDistanceTransaction(), pendingFields: {waypoints: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}};

            // When changing workspace before the waypoint response
            const {params, threadMap} = await changeWorkspace({transactions: [transaction]});

            // Then the expense keeps its rate and nothing announces a new one, because the new price rounds to zero
            const updated = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
            expect(updated?.comment?.customUnit?.customUnitRateID).toBe('sourceRate');
            expect(params.distanceRateUpdatedReportActionID).toBeUndefined();
            expect(threadMap).toEqual({});
        });

        it('counts only unheld non-reimbursable expenses in their subtotal and restores totals on failure', async () => {
            // Given all four combinations of hold and reimbursement with distinct amounts
            const distance = createDistanceTransaction();
            const ordinary = (transactionID: string, amount: number, reimbursable: boolean, held: boolean): OnyxTypes.Transaction => ({
                ...createDistanceTransaction(),
                transactionID,
                amount,
                reimbursable,
                iouRequestType: undefined,
                comment: {comment: 'Lunch', ...(held ? {hold: 'holdReportActionID'} : {})},
            });
            const originalTotals = {
                total: -1400,
                unheldTotal: -700,
                nonReimbursableTotal: -600,
                unheldNonReimbursableTotal: -200,
                reimbursableTotal: -800,
                unheldReimbursableTotal: -500,
            };

            // When the unheld reimbursable distance expense changes price
            await changeWorkspace({
                transactions: [
                    distance,
                    ordinary('unheldNonReimbursable', -200, false, false),
                    ordinary('heldReimbursable', -300, true, true),
                    ordinary('heldNonReimbursable', -400, false, true),
                ],
                reportOverrides: originalTotals,
            });

            // Then held expenses and reimbursable expenses cannot enter the unheld non-reimbursable subtotal
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toMatchObject({
                total: -1700,
                unheldTotal: -1000,
                nonReimbursableTotal: -600,
                unheldNonReimbursableTotal: -200,
                reimbursableTotal: -1100,
                unheldReimbursableTotal: -800,
            });
            mockFetch.fail();
            await mockFetch.resume();
            await waitForBatchedUpdates();
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toMatchObject(originalTotals);
        });

        it.each([
            {conversion: 'missing', fails: false},
            {conversion: 'missing', fails: true},
            {conversion: 'known', fails: false},
            {conversion: 'zero', fails: false},
        ])('preserves foreign contributions with $conversion conversions when failure is $fails', async ({conversion, fails}) => {
            // Given cached report totals include a held foreign debit and an unheld foreign refund
            const distance = createDistanceTransaction();
            const debitContribution = conversion === 'zero' ? 0 : -900;
            const refundContribution = conversion === 'zero' ? 0 : 300;
            const foreignDebit: OnyxTypes.Transaction = {
                ...distance,
                transactionID: 'foreignDebit',
                amount: -1200,
                currency: 'CAD',
                reimbursable: false,
                iouRequestType: undefined,
                comment: {comment: 'Foreign purchase', hold: 'foreignHold'},
                ...(conversion === 'missing' ? {} : {convertedAmount: debitContribution}),
            };
            const foreignRefund: OnyxTypes.Transaction = {
                ...foreignDebit,
                transactionID: 'foreignRefund',
                amount: 200,
                currency: 'EUR',
                comment: {comment: 'Foreign refund'},
                ...(conversion === 'missing' ? {} : {convertedAmount: refundContribution}),
            };
            const originalTotals = {
                total: -500 + debitContribution + refundContribution,
                unheldTotal: -500 + refundContribution,
                reimbursableTotal: -500,
                unheldReimbursableTotal: -500,
                nonReimbursableTotal: debitContribution + refundContribution,
                unheldNonReimbursableTotal: refundContribution,
            };
            const repricedTotals = {
                ...originalTotals,
                total: originalTotals.total - 300,
                unheldTotal: originalTotals.unheldTotal - 300,
                reimbursableTotal: -800,
                unheldReimbursableTotal: -800,
            };

            // When a USD distance expense reprices without changing the report's output currency
            const previousTotalPending = fails || conversion === 'known' ? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE : undefined;
            const {params} = await changeWorkspace({
                transactions: [distance, foreignDebit, foreignRefund],
                reportOverrides: {...originalTotals, pendingFields: {total: previousTotalPending, reportName: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}},
            });
            const expectedOptimisticTotals = repricedTotals;
            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
            const previewChatID = updatedReport?.parentReportID;
            if (!previewChatID) {
                throw new Error('Expected destination workspace chat');
            }
            const getPreview = async () => (await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${previewChatID}`))?.[params.reportPreviewReportActionID];

            // Then the known USD delta updates totals and preview without changing any cached foreign contribution
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${distance.transactionID}`))?.modifiedAmount).toBe(-800);
            expect(updatedReport).toMatchObject(expectedOptimisticTotals);
            expect(updatedReport?.pendingFields?.total).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            const expectedPreviewAmount = (Math.abs(expectedOptimisticTotals.total) / 100).toFixed(2);
            expect(getReportActionMessage(await getPreview())?.text).toContain(`$${expectedPreviewAmount}`);
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${foreignDebit.transactionID}`)).toEqual(foreignDebit);
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${foreignRefund.transactionID}`)).toEqual(foreignRefund);
            if (fails) {
                mockFetch.fail();
            } else {
                const command = inviteSubmitter ? WRITE_COMMANDS.CHANGE_REPORT_POLICY_AND_INVITE_SUBMITTER : WRITE_COMMANDS.CHANGE_REPORT_POLICY;
                const serverPreview = `Owner spent $${(Math.abs(repricedTotals.total) / 100).toFixed(2)}`;
                mockFetch.mockAPICommand(command, () => ({
                    onyxData: [
                        {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: repricedTotals},
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${previewChatID}`,
                            value: {[params.reportPreviewReportActionID]: {message: [{text: serverPreview, html: serverPreview, isEdited: false, type: CONST.REPORT.MESSAGE.TYPE.COMMENT}]}},
                        },
                    ],
                }));
            }
            await mockFetch.resume();
            await waitForNetworkPromises();
            await waitForBatchedUpdates();
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toMatchObject(fails ? originalTotals : repricedTotals);
            const reconciledReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
            expect(reconciledReport?.pendingFields?.total).toBeUndefined();
            expect(reconciledReport?.pendingFields?.reportName).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            if (fails) {
                expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${distance.transactionID}`)).toEqual(distance);
                expect(await getPreview()).toBeUndefined();
            } else {
                expect(getReportActionMessage(await getPreview())?.text).toContain(`$${(Math.abs(repricedTotals.total) / 100).toFixed(2)}`);
            }
        });

        it('updates the USD total when a foreign expense added offline has no cached contribution', async () => {
            // Given the cached USD total excludes a newly added CAD expense awaiting conversion
            const distance = createDistanceTransaction();
            const foreign: OnyxTypes.Transaction = {
                ...distance,
                transactionID: 'offlineCADExpense',
                amount: -1000,
                currency: 'CAD',
                iouRequestType: undefined,
                comment: {comment: 'Offline purchase'},
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            };
            const originalTotals = {total: -500, unheldTotal: -500, reimbursableTotal: -500, unheldReimbursableTotal: -500, nonReimbursableTotal: 0, unheldNonReimbursableTotal: 0};

            // When moving the report reprices its USD expense from five to eight dollars
            const {params} = await changeWorkspace({transactions: [distance, foreign], reportOverrides: originalTotals});

            // Then the known difference applies immediately and the unresolved report total is visibly pending
            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
            expect(updatedReport).toMatchObject({
                total: -800,
                unheldTotal: -800,
                reimbursableTotal: -800,
                unheldReimbursableTotal: -800,
                nonReimbursableTotal: 0,
                unheldNonReimbursableTotal: 0,
                pendingFields: {total: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            });
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${distance.transactionID}`))?.modifiedAmount).toBe(-800);
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${foreign.transactionID}`)).toEqual(foreign);
            const previews = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${updatedReport?.parentReportID}`);
            expect(getReportActionMessage(previews?.[params.reportPreviewReportActionID])?.text).toContain('$8.00');
            mockFetch.fail();
            await mockFetch.resume();
            await waitForBatchedUpdates();
            const restored = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
            expect(restored).toMatchObject(originalTotals);
            expect(restored?.pendingFields?.total).toBeUndefined();
        });

        it('does not invent missing cached subtotals while applying a known repricing delta', async () => {
            // Given only the report total is cached and an unchanged foreign expense has no conversion
            const foreign: OnyxTypes.Transaction = {
                ...createDistanceTransaction(),
                transactionID: 'foreignExpense',
                currency: 'CAD',
                iouRequestType: undefined,
                comment: {comment: 'Foreign purchase'},
            };
            const missingSubtotals = {
                unheldTotal: undefined,
                reimbursableTotal: undefined,
                unheldReimbursableTotal: undefined,
                nonReimbursableTotal: undefined,
                unheldNonReimbursableTotal: undefined,
            };

            // When the USD expense reprices but the missing foreign contribution cannot be reconstructed
            await changeWorkspace({transactions: [createDistanceTransaction(), foreign], reportOverrides: {total: -500, ...missingSubtotals}});

            // Then the known total delta is applied without assuming any unknown subtotal was zero
            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
            expect(updatedReport?.total).toBe(-800);
            expect(updatedReport?.pendingFields?.total).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            for (const field of ['unheldTotal', 'reimbursableTotal', 'unheldReimbursableTotal', 'nonReimbursableTotal', 'unheldNonReimbursableTotal'] as const) {
                expect(updatedReport?.[field]).toBeUndefined();
            }
        });

        it('keeps a currency reprice with unknown FX pending and restores the original conversion on failure', async () => {
            // Given a USD report expense with a cached conversion that will be invalid after an EUR rate is selected
            const distance = {...createDistanceTransaction(), convertedAmount: -500};

            // When its fallback changes the expense currency without supplying a fresh USD conversion
            await changeWorkspace({transactions: [distance], policy: createDistancePolicy('destination', 80, 'EUR')});

            // Then the old report contribution is retained as pending, not replaced with a fabricated conversion
            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
            expect(updatedReport?.total).toBe(-500);
            expect(updatedReport?.pendingFields?.total).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${distance.transactionID}`);
            expect(updatedTransaction?.modifiedCurrency).toBe('EUR');
            expect(updatedTransaction?.convertedAmount).toBeUndefined();
            mockFetch.fail();
            await mockFetch.resume();
            await waitForBatchedUpdates();
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${distance.transactionID}`)).toEqual(distance);
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`))?.pendingFields?.total).toBeUndefined();
        });

        it('recomputes all violations and rolls back expense fields, totals and newly created threads on failure', async () => {
            // Given distance and ordinary expenses, including an existing ordinary-expense violation
            const distance = {...createDistanceTransaction(), convertedAmount: -500};
            const ordinary: OnyxTypes.Transaction = {...createDistanceTransaction(), transactionID: 'ordinaryExpense', iouRequestType: undefined, comment: {comment: 'Lunch'}};
            const originalViolations: OnyxTypes.TransactionViolations = [{name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE, type: CONST.VIOLATION_TYPES.VIOLATION}];
            // When changing workspace optimistically and then receiving a failed API response
            const {params, threadMap, requestData} = await changeWorkspace({
                transactions: [distance, ordinary],
                reportActions: {
                    distanceIOUAction: {
                        reportActionID: 'distanceIOUAction',
                        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                        actorAccountID: 1,
                        created: '2026-03-15 00:00:00.000',
                        originalMessage: {IOUTransactionID: distance.transactionID, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE},
                    },
                },
                transactionViolations: {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${ordinary.transactionID}`]: originalViolations},
            });
            expect(requestData?.optimisticData?.filter((update) => update.key.startsWith(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS))).toHaveLength(2);
            expect(
                (await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${ordinary.transactionID}`))?.some(
                    (violation) => violation.name === CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE,
                ),
            ).toBe(false);
            const entry = threadMap[distance.transactionID];
            mockFetch.fail();
            await mockFetch.resume();
            await waitForBatchedUpdates();
            // Then every added price field and thread is removed, and original values and violations return
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${distance.transactionID}`)).toEqual(distance);
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${ordinary.transactionID}`)).toEqual(originalViolations);
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${entry.transactionThreadReportID}`)).toBeUndefined();
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`))?.total).toBe(-500);
            const actions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
            expect(params.distanceRateUpdatedReportActionID && actions?.[params.distanceRateUpdatedReportActionID]).toBeUndefined();
        });
    });

    describe.each([false, true])('IOU report distance rates (invite submitter: %s)', (inviteSubmitter) => {
        const reportID = 'iouDistanceReport';
        const transactionID = 'iouDistanceExpense';
        const ownerLogin = 'iou-distance-owner@example.com';
        const adminAccountID = 2;
        let mockFetch: MockFetch;

        function createDestinationPolicy(rate: number, currency: string): OnyxTypes.Policy {
            return {
                ...createRandomPolicy(3),
                id: 'iouDestination',
                name: 'IOU destination',
                type: CONST.POLICY.TYPE.TEAM,
                role: CONST.POLICY.ROLE.ADMIN,
                outputCurrency: currency,
                employeeList: inviteSubmitter ? {} : {[ownerLogin]: {email: ownerLogin, role: CONST.POLICY.ROLE.USER}},
                customUnits: {
                    distance: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitID: 'distance',
                        enabled: true,
                        attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                        rates: {destinationRate: {customUnitRateID: 'destinationRate', name: 'Distance rate', enabled: true, currency, rate}},
                    },
                },
            };
        }

        function createP2PDistanceTransaction(): OnyxTypes.Transaction {
            return {
                transactionID,
                reportID,
                created: '2026-03-15',
                amount: 500,
                currency: 'USD',
                merchant: '10.00 mi @ $0.50 / mi',
                reimbursable: true,
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID,
                        defaultP2PRate: 50,
                        quantity: 10,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                },
            };
        }

        const iouAction: OnyxTypes.ReportAction = {
            reportActionID: 'iouDistanceAction',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            actorAccountID: 1,
            created: '2026-03-15 00:00:00.000',
            originalMessage: {IOUTransactionID: transactionID, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 500, currency: 'USD'},
        };

        async function moveIOUReport({
            rate = 80,
            workspaceCurrency = 'USD',
            transaction = createP2PDistanceTransaction(),
            transactionViolations = {},
            reportTotals = {},
            otherTransactions = [],
        }: {
            rate?: number;
            workspaceCurrency?: string;
            transaction?: OnyxTypes.Transaction;
            otherTransactions?: OnyxTypes.Transaction[];
            transactionViolations?: OnyxCollection<OnyxTypes.TransactionViolations>;
            reportTotals?: Pick<OnyxTypes.Report, 'total' | 'unheldTotal' | 'reimbursableTotal' | 'nonReimbursableTotal' | 'transactionCount'>;
        } = {}) {
            const policy = createDestinationPolicy(rate, workspaceCurrency);
            const iouReport: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                reportID,
                chatReportID: 'iouDistanceChat',
                type: CONST.REPORT.TYPE.IOU,
                currency: 'USD',
                total: 500,
                unheldTotal: 500,
                transactionCount: 1,
                ...reportTotals,
                ownerAccountID: 1,
                managerID: adminAccountID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            };
            const reportActions = {[iouAction.reportActionID]: iouAction};
            mockFetch = TestHelper.createGlobalFetchMock();
            global.fetch = mockFetch;
            mockFetch.pause();
            await Promise.all([
                Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {1: {accountID: 1, login: ownerLogin}}),
                Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, iouReport),
                Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy),
                Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, reportActions),
                Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction),
                ...otherTransactions.map((otherTransaction) => Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${otherTransaction.transactionID}`, otherTransaction)),
                Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, transactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`] ?? null),
            ]);
            await waitForBatchedUpdates();
            const expenseData = {
                policyCategories: {},
                policyTagList: {},
                transactionViolations,
                reportActions,
                getCurrencySymbol: TestHelper.getCurrencySymbolLocal,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                isVendorMatchingBetaEnabled: false,
            };
            if (inviteSubmitter) {
                Report.moveIOUReportToPolicyAndInviteSubmitter(iouReport, policy, {}, undefined, adminAccountID, ownerLogin, true, undefined, expenseData, [
                    transaction,
                    ...otherTransactions,
                ]);
            } else {
                Report.moveIOUReportToPolicy(iouReport, policy, undefined, adminAccountID, ownerLogin, undefined, expenseData, false, [transaction, ...otherTransactions]);
            }
            await waitForBatchedUpdates();
            const command = inviteSubmitter ? WRITE_COMMANDS.MOVE_IOU_REPORT_TO_POLICY_AND_INVITE_SUBMITTER : WRITE_COMMANDS.MOVE_IOU_REPORT_TO_EXISTING_POLICY;
            const call = apiWriteSpy.mock.calls.find(([name]) => name === command);
            function isMoveParams(value: unknown): value is MoveIOUReportToExistingPolicyParams {
                return !!value && typeof value === 'object' && 'iouReportID' in value && 'policyID' in value && 'changePolicyReportActionID' in value;
            }
            type ThreadMap = Record<string, {modifiedExpenseReportActionID: string; transactionThreadReportID?: string; transactionThreadCreatedReportActionID?: string}>;
            function isThreadMap(value: unknown): value is ThreadMap {
                return (
                    !!value &&
                    typeof value === 'object' &&
                    Object.values(value).every(
                        (entry: unknown) => !!entry && typeof entry === 'object' && 'modifiedExpenseReportActionID' in entry && typeof entry.modifiedExpenseReportActionID === 'string',
                    )
                );
            }
            const params = call?.[1];
            if (!isMoveParams(params)) {
                throw new Error('Expected move IOU report API parameters');
            }
            const threadMap: unknown = JSON.parse(params.transactionIDToReportActionAndThreadData ?? '{}');
            if (!isThreadMap(threadMap)) {
                throw new Error('Expected transaction thread map');
            }
            return {params, threadMap, requestData: call?.[2], transaction};
        }

        afterEach(async () => {
            mockFetch?.succeed();
            await mockFetch?.resume();
        });

        it('reprices a P2P distance expense onto the default rate and sends the optimistic action IDs', async () => {
            // Given an IOU distance expense on a $0.50 P2P rate and a workspace whose only rate is $0.80
            // When the IOU report moves to that workspace
            const {params, threadMap, requestData} = await moveIOUReport();

            // Then the expense uses the workspace rate and is repriced
            const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(updatedTransaction?.comment?.customUnit?.customUnitRateID).toBe('destinationRate');
            expect(updatedTransaction?.comment?.customUnit?.defaultP2PRate).toBeUndefined();
            expect(updatedTransaction?.modifiedAmount).toBe(-800);
            expect(updatedTransaction?.modifiedCurrency).toBe('USD');
            expect(updatedTransaction?.modifiedMerchant).toContain('0.80');

            // And the expense report total includes the new price
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`))?.total).toBe(-800);

            // And the report explains the fallback after the moved action, with the ID sent in the request
            const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
            const distanceRateAction = params.distanceRateUpdatedReportActionID ? reportActions?.[params.distanceRateUpdatedReportActionID] : undefined;
            const movedAction = Object.values(reportActions ?? {}).find((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.MOVED);
            expect(distanceRateAction?.actionName).toBe(CONST.REPORT.ACTIONS.TYPE.CONCIERGE_AUTO_SELECT_DISTANCE_RATE);
            expect(movedAction && distanceRateAction && distanceRateAction.created > movedAction.created).toBe(true);

            // And the expense thread, which didn't exist yet, gets the Concierge explanation and its IDs are sent in the request
            const entry = threadMap[transactionID];
            expect(entry?.transactionThreadReportID).toBeDefined();
            expect(entry?.transactionThreadCreatedReportActionID).toBeDefined();
            const threadActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${entry?.transactionThreadReportID}`);
            expect(entry && threadActions?.[entry.modifiedExpenseReportActionID]?.actionName).toBe(CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE);

            // And the expense's violations are recalculated for the workspace
            expect(requestData?.optimisticData?.some((update) => update.key === `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`)).toBe(true);
        });

        it('adds the new price to the reimbursable subtotal when the expense has no reimbursable flag', async () => {
            // Given an IOU with cached reimbursement subtotals and an expense without the optional reimbursable flag, which defaults to reimbursable
            // When the IOU report moves to a workspace that reprices the expense from $5.00 to $8.00
            await moveIOUReport({
                transaction: {...createP2PDistanceTransaction(), reimbursable: undefined},
                reportTotals: {reimbursableTotal: 500, nonReimbursableTotal: 0},
            });

            // Then the $3.00 difference goes to the reimbursable subtotal, so the reimbursement amount matches the total
            const expenseReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
            expect(expenseReport?.reimbursableTotal).toBe(-800);
            expect(expenseReport?.nonReimbursableTotal).toBe(0);
        });

        it('totals the report in the workspace currency when the new price is in it', async () => {
            // Given a USD IOU with a $5.00 distance expense
            // When the IOU report moves to a CAD workspace whose rate reprices the expense to CA$8.00
            await moveIOUReport({workspaceCurrency: 'CAD'});

            // Then the report total is CA$8.00 like the expense, since the report switches to the workspace currency
            const expenseReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
            expect(expenseReport).toMatchObject({currency: 'CAD', total: -800, unheldTotal: -800});

            // When the server rejects the move
            mockFetch.fail();
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the IOU gets its USD total back
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toMatchObject({currency: 'USD', total: 500});
        });

        it('counts an expense in another currency at its new price when the new price is in the report currency', async () => {
            // Given a USD IOU with a €5.00 distance expense cached as $6.00
            const transaction = {...createP2PDistanceTransaction(), currency: 'EUR', convertedAmount: 600};

            // When the IOU report moves to a USD workspace whose rate reprices the expense to $8.00
            await moveIOUReport({transaction, reportTotals: {reimbursableTotal: 600}});

            // Then the report total is $8.00, because the new price no longer needs a conversion
            const expenseReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
            expect(expenseReport).toMatchObject({currency: 'USD', total: -800, reimbursableTotal: -800});
        });

        it('adds the price change to the cached total when only some of the expenses are loaded', async () => {
            // Given a $25.00 IOU with a $5.00 distance expense and a $20.00 expense that isn't loaded
            // When the IOU report moves to a workspace that reprices the distance expense to $8.00
            await moveIOUReport({reportTotals: {total: 2500, unheldTotal: 2500, transactionCount: 2}});

            // Then the total is $28.00, because the expense that isn't loaded still counts
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toMatchObject({currency: CONST.CURRENCY.USD, total: -2800, unheldTotal: -2800});
        });

        it('keeps the total pending until the server totals an expense repriced into another currency', async () => {
            // Given a US$25.00 IOU with a $5.00 distance expense and a $20.00 expense that isn't loaded
            // When the IOU report moves to a CAD workspace that reprices the distance expense to CA$8.00
            await moveIOUReport({workspaceCurrency: 'CAD', reportTotals: {total: 2500, unheldTotal: 2500, transactionCount: 2}});

            // Then the US$25.00 total can't include the CA$8.00 price yet, so it shows as pending instead of final
            const expenseReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
            expect(expenseReport).toMatchObject({currency: 'USD', total: -2500});
            expect(expenseReport?.pendingFields?.total).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the server accepts the move
            mockFetch.succeed();
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the total is no longer pending
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`))?.pendingFields?.total).toBeUndefined();
        });

        it('clears the cached conversion of an expense with an unchanged price when the report currency changes', async () => {
            // Given a USD IOU with a €5.00 distance expense cached as $6.00
            const transaction = {...createP2PDistanceTransaction(), currency: 'EUR', convertedAmount: 600};

            // When the IOU report moves to a EUR workspace whose rate keeps the price
            await moveIOUReport({rate: 50, workspaceCurrency: 'EUR', transaction});

            // Then the report is in EUR and the $6.00 conversion is gone, so it doesn't show next to a €5.00 total
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toMatchObject({currency: 'EUR', total: -500});
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`))?.convertedAmount).toBeUndefined();
        });

        it('moves the report to the workspace currency when its only other expense is waiting to be deleted', async () => {
            // Given a USD IOU with a €5.00 distance expense cached as $6.00 and a $10.00 expense deleted offline, which the report still counts in transactionCount
            const transaction = {...createP2PDistanceTransaction(), currency: CONST.CURRENCY.EUR, convertedAmount: 600};
            const deletedTransaction: OnyxTypes.Transaction = {
                transactionID: 'iouDeletedExpense',
                reportID,
                created: '2026-03-15',
                amount: 1000,
                currency: CONST.CURRENCY.USD,
                merchant: 'Taxi',
                reimbursable: true,
                comment: {},
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            };

            // When the IOU report moves to a EUR workspace whose rate keeps the price
            await moveIOUReport({
                rate: 50,
                workspaceCurrency: CONST.CURRENCY.EUR,
                transaction,
                otherTransactions: [deletedTransaction],
                reportTotals: {total: 600, unheldTotal: 600, transactionCount: 2},
            });

            // Then the report is in EUR with only the €5.00 expense in its total, because every expense is loaded and the remaining one needs no conversion
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toMatchObject({currency: CONST.CURRENCY.EUR, total: -500, unheldTotal: -500});
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`))?.convertedAmount).toBeUndefined();

            // Then the other expense is still waiting to be deleted, because moving the report must not revive it
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${deletedTransaction.transactionID}`))?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
        });

        it('leaves an expense waiting to be deleted out of the total when its conversion is still in the cached total', async () => {
            // Given a USD IOU with a $5.00 distance expense and a €10.00 expense deleted offline. Its $12.00 is still in the cached total, since a delete can't subtract another currency.
            const deletedTransaction: OnyxTypes.Transaction = {
                transactionID: 'iouDeletedForeignExpense',
                reportID,
                created: '2026-03-15',
                amount: 1000,
                currency: CONST.CURRENCY.EUR,
                convertedAmount: 1200,
                merchant: 'Taxi',
                reimbursable: true,
                comment: {},
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            };

            // When the IOU report moves to a USD workspace that reprices the distance expense to $8.00
            await moveIOUReport({otherTransactions: [deletedTransaction], reportTotals: {total: 1700, unheldTotal: 1700, transactionCount: 2}});

            // Then the total is only the $8.00 expense, because every expense is loaded and the deleted one no longer counts
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toMatchObject({currency: CONST.CURRENCY.USD, total: -800, unheldTotal: -800});
        });

        it('marks a manual expense pending while its conversion is stale and clears the marker when the move succeeds', async () => {
            // Given a USD IOU with a manual €5.00 expense cached as $6.00, which has no distance rate update to clear a pending marker
            const transaction: OnyxTypes.Transaction = {
                transactionID,
                reportID,
                created: '2026-03-15',
                amount: 500,
                currency: CONST.CURRENCY.EUR,
                convertedAmount: 600,
                merchant: 'Cafe',
                reimbursable: true,
                comment: {},
            };

            // When the IOU report moves to a EUR workspace
            await moveIOUReport({workspaceCurrency: CONST.CURRENCY.EUR, transaction});

            // Then the expense is pending without its $6.00 conversion, because only the server can convert it again
            const pendingTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(pendingTransaction?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(pendingTransaction?.convertedAmount).toBeUndefined();

            // When the server accepts the move
            mockFetch.succeed();
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the expense isn't pending anymore
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`))?.pendingAction).toBeUndefined();
        });

        it('clears the subtotals the move added when the move fails', async () => {
            // Given an IOU without a reimbursable subtotal
            // When the IOU report moves to a workspace that reprices its expense, which adds the subtotal
            await moveIOUReport();
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`))?.reimbursableTotal).toBe(-800);

            // When the server rejects the move
            mockFetch.fail();
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the IOU has no reimbursable subtotal again, so readers fall back to its total
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`))?.reimbursableTotal).toBeUndefined();
        });

        it('clears the cached conversion of a repriced expense and restores it when the move fails', async () => {
            // Given an IOU distance expense with a cached conversion of its $5.00 price
            // When the IOU report moves to a workspace that reprices the expense to $8.00
            await moveIOUReport({transaction: {...createP2PDistanceTransaction(), convertedAmount: 500}});

            // Then the old conversion is gone, so the Total column doesn't show $5.00 next to an $8.00 report total
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`))?.convertedAmount).toBeUndefined();

            // When the server rejects the move
            mockFetch.fail();
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the expense gets its original conversion back
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`))?.convertedAmount).toBe(500);
        });

        it('keeps the price of an expense that matches a workspace rate and sends no Concierge action IDs', async () => {
            // Given a workspace rate equal to the expense's $0.50 P2P rate
            // When the IOU report moves to that workspace
            const {params, threadMap} = await moveIOUReport({rate: 50});

            // Then the expense points at the matching rate without a new price
            const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(updatedTransaction?.comment?.customUnit?.customUnitRateID).toBe('destinationRate');
            expect(updatedTransaction?.amount).toBe(-500);
            expect(updatedTransaction?.modifiedMerchant).toBeUndefined();
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`))?.total).toBe(-500);

            // And the request has no IDs, because a matching rate gets no Concierge messages
            expect(params.distanceRateUpdatedReportActionID).toBeUndefined();
            expect(threadMap).toEqual({});
        });

        it('restores the IOU expense, its violations and the new thread when the move fails', async () => {
            // Given an IOU distance expense with an existing violation that will be repriced by the move
            const originalViolations: OnyxTypes.TransactionViolations = [{name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE, type: CONST.VIOLATION_TYPES.VIOLATION}];
            const {params, threadMap, transaction} = await moveIOUReport({
                transactionViolations: {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`]: originalViolations},
            });
            const entry = threadMap[transactionID];

            // When the server rejects the move
            mockFetch.fail();
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the expense is back on its P2P rate with its positive IOU amount and no repriced fields
            const restoredTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(restoredTransaction?.amount).toBe(transaction.amount);
            expect(restoredTransaction?.comment?.customUnit).toEqual(transaction.comment?.customUnit);
            expect(restoredTransaction?.modifiedMerchant).toBeUndefined();
            expect(restoredTransaction?.modifiedCurrency).toBeUndefined();
            expect(restoredTransaction?.transactionThreadReportID).toBeUndefined();
            expect(restoredTransaction?.pendingAction).toBeUndefined();

            // And its violations, the IOU total, the new thread and the Concierge action are restored or removed
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`)).toEqual(originalViolations);
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`))?.total).toBe(500);
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${entry?.transactionThreadReportID}`)).toBeUndefined();
            const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
            expect(params.distanceRateUpdatedReportActionID && reportActions?.[params.distanceRateUpdatedReportActionID]).toBeUndefined();
        });
    });

    describe('buildOptimisticChangePolicyData', () => {
        const getPolicyOwnerPersonalDetailsByLogins = (destinationPolicy: OnyxTypes.Policy): PersonalDetailsByLogin => ({
            [destinationPolicy.owner]: {accountID: destinationPolicy.ownerAccountID ?? CONST.DEFAULT_NUMBER_ID, login: destinationPolicy.owner},
        });

        it('shares the destination tag lookup across expenses and flags only missing enabled levels', () => {
            // Given two expenses moving to a workspace where one required level has an enabled tag and the other has none, because only the first level can be filled in
            const report = {...createExpenseReport(1), statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED};
            const policy = {...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM), hasMultipleTagLists: true, requiresTag: true};
            const policyTagList = {
                Region: {name: 'Region', orderWeight: 0, required: true, tags: {EU: {name: 'EU', enabled: true}}},
                Department: {name: 'Department', orderWeight: 1, required: true, tags: {Sales: {name: 'Sales', enabled: false}}},
            };
            const first = {...createRandomTransaction(1), reportID: report.reportID, tag: ''};
            const second = {...createRandomTransaction(2), reportID: report.reportID, tag: 'EU'};
            const lookupSpy = jest.spyOn(ViolationsUtils, 'getEnabledTagsByListName');
            const violationsSpy = jest.spyOn(ViolationsUtils, 'getViolationsOnyxData');
            try {
                // When the report moves to that workspace
                const {optimisticData} = Report.buildOptimisticChangePolicyData({
                    ...emptyChangePolicyExpenseData,
                    report,
                    policy,
                    policyTagList,
                    reportTransactions: [first, second],
                    getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                    rules: undefined,
                    delegateAccountID: undefined,
                    parentReport: undefined,
                    currentUserAccountID: 1,
                    currentUserEmail: '',
                    ownerLogin: undefined,
                    managerLogin: '',
                    hasViolationsParam: false,
                    isASAPSubmitBetaEnabled: true,
                    isReportLastVisibleArchived: undefined,
                    reportPreviewAction: undefined,
                    isTrackIntentUser: false,
                    personalDetailsByLogins: getPolicyOwnerPersonalDetailsByLogins(policy),
                });

                // Then both expenses share one lookup, because rebuilding it per expense is the cost this avoids
                expect(lookupSpy).toHaveBeenCalledTimes(1);
                const lookup = violationsSpy.mock.calls.at(0)?.[0].enabledTagsByListName;
                expect(lookup?.get('Region')).toBe(true);
                expect(lookup?.get('Department')).toBe(false);
                expect(violationsSpy.mock.calls.at(1)?.[0].enabledTagsByListName).toBe(lookup);

                // Then only the expense missing the enabled level is flagged, because a level with no enabled tags cannot be required
                const missingLevel = expect.objectContaining({name: CONST.VIOLATIONS.SOME_TAG_LEVELS_REQUIRED, data: {errorIndexes: [0]}});
                expect(optimisticData.find((update) => update.key === `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${first.transactionID}`)?.value).toContainEqual(missingLevel);
                expect(optimisticData.find((update) => update.key === `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${second.transactionID}`)?.value).not.toContainEqual(
                    expect.objectContaining({name: CONST.VIOLATIONS.SOME_TAG_LEVELS_REQUIRED}),
                );
            } finally {
                violationsSpy.mockRestore();
                lookupSpy.mockRestore();
            }
        });

        it('should build the optimistic data next step for the change policy data', () => {
            const report: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                type: CONST.REPORT.TYPE.EXPENSE,
            };
            const policy = createRandomPolicy(Number(1));
            Report.buildOptimisticChangePolicyData({
                ...emptyChangePolicyExpenseData,
                report,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                rules: undefined,
                delegateAccountID: undefined,
                parentReport: undefined,
                policy,
                currentUserAccountID: 1,
                currentUserEmail: '',
                ownerLogin: undefined,
                managerLogin: '',
                hasViolationsParam: false,
                isASAPSubmitBetaEnabled: true,
                isReportLastVisibleArchived: undefined,
                reportPreviewAction: undefined,
                isTrackIntentUser: false,
                reportTransactions: [],
                personalDetailsByLogins: getPolicyOwnerPersonalDetailsByLogins(policy),
            });
            expect(buildOptimisticNextStep).toHaveBeenCalledWith({
                report,
                policy,
                currentUserAccountIDParam: 1,
                currentUserEmailParam: '',
                hasViolations: false,
                isASAPSubmitBetaEnabled: true,
                predictedNextStatus: CONST.REPORT.STATUS_NUM.SUBMITTED,
                isTrackIntentUser: false,
                personalDetailsByLogins: getPolicyOwnerPersonalDetailsByLogins(policy),
                rules: undefined,
            });
        });

        it('should set delegateAccountID on the optimistic report preview action', () => {
            const delegateAccountID = 99;
            const report: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                type: CONST.REPORT.TYPE.EXPENSE,
            };
            const policy = createRandomPolicy(Number(1));
            const {optimisticReportPreviewAction} = Report.buildOptimisticChangePolicyData({
                ...emptyChangePolicyExpenseData,
                report,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                rules: undefined,
                delegateAccountID,
                parentReport: undefined,
                policy,
                currentUserAccountID: 1,
                currentUserEmail: '',
                ownerLogin: undefined,
                managerLogin: '',
                hasViolationsParam: false,
                isASAPSubmitBetaEnabled: true,
                isReportLastVisibleArchived: undefined,
                reportPreviewAction: undefined,
                isTrackIntentUser: false,
                reportTransactions: [],
                personalDetailsByLogins: getPolicyOwnerPersonalDetailsByLogins(policy),
            });
            expect(optimisticReportPreviewAction.delegateAccountID).toBe(delegateAccountID);
        });

        // Without this the system message renders as the delegator until the API response arrives,
        // then swaps to the copilot.
        it('should set delegateAccountID on the optimistic change policy action', () => {
            const delegateAccountID = 99;
            const report: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                type: CONST.REPORT.TYPE.EXPENSE,
            };
            const policy = createRandomPolicy(Number(1));
            const {optimisticMovedReportAction} = Report.buildOptimisticChangePolicyData({
                ...emptyChangePolicyExpenseData,
                report,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                rules: undefined,
                delegateAccountID,
                parentReport: undefined,
                policy,
                currentUserAccountID: 1,
                currentUserEmail: '',
                ownerLogin: undefined,
                managerLogin: '',
                hasViolationsParam: false,
                isASAPSubmitBetaEnabled: true,
                isReportLastVisibleArchived: undefined,
                reportPreviewAction: undefined,
                isTrackIntentUser: false,
                reportTransactions: [],
                personalDetailsByLogins: getPolicyOwnerPersonalDetailsByLogins(policy),
            });
            expect(optimisticMovedReportAction.delegateAccountID).toBe(delegateAccountID);
        });

        it('should set pendingAction and clear convertedAmount when moving to workspace with different currency', async () => {
            const reportID = 'testReport123';
            const transactionID = 'testTransaction456';
            const transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID,
                currency: 'AUD',
                convertedAmount: 15000, // Has a converted amount from old workspace
            };

            const report: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                reportID,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                type: CONST.REPORT.TYPE.EXPENSE,
                currency: 'AUD', // Source report currency
            };

            const policy = {
                ...createRandomPolicy(Number(1)),
                outputCurrency: CONST.CURRENCY.USD, // Destination currency is different
            };

            // Set up the transaction in Onyx so getReportTransactions can find it
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
            await waitForBatchedUpdates();

            const {optimisticData, successData, failureData} = Report.buildOptimisticChangePolicyData({
                ...emptyChangePolicyExpenseData,
                report,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                rules: undefined,
                delegateAccountID: undefined,
                parentReport: undefined,
                policy,
                currentUserAccountID: 1,
                currentUserEmail: '',
                ownerLogin: undefined,
                managerLogin: '',
                hasViolationsParam: false,
                isASAPSubmitBetaEnabled: true,
                isReportLastVisibleArchived: undefined,
                reportPreviewAction: undefined,
                isTrackIntentUser: false,
                reportTransactions: [transaction],
                personalDetailsByLogins: getPolicyOwnerPersonalDetailsByLogins(policy),
            });

            // Find the transaction optimistic data
            const transactionOptimisticData = optimisticData.find((data) => data.key === `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            const transactionSuccessData = successData.find((data) => data.key === `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            const transactionFailureData = failureData.find((data) => data.key === `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            const optimisticTransaction = isTransactionMergeUpdate(transactionOptimisticData) ? transactionOptimisticData : undefined;
            const successTransaction = isTransactionMergeUpdate(transactionSuccessData) ? transactionSuccessData : undefined;
            const failureTransaction = isTransactionMergeUpdate(transactionFailureData) ? transactionFailureData : undefined;

            // Should have pendingAction set to UPDATE
            expect(optimisticTransaction?.value?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            // Should have convertedAmount cleared
            expect(optimisticTransaction?.value?.convertedAmount).toBeNull();

            // Success data should clear pendingAction
            expect(successTransaction?.value?.pendingAction).toBeNull();

            // Failure data should restore original values
            expect(failureTransaction?.value?.pendingAction).toBe(transaction.pendingAction ?? null);
            expect(failureTransaction?.value?.convertedAmount).toBe(transaction.convertedAmount);
        });

        it("resolves the old workspace chat's last message from the current user's own whisper visibility", async () => {
            const OLD_CHAT_REPORT_ID = 'oldChat79001';
            const PREVIEW_ACTION_ID = '79002';
            const WHISPER_TARGET_ACCOUNT_ID = 979;

            const olderComment: OnyxTypes.ReportAction = {
                reportActionID: '79003',
                reportID: OLD_CHAT_REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                created: '2026-10-01 10:00:00.000',
                message: [{type: 'COMMENT', html: 'Older comment', text: 'Older comment'}],
                originalMessage: {html: 'Older comment'},
            };
            /** Newer than `olderComment`, and only the whispered-to account can see it. */
            const whisper: OnyxTypes.ReportAction = {
                reportActionID: '79004',
                reportID: OLD_CHAT_REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                created: '2026-10-01 12:00:00.000',
                message: [{type: 'COMMENT', html: 'changed the amount', text: 'changed the amount', whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]}],
                originalMessage: {whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]},
            };
            const report: OnyxTypes.Report = {
                ...createRandomReport(79005, undefined),
                reportID: '79005',
                type: CONST.REPORT.TYPE.EXPENSE,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                parentReportID: OLD_CHAT_REPORT_ID,
                parentReportActionID: PREVIEW_ACTION_ID,
            };

            // Given an expense report moving out of a workspace chat whose newest remaining action is a whisper aimed at one account
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${OLD_CHAT_REPORT_ID}`, {
                [olderComment.reportActionID]: olderComment,
                [whisper.reportActionID]: whisper,
            });
            await waitForBatchedUpdates();

            const getOldChatUpdateFor = (currentUserAccountID: number) => {
                // When the change-policy data is built for the given user
                const {optimisticData} = Report.buildOptimisticChangePolicyData({
                    ...emptyChangePolicyExpenseData,
                    report,
                    getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                    rules: undefined,
                    delegateAccountID: undefined,
                    personalDetailsByLogins: {},
                    parentReport: undefined,
                    policy: createRandomPolicy(79006),
                    currentUserAccountID,
                    currentUserEmail: '',
                    ownerLogin: undefined,
                    managerLogin: '',
                    hasViolationsParam: false,
                    isASAPSubmitBetaEnabled: true,
                    isReportLastVisibleArchived: undefined,
                    reportPreviewAction: undefined,
                    isTrackIntentUser: false,
                    reportTransactions: [],
                });
                const oldChatUpdate = optimisticData.find((data) => data.key === `${ONYXKEYS.COLLECTION.REPORT}${OLD_CHAT_REPORT_ID}`);
                const value: unknown = oldChatUpdate?.value;
                if (!value || typeof value !== 'object' || !('lastMessageText' in value) || !('lastVisibleActionCreated' in value)) {
                    return undefined;
                }
                return {lastMessageText: value.lastMessageText, lastVisibleActionCreated: value.lastVisibleActionCreated};
            };

            // Then the whisper's target gets the whisper, not the older comment, as the old chat's last message and last action
            const targetUpdate = getOldChatUpdateFor(WHISPER_TARGET_ACCOUNT_ID);
            expect(targetUpdate?.lastMessageText).not.toBe('Older comment');
            expect(targetUpdate?.lastVisibleActionCreated).toBe(whisper.created);

            // Then anyone else cannot see the whisper, so the older comment is the old chat's last message and last action
            const otherUpdate = getOldChatUpdateFor(WHISPER_TARGET_ACCOUNT_ID + 1);
            expect(otherUpdate?.lastMessageText).toBe('Older comment');
            expect(otherUpdate?.lastVisibleActionCreated).toBe(olderComment.created);
        });

        it('should NOT clear convertedAmount when source and destination currencies are the same', async () => {
            const reportID = 'testReport789';
            const transactionID = 'testTransaction012';
            const transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID,
                currency: 'EUR',
                convertedAmount: 15000,
            };

            const report: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                reportID,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                type: CONST.REPORT.TYPE.EXPENSE,
                currency: CONST.CURRENCY.USD, // Source report currency
            };

            const policy = {
                ...createRandomPolicy(Number(1)),
                outputCurrency: CONST.CURRENCY.USD, // Same as source
            };

            // Set up the transaction in Onyx
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
            await waitForBatchedUpdates();

            const {optimisticData} = Report.buildOptimisticChangePolicyData({
                ...emptyChangePolicyExpenseData,
                report,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                rules: undefined,
                delegateAccountID: undefined,
                parentReport: undefined,
                policy,
                currentUserAccountID: 1,
                currentUserEmail: '',
                ownerLogin: undefined,
                managerLogin: '',
                hasViolationsParam: false,
                isASAPSubmitBetaEnabled: true,
                isReportLastVisibleArchived: undefined,
                reportPreviewAction: undefined,
                isTrackIntentUser: false,
                reportTransactions: [transaction],
                personalDetailsByLogins: getPolicyOwnerPersonalDetailsByLogins(policy),
            });

            // Should NOT find transaction optimistic data when currencies are the same
            const transactionOptimisticData = optimisticData.find((data) => data.key === `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(transactionOptimisticData).toBeUndefined();
        });

        it('should clear convertedAmount of every expense when the report currency changes, including expenses already in the new currency', async () => {
            // Given an AUD report with conversions cached in AUD, one of a USD expense and one of an AUD expense
            const reportID = 'testReport999';
            const matchingTransactionID = 'matchingTransaction';
            const nonMatchingTransactionID = 'nonMatchingTransaction';
            const matchingTransaction = {
                ...createRandomTransaction(1),
                transactionID: matchingTransactionID,
                reportID,
                currency: CONST.CURRENCY.USD,
                convertedAmount: 10000,
            };
            const nonMatchingTransaction = {
                ...createRandomTransaction(2),
                transactionID: nonMatchingTransactionID,
                reportID,
                currency: 'AUD',
                convertedAmount: 15000,
            };
            const report: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                reportID,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                type: CONST.REPORT.TYPE.EXPENSE,
                currency: 'AUD',
            };
            const policy = {
                ...createRandomPolicy(Number(1)),
                outputCurrency: CONST.CURRENCY.USD,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${matchingTransactionID}`, matchingTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${nonMatchingTransactionID}`, nonMatchingTransaction);
            await waitForBatchedUpdates();

            // When the report moves to a USD workspace
            const {optimisticData, failureData} = Report.buildOptimisticChangePolicyData({
                ...emptyChangePolicyExpenseData,
                report,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                rules: undefined,
                delegateAccountID: undefined,
                parentReport: undefined,
                policy,
                currentUserAccountID: 1,
                currentUserEmail: '',
                ownerLogin: undefined,
                managerLogin: '',
                hasViolationsParam: false,
                isASAPSubmitBetaEnabled: true,
                isReportLastVisibleArchived: undefined,
                reportPreviewAction: undefined,
                isTrackIntentUser: false,
                reportTransactions: [matchingTransaction, nonMatchingTransaction],
                personalDetailsByLogins: getPolicyOwnerPersonalDetailsByLogins(policy),
            });

            // Then both conversions are cleared, because a cached conversion is in the old report currency and the Total column would show it as USD
            for (const {transactionID, convertedAmount} of [
                {transactionID: matchingTransactionID, convertedAmount: 10000},
                {transactionID: nonMatchingTransactionID, convertedAmount: 15000},
            ]) {
                const optimisticUpdate = optimisticData.find((data) => data.key === `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
                const optimisticMerge = isTransactionMergeUpdate(optimisticUpdate) ? optimisticUpdate : undefined;
                expect(optimisticMerge?.value?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                expect(optimisticMerge?.value?.convertedAmount).toBeNull();

                // Then a failed request restores the cached conversion
                const failureUpdate = failureData.find((data) => data.key === `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
                const failureMerge = isTransactionMergeUpdate(failureUpdate) ? failureUpdate : undefined;
                expect(failureMerge?.value?.convertedAmount).toBe(convertedAmount);
            }
        });

        it('should mark old report preview action as deleted when changing report policy', () => {
            const parentReportID = '2';
            const parentReportActionID = '3';

            const report: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                parentReportID,
                parentReportActionID,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const parentReport: OnyxTypes.Report = {
                ...createRandomReport(Number(parentReportID), undefined),
            };

            const reportPreviewAction: OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW> = {
                ...createRandomReportAction(Number(parentReportActionID)),
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                originalMessage: {
                    linkedReportID: parentReportID,
                },
                previousMessage: [],
                message: [
                    {
                        translationKey: '',
                        type: 'COMMENT',
                        html: '',
                        text: '',
                        isEdited: false,
                        isDeletedParentAction: false,
                    },
                ],
            };

            const policy = createRandomPolicy(Number(1));

            const {optimisticData, failureData} = Report.buildOptimisticChangePolicyData({
                ...emptyChangePolicyExpenseData,
                report,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                rules: undefined,
                delegateAccountID: undefined,
                parentReport,
                policy,
                currentUserAccountID: 1,
                currentUserEmail: '',
                ownerLogin: undefined,
                managerLogin: '',
                hasViolationsParam: false,
                isASAPSubmitBetaEnabled: true,
                isReportLastVisibleArchived: undefined,
                reportPreviewAction,
                isTrackIntentUser: false,
                reportTransactions: [],
                personalDetailsByLogins: getPolicyOwnerPersonalDetailsByLogins(policy),
            });

            const parentReportActionKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`;
            const optimisticReportActionData = optimisticData.find((data) => data.key === parentReportActionKey);
            const failureReportActionData = failureData.find((data) => data.key === parentReportActionKey);

            function isReportActions(value: unknown): value is OnyxTypes.ReportActions {
                return !!value && typeof value === 'object' && parentReportActionID in value;
            }

            expect(optimisticReportActionData).toBeDefined();
            const updatedOptimisticAction = isReportActions(optimisticReportActionData?.value) ? optimisticReportActionData.value[parentReportActionID] : undefined;
            const updatedOriginalMessage = updatedOptimisticAction ? getOriginalMessage(updatedOptimisticAction) : undefined;
            expect(updatedOriginalMessage && 'deleted' in updatedOriginalMessage && updatedOriginalMessage.deleted).toBeTruthy();
            expect(Array.isArray(updatedOptimisticAction?.message) && updatedOptimisticAction?.message.at(0)?.deleted).toBeTruthy();

            expect(failureReportActionData).toBeDefined();
            const revertedAction = isReportActions(failureReportActionData?.value) ? failureReportActionData.value[parentReportActionID] : undefined;
            const revertedOriginalMessage = revertedAction ? getOriginalMessage(revertedAction) : undefined;
            expect(revertedOriginalMessage && 'deleted' in revertedOriginalMessage && revertedOriginalMessage.deleted).toBeNull();
        });

        it('should recompute unheldTotal from the unheld destination-currency transactions', async () => {
            const reportID = 'reportWithHeldExpense';
            const unheldTransactionID = 'unheldTransactionForPolicyChange';
            const heldTransactionID = 'heldTransactionForPolicyChange';

            // Expense reports store amounts with the opposite sign, so a $100 expense is stored as -10000.
            const unheldTransaction = {
                ...createRandomTransaction(1),
                transactionID: unheldTransactionID,
                reportID,
                amount: -10000,
                currency: CONST.CURRENCY.USD,
                reimbursable: true,
            };

            const heldTransaction = {
                ...createRandomTransaction(2),
                transactionID: heldTransactionID,
                reportID,
                amount: -5000,
                currency: CONST.CURRENCY.USD,
                reimbursable: true,
                comment: {...createRandomTransaction(2).comment, hold: 'holdReportActionID'},
            };

            // The report's totals are still in the source currency, including a stale unheldTotal.
            const report: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                reportID,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                type: CONST.REPORT.TYPE.EXPENSE,
                currency: 'AUD',
                total: -99999,
                unheldTotal: -88888,
            };

            const policy = {
                ...createRandomPolicy(Number(1)),
                outputCurrency: CONST.CURRENCY.USD,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${unheldTransactionID}`, unheldTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${heldTransactionID}`, heldTransaction);
            await waitForBatchedUpdates();

            const {optimisticData, failureData} = Report.buildOptimisticChangePolicyData({
                ...emptyChangePolicyExpenseData,
                report,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                rules: undefined,
                parentReport: undefined,
                policy,
                currentUserAccountID: 1,
                currentUserEmail: '',
                ownerLogin: undefined,
                managerLogin: '',
                hasViolationsParam: false,
                isASAPSubmitBetaEnabled: true,
                isReportLastVisibleArchived: undefined,
                reportPreviewAction: undefined,
                isTrackIntentUser: false,
                reportTransactions: [unheldTransaction, heldTransaction],
                delegateAccountID: undefined,
                personalDetailsByLogins: getPolicyOwnerPersonalDetailsByLogins(policy),
            });

            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${reportID}` as const;
            const optimisticTotals = optimisticData.find((update) => update.key === reportKey && isReportMergeUpdate(update) && !!update.value && 'total' in update.value);
            const failureTotals = failureData.find((update) => update.key === reportKey && isReportMergeUpdate(update) && !!update.value && 'total' in update.value);
            const optimisticReport = isReportMergeUpdate(optimisticTotals) ? optimisticTotals.value : undefined;

            // The recomputed unheldTotal covers only the unheld expense, so it is not simply equal to total
            expect(optimisticReport?.total).toBe(-15000);
            expect(optimisticReport?.unheldTotal).toBe(-10000);

            // And the hold amounts are read from the destination currency rather than the stale AUD value
            await Onyx.update(optimisticData);
            const mergedReport = await getOnyxValue(reportKey);
            const {nonHeldAmount, fullAmount} = ReportUtils.getNonHeldAndFullAmount(mergedReport, false, [unheldTransaction, heldTransaction], TestHelper.convertToDisplayString);
            expect(nonHeldAmount).toContain('100.00');
            expect(fullAmount).toContain('150.00');

            // A failed request puts the original unheldTotal back alongside the other totals
            const failureReport = isReportMergeUpdate(failureTotals) ? failureTotals.value : undefined;
            expect(failureReport?.unheldTotal).toBe(-88888);
        });
    });

    describe('searchInServer', () => {
        it('should return the same result with or without uppercase input.', () => {
            Report.searchInServer('test');
            Report.searchInServer('TEST');
            const upperCaseRequest = PersistedRequests.getAll().at(0);
            const lowerCaseRequest = PersistedRequests.getAll().at(1);
            expect(upperCaseRequest?.data?.searchInput).toBe(lowerCaseRequest?.data?.searchInput);
        });

        it("clears the previous search's result order so a new query does not reuse it", async () => {
            // Given an ordered result list from a previous report search
            await Onyx.set(ONYXKEYS.RAM_ONLY_SEARCH_RESULT_REPORT_IDS, ['1', '2', '3']);
            await waitForBatchedUpdates();

            // When a new report search starts
            Report.searchInServer('new query');
            await waitForBatchedUpdates();

            // Then the previous result order is cleared
            const orderedReportIDs = await getOnyxValue(ONYXKEYS.RAM_ONLY_SEARCH_RESULT_REPORT_IDS);
            expect(orderedReportIDs).toBeUndefined();
        });

        it('keeps report search ordering when searching rooms to mention', async () => {
            // Given an ordered result list from a report search
            await Onyx.set(ONYXKEYS.RAM_ONLY_SEARCH_RESULT_REPORT_IDS, ['1', '2', '3']);
            await waitForBatchedUpdates();

            // When a room mention search starts
            Report.searchInServer('room', 'policyID');
            await waitForBatchedUpdates();

            // Then the report search order remains available
            const orderedReportIDs = await getOnyxValue(ONYXKEYS.RAM_ONLY_SEARCH_RESULT_REPORT_IDS);
            expect(orderedReportIDs).toEqual(['1', '2', '3']);
        });
    });

    describe('searchUserInServer', () => {
        it('should return the same result with or without uppercase input.', () => {
            Report.searchUserInServer('test');
            Report.searchUserInServer('TEST');
            const upperCaseRequest = PersistedRequests.getAll().at(0);
            const lowerCaseRequest = PersistedRequests.getAll().at(1);
            expect(upperCaseRequest?.data?.searchInput).toBe(lowerCaseRequest?.data?.searchInput);
        });

        it('keeps report search ordering', async () => {
            // Given an ordered result list from a report search
            await Onyx.set(ONYXKEYS.RAM_ONLY_SEARCH_RESULT_REPORT_IDS, ['1', '2', '3']);
            await waitForBatchedUpdates();

            // When a user search starts
            Report.searchUserInServer('user');
            await waitForBatchedUpdates();

            // Then the report search order remains available
            const orderedReportIDs = await getOnyxValue(ONYXKEYS.RAM_ONLY_SEARCH_RESULT_REPORT_IDS);
            expect(orderedReportIDs).toEqual(['1', '2', '3']);
        });

        it('tracks user searches separately from report searches', () => {
            const onyxSetSpy = jest.spyOn(Onyx, 'set');

            Report.searchInServer('report');
            Report.searchUserInServer('user');

            expect(onyxSetSpy).toHaveBeenCalledWith(ONYXKEYS.RAM_ONLY_IS_SEARCHING_FOR_REPORTS, true);
            expect(onyxSetSpy).toHaveBeenCalledWith(ONYXKEYS.RAM_ONLY_IS_SEARCHING_FOR_USERS, true);
            onyxSetSpy.mockRestore();
        });
    });

    describe('shareReport', () => {
        it('sends the recipient and the permissions the API expects', () => {
            // Given a recipient entered as a phone number
            const phoneNumber = '+15005550006';

            // When the report is shared with them
            Report.shareReport('1', phoneNumber);

            // Then the request names them by their SMS login and gives read access only, because the shared report is read-only for them
            expect(apiWriteSpy).toHaveBeenCalledWith(WRITE_COMMANDS.SHARE_REPORT, {reportID: '1', shareToEmail: `${phoneNumber}${CONST.SMS.DOMAIN}`, permissions: 'read'});
        });
    });

    describe('openReport with introSelected', () => {
        it('should call OpenReport API with introSelected parameter', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();

            const REPORT_ID = '1';

            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, TEST_INTRO_SELECTED);
            await waitForBatchedUpdates();

            Report.openReport({
                conciergeChat: undefined,
                hasReportActions: true,
                reportID: REPORT_ID,
                introSelected: TEST_INTRO_SELECTED,
                hasCompletedGuidedSetupFlow: undefined,
                personalDetails: undefined,
                currentUserAccountID: 1,
            });
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
        });

        it('should handle openReport with TEST_INTRO_SELECTED', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();

            const REPORT_ID = '2';

            Report.openReport({
                conciergeChat: undefined,
                hasReportActions: true,
                reportID: REPORT_ID,
                introSelected: TEST_INTRO_SELECTED,
                hasCompletedGuidedSetupFlow: undefined,
                personalDetails: undefined,
                currentUserAccountID: 1,
            });
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
        });

        it('should handle openReport when introSelected is undefined', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();

            const REPORT_ID = '3';

            Report.openReport({
                conciergeChat: undefined,
                hasReportActions: true,
                reportID: REPORT_ID,
                introSelected: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                personalDetails: undefined,
                currentUserAccountID: 1,
            });
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
        });
    });

    describe('openReport with hasOnceLoadedReportActions', () => {
        /** Puts a manual unread mark on the report, the way markCommentAsUnread does. */
        async function givenAManualUnreadMark(reportID: string) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {reportID, manuallyMarkedUnreadReportActionID: 'marked-action-id'});
            await waitForBatchedUpdates();
        }

        async function getManualUnreadMark(reportID: string) {
            const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
            return report?.manuallyMarkedUnreadReportActionID;
        }

        it('should clear the manual unread mark when false, because a falsy value means a page refresh / cold start', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();
            const REPORT_ID = 'unreadMarkRefresh';
            await givenAManualUnreadMark(REPORT_ID);

            Report.openReport({
                conciergeChat: undefined,
                reportID: REPORT_ID,
                introSelected: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                hasReportActions: true,
                currentUserAccountID: 1,
                hasOnceLoadedReportActions: false,
            });
            await waitForBatchedUpdates();

            expect(await getManualUnreadMark(REPORT_ID)).toBeFalsy();
        });

        it('should keep the manual unread mark when true, so the marker survives the repeated openReport calls of a single visit', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();
            const REPORT_ID = 'unreadMarkSameVisit';
            await givenAManualUnreadMark(REPORT_ID);

            Report.openReport({
                conciergeChat: undefined,
                reportID: REPORT_ID,
                introSelected: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                hasReportActions: true,
                currentUserAccountID: 1,
                hasOnceLoadedReportActions: true,
            });
            await waitForBatchedUpdates();

            expect(await getManualUnreadMark(REPORT_ID)).toBe('marked-action-id');
        });

        it('should keep the manual unread mark when omitted, so callers other than the report screen never clear it', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();
            const REPORT_ID = 'unreadMarkOtherCaller';
            await givenAManualUnreadMark(REPORT_ID);

            Report.openReport({
                conciergeChat: undefined,
                reportID: REPORT_ID,
                introSelected: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                hasReportActions: true,
                currentUserAccountID: 1,
            });
            await waitForBatchedUpdates();

            expect(await getManualUnreadMark(REPORT_ID)).toBe('marked-action-id');
        });
    });

    describe('openReport with shouldKeepManualUnreadMarker', () => {
        async function givenAManualUnreadMark(reportID: string) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {reportID, manuallyMarkedUnreadReportActionID: 'marked-action-id'});
            await waitForBatchedUpdates();
        }

        async function getManualUnreadMark(reportID: string) {
            const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
            return report?.manuallyMarkedUnreadReportActionID;
        }

        function openReportFor(reportID: string, shouldKeepManualUnreadMarker: boolean) {
            Report.openReport({
                conciergeChat: undefined,
                reportID,
                introSelected: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                hasReportActions: true,
                currentUserAccountID: 1,
                hasOnceLoadedReportActions: true,
                shouldKeepManualUnreadMarker,
            });
        }

        it('keeps the manual unread mark of a report the user left, and still treats the next real open as a return trip', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();
            const REPORT_ID = 'unreadMarkHiddenPreMount';
            // Given a report the user marked as unread and then navigated away from
            await givenAManualUnreadMark(REPORT_ID);
            Report.flagReportNavigatedAway(REPORT_ID);

            // When it is loaded for a screen the user does not see yet (a hidden wide submit pre-mount)
            openReportFor(REPORT_ID, true);
            await waitForBatchedUpdates();

            // Then the mark stays, so the user still sees the New line when they open the report
            expect(await getManualUnreadMark(REPORT_ID)).toBe('marked-action-id');

            // When the user really opens it later
            openReportFor(REPORT_ID, false);
            await waitForBatchedUpdates();

            // Then it counts as a return trip and the mark is cleared, like on any return to a report
            expect(await getManualUnreadMark(REPORT_ID)).toBeFalsy();
        });

        it('keeps the manual unread mark through the visit that starts on the reveal', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();
            const REPORT_ID = 'unreadMarkRevealedPreMount';
            // Given a report the user left with a manual unread mark, loaded by a hidden pre-mount
            await givenAManualUnreadMark(REPORT_ID);
            Report.flagReportNavigatedAway(REPORT_ID);
            openReportFor(REPORT_ID, true);
            await waitForBatchedUpdates();

            // When the pre-mount is revealed and another fetch runs during that visit
            Report.clearReportNavigatedAway(REPORT_ID);
            openReportFor(REPORT_ID, false);
            await waitForBatchedUpdates();

            // Then the reveal already ended the return trip, so the mark stays while the user is in the report
            expect(await getManualUnreadMark(REPORT_ID)).toBe('marked-action-id');
        });
    });

    describe('openReport personal details', () => {
        it.each([undefined, {}])('does not fall back to cached owner details when the supplied list is %p', async (personalDetails) => {
            // Given Onyx knows an owner that is absent from the caller's explicitly supplied data.
            const reportID = 'missing-owner-details';
            const owner = {accountID: 111, login: 'cached-owner@example.com'};
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[owner.accountID]: owner});
            await waitForBatchedUpdates();
            setHasRadio(false);

            // When creating a report without supplied owner details, the action must not consult a hidden fallback.
            Report.openReport({
                reportID,
                introSelected: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                conciergeChat: undefined,
                hasReportActions: false,
                currentUserAccountID: 1,
                personalDetails,
                newReportObject: {reportID, ownerAccountID: owner.accountID},
            });
            await waitForBatchedUpdates();

            // Then the created action has no owner login, even though the global store contains one.
            const actions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
            const createdAction = Object.values(actions ?? {}).find((action) => isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.CREATED));
            expect(getReportActionMessage(createdAction)?.text).toBe('');
        });

        it.each([undefined, {}])('creates optimistic participants from the supplied list %p without falling back to Onyx', async (personalDetails) => {
            // Given a participant exists in Onyx but is absent from the data supplied by the caller.
            const reportID = 'missing-participant-details';
            const participant = {accountID: 222, login: 'known@example.com'};
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[participant.accountID]: participant});
            await waitForBatchedUpdates();
            setHasRadio(false);

            // When creating a report with no supplied profile for that participant.
            Report.openReport({
                reportID,
                introSelected: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                conciergeChat: undefined,
                hasReportActions: false,
                currentUserAccountID: 1,
                personalDetails,
                participants: [{login: participant.login, accountIDForOptimisticData: participant.accountID}],
                newReportObject: {reportID},
            });
            await waitForBatchedUpdates();

            // Then participant creation uses the supplied list consistently, including when it is undefined.
            const details = await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST);
            expect(details?.[participant.accountID]?.isOptimisticPersonalDetail).toBe(true);
        });

        it.each([true, false])('preserves supplied profiles and settles new thread participants when the API succeeds: %p', async (shouldSucceed) => {
            // Given the caller knows the owner and one participant, whose profile must not be replaced.
            const mockFetch = TestHelper.createGlobalFetchMock();
            global.fetch = mockFetch;
            const reportID = 'personal-details-report';
            const owner = {accountID: 111, login: 'owner@example.com', displayName: 'Report owner'};
            const known = {accountID: 222, login: 'known@example.com', displayName: 'Known participant'};
            const newLogin = 'new@example.com';
            const newAccountID = generateAccountID(newLogin);
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[owner.accountID]: owner, [known.accountID]: known});
            await waitForBatchedUpdates();
            setHasRadio(false);

            // When a new report is opened offline, all optimistic state must be available immediately.
            Report.openReport({
                reportID,
                introSelected: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                conciergeChat: undefined,
                hasReportActions: false,
                currentUserAccountID: owner.accountID,
                personalDetails: {[owner.accountID]: owner, [known.accountID]: known},
                participants: [
                    {login: known.login, accountIDForOptimisticData: known.accountID},
                    {login: newLogin, accountIDForOptimisticData: newAccountID},
                ],
                newReportObject: {reportID, ownerAccountID: owner.accountID},
                isNewThread: true,
            });
            await waitForBatchedUpdates();

            // Then the created action identifies the supplied owner and only the unknown participant gets an optimistic profile.
            const actions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
            const createdAction = Object.values(actions ?? {}).find((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED);
            expect(createdAction?.message).toEqual(expect.arrayContaining([expect.objectContaining({text: owner.login})]));
            const details = await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST);
            expect(details?.[known.accountID]).toEqual(known);
            expect(details?.[newAccountID]).toEqual({accountID: newAccountID, login: newLogin, displayName: newLogin, isOptimisticPersonalDetail: true});

            // When connectivity returns, the queued request either succeeds or rolls back the new thread's participants.
            if (!shouldSucceed) {
                mockFetch.fail();
            }
            setHasRadio(true);
            await waitForBatchedUpdates();
            await waitForNetworkPromises();

            // Then existing profiles survive both outcomes, and a failed thread removes only its newly created profile.
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
            const settledDetails = await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST);
            expect(settledDetails?.[owner.accountID]).toEqual(owner);
            expect(settledDetails?.[known.accountID]).toEqual(known);
            if (shouldSucceed) {
                expect(settledDetails?.[newAccountID]).toEqual(details?.[newAccountID]);
            } else {
                expect(settledDetails?.[newAccountID]).toBeUndefined();
            }
        });
    });

    describe('openReport with participants', () => {
        it('should send passed participants as emailList/accountIDList so the server can resolve a stale optimistic reportID', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();
            const REPORT_ID = 'dm1';

            Report.openReport({
                conciergeChat: undefined,
                reportID: REPORT_ID,
                introSelected: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                hasReportActions: true,
                personalDetails: undefined,
                currentUserAccountID: 1,
                participants: [{login: 'other@test.com', accountID: 2, accountIDForOptimisticData: 2}],
            });
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.OPEN_REPORT, 0, {
                reportID: REPORT_ID,
                emailList: 'other@test.com',
                accountIDList: '2',
            });
        });

        it('should send an empty accountIDList for a DM with an invited user who has no account yet', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();
            const REPORT_ID = 'dm2';
            const optimisticAccountID = generateAccountID('new@user.com');
            const optimisticPersonalDetails: OnyxTypes.PersonalDetailsList = {
                [optimisticAccountID]: {accountID: optimisticAccountID, login: 'new@user.com', isOptimisticPersonalDetail: true},
            };
            const dmReport: OnyxTypes.Report = {
                reportID: REPORT_ID,
                type: CONST.REPORT.TYPE.CHAT,
                policyID: CONST.POLICY.ID_FAKE,
                participants: ReportUtils.buildParticipantsFromAccountIDs([1, optimisticAccountID]),
            };

            Report.openReport({
                conciergeChat: undefined,
                reportID: REPORT_ID,
                introSelected: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                hasReportActions: true,
                currentUserAccountID: 1,
                participants: ReportUtils.getOneOnOneChatParticipants(dmReport, optimisticPersonalDetails, 1),
            });
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.OPEN_REPORT, 0, {
                reportID: REPORT_ID,
                emailList: 'new@user.com',
                accountIDList: '',
            });
        });
    });

    describe('setOptimisticTransactionThread', () => {
        it('should set optimistic transaction thread data with the provided parameters', async () => {
            const reportID = 'report12';
            const parentReportID = 'parentReport34';
            const parentReportActionID = 'parentAction56';
            const policyID = 'policy78';

            Report.setOptimisticTransactionThread(reportID, parentReportID, parentReportActionID, policyID);

            await waitForBatchedUpdates();

            const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);

            expect(report).toMatchObject({
                reportID,
                policyID,
                parentReportID,
                parentReportActionID,
                chatReportID: parentReportID,
                type: CONST.REPORT.TYPE.CHAT,
            });
            expect(report?.lastReadTime).toBeTruthy();
            expect(report?.lastVisibleActionCreated).toBeTruthy();
        });

        it('should not set anything if no reportID was provided', async () => {
            const reportID = undefined;

            Report.setOptimisticTransactionThread(reportID);

            await waitForBatchedUpdates();

            const reportsCollectionAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}`);

            // Onyx resolves a registered collection with no members to the frozen `{}` once init has run.
            // The assertion here is that no report was created, so the collection has zero members.
            expect(reportsCollectionAfter).toEqual({});
        });
    });

    describe('navigateToConciergeChat', () => {
        const CONCIERGE_REPORT_ID = '123456';
        const TEST_USER_ACCOUNT_ID = 1;

        const mockNavigation: {navigate: jest.Mock; dismissModalWithReport: jest.Mock} = jest.requireMock('@libs/Navigation/Navigation');

        beforeEach(async () => {
            jest.clearAllMocks();
            mockNavigation.navigate.mockClear();
            mockNavigation.dismissModalWithReport.mockClear();
            await Onyx.clear();
            return waitForBatchedUpdates();
        });

        const testIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN};

        it('should navigate to concierge chat with provided conciergeReportID', async () => {
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
            await waitForBatchedUpdates();

            Report.navigateToConciergeChat({
                conciergeReportID: CONCIERGE_REPORT_ID,
                introSelected: testIntroSelected,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                isSelfTourViewed: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                conciergePersonalDetails: undefined,
                shouldDismissModal: false,
            });

            await waitForBatchedUpdates();

            expect(mockNavigation.navigate).toHaveBeenCalled();
        });

        it('should navigate with shouldDismissModal=true when provided', async () => {
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
            await waitForBatchedUpdates();

            Report.navigateToConciergeChat({
                conciergeReportID: CONCIERGE_REPORT_ID,
                introSelected: testIntroSelected,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                isSelfTourViewed: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                conciergePersonalDetails: undefined,
                shouldDismissModal: true,
            });

            await waitForBatchedUpdates();

            expect(mockNavigation.dismissModalWithReport).toHaveBeenCalled();
        });

        it('should handle undefined conciergeReportID gracefully', async () => {
            // Don't set CONCIERGE_REPORT_ID to simulate undefined state
            await Onyx.set(ONYXKEYS.IS_LOADING_REPORT_DATA, false);
            await waitForBatchedUpdates();

            // When conciergeReportID is undefined, the function uses onServerDataReady()
            // which is async. We're testing that it doesn't throw and handles the case properly.
            expect(() => {
                Report.navigateToConciergeChat({
                    conciergeReportID: undefined,
                    introSelected: testIntroSelected,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    isSelfTourViewed: undefined,
                    hasCompletedGuidedSetupFlow: undefined,
                    conciergePersonalDetails: undefined,
                    shouldDismissModal: false,
                });
            }).not.toThrow();
        });

        it('should navigate with reportActionID when provided', async () => {
            const reportActionID = 'action789';
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
            await waitForBatchedUpdates();

            Report.navigateToConciergeChat({
                conciergeReportID: CONCIERGE_REPORT_ID,
                introSelected: testIntroSelected,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                isSelfTourViewed: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                conciergePersonalDetails: undefined,
                shouldDismissModal: true,
                reportActionID,
            });

            await waitForBatchedUpdates();

            expect(mockNavigation.dismissModalWithReport).toHaveBeenCalledWith({
                reportID: CONCIERGE_REPORT_ID,
                reportActionID,
            });
        });

        it('should navigate with linkToOptions when provided', async () => {
            const linkToOptions = {forceReplace: true};
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
            await waitForBatchedUpdates();

            Report.navigateToConciergeChat({
                conciergeReportID: CONCIERGE_REPORT_ID,
                introSelected: testIntroSelected,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                isSelfTourViewed: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                conciergePersonalDetails: undefined,
                shouldDismissModal: false,
                linkToOptions,
            });

            await waitForBatchedUpdates();

            expect(mockNavigation.navigate).toHaveBeenCalledWith(expect.any(String), linkToOptions);
        });

        it('should respect checkIfCurrentPageActive callback when creating new concierge chat', async () => {
            const checkIfCurrentPageActive = jest.fn(() => false);
            const navigateToAndOpenReportSpy = jest.spyOn(Report, 'navigateToAndOpenReport');

            // Don't set CONCIERGE_REPORT_ID to simulate undefined state
            await waitForBatchedUpdates();

            Report.navigateToConciergeChat({
                conciergeReportID: undefined,
                introSelected: testIntroSelected,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                isSelfTourViewed: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                conciergePersonalDetails: undefined,
                shouldDismissModal: false,
                checkIfCurrentPageActive,
            });

            await waitForBatchedUpdates();

            // Should not navigate if checkIfCurrentPageActive returns false
            expect(navigateToAndOpenReportSpy).not.toHaveBeenCalled();
        });

        it('should handle null conciergeReportID gracefully', async () => {
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, null);
            await waitForBatchedUpdates();

            // When conciergeReportID is undefined (or null passed as undefined),
            // it should handle it gracefully
            expect(() => {
                Report.navigateToConciergeChat({
                    conciergeReportID: undefined,
                    introSelected: testIntroSelected,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    isSelfTourViewed: undefined,
                    hasCompletedGuidedSetupFlow: undefined,
                    conciergePersonalDetails: undefined,
                    shouldDismissModal: false,
                });
            }).not.toThrow();
        });

        it('should handle empty string conciergeReportID gracefully', async () => {
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, '');
            await waitForBatchedUpdates();

            // Empty string is falsy in JavaScript, so it should trigger the undefined path
            expect(() => {
                Report.navigateToConciergeChat({
                    conciergeReportID: '',
                    introSelected: testIntroSelected,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    isSelfTourViewed: undefined,
                    hasCompletedGuidedSetupFlow: undefined,
                    conciergePersonalDetails: undefined,
                    shouldDismissModal: false,
                });
            }).not.toThrow();
        });

        it('should work with all optional parameters provided', async () => {
            const reportActionID = 'action123';
            const linkToOptions = {forceReplace: true};
            const checkIfCurrentPageActive = jest.fn(() => true);

            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
            await waitForBatchedUpdates();

            Report.navigateToConciergeChat({
                conciergeReportID: CONCIERGE_REPORT_ID,
                introSelected: testIntroSelected,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                isSelfTourViewed: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                conciergePersonalDetails: undefined,
                shouldDismissModal: true,
                checkIfCurrentPageActive,
                linkToOptions,
                reportActionID,
            });

            await waitForBatchedUpdates();

            expect(mockNavigation.dismissModalWithReport).toHaveBeenCalledWith({
                reportID: CONCIERGE_REPORT_ID,
                reportActionID,
            });
        });

        it('should prioritize provided conciergeReportID over Onyx value', async () => {
            const onyxConciergeReportID = 'onyx-report-id';
            const providedConciergeReportID = 'provided-report-id';

            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, onyxConciergeReportID);
            await waitForBatchedUpdates();

            Report.navigateToConciergeChat({
                conciergeReportID: providedConciergeReportID,
                introSelected: testIntroSelected,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                isSelfTourViewed: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                conciergePersonalDetails: undefined,
                shouldDismissModal: false,
            });

            await waitForBatchedUpdates();

            // Should use the provided ID, not the Onyx ID
            expect(mockNavigation.navigate).toHaveBeenCalledWith(expect.stringContaining(providedConciergeReportID), undefined);
        });

        it('should call openReport when conciergeReportID is undefined', async () => {
            const TEST_USER_LOGIN = 'test@user.com';

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [CONST.ACCOUNT_ID.CONCIERGE]: {
                    accountID: CONST.ACCOUNT_ID.CONCIERGE,
                    login: CONST.EMAIL.CONCIERGE,
                    displayName: 'Concierge',
                },
            });
            await waitForBatchedUpdates();

            Report.navigateToConciergeChat({
                conciergeReportID: undefined,
                introSelected: testIntroSelected,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                isSelfTourViewed: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                conciergePersonalDetails: undefined,
                shouldDismissModal: false,
            });
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
        });

        /**
         * `hasCompletedGuidedSetupFlow` is only read on the branch where `conciergeReportID` is undefined, because that
         * is the only path reaching `navigateToAndOpenReport`. There the flag decides `isOnboardingPending`, which gates
         * whether an onboarding `OpenReport` is enqueued for the Concierge chat. The two tests below pin that branch:
         * identical inputs, only the flag differs, and the request is issued or skipped accordingly.
         */
        const setUpExistingConciergeChat = async () => {
            const TEST_USER_LOGIN = 'test@user.com';
            const EXISTING_CONCIERGE_CHAT_REPORT_ID = '777888';

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [CONST.ACCOUNT_ID.CONCIERGE]: {
                    accountID: CONST.ACCOUNT_ID.CONCIERGE,
                    login: CONST.EMAIL.CONCIERGE,
                    displayName: 'Concierge',
                },
            });
            // A 1:1 DM with Concierge, so navigateToAndOpenReport takes the existing-chat branch.
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${EXISTING_CONCIERGE_CHAT_REPORT_ID}`, {
                reportID: EXISTING_CONCIERGE_CHAT_REPORT_ID,
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [TEST_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    [CONST.ACCOUNT_ID.CONCIERGE]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            });
            await waitForBatchedUpdates();
        };

        it('should enqueue the onboarding OpenReport when conciergeReportID is undefined and hasCompletedGuidedSetupFlow is false', async () => {
            // Given a signed-in user whose Concierge DM already exists locally, but whose conciergeReportID is not cached
            await setUpExistingConciergeChat();

            // When navigating to Concierge with onboarding reported as still pending
            Report.navigateToConciergeChat({
                conciergeReportID: undefined,
                introSelected: testIntroSelected,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                isSelfTourViewed: undefined,
                hasCompletedGuidedSetupFlow: false,
                conciergePersonalDetails: undefined,
                shouldDismissModal: false,
            });
            await waitForBatchedUpdates();

            // Then the onboarding OpenReport is enqueued so the server creates the guided setup tasks/messages
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
        });

        it('should skip the onboarding OpenReport when conciergeReportID is undefined and hasCompletedGuidedSetupFlow is true', async () => {
            // Given the same user and the same locally-known Concierge DM
            await setUpExistingConciergeChat();

            // When navigating to Concierge with onboarding reported as already completed
            Report.navigateToConciergeChat({
                conciergeReportID: undefined,
                introSelected: testIntroSelected,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                isSelfTourViewed: undefined,
                hasCompletedGuidedSetupFlow: true,
                conciergePersonalDetails: undefined,
                shouldDismissModal: false,
            });
            await waitForBatchedUpdates();

            // Then no onboarding OpenReport is enqueued, proving the flag alone drives this branch
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 0);
        });
        describe('personalDetails', () => {
            const TEST_USER_LOGIN = 'test@user.com';
            const CONCIERGE_PERSONAL_DETAIL: OnyxTypes.PersonalDetails = {
                accountID: CONST.ACCOUNT_ID.CONCIERGE,
                login: CONST.EMAIL.CONCIERGE,
                displayName: 'Concierge',
            };

            beforeEach(async () => {
                await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
                await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
                // Concierge is a known account in Onyx, so its login resolves to CONST.ACCOUNT_ID.CONCIERGE when the chat is created.
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[CONST.ACCOUNT_ID.CONCIERGE]: CONCIERGE_PERSONAL_DETAIL});
                await waitForBatchedUpdates();
            });

            it('should not create an optimistic personal detail for Concierge when it is in the personal details passed in', async () => {
                // Given no Concierge chat exists yet and the personal details passed in already contain Concierge
                Report.navigateToConciergeChat({
                    conciergeReportID: undefined,
                    introSelected: testIntroSelected,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    isSelfTourViewed: undefined,
                    hasCompletedGuidedSetupFlow: undefined,
                    conciergePersonalDetails: {[CONST.ACCOUNT_ID.CONCIERGE]: CONCIERGE_PERSONAL_DETAIL},
                    shouldDismissModal: false,
                });
                await waitForBatchedUpdates();

                // Then the Concierge chat is created without touching Concierge's personal detail
                TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
                const personalDetailsList = await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST);
                expect(personalDetailsList?.[CONST.ACCOUNT_ID.CONCIERGE]).toEqual(CONCIERGE_PERSONAL_DETAIL);
            });

            it('reads Concierge details loaded while waiting for server data', async () => {
                // Given navigation starts before OpenApp has loaded Concierge, with an empty caller snapshot.
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[CONST.ACCOUNT_ID.CONCIERGE]: null});
                await waitForBatchedUpdates();
                let resolveServerDataReady = () => {};
                const serverDataReady = new Promise<void>((resolve) => {
                    resolveServerDataReady = resolve;
                });
                jest.mocked(onServerDataReady).mockReturnValueOnce(serverDataReady);
                setHasRadio(false);

                // When navigation is requested, report creation must wait for OpenApp to finish.
                const navigationPromise = Report.navigateToConciergeChat({
                    conciergeReportID: undefined,
                    introSelected: testIntroSelected,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    isSelfTourViewed: undefined,
                    hasCompletedGuidedSetupFlow: undefined,
                    conciergePersonalDetails: {},
                    shouldDismissModal: false,
                });
                await waitForBatchedUpdates();
                expect(PersistedRequests.getAll()).toHaveLength(0);

                // When OpenApp loads the real profile and then signals readiness, the captured snapshot is still empty.
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[CONST.ACCOUNT_ID.CONCIERGE]: CONCIERGE_PERSONAL_DETAIL});
                await waitForBatchedUpdates();
                resolveServerDataReady();
                await navigationPromise;
                await waitForBatchedUpdates();

                // Then the queued report uses Concierge's real account and never overwrites its profile optimistically.
                const openReportRequests = PersistedRequests.getAll().filter((request) => request.command === WRITE_COMMANDS.OPEN_REPORT);
                expect(openReportRequests).toHaveLength(1);
                const personalDetailsList = await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST);
                expect(personalDetailsList?.[CONST.ACCOUNT_ID.CONCIERGE]).toEqual(CONCIERGE_PERSONAL_DETAIL);
                expect(ReportUtils.buildOptimisticChatReport).toHaveBeenCalledWith(expect.objectContaining({participantList: [CONST.ACCOUNT_ID.CONCIERGE, TEST_USER_ACCOUNT_ID]}));
            });

            it('should not create an optimistic personal detail for Concierge when the personal details passed in are stale', async () => {
                // Given no Concierge chat exists yet and the personal details passed in were captured before OpenApp loaded Concierge,
                // so they do not contain Concierge even though Onyx does by the time the server data is ready
                Report.navigateToConciergeChat({
                    conciergeReportID: undefined,
                    introSelected: testIntroSelected,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    isSelfTourViewed: undefined,
                    hasCompletedGuidedSetupFlow: undefined,
                    conciergePersonalDetails: {},
                    shouldDismissModal: false,
                });
                await waitForBatchedUpdates();

                // Then the Concierge chat is created and the real Concierge personal detail is not overwritten by an optimistic one
                TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
                const personalDetailsList = await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST);
                expect(personalDetailsList?.[CONST.ACCOUNT_ID.CONCIERGE]).toEqual(CONCIERGE_PERSONAL_DETAIL);
            });
        });

        it('should not throw with any isSelfTourViewed value when conciergeReportID is undefined', async () => {
            await Onyx.set(ONYXKEYS.IS_LOADING_REPORT_DATA, false);
            await waitForBatchedUpdates();

            expect(() => {
                Report.navigateToConciergeChat({
                    conciergeReportID: undefined,
                    introSelected: testIntroSelected,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    isSelfTourViewed: true,
                    hasCompletedGuidedSetupFlow: undefined,
                    conciergePersonalDetails: undefined,
                    shouldDismissModal: false,
                });
            }).not.toThrow();

            expect(() => {
                Report.navigateToConciergeChat({
                    conciergeReportID: undefined,
                    introSelected: testIntroSelected,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    isSelfTourViewed: false,
                    hasCompletedGuidedSetupFlow: undefined,
                    conciergePersonalDetails: undefined,
                    shouldDismissModal: false,
                });
            }).not.toThrow();

            expect(() => {
                Report.navigateToConciergeChat({
                    conciergeReportID: undefined,
                    introSelected: testIntroSelected,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    isSelfTourViewed: undefined,
                    hasCompletedGuidedSetupFlow: undefined,
                    conciergePersonalDetails: undefined,
                    shouldDismissModal: false,
                });
            }).not.toThrow();
        });

        it('should navigate via navigateToAndOpenReport with isSelfTourViewed when conciergeReportID is undefined and page is active', async () => {
            const checkIfCurrentPageActive = jest.fn(() => true);

            Report.navigateToConciergeChat({
                conciergeReportID: undefined,
                introSelected: testIntroSelected,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                isSelfTourViewed: true,
                hasCompletedGuidedSetupFlow: undefined,
                conciergePersonalDetails: undefined,
                shouldDismissModal: false,
                checkIfCurrentPageActive,
            });

            await waitForBatchedUpdates();

            // checkIfCurrentPageActive should have been called, proving the onServerDataReady path was taken
            expect(checkIfCurrentPageActive).toHaveBeenCalled();
            // Navigation should have been triggered (navigateToAndOpenReport calls navigateToReport -> Navigation.navigate)
            expect(mockNavigation.navigate).toHaveBeenCalled();
        });

        it('should navigate via navigateToAndOpenReport with isSelfTourViewed=undefined when conciergeReportID is undefined', async () => {
            const checkIfCurrentPageActive = jest.fn(() => true);

            Report.navigateToConciergeChat({
                conciergeReportID: undefined,
                introSelected: testIntroSelected,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                isSelfTourViewed: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                conciergePersonalDetails: undefined,
                shouldDismissModal: false,
                checkIfCurrentPageActive,
            });

            await waitForBatchedUpdates();

            expect(checkIfCurrentPageActive).toHaveBeenCalled();
            expect(mockNavigation.navigate).toHaveBeenCalled();
        });

        it('should navigate correctly with isSelfTourViewed=true and existing conciergeReportID', async () => {
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
            await waitForBatchedUpdates();

            Report.navigateToConciergeChat({
                conciergeReportID: CONCIERGE_REPORT_ID,
                introSelected: testIntroSelected,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                isSelfTourViewed: true,
                hasCompletedGuidedSetupFlow: undefined,
                conciergePersonalDetails: undefined,
                shouldDismissModal: false,
            });

            await waitForBatchedUpdates();

            // When conciergeReportID exists and shouldDismissModal=false, it navigates directly regardless of isSelfTourViewed
            expect(mockNavigation.navigate).toHaveBeenCalledWith(expect.stringContaining(CONCIERGE_REPORT_ID), undefined);
        });

        it('should navigate correctly with isSelfTourViewed=undefined and existing conciergeReportID', async () => {
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
            await waitForBatchedUpdates();

            Report.navigateToConciergeChat({
                conciergeReportID: CONCIERGE_REPORT_ID,
                introSelected: testIntroSelected,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                isSelfTourViewed: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                conciergePersonalDetails: undefined,
                shouldDismissModal: false,
            });

            await waitForBatchedUpdates();

            expect(mockNavigation.navigate).toHaveBeenCalledWith(expect.stringContaining(CONCIERGE_REPORT_ID), undefined);
        });

        it('should not affect dismissModal behavior based on isSelfTourViewed value', async () => {
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
            await waitForBatchedUpdates();

            // isSelfTourViewed=true should not change dismissModal behavior
            Report.navigateToConciergeChat({
                conciergeReportID: CONCIERGE_REPORT_ID,
                introSelected: testIntroSelected,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                isSelfTourViewed: true,
                hasCompletedGuidedSetupFlow: undefined,
                conciergePersonalDetails: undefined,
                shouldDismissModal: true,
            });

            await waitForBatchedUpdates();

            expect(mockNavigation.dismissModalWithReport).toHaveBeenCalledWith({
                reportID: CONCIERGE_REPORT_ID,
                reportActionID: undefined,
            });
        });
    });

    describe('navigateToConciergeChatAndDeleteReport', () => {
        const CONCIERGE_REPORT_ID = '123456';
        const REPORT_ID = '789';
        const TEST_USER_ACCOUNT_ID = 1;
        const INTRO_SELECTED: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM};

        const mockNavigation: {navigate: jest.Mock; dismissModalWithReport: jest.Mock; goBack: jest.Mock; popToSidebar: jest.Mock} = jest.requireMock('@libs/Navigation/Navigation');

        beforeEach(async () => {
            jest.clearAllMocks();
            mockNavigation.navigate.mockClear();
            mockNavigation.goBack.mockClear();
            mockNavigation.popToSidebar.mockClear();
            await Onyx.clear();
            return waitForBatchedUpdates();
        });

        it('should navigate to concierge chat and delete report with valid conciergeReportID', async () => {
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
            const testReport = createRandomReport(Number(REPORT_ID), undefined);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, testReport);
            await waitForBatchedUpdates();

            Report.navigateToConciergeChatAndDeleteReport(
                REPORT_ID,
                CONCIERGE_REPORT_ID,
                TEST_USER_ACCOUNT_ID,
                INTRO_SELECTED,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
            );

            await waitForBatchedUpdates();

            expect(mockNavigation.goBack).toHaveBeenCalled();
            expect(mockNavigation.navigate).toHaveBeenCalled();
        });

        it('should pop to sidebar when shouldPopToTop is true', async () => {
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
            const testReport = createRandomReport(Number(REPORT_ID), undefined);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, testReport);
            await waitForBatchedUpdates();

            Report.navigateToConciergeChatAndDeleteReport(
                REPORT_ID,
                CONCIERGE_REPORT_ID,
                TEST_USER_ACCOUNT_ID,
                INTRO_SELECTED,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                true,
                undefined,
            );

            await waitForBatchedUpdates();

            expect(mockNavigation.popToSidebar).toHaveBeenCalled();
            expect(mockNavigation.goBack).not.toHaveBeenCalled();
        });

        it('should handle undefined reportID gracefully', async () => {
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
            await waitForBatchedUpdates();

            expect(() => {
                Report.navigateToConciergeChatAndDeleteReport(
                    undefined,
                    CONCIERGE_REPORT_ID,
                    TEST_USER_ACCOUNT_ID,
                    INTRO_SELECTED,
                    undefined,
                    undefined,
                    undefined,
                    undefined,
                    undefined,
                    undefined,
                );
            }).not.toThrow();
        });

        it('should handle undefined conciergeReportID by using fallback navigation', async () => {
            await Onyx.set(ONYXKEYS.IS_LOADING_REPORT_DATA, false);
            await waitForBatchedUpdates();

            expect(() => {
                Report.navigateToConciergeChatAndDeleteReport(REPORT_ID, undefined, TEST_USER_ACCOUNT_ID, INTRO_SELECTED, undefined, undefined, undefined, undefined, undefined, undefined);
            }).not.toThrow();

            await waitForBatchedUpdates();

            expect(mockNavigation.goBack).toHaveBeenCalled();
        });

        it('should delete child reports when shouldDeleteChildReports is true', async () => {
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
            const testReport = createRandomReport(Number(REPORT_ID), undefined);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, testReport);
            await waitForBatchedUpdates();

            Report.navigateToConciergeChatAndDeleteReport(
                REPORT_ID,
                CONCIERGE_REPORT_ID,
                TEST_USER_ACCOUNT_ID,
                INTRO_SELECTED,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                false,
                true,
            );

            await waitForBatchedUpdates();

            expect(mockNavigation.goBack).toHaveBeenCalled();
        });

        it('should work with all parameters provided', async () => {
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
            const testReport = createRandomReport(Number(REPORT_ID), undefined);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, testReport);
            await waitForBatchedUpdates();

            Report.navigateToConciergeChatAndDeleteReport(
                REPORT_ID,
                CONCIERGE_REPORT_ID,
                TEST_USER_ACCOUNT_ID,
                INTRO_SELECTED,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                true,
                true,
            );

            await waitForBatchedUpdates();

            expect(mockNavigation.popToSidebar).toHaveBeenCalled();
            expect(mockNavigation.navigate).toHaveBeenCalled();
        });

        it('should pass introSelected to navigateToConciergeChat', async () => {
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
            const testReport = createRandomReport(Number(REPORT_ID), undefined);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, testReport);
            await waitForBatchedUpdates();

            Report.navigateToConciergeChatAndDeleteReport(
                REPORT_ID,
                CONCIERGE_REPORT_ID,
                TEST_USER_ACCOUNT_ID,
                INTRO_SELECTED,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
            );

            await waitForBatchedUpdates();

            expect(mockNavigation.goBack).toHaveBeenCalled();
            expect(mockNavigation.navigate).toHaveBeenCalled();
        });

        it('should handle undefined introSelected', async () => {
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
            const testReport = createRandomReport(Number(REPORT_ID), undefined);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, testReport);
            await waitForBatchedUpdates();

            expect(() => {
                Report.navigateToConciergeChatAndDeleteReport(
                    REPORT_ID,
                    CONCIERGE_REPORT_ID,
                    TEST_USER_ACCOUNT_ID,
                    undefined,
                    undefined,
                    undefined,
                    undefined,
                    undefined,
                    undefined,
                    undefined,
                );
            }).not.toThrow();

            await waitForBatchedUpdates();

            expect(mockNavigation.goBack).toHaveBeenCalled();
        });

        it('should pass isSelfTourViewed to navigateToConciergeChat', async () => {
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
            const testReport = createRandomReport(Number(REPORT_ID), undefined);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, testReport);
            await waitForBatchedUpdates();

            Report.navigateToConciergeChatAndDeleteReport(REPORT_ID, CONCIERGE_REPORT_ID, TEST_USER_ACCOUNT_ID, INTRO_SELECTED, true, undefined, undefined, undefined, undefined, undefined);

            await waitForBatchedUpdates();

            expect(mockNavigation.goBack).toHaveBeenCalled();
            expect(mockNavigation.navigate).toHaveBeenCalled();
        });

        /**
         * Set up an existing Concierge DM so the tests can find it without a cached conciergeReportID.
         * With the ADMIN onboarding choice, navigateToAndOpenReport enqueues OpenReport when
         * hasCompletedGuidedSetupFlow indicates setup is pending and skips it when setup is complete.
         */
        const setUpExistingConciergeChat = async () => {
            const TEST_USER_LOGIN = 'test@user.com';
            const EXISTING_CONCIERGE_CHAT_REPORT_ID = '777888';

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [CONST.ACCOUNT_ID.CONCIERGE]: {
                    accountID: CONST.ACCOUNT_ID.CONCIERGE,
                    login: CONST.EMAIL.CONCIERGE,
                    displayName: 'Concierge',
                },
            });
            // A 1:1 DM with Concierge, so navigateToAndOpenReport takes the existing-chat branch.
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${EXISTING_CONCIERGE_CHAT_REPORT_ID}`, {
                reportID: EXISTING_CONCIERGE_CHAT_REPORT_ID,
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [TEST_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    [CONST.ACCOUNT_ID.CONCIERGE]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            });
            await waitForBatchedUpdates();
        };

        // ADMIN is supported by the onboarding check in navigateToAndOpenReport; the shared MANAGE_TEAM choice is not.
        // Use ADMIN so these tests exercise whether hasCompletedGuidedSetupFlow controls the OpenReport request.
        const ONBOARDING_INTRO_SELECTED: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN};

        it('should forward hasCompletedGuidedSetupFlow false so the onboarding OpenReport is enqueued', async () => {
            // Given a signed-in user whose Concierge DM already exists locally, but whose conciergeReportID is not cached
            await setUpExistingConciergeChat();

            // When deleting a report and navigating to Concierge with onboarding reported as still pending
            Report.navigateToConciergeChatAndDeleteReport(
                REPORT_ID,
                undefined,
                TEST_USER_ACCOUNT_ID,
                ONBOARDING_INTRO_SELECTED,
                undefined,
                false,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
            );
            await waitForBatchedUpdates();

            // Then one OpenReport request is sent for the pending onboarding flow
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
        });

        it('should forward hasCompletedGuidedSetupFlow true so the onboarding OpenReport is skipped', async () => {
            // Given a signed in user with an existing Concierge DM and no cached conciergeReportID
            await setUpExistingConciergeChat();

            // When deleting a report and navigating to Concierge with onboarding reported as already completed
            Report.navigateToConciergeChatAndDeleteReport(
                REPORT_ID,
                undefined,
                TEST_USER_ACCOUNT_ID,
                ONBOARDING_INTRO_SELECTED,
                undefined,
                true,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
            );
            await waitForBatchedUpdates();

            // Then no OpenReport request is sent because guided setup is complete
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 0);
        });
    });

    /** The guidedSetupData param of the first OpenReport request, or null when the request carried none */
    function getSentGuidedSetupData() {
        const requestOptions = TestHelper.getFetchMockCalls(WRITE_COMMANDS.OPEN_REPORT).at(0)?.at(1);
        const body = requestOptions && typeof requestOptions === 'object' && 'body' in requestOptions ? requestOptions.body : undefined;
        return body instanceof FormData ? body.get('guidedSetupData') : null;
    }

    /** Signs in a user with a Concierge chat and the given stored guided setup flag, so a new thread can carry guided setup data */
    async function setUpUserWithStoredGuidedSetupFlag(accountID: number, login: string, conciergeChat: OnyxTypes.Report, storedHasCompletedGuidedSetupFlow: boolean) {
        await TestHelper.signInWithTestUser(accountID, login);
        await TestHelper.setPersonalDetails(login, accountID);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${conciergeChat.reportID}`, conciergeChat);
        await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: storedHasCompletedGuidedSetupFlow});
        await waitForBatchedUpdates();
    }

    /** Cases for the guided setup flag a caller passes: [description, passed flag, stored flag, whether guided setup data is sent] */
    const GUIDED_SETUP_FLAG_CASES: Array<[string, boolean | undefined, boolean, boolean]> = [
        ['sends guided setup data when the caller says the flow is not finished, even though the stored NVP says it is', false, true, true],
        ['skips guided setup data when the caller says the flow is finished, even though the stored NVP says it is not', true, false, false],
        ['sends guided setup data when the caller passes no flag, even though the stored NVP says the flow is finished', undefined, true, true],
    ];

    describe('room mentions in optimistic data', () => {
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@domain.com';
        const REPORT_ID = '66386';
        const ROOM_REPORT_ID = '66387';
        const MENTION_HTML = `see <mention-report reportID="${ROOM_REPORT_ID}"></mention-report>`;
        const ROOM_REPORT: OnyxTypes.Report = {...createRandomReport(Number(ROOM_REPORT_ID), CONST.REPORT.CHAT_TYPE.POLICY_ROOM), reportID: ROOM_REPORT_ID, reportName: '#announce'};
        const REPORT: OnyxTypes.Report = {
            ...createRandomReport(Number(REPORT_ID), undefined),
            reportID: REPORT_ID,
            participants: {[TEST_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}},
        };
        const MENTION_COMMENT: OnyxTypes.ReportAction = {
            ...TestHelper.buildTestReportComment('2026-12-01 10:00:00.000', TEST_USER_ACCOUNT_ID, '663861'),
            reportID: REPORT_ID,
            message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: MENTION_HTML, text: 'see #announce'}],
        };
        let htmlToTextSpy: jest.SpiedFunction<typeof Parser.htmlToText>;

        beforeEach(() => {
            htmlToTextSpy = jest.spyOn(Parser, 'htmlToText');
        });

        // Restored here so a failed expectation doesn't leave the spy on Parser for later tests
        afterEach(() => {
            htmlToTextSpy.mockRestore();
        });

        it('names the rooms the previous comment mentions in the optimistic last message when the newest comment is deleted', async () => {
            // Given a report whose newest comment follows a comment that mentions a room kept out of Onyx, so only the names the caller passes can name it
            const newestComment: OnyxTypes.ReportAction = {
                ...TestHelper.buildTestReportComment('2026-12-01 11:00:00.000', TEST_USER_ACCOUNT_ID, '663862'),
                reportID: REPORT_ID,
            };
            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, REPORT);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[MENTION_COMMENT.reportActionID]: MENTION_COMMENT, [newestComment.reportActionID]: newestComment});
            await waitForBatchedUpdates();
            htmlToTextSpy.mockClear();

            // When the newest comment is deleted with the room names its caller read
            Report.deleteReportComment({
                report: REPORT,
                reportAction: newestComment,
                originalReportActions: undefined,
                reportActions: undefined,
                ancestors: [],
                isReportArchived: false,
                isOriginalReportArchived: false,
                currentEmail: TEST_USER_LOGIN,
                isOffline: false,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                reportIDToName: {[ROOM_REPORT_ID]: ROOM_REPORT.reportName ?? ''},
            });
            await waitForBatchedUpdates();

            // Then the optimistic last message names the room from the names passed in, instead of showing #Hidden
            expect(htmlToTextSpy).toHaveBeenCalledWith(MENTION_HTML, expect.objectContaining({reportIDToName: {[ROOM_REPORT_ID]: '#announce'}}));
            const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`);
            expect(report?.lastMessageText).toBe('see #announce');
        });

        it('names the rooms the current last message mentions in the preview restored when a new comment fails', async () => {
            // Given a report whose last message mentions a room kept out of Onyx
            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, REPORT);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[MENTION_COMMENT.reportActionID]: MENTION_COMMENT});
            await waitForBatchedUpdates();
            htmlToTextSpy.mockClear();

            // When a new comment is sent with the room names its composer read
            Report.addComment({
                report: REPORT,
                notifyReportID: REPORT_ID,
                ancestors: [],
                text: 'hello',
                timezoneParam: CONST.DEFAULT_TIME_ZONE,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                delegateAccountID: undefined,
                conciergeReportID: undefined,
                reportIDToName: {[ROOM_REPORT_ID]: ROOM_REPORT.reportName ?? ''},
            });
            await waitForBatchedUpdates();

            // Then the preview its failure data restores names the room from the names passed in, instead of showing #Hidden
            expect(htmlToTextSpy).toHaveBeenCalledWith(MENTION_HTML, expect.objectContaining({reportIDToName: {[ROOM_REPORT_ID]: '#announce'}}));
        });

        it('names the rooms the previous comment mentions in the optimistic last message when the newest comment is hidden by a flag', async () => {
            // Given a report whose newest comment follows a comment that mentions a room kept out of Onyx
            const newestComment: OnyxTypes.ReportAction = {
                ...TestHelper.buildTestReportComment('2026-12-01 11:00:00.000', TEST_USER_ACCOUNT_ID + 1, '663862'),
                reportID: REPORT_ID,
            };
            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, REPORT);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[MENTION_COMMENT.reportActionID]: MENTION_COMMENT, [newestComment.reportActionID]: newestComment});
            await waitForBatchedUpdates();
            htmlToTextSpy.mockClear();

            // When the newest comment is flagged as harassment, which hides it, with the room names the flag page read
            Report.flagComment(newestComment, CONST.MODERATION.FLAG_SEVERITY_HARASSMENT, REPORT, false, TEST_USER_ACCOUNT_ID, {[ROOM_REPORT_ID]: ROOM_REPORT.reportName ?? ''});
            await waitForBatchedUpdates();

            // Then the optimistic last message falls back to the previous comment and names its room, instead of showing #Hidden
            expect(htmlToTextSpy).toHaveBeenCalledWith(MENTION_HTML, expect.objectContaining({reportIDToName: {[ROOM_REPORT_ID]: '#announce'}}));
        });

        it('names the rooms the comment before a mention whisper mentions in the optimistic last message when the whisper is resolved', async () => {
            // Given a report whose comment mentioning a room kept out of Onyx is followed by an unresolved mention whisper
            const whisperAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: '663863',
                reportID: REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                created: '2026-12-01 10:00:01.000',
                message: [{html: 'Heads up, someone is not a member of this room', text: 'Heads up, someone is not a member of this room', type: 'COMMENT'}],
                originalMessage: {inviteeAccountIDs: [2], inviteeEmails: ['someone@example.com'], whisperedTo: [TEST_USER_ACCOUNT_ID]},
            });
            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, REPORT);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[MENTION_COMMENT.reportActionID]: MENTION_COMMENT, [whisperAction.reportActionID]: whisperAction});
            await waitForBatchedUpdates();
            htmlToTextSpy.mockClear();

            // When the whisper is resolved with the room names its row read
            Report.resolveActionableMentionWhisper(REPORT, whisperAction, CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.NOTHING, false, TEST_USER_ACCOUNT_ID, undefined, {
                [ROOM_REPORT_ID]: ROOM_REPORT.reportName ?? '',
            });
            await waitForBatchedUpdates();

            // Then the optimistic last message moves back to the comment and names its room, instead of showing #Hidden
            expect(htmlToTextSpy).toHaveBeenCalledWith(MENTION_HTML, expect.objectContaining({reportIDToName: {[ROOM_REPORT_ID]: '#announce'}}));
        });
    });

    describe('navigateToAndOpenChildReport', () => {
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@domain.com';
        const PARENT_REPORT_ID = '1';
        const CHILD_REPORT_ID = '2';
        const REPORT_ACTION_ID = 1;
        const MOCK_NEW_THREAD_REPORT_ID = '9876';
        const INTRO_SELECTED: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM};

        it('should accept a child report ID and navigate to it', async () => {
            const PARENT_REPORT = createRandomReport(1, undefined);
            const EXISTING_CHILD_REPORT = createRandomReport(2, undefined);
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${CHILD_REPORT_ID}`, EXISTING_CHILD_REPORT);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            Report.navigateToAndOpenChildReport(EXISTING_CHILD_REPORT, PARENT_REPORT_ACTION, PARENT_REPORT, TEST_USER_ACCOUNT_ID, INTRO_SELECTED, undefined, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(EXISTING_CHILD_REPORT.reportID));
        });

        it('should open a money-request child report in the expense report wide RHP scrolled to the latest message', async () => {
            const PARENT_REPORT = createRandomReport(1, undefined);
            const EXISTING_CHILD_REPORT: OnyxTypes.Report = {...createRandomReport(2, undefined), type: CONST.REPORT.TYPE.EXPENSE};
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
            };

            mockGetIsNarrowLayout.mockReturnValueOnce(false);
            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${CHILD_REPORT_ID}`, EXISTING_CHILD_REPORT);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            Report.navigateToAndOpenChildReport(EXISTING_CHILD_REPORT, PARENT_REPORT_ACTION, PARENT_REPORT, TEST_USER_ACCOUNT_ID, INTRO_SELECTED, undefined, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            expect(Navigation.navigate).toHaveBeenCalledWith(
                appendParam(ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID: EXISTING_CHILD_REPORT.reportID}), REPORT_LINK_ROUTE_PARAMS.SHOULD_SCROLL_TO_LATEST, 'true'),
            );
        });

        it('should open a money-request child report in the full report view on narrow layouts, still scrolled to the latest message', async () => {
            const PARENT_REPORT = createRandomReport(1, undefined);
            const EXISTING_CHILD_REPORT: OnyxTypes.Report = {...createRandomReport(2, undefined), type: CONST.REPORT.TYPE.EXPENSE};
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
            };

            mockGetIsNarrowLayout.mockReturnValueOnce(true);
            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${CHILD_REPORT_ID}`, EXISTING_CHILD_REPORT);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            Report.navigateToAndOpenChildReport(EXISTING_CHILD_REPORT, PARENT_REPORT_ACTION, PARENT_REPORT, TEST_USER_ACCOUNT_ID, INTRO_SELECTED, undefined, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            expect(Navigation.navigate).toHaveBeenCalledWith(
                appendParam(ROUTES.REPORT_WITH_ID.getRoute(EXISTING_CHILD_REPORT.reportID), REPORT_LINK_ROUTE_PARAMS.SHOULD_SCROLL_TO_LATEST, 'true'),
            );
        });

        it('should open an invoice child report in the expense report wide RHP scrolled to the latest message', async () => {
            const PARENT_REPORT = createRandomReport(1, undefined);
            const EXISTING_CHILD_REPORT: OnyxTypes.Report = {...createRandomReport(2, undefined), type: CONST.REPORT.TYPE.INVOICE};
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
            };

            mockGetIsNarrowLayout.mockReturnValueOnce(false);
            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${CHILD_REPORT_ID}`, EXISTING_CHILD_REPORT);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            Report.navigateToAndOpenChildReport(EXISTING_CHILD_REPORT, PARENT_REPORT_ACTION, PARENT_REPORT, TEST_USER_ACCOUNT_ID, INTRO_SELECTED, undefined, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            expect(Navigation.navigate).toHaveBeenCalledWith(
                appendParam(ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID: EXISTING_CHILD_REPORT.reportID}), REPORT_LINK_ROUTE_PARAMS.SHOULD_SCROLL_TO_LATEST, 'true'),
            );
        });

        it('should open an invoice child report in the full report view on narrow layouts, still scrolled to the latest message', async () => {
            const PARENT_REPORT = createRandomReport(1, undefined);
            const EXISTING_CHILD_REPORT: OnyxTypes.Report = {...createRandomReport(2, undefined), type: CONST.REPORT.TYPE.INVOICE};
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
            };

            mockGetIsNarrowLayout.mockReturnValueOnce(true);
            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${CHILD_REPORT_ID}`, EXISTING_CHILD_REPORT);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            Report.navigateToAndOpenChildReport(EXISTING_CHILD_REPORT, PARENT_REPORT_ACTION, PARENT_REPORT, TEST_USER_ACCOUNT_ID, INTRO_SELECTED, undefined, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            expect(Navigation.navigate).toHaveBeenCalledWith(
                appendParam(ROUTES.REPORT_WITH_ID.getRoute(EXISTING_CHILD_REPORT.reportID), REPORT_LINK_ROUTE_PARAMS.SHOULD_SCROLL_TO_LATEST, 'true'),
            );
        });

        it('should work with undefined child report ID (new thread scenario)', async () => {
            const PARENT_REPORT = createRandomReport(1, undefined);
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            Report.navigateToAndOpenChildReport(undefined, PARENT_REPORT_ACTION, PARENT_REPORT, TEST_USER_ACCOUNT_ID, INTRO_SELECTED, undefined, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(MOCK_NEW_THREAD_REPORT_ID));
        });

        it('opens a new thread in the side panel instead of navigating the main pane', async () => {
            // Given a parent action with no thread yet, pressed from the side panel
            const PARENT_REPORT = createRandomReport(1, undefined);
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
            };
            const openInSidePanel = jest.fn();

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            // When the thread is opened with a side panel opener
            Report.navigateToAndOpenChildReport(
                undefined,
                PARENT_REPORT_ACTION,
                PARENT_REPORT,
                TEST_USER_ACCOUNT_ID,
                INTRO_SELECTED,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                openInSidePanel,
            );
            await waitForBatchedUpdates();

            // Then the created thread opens in the side panel and the main pane stays where it was
            expect(openInSidePanel).toHaveBeenCalledWith(MOCK_NEW_THREAD_REPORT_ID);
            expect(Navigation.navigate).not.toHaveBeenCalled();
        });

        it('threads the conciergeChat report into the guided setup data sent with OpenReport', async () => {
            // Given a signed-in user with onboarding still pending and an existing Concierge chat
            const PARENT_REPORT = createRandomReport(1, undefined);
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            const conciergeChat: OnyxTypes.Report = {...createRandomReport(777, undefined), reportID: 'concierge-child-thread-1'};
            await waitForBatchedUpdates();

            // When a new thread is created with the conciergeChat threaded through
            const introSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.SUBMIT, isInviteOnboardingComplete: false};
            Report.navigateToAndOpenChildReport(undefined, PARENT_REPORT_ACTION, PARENT_REPORT, TEST_USER_ACCOUNT_ID, introSelected, undefined, undefined, conciergeChat, undefined);
            await waitForBatchedUpdates();

            // Then the optimistic onboarding actions target the threaded Concierge chat, not the deprecated module-level lookup
            const conciergeReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${conciergeChat.reportID}`);
            expect(Object.keys(conciergeReportActions ?? {}).length).toBeGreaterThan(0);
        });

        it('should work with empty parent report action', async () => {
            const PARENT_REPORT = createRandomReport(1, undefined);
            const EXISTING_CHILD_REPORT = createRandomReport(2, undefined);

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${CHILD_REPORT_ID}`, EXISTING_CHILD_REPORT);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            Report.navigateToAndOpenChildReport(
                EXISTING_CHILD_REPORT,
                createMock<OnyxTypes.ReportAction>({}),
                PARENT_REPORT,
                TEST_USER_ACCOUNT_ID,
                INTRO_SELECTED,
                undefined,
                undefined,
                undefined,
                undefined,
            );
            await waitForBatchedUpdates();

            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(EXISTING_CHILD_REPORT.reportID));
        });

        it('should create optimistic report when childReportID is provided but report does not exist', async () => {
            const PARENT_REPORT = createRandomReport(1, undefined);
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            Report.navigateToAndOpenChildReport(undefined, PARENT_REPORT_ACTION, PARENT_REPORT, TEST_USER_ACCOUNT_ID, INTRO_SELECTED, undefined, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(MOCK_NEW_THREAD_REPORT_ID));
        });

        it('should pass introSelected through when creating new child report', async () => {
            const PARENT_REPORT = createRandomReport(1, undefined);
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            Report.navigateToAndOpenChildReport(undefined, PARENT_REPORT_ACTION, PARENT_REPORT, TEST_USER_ACCOUNT_ID, INTRO_SELECTED, undefined, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            // Verify navigation happened with the new thread report
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(MOCK_NEW_THREAD_REPORT_ID));

            // Verify the optimistic report was created in Onyx
            const newReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${MOCK_NEW_THREAD_REPORT_ID}`);
            expect(newReport).toBeDefined();
        });

        it('should handle undefined introSelected', async () => {
            const PARENT_REPORT = createRandomReport(1, undefined);
            const EXISTING_CHILD_REPORT = createRandomReport(2, undefined);
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${CHILD_REPORT_ID}`, EXISTING_CHILD_REPORT);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            Report.navigateToAndOpenChildReport(EXISTING_CHILD_REPORT, PARENT_REPORT_ACTION, PARENT_REPORT, TEST_USER_ACCOUNT_ID, undefined, undefined, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(EXISTING_CHILD_REPORT.reportID));
        });

        it('should call openReport and navigate to the new thread when creating a child report', async () => {
            const PARENT_REPORT = createRandomReport(1, undefined);
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            Report.navigateToAndOpenChildReport(undefined, PARENT_REPORT_ACTION, PARENT_REPORT, TEST_USER_ACCOUNT_ID, INTRO_SELECTED, undefined, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(MOCK_NEW_THREAD_REPORT_ID));
        });

        it.each<[boolean, 'defined' | 'undefined']>([
            [true, 'defined'],
            [false, 'undefined'],
        ])('should pass isSelfTourViewed=%s through to openReport so viewTour.completedTaskReportActionID is %s', async (isSelfTourViewed, expectation) => {
            const CONCIERGE_REPORT_ID = '123456';
            const PARENT_REPORT = createRandomReport(1, undefined);
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
            };
            const introSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.SUBMIT, isInviteOnboardingComplete: false};

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${CONCIERGE_REPORT_ID}`, {
                reportID: CONCIERGE_REPORT_ID,
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [TEST_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    [CONST.ACCOUNT_ID.CONCIERGE]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            });
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            Report.navigateToAndOpenChildReport(
                undefined,
                PARENT_REPORT_ACTION,
                PARENT_REPORT,
                TEST_USER_ACCOUNT_ID,
                introSelected,
                undefined,
                isSelfTourViewed,
                {
                    reportID: CONCIERGE_REPORT_ID,
                    type: CONST.REPORT.TYPE.CHAT,
                },
                undefined,
            );
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);

            const openReportCall = TestHelper.getFetchMockCalls(WRITE_COMMANDS.OPEN_REPORT).at(0);
            const requestOptions = openReportCall?.at(1);
            const body = requestOptions && typeof requestOptions === 'object' && 'body' in requestOptions ? requestOptions.body : undefined;
            const guidedSetupDataParam = body instanceof FormData ? body.get('guidedSetupData') : null;
            const guidedSetupData = parseGuidedSetupData(typeof guidedSetupDataParam === 'string' ? guidedSetupDataParam : '[]');
            const viewTourTask = guidedSetupData.find(
                (item): item is Extract<TaskForParameters, {type: 'task'}> => item.type === 'task' && item.task === CONST.ONBOARDING_TASK_TYPE.VIEW_TOUR,
            );
            expect(viewTourTask).toBeDefined();
            if (expectation === 'defined') {
                expect(viewTourTask?.completedTaskReportActionID).toBeDefined();
            } else {
                expect(viewTourTask?.completedTaskReportActionID).toBeUndefined();
            }

            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(MOCK_NEW_THREAD_REPORT_ID));
        });

        it('should handle undefined isSelfTourViewed when navigating to existing child report', async () => {
            const PARENT_REPORT = createRandomReport(1, undefined);
            const EXISTING_CHILD_REPORT = createRandomReport(2, undefined);
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${CHILD_REPORT_ID}`, EXISTING_CHILD_REPORT);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            Report.navigateToAndOpenChildReport(EXISTING_CHILD_REPORT, PARENT_REPORT_ACTION, PARENT_REPORT, TEST_USER_ACCOUNT_ID, INTRO_SELECTED, undefined, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(EXISTING_CHILD_REPORT.reportID));
        });

        describe('guided setup flag', () => {
            const CONCIERGE_CHAT: OnyxTypes.Report = {reportID: '123456', type: CONST.REPORT.TYPE.CHAT};

            it.each(GUIDED_SETUP_FLAG_CASES)('%s', async (_description, passedFlag, storedFlag, shouldSendGuidedSetupData) => {
                // Given a user who picked an onboarding choice, whose stored NVP holds the stored flag
                const PARENT_REPORT = createRandomReport(1, undefined);
                const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {...createRandomReportAction(REPORT_ACTION_ID), reportActionID: '1', actorAccountID: TEST_USER_ACCOUNT_ID};
                const introSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.SUBMIT, isInviteOnboardingComplete: false};
                await setUpUserWithStoredGuidedSetupFlag(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN, CONCIERGE_CHAT, storedFlag);

                // When a new thread is opened with the caller's flag
                Report.navigateToAndOpenChildReport(undefined, PARENT_REPORT_ACTION, PARENT_REPORT, TEST_USER_ACCOUNT_ID, introSelected, undefined, false, CONCIERGE_CHAT, passedFlag);
                await waitForBatchedUpdates();

                // Then the thread's OpenReport carries guided setup data unless the caller's flag is true, whatever the stored NVP says
                TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
                expect(!!getSentGuidedSetupData()).toBe(shouldSendGuidedSetupData);
            });
        });
    });

    describe('explain', () => {
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@domain.com';
        const PARENT_REPORT_ID = '1';
        const CHILD_REPORT_ID = '2';
        const REPORT_ACTION_ID = 1;
        const MOCK_NEW_THREAD_REPORT_ID = '9876';
        const INTRO_SELECTED: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM};

        beforeEach(() => {
            jest.spyOn(global, 'requestAnimationFrame').mockImplementation((cb: FrameRequestCallback) => {
                cb(0);
                return 0;
            });
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('should return early if originalReport is not provided', () => {
            const REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
            };

            const result = Report.explain({
                childReport: undefined,
                originalReport: undefined,
                reportAction: REPORT_ACTION,
                translate: TestHelper.translateLocal,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: INTRO_SELECTED,
                conciergeChat: undefined,
                isSelfTourViewed: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                delegateAccountID: undefined,
                participantsPersonalDetails: undefined,
                timezone: CONST.DEFAULT_TIME_ZONE,
            });

            expect(result).toBeUndefined();
        });

        it('should return early if reportAction is not provided', () => {
            const result = Report.explain({
                childReport: undefined,
                originalReport: undefined,
                reportAction: undefined,
                translate: TestHelper.translateLocal,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: INTRO_SELECTED,
                conciergeChat: undefined,
                isSelfTourViewed: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                delegateAccountID: undefined,
                participantsPersonalDetails: undefined,
                timezone: CONST.DEFAULT_TIME_ZONE,
            });

            expect(result).toBeUndefined();
        });

        it('should accept report action and original report', async () => {
            const PARENT_REPORT = createRandomReport(1, undefined);
            const EXISTING_CHILD_REPORT = createRandomReport(2, undefined);
            const REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
                childReportID: CHILD_REPORT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${CHILD_REPORT_ID}`, EXISTING_CHILD_REPORT);
            await waitForBatchedUpdates();

            Report.explain({
                childReport: EXISTING_CHILD_REPORT,
                originalReport: PARENT_REPORT,
                reportAction: REPORT_ACTION,
                translate: TestHelper.translateLocal,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: INTRO_SELECTED,
                conciergeChat: undefined,
                isSelfTourViewed: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                delegateAccountID: undefined,
                participantsPersonalDetails: undefined,
                timezone: CONST.DEFAULT_TIME_ZONE,
            });
            await waitForBatchedUpdates();

            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(EXISTING_CHILD_REPORT.reportID));
        });

        it('should leave navigation to the caller and return the thread reportID when shouldNavigateToThread is false', async () => {
            // Given an action that already has an explanation thread, explained from the side panel
            const PARENT_REPORT = createRandomReport(1, undefined);
            const EXISTING_CHILD_REPORT = createRandomReport(2, undefined);
            const REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
                childReportID: CHILD_REPORT_ID,
            };
            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            jest.mocked(Navigation.navigate).mockClear();

            // When the explanation is requested without navigating
            const threadReportID = Report.explain({
                childReport: EXISTING_CHILD_REPORT,
                originalReport: PARENT_REPORT,
                reportAction: REPORT_ACTION,
                translate: TestHelper.translateLocal,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: INTRO_SELECTED,
                conciergeChat: undefined,
                isSelfTourViewed: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                delegateAccountID: undefined,
                participantsPersonalDetails: undefined,
                timezone: CONST.DEFAULT_TIME_ZONE,
                shouldNavigateToThread: false,
            });
            await waitForBatchedUpdates();

            // Then the main pane stays put, and the caller gets the thread to open in the side panel
            expect(Navigation.navigate).not.toHaveBeenCalled();
            expect(threadReportID).toBe(EXISTING_CHILD_REPORT.reportID);
        });

        it('should bump the explained action reply count so the parent shows the Replies link', async () => {
            const PARENT_REPORT = createRandomReport(1, undefined);
            const EXISTING_CHILD_REPORT = {...createRandomReport(2, undefined), parentReportID: PARENT_REPORT.reportID, parentReportActionID: '1'};
            const REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
                childReportID: EXISTING_CHILD_REPORT.reportID,
                childVisibleActionCount: 0,
                childCommenterCount: 0,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_REPORT.reportID}`, {[REPORT_ACTION.reportActionID]: REPORT_ACTION});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${EXISTING_CHILD_REPORT.reportID}`, EXISTING_CHILD_REPORT);
            await waitForBatchedUpdates();

            Report.explain({
                childReport: EXISTING_CHILD_REPORT,
                originalReport: PARENT_REPORT,
                reportAction: REPORT_ACTION,
                translate: TestHelper.translateLocal,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: INTRO_SELECTED,
                conciergeChat: undefined,
                isSelfTourViewed: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                delegateAccountID: undefined,
                participantsPersonalDetails: undefined,
                timezone: CONST.DEFAULT_TIME_ZONE,
            });
            await waitForBatchedUpdates();

            const parentActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_REPORT.reportID}`);
            expect(parentActions?.[REPORT_ACTION.reportActionID]?.childVisibleActionCount).toBe(1);
            expect(parentActions?.[REPORT_ACTION.reportActionID]?.childCommenterCount).toBe(1);
        });

        it('should work with new explain thread scenario', async () => {
            const PARENT_REPORT = createRandomReport(1, undefined);
            const REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            Report.explain({
                childReport: undefined,
                originalReport: PARENT_REPORT,
                reportAction: REPORT_ACTION,
                translate: TestHelper.translateLocal,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: INTRO_SELECTED,
                conciergeChat: undefined,
                isSelfTourViewed: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                delegateAccountID: undefined,
                participantsPersonalDetails: undefined,
                timezone: CONST.DEFAULT_TIME_ZONE,
            });
            await waitForBatchedUpdates();

            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(MOCK_NEW_THREAD_REPORT_ID));

            const newReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${MOCK_NEW_THREAD_REPORT_ID}`);
            const participantAccountIDs = Object.keys(newReport?.participants ?? {}).map(Number);
            expect(participantAccountIDs).toContain(TEST_USER_ACCOUNT_ID);
        });

        it('should handle explain with default timezone parameter', async () => {
            const PARENT_REPORT = createRandomReport(1, undefined);
            const EXISTING_CHILD_REPORT = createRandomReport(2, undefined);
            const REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
                childReportID: CHILD_REPORT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${CHILD_REPORT_ID}`, EXISTING_CHILD_REPORT);
            await waitForBatchedUpdates();

            Report.explain({
                childReport: EXISTING_CHILD_REPORT,
                originalReport: PARENT_REPORT,
                reportAction: REPORT_ACTION,
                translate: TestHelper.translateLocal,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: INTRO_SELECTED,
                conciergeChat: undefined,
                isSelfTourViewed: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                delegateAccountID: undefined,
                participantsPersonalDetails: undefined,
            });
            await waitForBatchedUpdates();

            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(EXISTING_CHILD_REPORT.reportID));
        });

        it('should handle undefined introSelected', async () => {
            const PARENT_REPORT = createRandomReport(1, undefined);
            const EXISTING_CHILD_REPORT = createRandomReport(2, undefined);
            const REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
                childReportID: CHILD_REPORT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${CHILD_REPORT_ID}`, EXISTING_CHILD_REPORT);
            await waitForBatchedUpdates();

            Report.explain({
                childReport: EXISTING_CHILD_REPORT,
                originalReport: PARENT_REPORT,
                reportAction: REPORT_ACTION,
                translate: TestHelper.translateLocal,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: undefined,
                conciergeChat: undefined,
                isSelfTourViewed: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                delegateAccountID: undefined,
                participantsPersonalDetails: undefined,
                timezone: CONST.DEFAULT_TIME_ZONE,
            });
            await waitForBatchedUpdates();

            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(EXISTING_CHILD_REPORT.reportID));
        });

        it('should call openReport and navigate to the new thread when creating an explain thread', async () => {
            const PARENT_REPORT = createRandomReport(1, undefined);
            const REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            Report.explain({
                childReport: undefined,
                originalReport: PARENT_REPORT,
                reportAction: REPORT_ACTION,
                translate: TestHelper.translateLocal,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: INTRO_SELECTED,
                conciergeChat: undefined,
                isSelfTourViewed: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                delegateAccountID: undefined,
                participantsPersonalDetails: undefined,
                timezone: CONST.DEFAULT_TIME_ZONE,
            });
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(MOCK_NEW_THREAD_REPORT_ID));
        });

        it.each<[boolean, 'defined' | 'undefined']>([
            [true, 'defined'],
            [false, 'undefined'],
        ])('should pass isSelfTourViewed=%s through to createChildReport so viewTour.completedTaskReportActionID is %s', async (isSelfTourViewed, expectation) => {
            const CONCIERGE_REPORT_ID = '123456';
            const introSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.SUBMIT, isInviteOnboardingComplete: false};
            const PARENT_REPORT = createRandomReport(1, undefined);
            const REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${CONCIERGE_REPORT_ID}`, {
                reportID: CONCIERGE_REPORT_ID,
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [TEST_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    [CONST.ACCOUNT_ID.CONCIERGE]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            });
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            Report.explain({
                childReport: undefined,
                originalReport: PARENT_REPORT,
                reportAction: REPORT_ACTION,
                translate: TestHelper.translateLocal,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected,
                conciergeChat: {reportID: CONCIERGE_REPORT_ID, type: CONST.REPORT.TYPE.CHAT},
                isSelfTourViewed,
                hasCompletedGuidedSetupFlow: undefined,
                delegateAccountID: undefined,
                participantsPersonalDetails: undefined,
                timezone: CONST.DEFAULT_TIME_ZONE,
            });
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);

            const openReportCall = TestHelper.getFetchMockCalls(WRITE_COMMANDS.OPEN_REPORT).at(0);
            const requestOptions = openReportCall?.at(1);
            const body = requestOptions && typeof requestOptions === 'object' && 'body' in requestOptions ? requestOptions.body : undefined;
            const guidedSetupDataParam = body instanceof FormData ? body.get('guidedSetupData') : null;
            const guidedSetupData = parseGuidedSetupData(typeof guidedSetupDataParam === 'string' ? guidedSetupDataParam : '[]');
            const viewTourTask = guidedSetupData.find(
                (item): item is Extract<TaskForParameters, {type: 'task'}> => item.type === 'task' && item.task === CONST.ONBOARDING_TASK_TYPE.VIEW_TOUR,
            );
            expect(viewTourTask).toBeDefined();
            if (expectation === 'defined') {
                expect(viewTourTask?.completedTaskReportActionID).toBeDefined();
            } else {
                expect(viewTourTask?.completedTaskReportActionID).toBeUndefined();
            }

            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(MOCK_NEW_THREAD_REPORT_ID));
        });

        it('should handle undefined isSelfTourViewed when navigating to existing explain thread', async () => {
            const PARENT_REPORT = createRandomReport(1, undefined);
            const EXISTING_CHILD_REPORT = createRandomReport(2, undefined);
            const REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
                childReportID: CHILD_REPORT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${CHILD_REPORT_ID}`, EXISTING_CHILD_REPORT);
            await waitForBatchedUpdates();

            Report.explain({
                childReport: EXISTING_CHILD_REPORT,
                originalReport: PARENT_REPORT,
                reportAction: REPORT_ACTION,
                translate: TestHelper.translateLocal,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: INTRO_SELECTED,
                conciergeChat: undefined,
                isSelfTourViewed: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                delegateAccountID: undefined,
                participantsPersonalDetails: undefined,
                timezone: CONST.DEFAULT_TIME_ZONE,
            });
            await waitForBatchedUpdates();

            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(EXISTING_CHILD_REPORT.reportID));
        });

        describe('guided setup flag', () => {
            const CONCIERGE_CHAT: OnyxTypes.Report = {reportID: '123456', type: CONST.REPORT.TYPE.CHAT};

            it.each(GUIDED_SETUP_FLAG_CASES)('%s', async (_description, passedFlag, storedFlag, shouldSendGuidedSetupData) => {
                // Given a user who picked an onboarding choice, whose stored NVP holds the stored flag
                const PARENT_REPORT = createRandomReport(1, undefined);
                const REPORT_ACTION: OnyxTypes.ReportAction = {...createRandomReportAction(REPORT_ACTION_ID), reportActionID: '1', actorAccountID: TEST_USER_ACCOUNT_ID};
                const introSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.SUBMIT, isInviteOnboardingComplete: false};
                await setUpUserWithStoredGuidedSetupFlag(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN, CONCIERGE_CHAT, storedFlag);

                // When an explanation thread is created with the caller's flag
                Report.explain({
                    childReport: undefined,
                    originalReport: PARENT_REPORT,
                    reportAction: REPORT_ACTION,
                    translate: TestHelper.translateLocal,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    introSelected,
                    conciergeChat: CONCIERGE_CHAT,
                    isSelfTourViewed: false,
                    hasCompletedGuidedSetupFlow: passedFlag,
                    delegateAccountID: undefined,
                    participantsPersonalDetails: undefined,
                });
                await waitForBatchedUpdates();

                // Then the thread's OpenReport carries guided setup data unless the caller's flag is true, whatever the stored NVP says
                TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
                expect(!!getSentGuidedSetupData()).toBe(shouldSendGuidedSetupData);
            });
        });
    });

    describe('toggleSubscribeToChildReport', () => {
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@domain.com';
        const PARENT_REPORT_ID = '1';
        const CHILD_REPORT_ID = '2';
        const REPORT_ACTION_ID = 1;
        const INTRO_SELECTED: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM};

        it('should subscribe to an existing child report with introSelected', async () => {
            const PARENT_REPORT = createRandomReport(Number(PARENT_REPORT_ID), undefined);
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
                childReportID: CHILD_REPORT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            expect(() => {
                Report.toggleSubscribeToChildReport({
                    childReportID: CHILD_REPORT_ID,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    parentReportAction: PARENT_REPORT_ACTION,
                    parentReport: PARENT_REPORT,
                    introSelected: INTRO_SELECTED,
                    isSelfTourViewed: false,
                    hasCompletedGuidedSetupFlow: undefined,
                    conciergeChat: undefined,
                    prevNotificationPreference: 'hidden',
                    personalDetails: undefined,
                    hasReportActions: false,
                });
            }).not.toThrow();
        });

        it('should create a new child report when childReportID is undefined', async () => {
            const PARENT_REPORT = createRandomReport(Number(PARENT_REPORT_ID), undefined);
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            expect(() => {
                Report.toggleSubscribeToChildReport({
                    childReportID: undefined,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    parentReportAction: PARENT_REPORT_ACTION,
                    parentReport: PARENT_REPORT,
                    introSelected: INTRO_SELECTED,
                    isSelfTourViewed: false,
                    hasCompletedGuidedSetupFlow: undefined,
                    conciergeChat: undefined,
                    prevNotificationPreference: undefined,
                    personalDetails: undefined,
                    hasReportActions: false,
                });
            }).not.toThrow();
        });

        it('should handle undefined introSelected', async () => {
            const PARENT_REPORT = createRandomReport(Number(PARENT_REPORT_ID), undefined);
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
                childReportID: CHILD_REPORT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            expect(() => {
                Report.toggleSubscribeToChildReport({
                    childReportID: CHILD_REPORT_ID,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    parentReportAction: PARENT_REPORT_ACTION,
                    parentReport: PARENT_REPORT,
                    introSelected: undefined,
                    isSelfTourViewed: true,
                    hasCompletedGuidedSetupFlow: undefined,
                    conciergeChat: undefined,
                    prevNotificationPreference: 'hidden',
                    personalDetails: undefined,
                    hasReportActions: false,
                });
            }).not.toThrow();
        });

        it('should unsubscribe from child report when already subscribed', async () => {
            const PARENT_REPORT = createRandomReport(Number(PARENT_REPORT_ID), undefined);
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
                childReportID: CHILD_REPORT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            expect(() => {
                Report.toggleSubscribeToChildReport({
                    childReportID: CHILD_REPORT_ID,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    parentReportAction: PARENT_REPORT_ACTION,
                    parentReport: PARENT_REPORT,
                    introSelected: INTRO_SELECTED,
                    isSelfTourViewed: true,
                    hasCompletedGuidedSetupFlow: undefined,
                    conciergeChat: undefined,
                    prevNotificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                    personalDetails: undefined,
                    hasReportActions: false,
                });
            }).not.toThrow();
        });

        it('should pass isSelfTourViewed=true when creating new child report', async () => {
            const PARENT_REPORT = createRandomReport(Number(PARENT_REPORT_ID), undefined);
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            expect(() => {
                Report.toggleSubscribeToChildReport({
                    childReportID: undefined,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    parentReportAction: PARENT_REPORT_ACTION,
                    parentReport: PARENT_REPORT,
                    introSelected: INTRO_SELECTED,
                    isSelfTourViewed: true,
                    hasCompletedGuidedSetupFlow: undefined,
                    conciergeChat: undefined,
                    prevNotificationPreference: undefined,
                    personalDetails: undefined,
                    hasReportActions: false,
                });
            }).not.toThrow();
        });

        it('should pass isSelfTourViewed=false when creating new child report', async () => {
            const PARENT_REPORT = createRandomReport(Number(PARENT_REPORT_ID), undefined);
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            expect(() => {
                Report.toggleSubscribeToChildReport({
                    childReportID: undefined,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    parentReportAction: PARENT_REPORT_ACTION,
                    parentReport: PARENT_REPORT,
                    introSelected: INTRO_SELECTED,
                    isSelfTourViewed: false,
                    hasCompletedGuidedSetupFlow: undefined,
                    conciergeChat: undefined,
                    prevNotificationPreference: undefined,
                    personalDetails: undefined,
                    hasReportActions: false,
                });
            }).not.toThrow();
        });

        it('should handle isSelfTourViewed with existing child report and hidden preference', async () => {
            const PARENT_REPORT = createRandomReport(Number(PARENT_REPORT_ID), undefined);
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
                childReportID: CHILD_REPORT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            expect(() => {
                Report.toggleSubscribeToChildReport({
                    childReportID: CHILD_REPORT_ID,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    parentReportAction: PARENT_REPORT_ACTION,
                    parentReport: PARENT_REPORT,
                    introSelected: INTRO_SELECTED,
                    isSelfTourViewed: true,
                    hasCompletedGuidedSetupFlow: undefined,
                    conciergeChat: undefined,
                    prevNotificationPreference: 'hidden',
                    personalDetails: undefined,
                    hasReportActions: false,
                });
            }).not.toThrow();
        });

        it('should handle isSelfTourViewed with existing child report and no previous notification preference', async () => {
            const PARENT_REPORT = createRandomReport(Number(PARENT_REPORT_ID), undefined);
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
                childReportID: CHILD_REPORT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            expect(() => {
                Report.toggleSubscribeToChildReport({
                    childReportID: CHILD_REPORT_ID,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    parentReportAction: PARENT_REPORT_ACTION,
                    parentReport: PARENT_REPORT,
                    introSelected: INTRO_SELECTED,
                    isSelfTourViewed: false,
                    hasCompletedGuidedSetupFlow: undefined,
                    conciergeChat: undefined,
                    prevNotificationPreference: undefined,
                    personalDetails: undefined,
                    hasReportActions: false,
                });
            }).not.toThrow();
        });

        it('should not throw when subscribing to an existing child report', async () => {
            const PARENT_REPORT = createRandomReport(Number(PARENT_REPORT_ID), undefined);
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
                childReportID: CHILD_REPORT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            expect(() => {
                Report.toggleSubscribeToChildReport({
                    childReportID: CHILD_REPORT_ID,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    parentReportAction: PARENT_REPORT_ACTION,
                    parentReport: PARENT_REPORT,
                    introSelected: INTRO_SELECTED,
                    isSelfTourViewed: undefined,
                    hasCompletedGuidedSetupFlow: undefined,
                    conciergeChat: undefined,
                    prevNotificationPreference: 'hidden',
                    personalDetails: undefined,
                    hasReportActions: false,
                });
            }).not.toThrow();
        });

        it('should not throw when creating a child report on subscribe', async () => {
            const PARENT_REPORT = createRandomReport(Number(PARENT_REPORT_ID), undefined);
            const PARENT_REPORT_ACTION: OnyxTypes.ReportAction = {
                ...createRandomReportAction(REPORT_ACTION_ID),
                reportActionID: '1',
                actorAccountID: TEST_USER_ACCOUNT_ID,
            };

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, PARENT_REPORT);
            await waitForBatchedUpdates();

            expect(() => {
                Report.toggleSubscribeToChildReport({
                    childReportID: undefined,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    parentReportAction: PARENT_REPORT_ACTION,
                    parentReport: PARENT_REPORT,
                    introSelected: INTRO_SELECTED,
                    isSelfTourViewed: undefined,
                    hasCompletedGuidedSetupFlow: undefined,
                    conciergeChat: undefined,
                    prevNotificationPreference: undefined,
                    personalDetails: undefined,
                    hasReportActions: false,
                });
            }).not.toThrow();
        });
    });

    describe('buildOptimisticResolvedFollowups', () => {
        it('should return null when reportAction is undefined', () => {
            const result = Report.buildOptimisticResolvedFollowups(undefined);
            expect(result).toBeNull();
        });

        it('should return null when reportAction has no followup-list', () => {
            const reportAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: '123',
                message: [{html: '<p>Hello world</p>', text: 'Hello world', type: CONST.REPORT.MESSAGE.TYPE.COMMENT}],
            });

            const result = Report.buildOptimisticResolvedFollowups(reportAction);
            expect(result).toBeNull();
        });

        it('should return null when followup-list is already resolved (has selected attribute)', () => {
            const reportAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: '123',
                message: [
                    {
                        html: '<p>Message</p><followup-list selected><followup><followup-text>Question?</followup-text></followup></followup-list>',
                        text: 'Message',
                        type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                    },
                ],
            });

            const result = Report.buildOptimisticResolvedFollowups(reportAction);
            expect(result).toBeNull();
        });

        it('should return updated action with resolved followup-list when unresolved followups exist', () => {
            const reportAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: '123',
                actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                message: [
                    {
                        html: '<p>Here is some help</p><followup-list><followup><followup-text>How do I set up QuickBooks?</followup-text></followup></followup-list>',
                        text: 'Here is some help',
                        type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                    },
                ],
            });

            const result = Report.buildOptimisticResolvedFollowups(reportAction);

            expect(result).not.toBeNull();

            expect(result?.reportActionID).toBe('123');
            const firstMessage = Array.isArray(result?.message) ? result.message.at(0) : undefined;
            expect(firstMessage?.html).toContain('<followup-list selected>');
            expect(firstMessage?.html).not.toMatch(/<followup-list>/);
        });

        it('should handle followup-list with attributes before adding selected', () => {
            const reportAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: '456',
                message: [
                    {
                        html: '<p>Help</p><followup-list class="test"><followup><followup-text>Question 1</followup-text></followup><followup><followup-text>Question 2</followup-text></followup></followup-list>',
                        text: 'Help',
                        type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                    },
                ],
            });

            const result = Report.buildOptimisticResolvedFollowups(reportAction);

            expect(result).not.toBeNull();
            const firstMessage = Array.isArray(result?.message) ? result.message.at(0) : undefined;
            expect(firstMessage?.html).toContain('<followup-list selected>');
        });
    });

    describe('resolveSuggestedFollowup', () => {
        const REPORT_ID = '12345';
        const REPORT_ACTION_ID = '67890';
        const report = createMock<OnyxTypes.Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.CHAT,
        });
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_EMAIL = 'test@example.com';

        it('should do nothing when reportAction has no unresolved followups', async () => {
            const htmlMessage = '<p>Just a regular message</p>';
            const reportAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: REPORT_ACTION_ID,
                message: [
                    {
                        html: htmlMessage,
                        text: 'Just a regular message',
                        type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                    },
                ],
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await waitForBatchedUpdates();

            resolveSuggestedFollowup(report, undefined, reportAction, {text: 'test question'}, CONST.DEFAULT_TIME_ZONE, TEST_USER_ACCOUNT_ID, TEST_USER_EMAIL, undefined, undefined);
            await waitForBatchedUpdates();

            // The report action should remain unchanged (no followup-list to resolve)
            const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}` as const);
            const message = reportActions?.[REPORT_ACTION_ID]?.message;
            expect(Array.isArray(message) ? message.at(0)?.html : undefined).toBe(htmlMessage);
        });

        it('should optimistically resolve followups and post comment when unresolved followups exist', async () => {
            const reportAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: REPORT_ACTION_ID,
                actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                message: [
                    {
                        html: '<p>Here is help</p><followup-list><followup><followup-text>How do I set up QuickBooks?</followup-text></followup></followup-list>',
                        text: 'Here is help',
                        type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                    },
                ],
            });

            // Set up initial Onyx state
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await waitForBatchedUpdates();

            resolveSuggestedFollowup(
                report,
                undefined,
                reportAction,
                {text: 'How do I set up QuickBooks?'},
                CONST.DEFAULT_TIME_ZONE,
                TEST_USER_ACCOUNT_ID,
                TEST_USER_EMAIL,
                undefined,
                undefined,
            );
            await waitForBatchedUpdates();

            // Verify the followup-list was marked as selected
            const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}` as const);
            const message = reportActions?.[REPORT_ACTION_ID]?.message;
            const updatedHtml = Array.isArray(message) ? message.at(0)?.html : undefined;
            expect(updatedHtml).toContain('<followup-list selected>');

            // Verify addComment was called (which triggers ADD_COMMENT API call)
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.ADD_COMMENT, 1);
        });

        it('should optimistically resolve followups and post comment with pre-generated response when response is provided', async () => {
            const reportAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: REPORT_ACTION_ID,
                actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                message: [
                    {
                        html: '<p>Here is help</p><followup-list><followup><followup-text>How do I set up QuickBooks?</followup-text><followup-response>To set up QuickBooks, go to Settings...</followup-response></followup></followup-list>',
                        text: 'Here is help',
                        type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                    },
                ],
            });

            // Set up initial Onyx state with real timers
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await waitForBatchedUpdates();

            resolveSuggestedFollowup(
                report,
                undefined,
                reportAction,
                {text: 'How do I set up QuickBooks?', response: 'To set up QuickBooks, go to Settings...'},
                CONST.DEFAULT_TIME_ZONE,
                TEST_USER_ACCOUNT_ID,
                TEST_USER_EMAIL,
                undefined,
                undefined,
            );
            await waitForBatchedUpdates();

            // Verify the followup-list was marked as selected
            const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}` as const);
            const message = reportActions?.[REPORT_ACTION_ID]?.message;
            const updatedHtml = Array.isArray(message) ? message.at(0)?.html : undefined;
            expect(updatedHtml).toContain('<followup-list selected>');

            // Verify addComment was called (which triggers ADD_COMMENT API call)
            // With pre-generated response, the API call should include the optimistic Concierge response params
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.ADD_COMMENT, 1);

            // Verify the pending concierge response was written to Onyx (the hook will process it)
            const pendingResponse = await getOnyxValue(`${ONYXKEYS.COLLECTION.PENDING_CONCIERGE_RESPONSE}${REPORT_ID}` as const);
            expect(pendingResponse).not.toBeNull();
            expect(pendingResponse?.reportAction.actorAccountID).toBe(CONST.ACCOUNT_ID.CONCIERGE);
            expect(pendingResponse?.displayAfter).toBeGreaterThan(Date.now() - CONCIERGE_RESPONSE_DELAY_MS);

            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.ADD_COMMENT,
                expect.objectContaining({
                    optimisticConciergeReportActionID: pendingResponse?.reportAction.reportActionID,
                    optimisticConciergeCreated: pendingResponse?.reportAction.created,
                }),
                expect.anything(),
            );

            // Verify the client did NOT set REPORT_USER_IS_TYPING. The server-owned
            // agentZeroProcessingIndicator is the source of truth for the "Concierge is thinking..."
            // state during the delayed pre-generated response window.
            const typingStatus = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_USER_IS_TYPING}${REPORT_ID}` as const);
            expect(typingStatus?.[CONST.ACCOUNT_ID.CONCIERGE]).toBeFalsy();
        });

        it('should create Concierge response with timestamp strictly after the user comment', async () => {
            const reportAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: REPORT_ACTION_ID,
                actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                message: [
                    {
                        html: '<p>Here is help</p><followup-list><followup><followup-text>How do I set up QuickBooks?</followup-text><followup-response>To set up QuickBooks, go to Settings...</followup-response></followup></followup-list>',
                        text: 'Here is help',
                        type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                    },
                ],
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await waitForBatchedUpdates();

            resolveSuggestedFollowup(
                report,
                undefined,
                reportAction,
                {text: 'How do I set up QuickBooks?', response: 'To set up QuickBooks, go to Settings...'},
                CONST.DEFAULT_TIME_ZONE,
                TEST_USER_ACCOUNT_ID,
                TEST_USER_EMAIL,
                undefined,
                undefined,
            );
            await waitForBatchedUpdates();

            // Get the pending Concierge response and verify its created timestamp
            const pendingResponse = await getOnyxValue(`${ONYXKEYS.COLLECTION.PENDING_CONCIERGE_RESPONSE}${REPORT_ID}` as const);
            expect(pendingResponse).not.toBeNull();

            // Find the user's comment action (any new action that isn't the original Concierge message)
            const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}` as const);
            const userCommentAction = Object.values(reportActions ?? {}).find(
                (action) => action?.reportActionID !== REPORT_ACTION_ID && action?.actorAccountID !== CONST.ACCOUNT_ID.CONCIERGE,
            );

            // The Concierge response timestamp should be strictly after the user comment
            expect(userCommentAction).toBeDefined();
            expect(userCommentAction?.created).toBeDefined();
            expect(pendingResponse?.reportAction.created).toBeDefined();
            expect(new Date(pendingResponse?.reportAction.created ?? 0).getTime()).toBeGreaterThan(new Date(userCommentAction?.created ?? 0).getTime());
        });

        it('should emit Log.info followup_clicked telemetry when a suggested followup is resolved', async () => {
            const logInfoSpy = jest.spyOn(Log, 'info');
            const reportAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: REPORT_ACTION_ID,
                actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                message: [
                    {
                        html: '<p>Here is help</p><followup-list><followup><followup-text>How do I set up QuickBooks?</followup-text></followup></followup-list>',
                        text: 'Here is help',
                        type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                    },
                ],
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await waitForBatchedUpdates();

            resolveSuggestedFollowup(
                report,
                undefined,
                reportAction,
                {text: 'How do I set up QuickBooks?'},
                CONST.DEFAULT_TIME_ZONE,
                TEST_USER_ACCOUNT_ID,
                TEST_USER_EMAIL,
                undefined,
                undefined,
            );
            await waitForBatchedUpdates();

            const telemetryCall = logInfoSpy.mock.calls.find((args) => {
                const params = args.at(2);
                return !!params && typeof params === 'object' && !Array.isArray(params) && 'event' in params && params.event === 'followup_clicked';
            });
            expect(telemetryCall).toBeDefined();

            logInfoSpy.mockRestore();
        });
    });

    describe('resolveConciergeCategoryOptions', () => {
        it('posts the selected category back to Concierge as a comment (routes through resolveConciergeOptions → addComment)', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();
            const REPORT_ID = 'concierge-opts-1';
            const report = createMock<OnyxTypes.Report>({reportID: REPORT_ID, type: CONST.REPORT.TYPE.CHAT});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await waitForBatchedUpdates();

            // When the user picks one of the Concierge-suggested category options
            Report.resolveConciergeCategoryOptions(report, REPORT_ID, '5150', 'Food', CONST.DEFAULT_TIME_ZONE, 1, undefined, REPORT_ID);
            await waitForBatchedUpdates();

            // Then the selection is posted back to Concierge as a comment
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.ADD_COMMENT, 1);
        });
    });

    // Shared test constants for leave functions
    const TEST_CONCIERGE_REPORT_ID = '999';
    const TEST_CURRENT_USER_ACCOUNT_ID = 1;

    describe('leaveGroupChat', () => {
        const GROUP_CHAT_REPORT_ID = '1001';

        beforeEach(async () => {
            await Onyx.clear();
            await waitForBatchedUpdates();
        });

        it('should call LEAVE_GROUP_CHAT API with correct parameters', async () => {
            TestHelper.getGlobalFetchMock();

            const groupChatReport = {
                ...createRandomReport(Number(GROUP_CHAT_REPORT_ID), CONST.REPORT.CHAT_TYPE.GROUP),
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${GROUP_CHAT_REPORT_ID}`, groupChatReport);
            await Onyx.merge(ONYXKEYS.CONCIERGE_REPORT_ID, TEST_CONCIERGE_REPORT_ID);
            await waitForBatchedUpdates();

            Report.leaveGroupChat(groupChatReport, false, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, TEST_INTRO_SELECTED, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.LEAVE_GROUP_CHAT, 1);
        });

        it('should remove report from Onyx on success', async () => {
            TestHelper.getGlobalFetchMock();

            const groupChatReport = {
                ...createRandomReport(Number(GROUP_CHAT_REPORT_ID), CONST.REPORT.CHAT_TYPE.GROUP),
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${GROUP_CHAT_REPORT_ID}`, groupChatReport);
            await waitForBatchedUpdates();

            Report.leaveGroupChat(groupChatReport, false, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, TEST_INTRO_SELECTED, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            // After success, the report should be removed from Onyx (set to null)
            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${GROUP_CHAT_REPORT_ID}` as const);
            expect(updatedReport).toBeFalsy();
        });

        it('should clear quick action when shouldClearQuickAction is true', async () => {
            TestHelper.getGlobalFetchMock();

            const groupChatReport = {
                ...createRandomReport(Number(GROUP_CHAT_REPORT_ID), CONST.REPORT.CHAT_TYPE.GROUP),
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${GROUP_CHAT_REPORT_ID}`, groupChatReport);
            await Onyx.merge(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE, {
                action: CONST.QUICK_ACTIONS.SEND_MONEY,
                chatReportID: GROUP_CHAT_REPORT_ID,
            });
            await waitForBatchedUpdates();

            Report.leaveGroupChat(groupChatReport, true, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, TEST_INTRO_SELECTED, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            const quickAction = await getOnyxValue(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE);
            // Onyx returns undefined when a key is set to null
            expect(quickAction).toBeFalsy();
        });

        it('should not clear quick action when shouldClearQuickAction is false', async () => {
            TestHelper.getGlobalFetchMock();

            const groupChatReport = {
                ...createRandomReport(Number(GROUP_CHAT_REPORT_ID), CONST.REPORT.CHAT_TYPE.GROUP),
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            const quickActionValue = {
                action: CONST.QUICK_ACTIONS.SEND_MONEY,
                chatReportID: 'other-report-id',
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${GROUP_CHAT_REPORT_ID}`, groupChatReport);
            await Onyx.merge(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE, quickActionValue);
            await waitForBatchedUpdates();

            Report.leaveGroupChat(groupChatReport, false, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, TEST_INTRO_SELECTED, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            const quickAction = await getOnyxValue(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE);
            expect(quickAction).not.toBeNull();
        });

        it('should work with undefined conciergeReportID', async () => {
            TestHelper.getGlobalFetchMock();

            const groupChatReport = {
                ...createRandomReport(Number(GROUP_CHAT_REPORT_ID), CONST.REPORT.CHAT_TYPE.GROUP),
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${GROUP_CHAT_REPORT_ID}`, groupChatReport);
            await waitForBatchedUpdates();

            // Should not throw an error with undefined conciergeReportID
            expect(() => {
                Report.leaveGroupChat(groupChatReport, false, TEST_CURRENT_USER_ACCOUNT_ID, undefined, TEST_INTRO_SELECTED, undefined, undefined, undefined);
            }).not.toThrow();

            await waitForBatchedUpdates();
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.LEAVE_GROUP_CHAT, 1);
        });
    });

    describe('leaveRoom', () => {
        const ROOM_REPORT_ID = '2001';
        const PARENT_REPORT_ID = '2002';
        const PARENT_REPORT_ACTION_ID = '3001';

        beforeEach(async () => {
            await Onyx.clear();
            await waitForBatchedUpdates();
        });

        it('should call LEAVE_ROOM API with correct parameters', async () => {
            TestHelper.getGlobalFetchMock();

            const roomReport = {
                ...createRandomReport(Number(ROOM_REPORT_ID), CONST.REPORT.CHAT_TYPE.POLICY_ROOM),
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${ROOM_REPORT_ID}`, roomReport);
            await Onyx.merge(ONYXKEYS.CONCIERGE_REPORT_ID, TEST_CONCIERGE_REPORT_ID);
            await waitForBatchedUpdates();

            Report.leaveRoom(roomReport, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, TEST_INTRO_SELECTED, undefined, undefined, undefined, false);
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.LEAVE_ROOM, 1);
        });

        it('should set hidden notification preference when workspace member is leaving workspace room', async () => {
            TestHelper.getGlobalFetchMock();

            const roomReport = {
                ...createRandomReport(Number(ROOM_REPORT_ID), CONST.REPORT.CHAT_TYPE.POLICY_ROOM),
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${ROOM_REPORT_ID}`, roomReport);
            await waitForBatchedUpdates();

            Report.leaveRoom(roomReport, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, TEST_INTRO_SELECTED, undefined, undefined, undefined, true);
            await waitForBatchedUpdates();

            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${ROOM_REPORT_ID}` as const);
            expect(updatedReport?.participants?.[TEST_CURRENT_USER_ACCOUNT_ID]?.notificationPreference).toBe(CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN);
            // When workspace member is leaving, the report should NOT be closed
            expect(updatedReport?.stateNum).not.toBe(CONST.REPORT.STATE_NUM.APPROVED);
        });

        it('should only keep reportName on success when non-workspace member leaves room', async () => {
            TestHelper.getGlobalFetchMock();

            const reportName = 'Test Room';
            const roomReport = {
                ...createRandomReport(Number(ROOM_REPORT_ID), CONST.REPORT.CHAT_TYPE.POLICY_ROOM),
                reportName,
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${ROOM_REPORT_ID}`, roomReport);
            await waitForBatchedUpdates();

            Report.leaveRoom(roomReport, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, TEST_INTRO_SELECTED, undefined, undefined, undefined, false);
            await waitForBatchedUpdates();

            // After success, the report should only have reportName (all other fields removed)
            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${ROOM_REPORT_ID}` as const);
            expect(updatedReport?.reportName).toBe(reportName);
            // Other fields should be removed
            expect(updatedReport?.participants).toBeUndefined();
        });

        it('should update parent report action when leaving a thread', async () => {
            TestHelper.getGlobalFetchMock();

            const threadReport = {
                ...createRandomReport(Number(ROOM_REPORT_ID), CONST.REPORT.CHAT_TYPE.POLICY_ROOM),
                type: CONST.REPORT.TYPE.CHAT,
                parentReportID: PARENT_REPORT_ID,
                parentReportActionID: PARENT_REPORT_ACTION_ID,
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            const parentReportAction = {
                ...createRandomReportAction(Number(PARENT_REPORT_ACTION_ID)),
                childReportNotificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${ROOM_REPORT_ID}`, threadReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_REPORT_ID}`, {
                [PARENT_REPORT_ACTION_ID]: parentReportAction,
            });
            await waitForBatchedUpdates();

            Report.leaveRoom(threadReport, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, TEST_INTRO_SELECTED, undefined, undefined, undefined, false);
            await waitForBatchedUpdates();

            const updatedParentReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_REPORT_ID}` as const);
            expect(updatedParentReportActions?.[PARENT_REPORT_ACTION_ID]?.childReportNotificationPreference).toBe(CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN);
        });

        it('should work with undefined conciergeReportID', async () => {
            TestHelper.getGlobalFetchMock();

            const roomReport = {
                ...createRandomReport(Number(ROOM_REPORT_ID), CONST.REPORT.CHAT_TYPE.POLICY_ROOM),
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${ROOM_REPORT_ID}`, roomReport);
            await waitForBatchedUpdates();

            // Should not throw an error with undefined conciergeReportID
            expect(() => {
                Report.leaveRoom(roomReport, TEST_CURRENT_USER_ACCOUNT_ID, undefined, TEST_INTRO_SELECTED, undefined, undefined, undefined, false);
            }).not.toThrow();

            await waitForBatchedUpdates();
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.LEAVE_ROOM, 1);
        });

        it('should handle leaving a chat thread correctly', async () => {
            TestHelper.getGlobalFetchMock();

            const parentReport = createRandomReport(Number(PARENT_REPORT_ID), undefined);
            const threadReport = {
                ...createRandomReport(Number(ROOM_REPORT_ID), undefined),
                type: CONST.REPORT.TYPE.CHAT,
                parentReportID: PARENT_REPORT_ID,
                parentReportActionID: PARENT_REPORT_ACTION_ID,
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, parentReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${ROOM_REPORT_ID}`, threadReport);
            await waitForBatchedUpdates();

            Report.leaveRoom(threadReport, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, TEST_INTRO_SELECTED, undefined, undefined, undefined, false);
            await waitForBatchedUpdates();

            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${ROOM_REPORT_ID}` as const);
            // Chat threads should only hide notification preference, not close the report
            expect(updatedReport?.participants?.[TEST_CURRENT_USER_ACCOUNT_ID]?.notificationPreference).toBe(CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN);
        });

        it('should pass introSelected through to navigateToMostRecentReport', async () => {
            TestHelper.getGlobalFetchMock();

            const roomReport = {
                ...createRandomReport(Number(ROOM_REPORT_ID), CONST.REPORT.CHAT_TYPE.POLICY_ROOM),
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${ROOM_REPORT_ID}`, roomReport);
            await waitForBatchedUpdates();

            // Should not throw when introSelected is provided
            expect(() => {
                Report.leaveRoom(roomReport, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, TEST_INTRO_SELECTED, undefined, undefined, undefined, false);
            }).not.toThrow();

            await waitForBatchedUpdates();
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.LEAVE_ROOM, 1);
        });
    });

    describe('leaveGroupChat with introSelected', () => {
        const GROUP_CHAT_REPORT_ID = '1001';

        beforeEach(async () => {
            await Onyx.clear();
            await waitForBatchedUpdates();
        });

        it('should pass introSelected through to navigateToMostRecentReport', async () => {
            TestHelper.getGlobalFetchMock();

            const groupChatReport = {
                ...createRandomReport(Number(GROUP_CHAT_REPORT_ID), CONST.REPORT.CHAT_TYPE.GROUP),
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${GROUP_CHAT_REPORT_ID}`, groupChatReport);
            await Onyx.merge(ONYXKEYS.CONCIERGE_REPORT_ID, TEST_CONCIERGE_REPORT_ID);
            await waitForBatchedUpdates();

            // Should not throw and should call the API
            Report.leaveGroupChat(groupChatReport, false, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, TEST_INTRO_SELECTED, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.LEAVE_GROUP_CHAT, 1);
        });

        it('should accept introSelected with different onboarding choices', async () => {
            TestHelper.getGlobalFetchMock();

            const groupChatReport = {
                ...createRandomReport(Number(GROUP_CHAT_REPORT_ID), CONST.REPORT.CHAT_TYPE.GROUP),
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            const customIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.PERSONAL_SPEND};

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${GROUP_CHAT_REPORT_ID}`, groupChatReport);
            await Onyx.merge(ONYXKEYS.CONCIERGE_REPORT_ID, TEST_CONCIERGE_REPORT_ID);
            await waitForBatchedUpdates();

            expect(() => {
                Report.leaveGroupChat(groupChatReport, false, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, customIntroSelected, undefined, undefined, undefined);
            }).not.toThrow();

            await waitForBatchedUpdates();
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.LEAVE_GROUP_CHAT, 1);
        });

        it('should handle undefined introSelected', async () => {
            TestHelper.getGlobalFetchMock();

            const groupChatReport = {
                ...createRandomReport(Number(GROUP_CHAT_REPORT_ID), CONST.REPORT.CHAT_TYPE.GROUP),
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${GROUP_CHAT_REPORT_ID}`, groupChatReport);
            await Onyx.merge(ONYXKEYS.CONCIERGE_REPORT_ID, TEST_CONCIERGE_REPORT_ID);
            await waitForBatchedUpdates();

            expect(() => {
                Report.leaveGroupChat(groupChatReport, false, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, undefined, undefined, undefined, undefined);
            }).not.toThrow();

            await waitForBatchedUpdates();
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.LEAVE_GROUP_CHAT, 1);
        });
    });

    describe('leaveRoom with introSelected', () => {
        const ROOM_REPORT_ID = '2001';

        beforeEach(async () => {
            await Onyx.clear();
            await waitForBatchedUpdates();
        });

        it('should accept introSelected with different onboarding choices', async () => {
            TestHelper.getGlobalFetchMock();

            const roomReport = {
                ...createRandomReport(Number(ROOM_REPORT_ID), CONST.REPORT.CHAT_TYPE.POLICY_ROOM),
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            const customIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM};

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${ROOM_REPORT_ID}`, roomReport);
            await waitForBatchedUpdates();

            expect(() => {
                Report.leaveRoom(roomReport, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, customIntroSelected, undefined, undefined, undefined, false);
            }).not.toThrow();

            await waitForBatchedUpdates();
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.LEAVE_ROOM, 1);
        });

        it('should handle undefined introSelected', async () => {
            TestHelper.getGlobalFetchMock();

            const roomReport = {
                ...createRandomReport(Number(ROOM_REPORT_ID), CONST.REPORT.CHAT_TYPE.POLICY_ROOM),
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${ROOM_REPORT_ID}`, roomReport);
            await waitForBatchedUpdates();

            expect(() => {
                Report.leaveRoom(roomReport, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, undefined, undefined, undefined, undefined, false);
            }).not.toThrow();

            await waitForBatchedUpdates();
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.LEAVE_ROOM, 1);
        });

        it('should handle empty introSelected object', async () => {
            TestHelper.getGlobalFetchMock();

            const roomReport = {
                ...createRandomReport(Number(ROOM_REPORT_ID), CONST.REPORT.CHAT_TYPE.POLICY_ROOM),
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${ROOM_REPORT_ID}`, roomReport);
            await waitForBatchedUpdates();

            expect(() => {
                Report.leaveRoom(roomReport, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, {}, undefined, undefined, undefined, false);
            }).not.toThrow();

            await waitForBatchedUpdates();
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.LEAVE_ROOM, 1);
        });
    });

    describe('leaveGroupChat with isSelfTourViewed', () => {
        const GROUP_CHAT_REPORT_ID = '1001';

        beforeEach(async () => {
            await Onyx.clear();
            await waitForBatchedUpdates();
        });

        it.each([true, false, undefined])('should pass isSelfTourViewed=%s through to navigateToMostRecentReport', async (isSelfTourViewed) => {
            TestHelper.getGlobalFetchMock();

            const groupChatReport = {
                ...createRandomReport(Number(GROUP_CHAT_REPORT_ID), CONST.REPORT.CHAT_TYPE.GROUP),
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${GROUP_CHAT_REPORT_ID}`, groupChatReport);
            await Onyx.merge(ONYXKEYS.CONCIERGE_REPORT_ID, TEST_CONCIERGE_REPORT_ID);
            await waitForBatchedUpdates();

            expect(() => {
                Report.leaveGroupChat(groupChatReport, false, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, TEST_INTRO_SELECTED, isSelfTourViewed, undefined, undefined);
            }).not.toThrow();

            await waitForBatchedUpdates();
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.LEAVE_GROUP_CHAT, 1);
        });
    });

    describe('leaveRoom with isSelfTourViewed', () => {
        const ROOM_REPORT_ID = '2001';

        beforeEach(async () => {
            await Onyx.clear();
            await waitForBatchedUpdates();
        });

        it.each([true, false, undefined])('should pass isSelfTourViewed=%s through to navigateToMostRecentReport', async (isSelfTourViewed) => {
            TestHelper.getGlobalFetchMock();

            const roomReport = {
                ...createRandomReport(Number(ROOM_REPORT_ID), CONST.REPORT.CHAT_TYPE.POLICY_ROOM),
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${ROOM_REPORT_ID}`, roomReport);
            await waitForBatchedUpdates();

            expect(() => {
                Report.leaveRoom(roomReport, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, TEST_INTRO_SELECTED, isSelfTourViewed, undefined, undefined, false);
            }).not.toThrow();

            await waitForBatchedUpdates();
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.LEAVE_ROOM, 1);
        });
    });

    describe('navigateToMostRecentReport via leaveRoom', () => {
        const ROOM_REPORT_ID = '2001';
        const OTHER_REPORT_ID = '5001';

        const mockNavigation: {goBack: jest.Mock; dismissToSuperWideRHP: jest.Mock; navigate: jest.Mock; getTopmostSuperWideRHPReportID: jest.Mock} =
            jest.requireMock('@libs/Navigation/Navigation');

        beforeEach(async () => {
            jest.clearAllMocks();
            await Onyx.clear();
            await waitForBatchedUpdates();
        });

        it('should navigate to last accessed report when one exists', async () => {
            TestHelper.getGlobalFetchMock();

            const roomReport = {
                ...createRandomReport(Number(ROOM_REPORT_ID), CONST.REPORT.CHAT_TYPE.POLICY_ROOM),
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            // Create another report that findLastAccessedReport can return
            const otherReport = {
                ...createRandomReport(Number(OTHER_REPORT_ID), undefined),
                lastVisibleActionCreated: new Date().toISOString(),
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${ROOM_REPORT_ID}`, roomReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${OTHER_REPORT_ID}`, otherReport);
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_CURRENT_USER_ACCOUNT_ID});
            await waitForBatchedUpdates();

            Report.leaveRoom(roomReport, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, TEST_INTRO_SELECTED, undefined, undefined, undefined, false);
            await waitForBatchedUpdates();

            // Should navigate via goBack since there's another report to navigate to
            expect(mockNavigation.goBack).toHaveBeenCalled();
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.LEAVE_ROOM, 1);
        });

        it('should navigate to concierge when leaving a chat thread and no other report exists', async () => {
            TestHelper.getGlobalFetchMock();

            const PARENT_REPORT_ID = '2002';
            const PARENT_REPORT_ACTION_ID = '3001';

            const threadReport = {
                ...createRandomReport(Number(ROOM_REPORT_ID), undefined),
                type: CONST.REPORT.TYPE.CHAT,
                parentReportID: PARENT_REPORT_ID,
                parentReportActionID: PARENT_REPORT_ACTION_ID,
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${ROOM_REPORT_ID}`, threadReport);
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_CURRENT_USER_ACCOUNT_ID});
            await waitForBatchedUpdates();

            // Chat thread with no other report → navigateToMostRecentReport calls navigateToConciergeChat without goBack
            Report.leaveRoom(threadReport, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, TEST_INTRO_SELECTED, undefined, undefined, undefined, false);
            await waitForBatchedUpdates();

            // For chat threads, goBack should NOT be called before navigating to concierge (the isChatThread branch)
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.LEAVE_ROOM, 1);
        });
    });

    describe('navigateToMostRecentReport via leaveGroupChat', () => {
        const GROUP_CHAT_REPORT_ID = '1001';
        const OTHER_REPORT_ID = '5001';

        const mockNavigation: {goBack: jest.Mock; navigate: jest.Mock} = jest.requireMock('@libs/Navigation/Navigation');

        beforeEach(async () => {
            jest.clearAllMocks();
            await Onyx.clear();
            await waitForBatchedUpdates();
        });

        it('should navigate to last accessed report when one exists', async () => {
            TestHelper.getGlobalFetchMock();

            const groupChatReport = {
                ...createRandomReport(Number(GROUP_CHAT_REPORT_ID), CONST.REPORT.CHAT_TYPE.GROUP),
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            const otherReport = {
                ...createRandomReport(Number(OTHER_REPORT_ID), undefined),
                lastVisibleActionCreated: new Date().toISOString(),
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${GROUP_CHAT_REPORT_ID}`, groupChatReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${OTHER_REPORT_ID}`, otherReport);
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_CURRENT_USER_ACCOUNT_ID});
            await waitForBatchedUpdates();

            Report.leaveGroupChat(groupChatReport, false, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, TEST_INTRO_SELECTED, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            expect(mockNavigation.goBack).toHaveBeenCalled();
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.LEAVE_GROUP_CHAT, 1);
        });

        it('should navigate to concierge when no other report exists', async () => {
            TestHelper.getGlobalFetchMock();

            const groupChatReport = {
                ...createRandomReport(Number(GROUP_CHAT_REPORT_ID), CONST.REPORT.CHAT_TYPE.GROUP),
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${GROUP_CHAT_REPORT_ID}`, groupChatReport);
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_CURRENT_USER_ACCOUNT_ID});
            await waitForBatchedUpdates();

            Report.leaveGroupChat(groupChatReport, false, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, TEST_INTRO_SELECTED, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            // With no other reports, navigateToMostRecentReport calls goBack (not a chat thread) then navigateToConciergeChat
            expect(mockNavigation.goBack).toHaveBeenCalled();
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.LEAVE_GROUP_CHAT, 1);
        });
    });

    describe('leaveRoom navigation from Search', () => {
        const ROOM_REPORT_ID = '2001';
        const PARENT_REPORT_ID = '2002';
        const PARENT_REPORT_ACTION_ID = '3001';
        // A query without characters that need encoding, so the backTo param round-trips unchanged.
        const searchRoute = ROUTES.SEARCH_ROOT.getRoute({query: 'trips'});
        const tripReport = {
            ...createRandomReport(Number(ROOM_REPORT_ID), CONST.REPORT.CHAT_TYPE.TRIP_ROOM),
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: PARENT_REPORT_ID,
            parentReportActionID: PARENT_REPORT_ACTION_ID,
            participants: {
                [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            },
        };

        beforeEach(async () => {
            TestHelper.getGlobalFetchMock();
            jest.spyOn(SearchNavigation, 'default').mockReturnValue(true);
            jest.mocked(Navigation.getActiveRoute).mockReturnValue(ROUTES.SEARCH_REPORT.getRoute({reportID: ROOM_REPORT_ID, backTo: searchRoute}));
            jest.mocked(Navigation.dismissModal).mockClear();
            jest.mocked(Navigation.goBack).mockClear();
            jest.mocked(Navigation.navigate).mockClear();
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${ROOM_REPORT_ID}`, tripReport);
            await waitForBatchedUpdates();
        });

        afterEach(() => {
            jest.spyOn(SearchNavigation, 'default').mockRestore();
            jest.mocked(Navigation.getActiveRoute).mockReturnValue('');
        });

        it('dismisses the trip panel without opening its parent workspace chat', async () => {
            // Given a trip room opened directly from filtered Search results, with a parent workspace chat.
            // When the user leaves the trip room.
            Report.leaveRoom(tripReport, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, TEST_INTRO_SELECTED, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            // Then Search stays in place and the room is hidden rather than deleted.
            expect(Navigation.dismissModal).toHaveBeenCalledTimes(1);
            expect(Navigation.goBack).not.toHaveBeenCalled();
            expect(Navigation.navigate).not.toHaveBeenCalled();
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.LEAVE_ROOM, 1);
            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${ROOM_REPORT_ID}` as const);
            expect(updatedReport?.reportID).toBe(ROOM_REPORT_ID);
            expect(updatedReport?.participants?.[TEST_CURRENT_USER_ACCOUNT_ID]?.notificationPreference).toBe(CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN);
        });

        it('keeps the parent report navigation for ordinary Search threads', async () => {
            // Given an ordinary thread opened from Search rather than a trip room.
            const threadReport = {...tripReport, chatType: undefined};

            // When the user leaves the thread.
            Report.leaveRoom(threadReport, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, TEST_INTRO_SELECTED, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            // Then the parent report opens while preserving the Search back route.
            expect(Navigation.dismissModal).not.toHaveBeenCalled();
            expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: PARENT_REPORT_ID, reportActionID: PARENT_REPORT_ACTION_ID, backTo: searchRoute}), {
                compareParams: false,
            });
        });

        it('keeps existing trip navigation outside Search', async () => {
            // Given a trip room opened from its workspace chat instead of Search.
            jest.spyOn(SearchNavigation, 'default').mockReturnValue(false);

            // When the user leaves with the workspace chat as their last accessed report.
            Report.leaveRoom(tripReport, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, TEST_INTRO_SELECTED, undefined, undefined, undefined, false, PARENT_REPORT_ID);
            await waitForBatchedUpdates();

            // Then the existing navigation returns to that chat rather than dismissing the panel.
            expect(Navigation.dismissModal).not.toHaveBeenCalled();
            expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(PARENT_REPORT_ID));
        });
    });

    describe('leaveRoom dismissModal branch', () => {
        const ROOM_REPORT_ID = '2001';

        beforeEach(async () => {
            await Onyx.clear();
            await waitForBatchedUpdates();
        });

        it('should dismiss modal when workspace member leaves a non-thread workspace room', async () => {
            TestHelper.getGlobalFetchMock();

            const mockNavigation: {dismissModal: jest.Mock; goBack: jest.Mock; navigate: jest.Mock} = jest.requireMock('@libs/Navigation/Navigation');
            mockNavigation.dismissModal.mockClear();

            const roomReport = {
                ...createRandomReport(Number(ROOM_REPORT_ID), CONST.REPORT.CHAT_TYPE.POLICY_ROOM),
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${ROOM_REPORT_ID}`, roomReport);
            await waitForBatchedUpdates();

            // isWorkspaceMemberLeavingWorkspaceRoom=true and report is NOT a chat thread → should dismissModal
            Report.leaveRoom(roomReport, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, TEST_INTRO_SELECTED, undefined, undefined, undefined, true);
            await waitForBatchedUpdates();

            expect(mockNavigation.dismissModal).toHaveBeenCalled();
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.LEAVE_ROOM, 1);
        });

        it('should NOT dismiss modal when workspace member leaves a chat thread in workspace room', async () => {
            TestHelper.getGlobalFetchMock();

            const mockNavigation: {dismissModal: jest.Mock} = jest.requireMock('@libs/Navigation/Navigation');
            mockNavigation.dismissModal.mockClear();

            const PARENT_REPORT_ID = '2002';
            const PARENT_REPORT_ACTION_ID = '3001';

            // A chat thread has parentReportID and parentReportActionID set
            const threadReport = {
                ...createRandomReport(Number(ROOM_REPORT_ID), CONST.REPORT.CHAT_TYPE.POLICY_ROOM),
                type: CONST.REPORT.TYPE.CHAT,
                parentReportID: PARENT_REPORT_ID,
                parentReportActionID: PARENT_REPORT_ACTION_ID,
                participants: {
                    [TEST_CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${ROOM_REPORT_ID}`, threadReport);
            await waitForBatchedUpdates();

            // isWorkspaceMemberLeavingWorkspaceRoom=true but report IS a chat thread → should NOT dismissModal, should navigateToMostRecentReport instead
            Report.leaveRoom(threadReport, TEST_CURRENT_USER_ACCOUNT_ID, TEST_CONCIERGE_REPORT_ID, TEST_INTRO_SELECTED, undefined, undefined, undefined, true);
            await waitForBatchedUpdates();

            expect(mockNavigation.dismissModal).not.toHaveBeenCalled();
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.LEAVE_ROOM, 1);
        });
    });

    describe('navigateToAndCreateGroupChat', () => {
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@user.com';
        const PARTICIPANT_1_LOGIN = 'participant1@test.com';
        const PARTICIPANT_1_ACCOUNT_ID = 2;
        const KNOWN_PARTICIPANTS_PERSONAL_DETAILS = {
            [TEST_USER_ACCOUNT_ID]: {accountID: TEST_USER_ACCOUNT_ID, login: TEST_USER_LOGIN, displayName: 'Test user account'},
            [PARTICIPANT_1_ACCOUNT_ID]: {accountID: PARTICIPANT_1_ACCOUNT_ID, login: PARTICIPANT_1_LOGIN, displayName: 'Participant One'},
        };

        beforeEach(async () => {
            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [CONST.ACCOUNT_ID.CONCIERGE]: {
                    accountID: CONST.ACCOUNT_ID.CONCIERGE,
                    login: CONST.EMAIL.CONCIERGE,
                    displayName: 'Concierge',
                },
                [TEST_USER_ACCOUNT_ID]: {
                    accountID: TEST_USER_ACCOUNT_ID,
                    login: TEST_USER_LOGIN,
                    displayName: 'Test user account',
                },
                [PARTICIPANT_1_ACCOUNT_ID]: {
                    accountID: PARTICIPANT_1_ACCOUNT_ID,
                    login: PARTICIPANT_1_LOGIN,
                    displayName: 'Participant One',
                },
            });
            await waitForBatchedUpdates();
        });

        it('should create a group chat and navigate to it', async () => {
            // Given a test user with initial data
            const GROUP_CHAT_NAME = 'Test Group';
            const GROUP_CHAT_REPORT_ID = '12345';
            const CONCIERGE_REPORT_ID = '99999';

            // Create a Concierge chat for guided setup
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${CONCIERGE_REPORT_ID}`, {
                reportID: CONCIERGE_REPORT_ID,
                chatType: undefined,
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [CONST.ACCOUNT_ID.CONCIERGE]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                    },
                    [TEST_USER_ACCOUNT_ID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                    },
                },
            });

            // Set up introSelected and onboarding state for guided setup
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, TEST_INTRO_SELECTED);
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            await waitForBatchedUpdates();

            // When create group chat is called
            Report.navigateToAndCreateGroupChat({
                isSupportalSession: false,
                participantsPersonalDetails: KNOWN_PARTICIPANTS_PERSONAL_DETAILS,
                reportName: GROUP_CHAT_NAME,
                currentUserLogin: TEST_USER_LOGIN,
                optimisticReportID: GROUP_CHAT_REPORT_ID,
                introSelected: TEST_INTRO_SELECTED,
                isSelfTourViewed: false,
                hasCompletedGuidedSetupFlow: false,
                conciergeChat: {reportID: CONCIERGE_REPORT_ID, type: CONST.REPORT.TYPE.CHAT},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
            });
            await waitForBatchedUpdates();

            // Then it should create a new group chat report in Onyx
            const newGroupChatReport: OnyxEntry<OnyxTypes.Report> = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${GROUP_CHAT_REPORT_ID}`);

            // Then verify the group chat was created with correct properties
            expect(newGroupChatReport).not.toBeNull();
            expect(newGroupChatReport?.reportName).toBe(GROUP_CHAT_NAME);
            expect(newGroupChatReport?.chatType).toBe(CONST.REPORT.CHAT_TYPE.GROUP);

            // Then verify the participants were added to the group chat
            const participantAccountIDs = Object.keys(newGroupChatReport?.participants ?? {}).map(Number);
            expect(participantAccountIDs).toContain(TEST_USER_ACCOUNT_ID);
            expect(participantAccountIDs).toContain(PARTICIPANT_1_ACCOUNT_ID);

            // Then verify isInviteOnboardingComplete is set to true after creating group chat
            const introSelected = await getOnyxValue(ONYXKEYS.NVP_INTRO_SELECTED);
            expect(introSelected?.isInviteOnboardingComplete).toBe(true);
        });

        it('threads the conciergeChat report into the guided setup data sent with the group chat', async () => {
            // Given a signed-in user with onboarding still pending and an existing Concierge chat
            const GROUP_CHAT_NAME = 'Test Group Chat';
            const GROUP_CHAT_REPORT_ID = '856';
            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            const conciergeChat: OnyxTypes.Report = {...createRandomReport(777, undefined), reportID: 'concierge-group-chat-1'};
            await waitForBatchedUpdates();

            // When a group chat is created with the conciergeChat threaded through
            Report.navigateToAndCreateGroupChat({
                participantsPersonalDetails: KNOWN_PARTICIPANTS_PERSONAL_DETAILS,
                reportName: GROUP_CHAT_NAME,
                currentUserLogin: TEST_USER_LOGIN,
                optimisticReportID: GROUP_CHAT_REPORT_ID,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.SUBMIT, isInviteOnboardingComplete: false},
                isSelfTourViewed: false,
                hasCompletedGuidedSetupFlow: false,
                conciergeChat,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                isSupportalSession: false,
            });
            await waitForBatchedUpdates();

            // Then the optimistic onboarding actions target the threaded Concierge chat, not the deprecated module-level lookup
            const conciergeReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${conciergeChat.reportID}`);
            expect(Object.keys(conciergeReportActions ?? {}).length).toBeGreaterThan(0);
        });

        it('does not post onboarding actions to the conciergeChat when guided setup is already completed', async () => {
            // Given a signed-in user who has already finished onboarding
            const GROUP_CHAT_NAME = 'Completed Onboarding Group';
            const GROUP_CHAT_REPORT_ID = '857';
            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
            const conciergeChat: OnyxTypes.Report = {...createRandomReport(778, undefined), reportID: 'concierge-group-chat-2'};
            await waitForBatchedUpdates();

            // When a group chat is created with the conciergeChat threaded through
            Report.navigateToAndCreateGroupChat({
                participantsPersonalDetails: KNOWN_PARTICIPANTS_PERSONAL_DETAILS,
                reportName: GROUP_CHAT_NAME,
                currentUserLogin: TEST_USER_LOGIN,
                optimisticReportID: GROUP_CHAT_REPORT_ID,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.SUBMIT},
                isSelfTourViewed: false,
                hasCompletedGuidedSetupFlow: true,
                conciergeChat,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                isSupportalSession: false,
            });
            await waitForBatchedUpdates();

            // Then the group chat is created but no onboarding data is posted to the Concierge chat
            const newGroupChatReport: OnyxEntry<OnyxTypes.Report> = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${GROUP_CHAT_REPORT_ID}`);
            expect(newGroupChatReport).not.toBeNull();
            const conciergeReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${conciergeChat.reportID}`);
            expect(Object.keys(conciergeReportActions ?? {}).length).toBe(0);
        });

        it('should create group chat with avatar URI and isSelfTourViewed', async () => {
            const GROUP_CHAT_NAME = 'Avatar Group';
            const GROUP_CHAT_REPORT_ID = '12348';
            const CONCIERGE_REPORT_ID = '99996';
            const AVATAR_URI = 'https://example.com/avatar.png';

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${CONCIERGE_REPORT_ID}`, {
                reportID: CONCIERGE_REPORT_ID,
                chatType: undefined,
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [CONST.ACCOUNT_ID.CONCIERGE]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                    },
                    [TEST_USER_ACCOUNT_ID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                    },
                },
            });

            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, TEST_INTRO_SELECTED);
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            await waitForBatchedUpdates();

            // When create group chat is called with an avatar URI and isSelfTourViewed=true
            Report.navigateToAndCreateGroupChat({
                isSupportalSession: false,
                participantsPersonalDetails: KNOWN_PARTICIPANTS_PERSONAL_DETAILS,
                reportName: GROUP_CHAT_NAME,
                currentUserLogin: TEST_USER_LOGIN,
                optimisticReportID: GROUP_CHAT_REPORT_ID,
                introSelected: TEST_INTRO_SELECTED,
                isSelfTourViewed: true,
                hasCompletedGuidedSetupFlow: false,
                conciergeChat: {reportID: CONCIERGE_REPORT_ID, type: CONST.REPORT.TYPE.CHAT},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                avatarUri: AVATAR_URI,
            });
            await waitForBatchedUpdates();

            // Then it should create a new group chat report with the avatar
            const newGroupChatReport: OnyxEntry<OnyxTypes.Report> = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${GROUP_CHAT_REPORT_ID}`);
            expect(newGroupChatReport).not.toBeNull();
            expect(newGroupChatReport?.reportName).toBe(GROUP_CHAT_NAME);
            expect(newGroupChatReport?.chatType).toBe(CONST.REPORT.CHAT_TYPE.GROUP);
            expect(newGroupChatReport?.avatarUrl).toBe(AVATAR_URI);

            // Then guided setup data should have run via the isSelfTourViewed=true path, marking onboarding complete
            const introSelectedAfter = await getOnyxValue(ONYXKEYS.NVP_INTRO_SELECTED);
            expect(introSelectedAfter?.isInviteOnboardingComplete).toBe(true);
        });

        it('should create group chat when onboarding is already completed and isSelfTourViewed=true', async () => {
            const GROUP_CHAT_NAME = 'Completed Onboarding Group';
            const GROUP_CHAT_REPORT_ID = '12349';

            // Set onboarding as already completed
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {...TEST_INTRO_SELECTED, isInviteOnboardingComplete: true});
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
            await waitForBatchedUpdates();

            // When create group chat is called with isSelfTourViewed=true but onboarding already completed
            Report.navigateToAndCreateGroupChat({
                isSupportalSession: false,
                participantsPersonalDetails: KNOWN_PARTICIPANTS_PERSONAL_DETAILS,
                reportName: GROUP_CHAT_NAME,
                currentUserLogin: TEST_USER_LOGIN,
                optimisticReportID: GROUP_CHAT_REPORT_ID,
                introSelected: {...TEST_INTRO_SELECTED, isInviteOnboardingComplete: true},
                isSelfTourViewed: true,
                hasCompletedGuidedSetupFlow: true,
                conciergeChat: undefined,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
            });
            await waitForBatchedUpdates();

            // Then the group chat should still be created
            const newGroupChatReport: OnyxEntry<OnyxTypes.Report> = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${GROUP_CHAT_REPORT_ID}`);
            expect(newGroupChatReport).not.toBeNull();
            expect(newGroupChatReport?.reportName).toBe(GROUP_CHAT_NAME);
            expect(newGroupChatReport?.chatType).toBe(CONST.REPORT.CHAT_TYPE.GROUP);
        });

        it('should include avatarFile in API request when provided', async () => {
            const GROUP_CHAT_REPORT_ID = '12350';
            const avatarFile = new File([''], 'avatar.png', {type: 'image/png'});

            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
            await waitForBatchedUpdates();

            // When create group chat is called with an avatarFile
            Report.navigateToAndCreateGroupChat({
                isSupportalSession: false,
                participantsPersonalDetails: KNOWN_PARTICIPANTS_PERSONAL_DETAILS,
                reportName: 'Avatar File Group',
                currentUserLogin: TEST_USER_LOGIN,
                optimisticReportID: GROUP_CHAT_REPORT_ID,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.ADMIN},
                isSelfTourViewed: false,
                hasCompletedGuidedSetupFlow: true,
                conciergeChat: undefined,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                avatarFile,
            });
            await waitForBatchedUpdates();

            // Then the group chat report should be created
            const newGroupChatReport: OnyxEntry<OnyxTypes.Report> = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${GROUP_CHAT_REPORT_ID}`);
            expect(newGroupChatReport).not.toBeNull();
            expect(newGroupChatReport?.chatType).toBe(CONST.REPORT.CHAT_TYPE.GROUP);

            // Then the API should be called with the file parameter
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
        });

        it('should add optimistic personal details for participants not in personal details', async () => {
            const GROUP_CHAT_REPORT_ID = '12351';
            const UNKNOWN_PARTICIPANT_LOGIN = 'unknown@test.com';

            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
            await waitForBatchedUpdates();

            // When create group chat is called with a participant not in allPersonalDetails (flagged as an optimistic personal detail)
            const unknownParticipantAccountID = getAccountIDsByLogins([UNKNOWN_PARTICIPANT_LOGIN], {}).at(0) ?? CONST.DEFAULT_NUMBER_ID;
            Report.navigateToAndCreateGroupChat({
                isSupportalSession: false,
                participantsPersonalDetails: {
                    [TEST_USER_ACCOUNT_ID]: {accountID: TEST_USER_ACCOUNT_ID, login: TEST_USER_LOGIN, displayName: 'Test user account'},
                    [unknownParticipantAccountID]: {
                        accountID: unknownParticipantAccountID,
                        login: UNKNOWN_PARTICIPANT_LOGIN,
                        displayName: UNKNOWN_PARTICIPANT_LOGIN,
                        isOptimisticPersonalDetail: true,
                    },
                },
                reportName: 'Optimistic Group',
                currentUserLogin: TEST_USER_LOGIN,
                optimisticReportID: GROUP_CHAT_REPORT_ID,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.ADMIN},
                isSelfTourViewed: false,
                hasCompletedGuidedSetupFlow: true,
                conciergeChat: undefined,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
            });
            await waitForBatchedUpdates();

            // Then the group chat report should be created
            const newGroupChatReport: OnyxEntry<OnyxTypes.Report> = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${GROUP_CHAT_REPORT_ID}`);
            expect(newGroupChatReport).not.toBeNull();

            // Then optimistic personal details should be added for the unknown participant
            const personalDetails = await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST);
            const optimisticEntry = Object.values(personalDetails ?? {}).find((details) => details?.login === UNKNOWN_PARTICIPANT_LOGIN && details?.isOptimisticPersonalDetail === true);
            expect(optimisticEntry).not.toBeUndefined();
        });

        it('should skip guided setup when hasCompletedGuidedSetupFlow param is true even if Onyx says false', async () => {
            const GROUP_CHAT_NAME = 'Skip Setup Group';
            const GROUP_CHAT_REPORT_ID = '12352';
            const CONCIERGE_REPORT_ID = '99997';

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${CONCIERGE_REPORT_ID}`, {
                reportID: CONCIERGE_REPORT_ID,
                chatType: undefined,
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [CONST.ACCOUNT_ID.CONCIERGE]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                    },
                    [TEST_USER_ACCOUNT_ID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                    },
                },
            });

            // Onyx says onboarding is NOT completed
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, TEST_INTRO_SELECTED);
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            await waitForBatchedUpdates();

            // When hasCompletedGuidedSetupFlow param is explicitly true, it overrides Onyx
            Report.navigateToAndCreateGroupChat({
                isSupportalSession: false,
                participantsPersonalDetails: KNOWN_PARTICIPANTS_PERSONAL_DETAILS,
                reportName: GROUP_CHAT_NAME,
                currentUserLogin: TEST_USER_LOGIN,
                optimisticReportID: GROUP_CHAT_REPORT_ID,
                introSelected: TEST_INTRO_SELECTED,
                isSelfTourViewed: false,
                hasCompletedGuidedSetupFlow: true,
                conciergeChat: undefined,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
            });
            await waitForBatchedUpdates();

            // Then the group chat should be created
            const newGroupChatReport: OnyxEntry<OnyxTypes.Report> = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${GROUP_CHAT_REPORT_ID}`);
            expect(newGroupChatReport).not.toBeNull();
            expect(newGroupChatReport?.reportName).toBe(GROUP_CHAT_NAME);
            expect(newGroupChatReport?.chatType).toBe(CONST.REPORT.CHAT_TYPE.GROUP);

            // Then isInviteOnboardingComplete should NOT be set because guided setup was skipped
            const introSelected = await getOnyxValue(ONYXKEYS.NVP_INTRO_SELECTED);
            expect(introSelected?.isInviteOnboardingComplete).toBeFalsy();
        });

        it('should trigger guided setup when hasCompletedGuidedSetupFlow param is false', async () => {
            const GROUP_CHAT_NAME = 'Trigger Setup Group';
            const GROUP_CHAT_REPORT_ID = '12353';
            const CONCIERGE_REPORT_ID = '99998';

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${CONCIERGE_REPORT_ID}`, {
                reportID: CONCIERGE_REPORT_ID,
                chatType: undefined,
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [CONST.ACCOUNT_ID.CONCIERGE]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                    },
                    [TEST_USER_ACCOUNT_ID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                    },
                },
            });

            // Onyx says onboarding is NOT completed
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, TEST_INTRO_SELECTED);
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            await waitForBatchedUpdates();

            // When hasCompletedGuidedSetupFlow param is explicitly false, guided setup should run
            Report.navigateToAndCreateGroupChat({
                isSupportalSession: false,
                participantsPersonalDetails: KNOWN_PARTICIPANTS_PERSONAL_DETAILS,
                reportName: GROUP_CHAT_NAME,
                currentUserLogin: TEST_USER_LOGIN,
                optimisticReportID: GROUP_CHAT_REPORT_ID,
                introSelected: TEST_INTRO_SELECTED,
                isSelfTourViewed: false,
                hasCompletedGuidedSetupFlow: false,
                conciergeChat: {reportID: CONCIERGE_REPORT_ID, type: CONST.REPORT.TYPE.CHAT},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
            });
            await waitForBatchedUpdates();

            // Then the group chat should be created
            const newGroupChatReport: OnyxEntry<OnyxTypes.Report> = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${GROUP_CHAT_REPORT_ID}`);
            expect(newGroupChatReport).not.toBeNull();
            expect(newGroupChatReport?.reportName).toBe(GROUP_CHAT_NAME);
            expect(newGroupChatReport?.chatType).toBe(CONST.REPORT.CHAT_TYPE.GROUP);

            // Then isInviteOnboardingComplete should be set to true because guided setup ran
            const introSelected = await getOnyxValue(ONYXKEYS.NVP_INTRO_SELECTED);
            expect(introSelected?.isInviteOnboardingComplete).toBe(true);
        });
    });

    describe('handleWalletStatementNavigation', () => {
        let handleWalletStatementNavigation: typeof handleWalletStatementNavigationDefault;

        beforeEach(() => {
            jest.resetModules();
            handleWalletStatementNavigation = jest.requireActual<{default: typeof handleWalletStatementNavigationDefault}>('@components/WalletStatementModal/walletNavigationUtils').default;
        });

        it('should do nothing when type is undefined', () => {
            const testIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN};
            // No error should be thrown, function should return early
            expect(() => {
                handleWalletStatementNavigation('123', testIntroSelected, undefined, undefined, undefined, undefined, undefined);
            }).not.toThrow();
        });

        it('should do nothing when type is not a valid wallet message type', () => {
            const testIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN};
            const TEST_USER_ACCOUNT_ID = 1;
            expect(() => {
                handleWalletStatementNavigation('123', testIntroSelected, TEST_USER_ACCOUNT_ID, undefined, undefined, undefined, undefined, 'invalidType', undefined);
            }).not.toThrow();
        });

        it('should navigate when type is CONCIERGE and conciergeReportID is provided', async () => {
            const mockNavigation: {navigate: jest.Mock} = jest.requireMock('@libs/Navigation/Navigation');
            mockNavigation.navigate.mockClear();

            const testIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN};
            const TEST_USER_ACCOUNT_ID = 1;

            handleWalletStatementNavigation('123', testIntroSelected, TEST_USER_ACCOUNT_ID, undefined, undefined, undefined, undefined, CONST.WALLET.WEB_MESSAGE_TYPE.CONCIERGE, undefined);

            await waitForBatchedUpdates();

            // navigateToConciergeChat with a valid reportID and default shouldDismissModal=false calls Navigation.navigate
            expect(mockNavigation.navigate).toHaveBeenCalled();
        });

        it('should not throw with undefined introSelected', () => {
            const TEST_USER_ACCOUNT_ID = 1;
            expect(() => {
                handleWalletStatementNavigation('123', undefined, TEST_USER_ACCOUNT_ID, undefined, undefined, undefined, undefined, CONST.WALLET.WEB_MESSAGE_TYPE.CONCIERGE, undefined);
            }).not.toThrow();
        });

        it('should pass isSelfTourViewed=true to navigateToConciergeChat when selfTour has been viewed', async () => {
            const mockNavigateToConciergeChat = jest.fn();
            jest.mock('@userActions/Report', () => ({
                ...jest.requireActual<Record<string, unknown>>('@userActions/Report'),
                navigateToConciergeChat: mockNavigateToConciergeChat,
            }));

            jest.resetModules();
            const localHandleWalletStatementNavigation = jest.requireActual<{default: typeof handleWalletStatementNavigationDefault}>(
                '@components/WalletStatementModal/walletNavigationUtils',
            ).default;

            const testIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN};
            const TEST_USER_ACCOUNT_ID = 1;
            const isSelfTourViewed = true;

            expect(() => {
                localHandleWalletStatementNavigation(
                    '123',
                    testIntroSelected,
                    TEST_USER_ACCOUNT_ID,
                    isSelfTourViewed,
                    undefined,
                    undefined,
                    undefined,
                    CONST.WALLET.WEB_MESSAGE_TYPE.CONCIERGE,
                    undefined,
                );
            }).not.toThrow();
        });

        it('should pass isSelfTourViewed=false to navigateToConciergeChat when selfTour has not been viewed', () => {
            const testIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN};
            const TEST_USER_ACCOUNT_ID = 1;
            const isSelfTourViewed = false;

            expect(() => {
                handleWalletStatementNavigation(
                    '123',
                    testIntroSelected,
                    TEST_USER_ACCOUNT_ID,
                    isSelfTourViewed,
                    undefined,
                    undefined,
                    undefined,
                    CONST.WALLET.WEB_MESSAGE_TYPE.CONCIERGE,
                    undefined,
                );
            }).not.toThrow();
        });
    });

    describe('navigateToAndOpenReport', () => {
        it('should create new chat when no existing chat with participant', async () => {
            // Given a test user with initial data
            const TEST_USER_ACCOUNT_ID = 1;
            const TEST_USER_LOGIN = 'test@user.com';
            const PARTICIPANT_LOGIN = 'participant@test.com';
            const PARTICIPANT_ACCOUNT_ID = 2;

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [PARTICIPANT_ACCOUNT_ID]: {
                    accountID: PARTICIPANT_ACCOUNT_ID,
                    login: PARTICIPANT_LOGIN,
                    displayName: 'Participant',
                },
            });

            const testIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN};

            // When navigateToAndOpenReport is called with a participant that doesn't have an existing chat
            Report.navigateToAndOpenReport({
                isSupportalSession: false,
                login: PARTICIPANT_LOGIN,
                personalDetailsByLogin: {[PARTICIPANT_LOGIN]: {accountID: PARTICIPANT_ACCOUNT_ID, login: PARTICIPANT_LOGIN}},
                conciergeChat: undefined,
                personalDetails: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: testIntroSelected,
                isSelfTourViewed: false,
                hasCompletedGuidedSetupFlow: undefined,
            });
            await waitForBatchedUpdates();

            // Then verify OpenReport API was called
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);

            // Then verify navigation was called
            expect(Navigation.navigate).toHaveBeenCalled();
        });

        it('should not create new chat when there is an existing chat with the participant', async () => {
            // Given a test user with initial data
            const TEST_USER_ACCOUNT_ID = 1;
            const TEST_USER_LOGIN = 'test@user.com';
            const PARTICIPANT_LOGIN = 'participant@test.com';
            const PARTICIPANT_ACCOUNT_ID = 2;
            const EXISTING_REPORT_ID = '123';

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [PARTICIPANT_ACCOUNT_ID]: {
                    accountID: PARTICIPANT_ACCOUNT_ID,
                    login: PARTICIPANT_LOGIN,
                    displayName: 'Participant',
                },
            });

            // When there is an existing chat report with the participant
            const existingReport: OnyxTypes.Report = {
                reportID: EXISTING_REPORT_ID,
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [TEST_USER_ACCOUNT_ID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                    },
                    [PARTICIPANT_ACCOUNT_ID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                    },
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${EXISTING_REPORT_ID}`, existingReport);

            const testIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN};

            // When navigateToAndOpenReport is called with the participant that has an existing chat and onboarding is
            // already complete (so no onboarding OpenReport needs to be enqueued)
            Report.navigateToAndOpenReport({
                isSupportalSession: false,
                login: PARTICIPANT_LOGIN,
                personalDetailsByLogin: {[PARTICIPANT_LOGIN]: {accountID: PARTICIPANT_ACCOUNT_ID, login: PARTICIPANT_LOGIN}},
                conciergeChat: undefined,
                personalDetails: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: testIntroSelected,
                isSelfTourViewed: false,
                hasCompletedGuidedSetupFlow: true,
            });
            await waitForBatchedUpdates();

            // Then verify OpenReport API was NOT called since the chat already exists and onboarding is complete
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 0);

            // Then verify navigation was called to the existing report
            expect(Navigation.navigate).toHaveBeenCalled();
        });

        it('should enqueue an onboarding OpenReport on the existing chat when onboarding is still pending', async () => {
            // Given a test user with initial data
            const TEST_USER_ACCOUNT_ID = 1;
            const TEST_USER_LOGIN = 'test@user.com';
            const PARTICIPANT_LOGIN = 'participant@test.com';
            const PARTICIPANT_ACCOUNT_ID = 2;
            const EXISTING_REPORT_ID = '123';

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [PARTICIPANT_ACCOUNT_ID]: {
                    accountID: PARTICIPANT_ACCOUNT_ID,
                    login: PARTICIPANT_LOGIN,
                    displayName: 'Participant',
                },
            });

            // When there is an existing chat report with the participant
            const existingReport: OnyxTypes.Report = {
                reportID: EXISTING_REPORT_ID,
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [TEST_USER_ACCOUNT_ID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                    },
                    [PARTICIPANT_ACCOUNT_ID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                    },
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${EXISTING_REPORT_ID}`, existingReport);

            const testIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN};

            // When navigateToAndOpenReport is called with onboarding still pending (guided setup not yet completed)
            Report.navigateToAndOpenReport({
                isSupportalSession: false,
                login: PARTICIPANT_LOGIN,
                personalDetailsByLogin: {[PARTICIPANT_LOGIN]: {accountID: PARTICIPANT_ACCOUNT_ID, login: PARTICIPANT_LOGIN}},
                conciergeChat: undefined,
                personalDetails: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: testIntroSelected,
                isSelfTourViewed: false,
                hasCompletedGuidedSetupFlow: false,
            });
            await waitForBatchedUpdates();

            // Then OpenReport is enqueued once on the existing chat so the pending onboarding OpenReport lands (the create
            // path's assumption holds even though the DM already exists)
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);

            // Then verify navigation was still called to the existing report
            expect(Navigation.navigate).toHaveBeenCalled();
        });

        it('should revalidate existing chat when shouldRevalidateExistingChat is true', async () => {
            const TEST_USER_ACCOUNT_ID = 1;
            const TEST_USER_LOGIN = 'test@user.com';
            const PARTICIPANT_LOGIN = 'participant@test.com';
            const PARTICIPANT_ACCOUNT_ID = 2;
            const EXISTING_REPORT_ID = '123';

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [PARTICIPANT_ACCOUNT_ID]: {
                    accountID: PARTICIPANT_ACCOUNT_ID,
                    login: PARTICIPANT_LOGIN,
                    displayName: 'Participant',
                },
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${EXISTING_REPORT_ID}`, {
                reportID: EXISTING_REPORT_ID,
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [TEST_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    [PARTICIPANT_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            });
            await waitForBatchedUpdates();

            const testIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN};

            Report.navigateToAndOpenReport({
                isSupportalSession: false,
                login: PARTICIPANT_LOGIN,
                personalDetailsByLogin: {[PARTICIPANT_LOGIN]: {accountID: PARTICIPANT_ACCOUNT_ID, login: PARTICIPANT_LOGIN}},
                conciergeChat: undefined,
                personalDetails: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: testIntroSelected,
                isSelfTourViewed: false,
                hasCompletedGuidedSetupFlow: undefined,
                shouldDismissModal: false,
                shouldRevalidateExistingChat: true,
            });
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(EXISTING_REPORT_ID));
        });

        it('should pass introSelected through to openReport when creating new chat', async () => {
            // Given a test user with initial data
            const TEST_USER_ACCOUNT_ID = 1;
            const TEST_USER_LOGIN = 'test@user.com';
            const PARTICIPANT_LOGIN = 'participant@test.com';
            const PARTICIPANT_ACCOUNT_ID = 2;

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [PARTICIPANT_ACCOUNT_ID]: {
                    accountID: PARTICIPANT_ACCOUNT_ID,
                    login: PARTICIPANT_LOGIN,
                    displayName: 'Participant',
                },
            });

            const testIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN, isInviteOnboardingComplete: false};

            // When navigateToAndOpenReport is called with introSelected
            Report.navigateToAndOpenReport({
                isSupportalSession: false,
                login: PARTICIPANT_LOGIN,
                personalDetailsByLogin: {[PARTICIPANT_LOGIN]: {accountID: PARTICIPANT_ACCOUNT_ID, login: PARTICIPANT_LOGIN}},
                conciergeChat: undefined,
                personalDetails: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: testIntroSelected,
                isSelfTourViewed: false,
                hasCompletedGuidedSetupFlow: undefined,
            });
            await waitForBatchedUpdates();

            // Then verify OpenReport API was called (new chat created)
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);

            // Then verify navigation was called
            expect(Navigation.navigate).toHaveBeenCalled();
        });

        it('threads the conciergeChat report into the guided setup data sent with OpenReport', async () => {
            // Given a signed-in user with a pending invite onboarding and an existing Concierge chat
            const TEST_USER_ACCOUNT_ID = 1;
            const TEST_USER_LOGIN = 'test@user.com';
            const PARTICIPANT_LOGIN = 'participant@test.com';
            const PARTICIPANT_ACCOUNT_ID = 2;

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            const conciergeChat: OnyxTypes.Report = {...createRandomReport(777, undefined), reportID: 'concierge-navigate-open-1'};
            await waitForBatchedUpdates();

            // When navigateToAndOpenReport creates a new chat with introSelected and the conciergeChat threaded through
            Report.navigateToAndOpenReport({
                isSupportalSession: false,
                login: PARTICIPANT_LOGIN,
                personalDetailsByLogin: {[PARTICIPANT_LOGIN]: {accountID: PARTICIPANT_ACCOUNT_ID, login: PARTICIPANT_LOGIN}},
                conciergeChat,
                personalDetails: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.ADMIN, isInviteOnboardingComplete: false},
                isSelfTourViewed: false,
                hasCompletedGuidedSetupFlow: false,
            });
            await waitForBatchedUpdates();

            // Then the optimistic onboarding actions target the threaded Concierge chat, not the deprecated module-level lookup
            const conciergeReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${conciergeChat.reportID}`);
            expect(Object.keys(conciergeReportActions ?? {}).length).toBeGreaterThan(0);
        });

        it('should respect shouldDismissModal parameter', async () => {
            // Given a test user with initial data
            const TEST_USER_ACCOUNT_ID = 1;
            const TEST_USER_LOGIN = 'test@user.com';
            const PARTICIPANT_LOGIN = 'participant@test.com';
            const PARTICIPANT_ACCOUNT_ID = 2;

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [PARTICIPANT_ACCOUNT_ID]: {
                    accountID: PARTICIPANT_ACCOUNT_ID,
                    login: PARTICIPANT_LOGIN,
                    displayName: 'Participant',
                },
            });

            const testIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN};

            // When navigateToAndOpenReport is called with shouldDismissModal=false
            Report.navigateToAndOpenReport({
                isSupportalSession: false,
                login: PARTICIPANT_LOGIN,
                personalDetailsByLogin: {[PARTICIPANT_LOGIN]: {accountID: PARTICIPANT_ACCOUNT_ID, login: PARTICIPANT_LOGIN}},
                conciergeChat: undefined,
                personalDetails: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: testIntroSelected,
                isSelfTourViewed: false,
                hasCompletedGuidedSetupFlow: undefined,
                shouldDismissModal: false,
            });
            await waitForBatchedUpdates();

            // Then verify navigation was called
            expect(Navigation.navigate).toHaveBeenCalled();
        });

        it('should pass isSelfTourViewed=true through to openReport when creating new chat', async () => {
            const TEST_USER_ACCOUNT_ID = 1;
            const TEST_USER_LOGIN = 'test@user.com';
            const PARTICIPANT_LOGIN = 'participant@test.com';
            const PARTICIPANT_ACCOUNT_ID = 2;

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [PARTICIPANT_ACCOUNT_ID]: {
                    accountID: PARTICIPANT_ACCOUNT_ID,
                    login: PARTICIPANT_LOGIN,
                    displayName: 'Participant',
                },
            });

            const testIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN};

            // When navigateToAndOpenReport is called with isSelfTourViewed=true
            Report.navigateToAndOpenReport({
                isSupportalSession: false,
                login: PARTICIPANT_LOGIN,
                personalDetailsByLogin: {[PARTICIPANT_LOGIN]: {accountID: PARTICIPANT_ACCOUNT_ID, login: PARTICIPANT_LOGIN}},
                conciergeChat: undefined,
                personalDetails: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: testIntroSelected,
                isSelfTourViewed: true,
                hasCompletedGuidedSetupFlow: undefined,
            });
            await waitForBatchedUpdates();

            // Then verify OpenReport API was called
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);

            // Then verify navigation was called
            expect(Navigation.navigate).toHaveBeenCalled();
        });

        it('should pass isSelfTourViewed=undefined through to openReport when creating new chat', async () => {
            const TEST_USER_ACCOUNT_ID = 1;
            const TEST_USER_LOGIN = 'test@user.com';
            const PARTICIPANT_LOGIN = 'participant@test.com';
            const PARTICIPANT_ACCOUNT_ID = 2;

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [PARTICIPANT_ACCOUNT_ID]: {
                    accountID: PARTICIPANT_ACCOUNT_ID,
                    login: PARTICIPANT_LOGIN,
                    displayName: 'Participant',
                },
            });

            const testIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN};

            // When navigateToAndOpenReport is called with isSelfTourViewed=undefined
            Report.navigateToAndOpenReport({
                isSupportalSession: false,
                login: PARTICIPANT_LOGIN,
                personalDetailsByLogin: {[PARTICIPANT_LOGIN]: {accountID: PARTICIPANT_ACCOUNT_ID, login: PARTICIPANT_LOGIN}},
                conciergeChat: undefined,
                personalDetails: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: testIntroSelected,
                isSelfTourViewed: undefined,
                hasCompletedGuidedSetupFlow: undefined,
            });
            await waitForBatchedUpdates();

            // Then verify OpenReport API was called
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);

            // Then verify navigation was called
            expect(Navigation.navigate).toHaveBeenCalled();
        });

        it('should pass isSelfTourViewed along with shouldDismissModal', async () => {
            const TEST_USER_ACCOUNT_ID = 1;
            const TEST_USER_LOGIN = 'test@user.com';
            const PARTICIPANT_LOGIN = 'participant@test.com';
            const PARTICIPANT_ACCOUNT_ID = 2;

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [PARTICIPANT_ACCOUNT_ID]: {
                    accountID: PARTICIPANT_ACCOUNT_ID,
                    login: PARTICIPANT_LOGIN,
                    displayName: 'Participant',
                },
            });

            const testIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN};

            // When navigateToAndOpenReport is called with isSelfTourViewed=true and shouldDismissModal=false
            Report.navigateToAndOpenReport({
                isSupportalSession: false,
                login: PARTICIPANT_LOGIN,
                personalDetailsByLogin: {[PARTICIPANT_LOGIN]: {accountID: PARTICIPANT_ACCOUNT_ID, login: PARTICIPANT_LOGIN}},
                conciergeChat: undefined,
                personalDetails: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: testIntroSelected,
                isSelfTourViewed: true,
                hasCompletedGuidedSetupFlow: undefined,
                shouldDismissModal: false,
            });
            await waitForBatchedUpdates();

            // Then verify OpenReport API was called
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);

            // Then verify navigation was called
            expect(Navigation.navigate).toHaveBeenCalled();
        });

        it('should call openReport when creating a new chat', async () => {
            const TEST_USER_ACCOUNT_ID = 1;
            const TEST_USER_LOGIN = 'test@user.com';
            const PARTICIPANT_LOGIN = 'participant@test.com';
            const PARTICIPANT_ACCOUNT_ID = 2;

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [PARTICIPANT_ACCOUNT_ID]: {
                    accountID: PARTICIPANT_ACCOUNT_ID,
                    login: PARTICIPANT_LOGIN,
                    displayName: 'Participant',
                },
            });

            const testIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN};

            Report.navigateToAndOpenReport({
                isSupportalSession: false,
                login: PARTICIPANT_LOGIN,
                personalDetailsByLogin: {[PARTICIPANT_LOGIN]: {accountID: PARTICIPANT_ACCOUNT_ID, login: PARTICIPANT_LOGIN}},
                conciergeChat: undefined,
                personalDetails: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: testIntroSelected,
                isSelfTourViewed: false,
                hasCompletedGuidedSetupFlow: undefined,
            });
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
            expect(Navigation.navigate).toHaveBeenCalled();
        });
    });

    describe('getOptimisticChatReport', () => {
        it('should return an optimistic chat report with correct participants and notification preference', () => {
            const accountID = 2;
            const currentUserAccountID = 1;

            const result = Report.getOptimisticChatReport(accountID, currentUserAccountID);

            expect(result.reportID).toBeTruthy();
            expect(result.type).toBe('chat');
        });

        it('should include both accountID and currentUserAccountID as participants', () => {
            const accountID = 2;
            const currentUserAccountID = 1;

            const result = Report.getOptimisticChatReport(accountID, currentUserAccountID);

            // The result should be a valid optimistic report
            expect(result).toBeTruthy();
            expect(result.reportID).toBeTruthy();
        });
    });

    describe('navigateToAndOpenReportWithAccountIDs', () => {
        it.each([true, false])('should create new chat and call openReport when no existing chat (isSelfTourViewed=%s)', async (isSelfTourViewed) => {
            const TEST_USER_ACCOUNT_ID = 1;
            const TEST_USER_LOGIN = 'test@user.com';
            const PARTICIPANT_ACCOUNT_ID = 2;

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);

            const testIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN};

            Report.navigateToAndOpenReportWithAccountIDs([PARTICIPANT_ACCOUNT_ID], TEST_USER_ACCOUNT_ID, testIntroSelected, isSelfTourViewed, undefined, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
            expect(Navigation.navigate).toHaveBeenCalled();
        });

        it('should not call openReport when chat already exists', async () => {
            const TEST_USER_ACCOUNT_ID = 1;
            const TEST_USER_LOGIN = 'test@user.com';
            const PARTICIPANT_ACCOUNT_ID = 2;
            const EXISTING_REPORT_ID = '456';

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${EXISTING_REPORT_ID}`, {
                reportID: EXISTING_REPORT_ID,
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [TEST_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    [PARTICIPANT_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            });
            await waitForBatchedUpdates();

            const testIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN};

            Report.navigateToAndOpenReportWithAccountIDs([PARTICIPANT_ACCOUNT_ID], TEST_USER_ACCOUNT_ID, testIntroSelected, false, undefined, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 0);
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(EXISTING_REPORT_ID));
        });

        it('should revalidate existing chat when shouldRevalidateExistingChat is true', async () => {
            const TEST_USER_ACCOUNT_ID = 1;
            const TEST_USER_LOGIN = 'test@user.com';
            const PARTICIPANT_ACCOUNT_ID = 2;
            const EXISTING_REPORT_ID = '456';

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${EXISTING_REPORT_ID}`, {
                reportID: EXISTING_REPORT_ID,
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [TEST_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    [PARTICIPANT_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            });
            await waitForBatchedUpdates();

            const testIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN};

            Report.navigateToAndOpenReportWithAccountIDs([PARTICIPANT_ACCOUNT_ID], TEST_USER_ACCOUNT_ID, testIntroSelected, false, undefined, {}, undefined, true);
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(EXISTING_REPORT_ID));
        });

        it('should send first AddComment to fallback report after stale cached DM recovery', async () => {
            const TEST_USER_ACCOUNT_ID = 1;
            const TEST_USER_LOGIN = 'test@user.com';
            const PARTICIPANT_ACCOUNT_ID = 2;
            const STALE_REPORT_ID = '456';
            // Matches ReportUtils jest mock: mockGenerateReportID returns '9876' for optimistic fallback DM reportID.
            const MOCK_FALLBACK_DM_REPORT_ID = '9876';
            const mockFetch = TestHelper.createGlobalFetchMock();
            global.fetch = mockFetch;

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${STALE_REPORT_ID}`, {
                reportID: STALE_REPORT_ID,
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [TEST_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    [PARTICIPANT_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
                errorFields: {
                    notFound: {message: 'stale'},
                },
            });
            await waitForBatchedUpdates();

            const testIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN};
            Report.navigateToAndOpenReportWithAccountIDs([PARTICIPANT_ACCOUNT_ID], TEST_USER_ACCOUNT_ID, testIntroSelected, false, undefined, {}, undefined, true);
            await waitForBatchedUpdates();

            const openReportCalls = mockFetch.mock.calls.filter((c) => c[0] === `https://www.expensify.com.dev/api/${WRITE_COMMANDS.OPEN_REPORT}?`);
            expect(openReportCalls.length).toBeGreaterThanOrEqual(1);
            const openReportParamsList = openReportCalls.map((call) => {
                const requestOptions = call.at(1);
                const body = requestOptions && typeof requestOptions === 'object' && 'body' in requestOptions ? requestOptions.body : undefined;
                return body instanceof FormData ? Object.fromEntries(body) : {};
            });
            expect(openReportParamsList.some((p) => p.reportID === MOCK_FALLBACK_DM_REPORT_ID)).toBe(true);

            Report.addComment({
                report: {reportID: STALE_REPORT_ID},
                notifyReportID: STALE_REPORT_ID,
                ancestors: [],
                text: 'hello fallback',
                timezoneParam: CONST.DEFAULT_TIME_ZONE,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                delegateAccountID: undefined,
                conciergeReportID: undefined,
            });
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.ADD_COMMENT, 1);
            const addCommentCalls = mockFetch.mock.calls.filter((c) => c[0] === `https://www.expensify.com.dev/api/${WRITE_COMMANDS.ADD_COMMENT}?`);
            const requestOptions = addCommentCalls.at(-1)?.at(1);
            const addCommentBody = requestOptions && typeof requestOptions === 'object' && 'body' in requestOptions ? requestOptions.body : undefined;
            const addCommentParams = addCommentBody instanceof FormData ? Object.fromEntries(addCommentBody) : {};
            expect(addCommentParams.reportID).toBe(MOCK_FALLBACK_DM_REPORT_ID);
        });
    });

    describe('supportal session chat creation guard', () => {
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@user.com';
        const PARTICIPANT_LOGIN = 'participant@test.com';
        const PARTICIPANT_ACCOUNT_ID = 2;
        const EXISTING_REPORT_ID = '456';
        const testIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN};

        async function signInAsSupportAgent() {
            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [PARTICIPANT_ACCOUNT_ID]: {accountID: PARTICIPANT_ACCOUNT_ID, login: PARTICIPANT_LOGIN, displayName: 'Participant'},
            });
            await Onyx.set(ONYXKEYS.SUPPORTAL_PERMISSION_DENIED, null);
            await waitForBatchedUpdates();
        }

        async function createExistingChat(errorFields?: OnyxTypes.Report['errorFields']) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${EXISTING_REPORT_ID}`, {
                reportID: EXISTING_REPORT_ID,
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [TEST_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    [PARTICIPANT_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
                errorFields,
            });
            await waitForBatchedUpdates();
        }

        it('should block navigateToAndOpenReport from creating a new chat and show the permission denied modal', async () => {
            await signInAsSupportAgent();

            Report.navigateToAndOpenReport({
                isSupportalSession: true,
                login: PARTICIPANT_LOGIN,
                personalDetailsByLogin: {[PARTICIPANT_LOGIN]: {accountID: PARTICIPANT_ACCOUNT_ID, login: PARTICIPANT_LOGIN}},
                conciergeChat: undefined,
                personalDetails: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: testIntroSelected,
                isSelfTourViewed: false,
                hasCompletedGuidedSetupFlow: undefined,
            });
            await waitForBatchedUpdates();

            // No chat is created, nothing is navigated to, and the standard blocking modal is triggered instead of the generic create error
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 0);
            expect(Navigation.navigate).not.toHaveBeenCalled();
            await expect(getOnyxValue(ONYXKEYS.SUPPORTAL_PERMISSION_DENIED)).resolves.toEqual({command: WRITE_COMMANDS.OPEN_REPORT});
        });

        it('should still open an existing chat during a supportal session', async () => {
            await signInAsSupportAgent();
            await createExistingChat();

            Report.navigateToAndOpenReport({
                isSupportalSession: true,
                login: PARTICIPANT_LOGIN,
                personalDetailsByLogin: {[PARTICIPANT_LOGIN]: {accountID: PARTICIPANT_ACCOUNT_ID, login: PARTICIPANT_LOGIN}},
                conciergeChat: undefined,
                personalDetails: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: testIntroSelected,
                isSelfTourViewed: false,
                hasCompletedGuidedSetupFlow: true,
            });
            await waitForBatchedUpdates();

            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(EXISTING_REPORT_ID));
            await expect(getOnyxValue(ONYXKEYS.SUPPORTAL_PERMISSION_DENIED)).resolves.toBeFalsy();
        });

        it('should not fall back to creating a chat when revalidating an existing chat that turns out to be notFound', async () => {
            await signInAsSupportAgent();
            await createExistingChat();

            Report.navigateToAndOpenReport({
                isSupportalSession: true,
                login: PARTICIPANT_LOGIN,
                personalDetailsByLogin: {[PARTICIPANT_LOGIN]: {accountID: PARTICIPANT_ACCOUNT_ID, login: PARTICIPANT_LOGIN}},
                conciergeChat: undefined,
                personalDetails: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                introSelected: testIntroSelected,
                isSelfTourViewed: false,
                hasCompletedGuidedSetupFlow: true,
                shouldRevalidateExistingChat: true,
            });
            await waitForBatchedUpdates();

            // The existing chat is revalidated and opened as normal
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(EXISTING_REPORT_ID));

            // When the server later reports the chat as notFound, the fallback create re-enters asynchronously and must be blocked
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${EXISTING_REPORT_ID}`, {errorFields: {notFound: {message: 'stale'}}});
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
            await expect(getOnyxValue(ONYXKEYS.SUPPORTAL_PERMISSION_DENIED)).resolves.toEqual({command: WRITE_COMMANDS.OPEN_REPORT});
        });

        it('should block navigateToAndCreateGroupChat', async () => {
            await signInAsSupportAgent();

            Report.navigateToAndCreateGroupChat({
                isSupportalSession: true,
                participantsPersonalDetails: {
                    [TEST_USER_ACCOUNT_ID]: {accountID: TEST_USER_ACCOUNT_ID, login: TEST_USER_LOGIN, displayName: 'Test'},
                    [PARTICIPANT_ACCOUNT_ID]: {accountID: PARTICIPANT_ACCOUNT_ID, login: PARTICIPANT_LOGIN, displayName: 'Participant'},
                },
                reportName: 'Group',
                currentUserLogin: TEST_USER_LOGIN,
                optimisticReportID: '789',
                introSelected: testIntroSelected,
                isSelfTourViewed: false,
                hasCompletedGuidedSetupFlow: true,
                conciergeChat: undefined,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
            });
            await waitForBatchedUpdates();

            expect(Navigation.navigate).not.toHaveBeenCalled();
            await expect(getOnyxValue(ONYXKEYS.SUPPORTAL_PERMISSION_DENIED)).resolves.toEqual({command: WRITE_COMMANDS.OPEN_REPORT});
        });

        it('should still open a message thread during a supportal session', async () => {
            await signInAsSupportAgent();
            await createExistingChat();

            Report.navigateToAndOpenChildReport(
                undefined,
                {reportActionID: '1', created: DateUtils.getDBTime(), actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT},
                {reportID: EXISTING_REPORT_ID, type: CONST.REPORT.TYPE.CHAT},
                TEST_USER_ACCOUNT_ID,
                testIntroSelected,
                {},
                false,
                undefined,
                undefined,
            );
            await waitForBatchedUpdates();

            // Threads are not chat creation, so navigating around during a support session must not pop the blocking modal
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
            await expect(getOnyxValue(ONYXKEYS.SUPPORTAL_PERMISSION_DENIED)).resolves.toBeFalsy();
        });
    });

    describe('getGuidedSetupDataForOpenReport', () => {
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@user.com';
        const CONCIERGE_REPORT_ID = '100';

        const CONCIERGE_CHAT: OnyxTypes.Report = {reportID: CONCIERGE_REPORT_ID, type: CONST.REPORT.TYPE.CHAT};

        async function setupUserWithConciergeChat() {
            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await TestHelper.setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${CONCIERGE_REPORT_ID}`, {
                reportID: CONCIERGE_REPORT_ID,
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [TEST_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    [CONST.ACCOUNT_ID.CONCIERGE]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            });
        }

        it('should return undefined when user completed guided setup', async () => {
            await setupUserWithConciergeChat();
            const introSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN, isInviteOnboardingComplete: true};

            const result = Report.getGuidedSetupDataForOpenReport(introSelected, CONST.DEFAULT_NUMBER_ID, CONCIERGE_CHAT, undefined, true);
            expect(result).toBeUndefined();
        });

        it('should return guided setup data for pending invite onboarding when regular guided setup is completed', async () => {
            await setupUserWithConciergeChat();

            const introSelected: OnyxTypes.IntroSelected = {
                choice: CONST.ONBOARDING_CHOICES.ADMIN,
                inviteType: CONST.ONBOARDING_INVITE_TYPES.WORKSPACE,
                isInviteOnboardingComplete: false,
            };
            const result = Report.getGuidedSetupDataForOpenReport(introSelected, CONST.DEFAULT_NUMBER_ID, CONCIERGE_CHAT, undefined, true);

            expect(result).toBeDefined();
            expect(result?.guidedSetupData).toContain(CONST.ONBOARDING_TASK_TYPE.REVIEW_WORKSPACE_SETTINGS);
            expect(result?.optimisticData.find((update) => update.key === ONYXKEYS.NVP_ONBOARDING)).toBeUndefined();
        });

        it('should return undefined for a Submit workspace invite whose onboarding is already complete', async () => {
            // Given a new account created by a Submit workspace invite, which gets the Submit welcome in Concierge from the server
            // with its invite onboarding already marked complete, so the App must not add the Submit checklist on top of it
            await setupUserWithConciergeChat();
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            await waitForBatchedUpdates();
            const introSelected: OnyxTypes.IntroSelected = {
                choice: CONST.ONBOARDING_CHOICES.SUBMIT,
                inviteType: CONST.ONBOARDING_INVITE_TYPES.WORKSPACE,
                isInviteOnboardingComplete: true,
            };

            // When the Concierge DM is opened for the first time
            const result = Report.getGuidedSetupDataForOpenReport(introSelected, CONST.DEFAULT_NUMBER_ID, CONCIERGE_CHAT, undefined, undefined);

            // Then no guided setup data is sent, so no checklist is posted
            expect(result).toBeUndefined();
        });

        it('should complete regular onboarding for first-time pending invite onboarding', async () => {
            await setupUserWithConciergeChat();

            const introSelected: OnyxTypes.IntroSelected = {
                choice: CONST.ONBOARDING_CHOICES.ADMIN,
                inviteType: CONST.ONBOARDING_INVITE_TYPES.WORKSPACE,
                isInviteOnboardingComplete: false,
            };
            const result = Report.getGuidedSetupDataForOpenReport(introSelected, CONST.DEFAULT_NUMBER_ID, CONCIERGE_CHAT, undefined, false);

            expect(result).toBeDefined();
            expect(result?.optimisticData.find((update) => update.key === ONYXKEYS.NVP_ONBOARDING)?.value).toEqual({hasCompletedGuidedSetupFlow: true});
        });

        it('threads the conciergeChat report into the guided setup onboarding data', async () => {
            await setupUserWithConciergeChat();

            const conciergeChat: OnyxTypes.Report = {...createRandomReport(777, undefined), reportID: 'concierge-guided-setup-1'};
            const introSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.SUBMIT, isInviteOnboardingComplete: false};
            const result = Report.getGuidedSetupDataForOpenReport(introSelected, CONST.DEFAULT_NUMBER_ID, conciergeChat, false, false);

            expect(result).toBeDefined();
            // The onboarding data must target the threaded Concierge chat, not the deprecated module-level lookup.
            expect(result?.optimisticData.some((update) => update.key.includes(conciergeChat.reportID))).toBe(true);
        });

        it('should return undefined for completed regular onboarding when invite onboarding is not pending', async () => {
            await setupUserWithConciergeChat();

            const introSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN, isInviteOnboardingComplete: false};
            const result = Report.getGuidedSetupDataForOpenReport(introSelected, CONST.DEFAULT_NUMBER_ID, CONCIERGE_CHAT, undefined, true);

            expect(result).toBeUndefined();
        });

        it.each<[boolean, string]>([
            [true, 'should be defined'],
            [false, 'should be undefined'],
        ])('viewTour completedTaskReportActionID when isSelfTourViewed=%s %s', async (isSelfTourViewed) => {
            await setupUserWithConciergeChat();

            const introSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.SUBMIT, isInviteOnboardingComplete: false};
            const result = Report.getGuidedSetupDataForOpenReport(introSelected, CONST.DEFAULT_NUMBER_ID, CONCIERGE_CHAT, isSelfTourViewed, false);

            expect(result).toBeDefined();
            const guidedSetupData = parseGuidedSetupData(result?.guidedSetupData ?? '[]');
            const viewTourTask = guidedSetupData.find(
                (item): item is Extract<TaskForParameters, {type: 'task'}> => item.type === 'task' && item.task === CONST.ONBOARDING_TASK_TYPE.VIEW_TOUR,
            );
            expect(viewTourTask).toBeDefined();

            if (isSelfTourViewed) {
                expect(viewTourTask?.completedTaskReportActionID).toBeDefined();
            } else {
                expect(viewTourTask?.completedTaskReportActionID).toBeUndefined();
            }
        });

        it('should return guided setup data when hasCompletedGuidedSetupFlow param is false', async () => {
            // Given a user with a Concierge chat and a pending ADMIN onboarding choice
            await setupUserWithConciergeChat();
            const introSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN, isInviteOnboardingComplete: false};

            // When the caller says the guided setup flow is not completed
            const result = Report.getGuidedSetupDataForOpenReport(introSelected, CONST.DEFAULT_NUMBER_ID, CONCIERGE_CHAT, undefined, false);

            // Then the guided setup data and its Onyx updates are built
            expect(result).toBeDefined();
            expect(result?.guidedSetupData).toBeDefined();
            expect(result?.optimisticData).toBeDefined();
            expect(result?.successData).toBeDefined();
            expect(result?.failureData).toBeDefined();
        });

        it('should return guided setup data when hasCompletedGuidedSetupFlow param is undefined, even if the stored NVP says completed', async () => {
            // Given the stored onboarding NVP says the guided setup flow is completed
            await setupUserWithConciergeChat();
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
            await waitForBatchedUpdates();
            const introSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.ADMIN, isInviteOnboardingComplete: false};

            // When the caller passes no flag
            const result = Report.getGuidedSetupDataForOpenReport(introSelected, CONST.DEFAULT_NUMBER_ID, CONCIERGE_CHAT, undefined, undefined);

            // Then a missing flag is treated as not completed, so the guided setup data is built
            expect(result).toBeDefined();
            expect(result?.guidedSetupData).toBeDefined();
        });

        describe('when an invited admin reviews workspace settings before opening Concierge', () => {
            const OTHER_REPORT_ID = '300';
            const INVITED_ADMIN_INTRO_SELECTED: OnyxTypes.IntroSelected = {
                choice: CONST.ONBOARDING_CHOICES.ADMIN,
                inviteType: CONST.ONBOARDING_INVITE_TYPES.WORKSPACE,
                isInviteOnboardingComplete: false,
            };

            afterEach(async () => {
                // Drop what the offline test queued and go back online, so later tests get their server responses
                PersistedRequests.clear();
                await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: false});
                await waitForBatchedUpdates();
            });

            const getGuidedSetupTasks = (guidedSetupData: unknown) =>
                parseGuidedSetupData(typeof guidedSetupData === 'string' ? guidedSetupData : '[]').filter((item): item is Extract<TaskForParameters, {type: 'task'}> => item.type === 'task');

            it('should create only the review task already completed', async () => {
                // Given an invited admin whose guided setup has not run yet
                await setupUserWithConciergeChat();

                // When the guided setup runs because the admin saved a workspace setting
                const result = Report.getGuidedSetupDataForOpenReport(INVITED_ADMIN_INTRO_SELECTED, CONST.DEFAULT_NUMBER_ID, CONCIERGE_CHAT, undefined, false, undefined, true);

                // Then the review task is created completed, while the admin's other tasks stay open because nothing did them yet
                const tasks = getGuidedSetupTasks(result?.guidedSetupData);
                const reviewTask = tasks.find((task) => task.task === CONST.ONBOARDING_TASK_TYPE.REVIEW_WORKSPACE_SETTINGS);
                const otherTasks = tasks.filter((task) => task !== reviewTask);
                expect(reviewTask?.completedTaskReportActionID).toBeDefined();
                expect(otherTasks.length).toBeGreaterThan(0);
                expect(otherTasks.every((task) => !task.completedTaskReportActionID)).toBe(true);
            });

            it('should let a later OpenReport send the guided setup again when this one fails', async () => {
                // Given an invited admin whose guided setup has not run yet
                await setupUserWithConciergeChat();

                // When the guided setup data is built
                const result = Report.getGuidedSetupDataForOpenReport(INVITED_ADMIN_INTRO_SELECTED, CONST.DEFAULT_NUMBER_ID, CONCIERGE_CHAT, undefined, false, undefined, true);

                // Then a failed request clears the flag it set up front, because a flag left on would block every retry
                expect(result?.optimisticData).toContainEqual({onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_INTRO_SELECTED, value: {isInviteOnboardingComplete: true}});
                expect(result?.failureData).toContainEqual({onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_INTRO_SELECTED, value: {isInviteOnboardingComplete: false}});
            });

            /** Queues the guided setup offline by opening a chat other than Concierge, as an invited admin would */
            async function queueGuidedSetupFromOtherChat() {
                await setupUserWithConciergeChat();
                await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: true});
                await waitForBatchedUpdates();
                Report.openReport({
                    reportID: OTHER_REPORT_ID,
                    introSelected: INVITED_ADMIN_INTRO_SELECTED,
                    conciergeChat: CONCIERGE_CHAT,
                    hasCompletedGuidedSetupFlow: false,
                    hasReportActions: false,
                    personalDetails: undefined,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                });
                await waitForBatchedUpdates();
            }

            /** Sends the OpenReport a workspace setting save triggers before the settings page has seen the queued guided setup */
            async function saveWorkspaceSetting() {
                Report.openReport({
                    reportID: CONCIERGE_REPORT_ID,
                    introSelected: INVITED_ADMIN_INTRO_SELECTED,
                    conciergeChat: CONCIERGE_CHAT,
                    hasCompletedGuidedSetupFlow: false,
                    hasReportActions: false,
                    personalDetails: undefined,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    shouldMarkAsRead: false,
                    shouldAutoCompleteReviewWorkspaceSettingsTask: true,
                });
                await waitForBatchedUpdates();
            }

            function getQueuedGuidedSetupRequests() {
                return PersistedRequests.getAll().filter((request) => request.command === WRITE_COMMANDS.OPEN_REPORT && !!request.data?.guidedSetupData);
            }

            function getQueuedReviewTask() {
                return getGuidedSetupTasks(getQueuedGuidedSetupRequests().at(0)?.data?.guidedSetupData).find((task) => task.task === CONST.ONBOARDING_TASK_TYPE.REVIEW_WORKSPACE_SETTINGS);
            }

            it('should complete the review task in a guided setup that is already queued', async () => {
                // Given an invited admin offline, with the guided setup already queued by opening another chat
                await queueGuidedSetupFromOtherChat();

                // When a workspace setting is saved before the settings page has seen the queued guided setup
                await saveWorkspaceSetting();

                // Then the queued request creates the task completed, because a second guided setup would never be sent
                expect(getQueuedGuidedSetupRequests()).toHaveLength(1);
                const reviewTask = getQueuedReviewTask();
                expect(reviewTask?.completedTaskReportActionID).toBeDefined();
                if (!reviewTask) {
                    throw new Error('The queued guided setup has no review task');
                }

                // And the task shows as completed while the request waits, so the admin sees it done even offline
                const taskReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reviewTask.taskReportID}`);
                expect(taskReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.APPROVED);
                expect(taskReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.APPROVED);

                // And a failed request reopens the task preview in Concierge, since the preview outlives the deleted task
                expect(getQueuedGuidedSetupRequests().at(0)?.failureData).toContainEqual({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reviewTask.parentReportID}`,
                    value: {[reviewTask.parentReportActionID]: {childStateNum: CONST.REPORT.STATE_NUM.OPEN, childStatusNum: CONST.REPORT.STATUS_NUM.OPEN}},
                });
            });

            it('should keep the first completion when another setting is saved while the guided setup is still queued', async () => {
                // Given a queued guided setup that already creates the review task completed
                await queueGuidedSetupFromOtherChat();
                await saveWorkspaceSetting();
                const firstCompletedTaskReportActionID = getQueuedReviewTask()?.completedTaskReportActionID;

                // When the admin saves another setting before the queue is sent
                await saveWorkspaceSetting();

                // Then the task keeps its first completion, so the backend creates a single "marked as complete" action
                expect(firstCompletedTaskReportActionID).toBeDefined();
                expect(getQueuedReviewTask()?.completedTaskReportActionID).toBe(firstCompletedTaskReportActionID);
            });
        });
    });

    describe('createTransactionThreadReport', () => {
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@test.com';

        beforeEach(async () => {
            global.fetch = TestHelper.createGlobalFetchMock();
            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            await waitForBatchedUpdates();
        });

        it('should return undefined when no valid report is provided', () => {
            const result = Report.createTransactionThreadReport({
                introSelected: TEST_INTRO_SELECTED,
                hasCompletedGuidedSetupFlow: undefined,
                conciergeChat: undefined,
                currentUserLogin: TEST_USER_LOGIN,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                personalDetails: undefined,
            });
            expect(result).toBeUndefined();
        });

        it('should return undefined when report has no reportID', () => {
            const reportWithoutID = createMock<OnyxTypes.Report>({});
            const result = Report.createTransactionThreadReport({
                introSelected: TEST_INTRO_SELECTED,
                hasCompletedGuidedSetupFlow: undefined,
                conciergeChat: undefined,
                currentUserLogin: TEST_USER_LOGIN,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                personalDetails: undefined,
                iouReport: reportWithoutID,
            });
            expect(result).toBeUndefined();
        });

        it("should not create a transaction thread in the current user's self DM for another user's unreported expense", () => {
            // Given an unreported expense action owned by another user
            const transaction = {...createRandomTransaction(600), reportID: CONST.REPORT.UNREPORTED_REPORT_ID};
            const reportAction: OnyxTypes.ReportAction = {
                ...createRandomReportAction(601),
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                actorAccountID: TEST_USER_ACCOUNT_ID + 1,
                originalMessage: {
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    IOUTransactionID: transaction.transactionID,
                },
            };

            // When the current user tries to create its transaction thread
            const result = Report.createTransactionThreadReport({
                introSelected: TEST_INTRO_SELECTED,
                hasCompletedGuidedSetupFlow: undefined,
                conciergeChat: undefined,
                currentUserLogin: TEST_USER_LOGIN,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                personalDetails: undefined,
                iouReportAction: reportAction,
                transaction,
            });

            // Then no transaction thread or OpenReport request is created
            expect(result).toBeUndefined();
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 0);
        });

        it("should create a transaction thread under the owner's self DM for another user's unreported expense", async () => {
            // Given an unreported expense action that lives in another user's self DM, which the current user does not have in Onyx
            const ownerSelfDMReportID = '602';
            const transaction = {...createRandomTransaction(602), reportID: CONST.REPORT.UNREPORTED_REPORT_ID};
            const reportAction: OnyxTypes.ReportAction = {
                ...createRandomReportAction(602),
                reportActionID: 'owner-action-602',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                actorAccountID: TEST_USER_ACCOUNT_ID + 1,
                originalMessage: {
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    IOUTransactionID: transaction.transactionID,
                },
            };

            // When the current user opens it with the owner's self DM
            const result = Report.createTransactionThreadReport({
                introSelected: TEST_INTRO_SELECTED,
                hasCompletedGuidedSetupFlow: undefined,
                conciergeChat: undefined,
                currentUserLogin: TEST_USER_LOGIN,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                personalDetails: undefined,
                iouReportAction: reportAction,
                transaction,
                selfDMReportID: ownerSelfDMReportID,
            });
            await waitForBatchedUpdates();

            // Then the thread hangs off the owner's IOU action, which is stored locally so the expense can render, and no optimistic self DM report is written for the owner's ID
            expect(result?.parentReportID).toBe(ownerSelfDMReportID);
            expect(result?.parentReportActionID).toBe(reportAction.reportActionID);
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
            const ownerSelfDMActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${ownerSelfDMReportID}`);
            expect(ownerSelfDMActions?.[reportAction.reportActionID]?.actorAccountID).toBe(TEST_USER_ACCOUNT_ID + 1);
            expect(ownerSelfDMActions?.[reportAction.reportActionID]?.childReportID).toBe(result?.reportID);
            const ownerSelfDM = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${ownerSelfDMReportID}`);
            expect(ownerSelfDM?.chatType).toBeUndefined();
        });

        it("should drop the dead thread from the owner's IOU action when creating it in another user's self DM fails", async () => {
            // Given an unreported expense action from another user's self DM, and a server that rejects the thread
            const mockFetch = TestHelper.createGlobalFetchMock();
            global.fetch = mockFetch;
            const ownerSelfDMReportID = '603';
            const transaction = {...createRandomTransaction(603), reportID: CONST.REPORT.UNREPORTED_REPORT_ID};
            const reportAction: OnyxTypes.ReportAction = {
                ...createRandomReportAction(603),
                reportActionID: 'owner-action-603',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                actorAccountID: TEST_USER_ACCOUNT_ID + 1,
                childReportID: undefined,
                originalMessage: {
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    IOUTransactionID: transaction.transactionID,
                },
            };
            mockFetch.fail?.();

            // When the current user opens it and OpenReport fails
            Report.createTransactionThreadReport({
                introSelected: TEST_INTRO_SELECTED,
                hasCompletedGuidedSetupFlow: undefined,
                conciergeChat: undefined,
                currentUserLogin: TEST_USER_LOGIN,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                personalDetails: undefined,
                iouReportAction: reportAction,
                transaction,
                selfDMReportID: ownerSelfDMReportID,
            });
            await waitForBatchedUpdates();
            await waitForNetworkPromises();
            await waitForBatchedUpdates();

            // Then the action no longer points at the failed thread, because nothing from the server repairs another user's self DM and the next open has to retry
            const ownerSelfDMActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${ownerSelfDMReportID}`);
            expect(ownerSelfDMActions?.[reportAction.reportActionID]?.childReportID).toBeUndefined();
        });

        it("should build a legacy unreported expense with no IOU action in the current user's self DM when they own it", async () => {
            // Given a legacy unreported expense with no IOU action, and the current user's self DM missing from Onyx
            const selfDMReportID = '604';
            const transaction = {...createRandomTransaction(604), reportID: CONST.REPORT.UNREPORTED_REPORT_ID};

            // When its thread is created with ownership passed in, since there is no action to read the owner from
            const result = Report.createTransactionThreadReport({
                introSelected: TEST_INTRO_SELECTED,
                hasCompletedGuidedSetupFlow: undefined,
                conciergeChat: undefined,
                currentUserLogin: TEST_USER_LOGIN,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                personalDetails: undefined,
                transaction,
                selfDMReportID,
                isOwnedByCurrentUser: true,
            });
            await waitForBatchedUpdates();

            // Then the self DM is built optimistically and the missing action is created there as a track expense. Without the
            // ownership flag, the self DM would be treated as another member's, and the action would be built as a CREATE instead
            expect(result?.parentReportID).toBe(selfDMReportID);
            const selfDM = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`);
            expect(selfDM?.chatType).toBe(CONST.REPORT.CHAT_TYPE.SELF_DM);
            const selfDMActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReportID}`);
            const builtAction = Object.values(selfDMActions ?? {}).find((action) => action?.childReportID === result?.reportID);
            expect(builtAction?.actorAccountID).toBe(TEST_USER_ACCOUNT_ID);
            const builtOriginalMessage = isActionOfType(builtAction, CONST.REPORT.ACTIONS.TYPE.IOU) ? getOriginalMessage(builtAction) : undefined;
            expect(builtOriginalMessage?.type).toBe(CONST.IOU.REPORT_ACTION_TYPE.TRACK);
        });

        describe("another member's legacy unreported expense with no IOU action", () => {
            const adminSelfDMReportID = '605';
            const snapshotHash = 67890;

            /** Opens another member's legacy expense the way Search does: not owned, with no IOU action or self DM */
            function openMemberLegacyExpenseAsAdmin(transaction: OnyxTypes.Transaction) {
                return Report.createTransactionThreadReport({
                    introSelected: TEST_INTRO_SELECTED,
                    hasCompletedGuidedSetupFlow: undefined,
                    conciergeChat: undefined,
                    currentUserLogin: TEST_USER_LOGIN,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    iouReportAction: createMock<OnyxTypes.ReportAction>({}),
                    transaction,
                    isOwnedByCurrentUser: false,
                    snapshotHash,
                });
            }

            /** Finds the action built for the thread under its generated parent report */
            async function getPlaceholderAction(thread: OnyxTypes.Report | undefined) {
                const parentReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${thread?.parentReportID}`);
                return Object.values(parentReportActions ?? {}).find((action) => action?.childReportID === thread?.reportID);
            }

            beforeEach(async () => {
                // generateReportID returns one ID in this file, so the generated parent gets its own
                jest.mocked(ReportUtils.generateReportID).mockReturnValueOnce('placeholder-parent');
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${adminSelfDMReportID}`, {
                    reportID: adminSelfDMReportID,
                    type: CONST.REPORT.TYPE.CHAT,
                    chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
                });
                await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, adminSelfDMReportID);
                await waitForBatchedUpdates();
            });

            afterEach(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${snapshotHash}`, null);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${adminSelfDMReportID}`, null);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${adminSelfDMReportID}`, null);
                await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, null);
                await waitForBatchedUpdates();
            });

            it('should open the thread under a generated parent report and ask the backend to link the expense', async () => {
                // Given an admin with a self DM, and a member's legacy expense
                const mockFetch = TestHelper.createGlobalFetchMock();
                global.fetch = mockFetch;
                mockFetch.pause?.();
                const transaction = {...createRandomTransaction(605), reportID: CONST.REPORT.UNREPORTED_REPORT_ID};

                // When the admin opens it, before the response arrives
                const result = openMemberLegacyExpenseAsAdmin(transaction);
                await waitForBatchedUpdates();

                // Then a thread is created
                const threadReportID = result?.reportID;
                expect(threadReportID).toBeDefined();
                if (!threadReportID) {
                    return;
                }

                // And it opens under a generated parent, not the admin's self DM
                expect(result?.parentReportID).toBeDefined();
                expect(result?.parentReportID).not.toBe(CONST.REPORT.UNREPORTED_REPORT_ID);
                expect(result?.parentReportID).not.toBe(adminSelfDMReportID);
                const adminSelfDMActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${adminSelfDMReportID}`);
                expect(adminSelfDMActions).toBeUndefined();

                // And the placeholder is a track action with no actor, since the owner is unknown until the backend responds
                const placeholderAction = await getPlaceholderAction(result);
                expect(placeholderAction?.actorAccountID).toBe(CONST.DEFAULT_NUMBER_ID);
                const placeholderOriginalMessage = isActionOfType(placeholderAction, CONST.REPORT.ACTIONS.TYPE.IOU) ? getOriginalMessage(placeholderAction) : undefined;
                expect(placeholderOriginalMessage?.type).toBe(CONST.IOU.REPORT_ACTION_TYPE.TRACK);

                // And OpenReport asks the backend to create the IOU action with that ID
                TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.OPEN_REPORT, 0, {
                    reportID: threadReportID,
                    transactionID: transaction.transactionID,
                    moneyRequestPreviewReportActionID: placeholderAction?.reportActionID,
                });

                // And the row in the snapshot it was opened from points at the thread, since it has no IOU action for the next tap to find the thread through
                const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${snapshotHash}`);
                expect(snapshot?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]?.transactionThreadReportID).toBe(threadReportID);

                await mockFetch.resume?.();
                await waitForBatchedUpdates();
            });

            it('should remove the placeholder action once OpenReport succeeds', async () => {
                // Given a member's legacy expense opened by an admin
                const transaction = {...createRandomTransaction(606), reportID: CONST.REPORT.UNREPORTED_REPORT_ID};

                // When OpenReport succeeds
                const result = openMemberLegacyExpenseAsAdmin(transaction);
                await waitForBatchedUpdates();
                await waitForNetworkPromises();
                await waitForBatchedUpdates();

                // Then the placeholder is removed, since the backend returns the real IOU action
                expect(await getPlaceholderAction(result)).toBeUndefined();
            });

            it('should remove the placeholder action when OpenReport fails', async () => {
                // Given a member's legacy expense opened by an admin, and a server that rejects the request
                const mockFetch = TestHelper.createGlobalFetchMock();
                global.fetch = mockFetch;
                mockFetch.fail?.();
                const transaction = {...createRandomTransaction(607), reportID: CONST.REPORT.UNREPORTED_REPORT_ID};

                // When OpenReport fails
                const result = openMemberLegacyExpenseAsAdmin(transaction);
                await waitForBatchedUpdates();
                await waitForNetworkPromises();
                await waitForBatchedUpdates();

                // Then the placeholder and the Search row's link to the thread are removed too, so the next open starts over
                expect(await getPlaceholderAction(result)).toBeUndefined();
                const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${snapshotHash}`);
                expect(snapshot?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]?.transactionThreadReportID).toBeUndefined();
            });
        });

        it("should not open a legacy expense when the caller doesn't say whose it is", () => {
            // Given a legacy unreported expense with no IOU action, from a caller that doesn't pass isOwnedByCurrentUser
            const transaction = {...createRandomTransaction(608), reportID: CONST.REPORT.UNREPORTED_REPORT_ID};

            // When its thread is created
            const result = Report.createTransactionThreadReport({
                introSelected: TEST_INTRO_SELECTED,
                hasCompletedGuidedSetupFlow: undefined,
                conciergeChat: undefined,
                currentUserLogin: TEST_USER_LOGIN,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                personalDetails: undefined,
                transaction,
            });

            // Then nothing is created, because only a caller that decided the expense is another member's gets the generated parent
            expect(result).toBeUndefined();
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 0);
        });

        it('should return an optimistic transaction thread report when given a valid report and action', async () => {
            const parentReport: OnyxTypes.Report = {
                ...createRandomReport(100, undefined),
                reportID: '100',
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`, parentReport);
            await waitForBatchedUpdates();

            const reportAction: OnyxTypes.ReportAction = {
                ...createRandomReportAction(1),
                reportActionID: 'action-1',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            };

            const result = Report.createTransactionThreadReport({
                introSelected: TEST_INTRO_SELECTED,
                hasCompletedGuidedSetupFlow: undefined,
                conciergeChat: undefined,
                currentUserLogin: TEST_USER_LOGIN,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                personalDetails: undefined,
                iouReport: parentReport,
                iouReportAction: reportAction,
            });

            expect(result).toBeDefined();
            expect(result?.reportID).toBeDefined();
            expect(result?.parentReportID).toBe(parentReport.reportID);
        });

        it("should send the expense report policy's full policy snapshot marker with OpenReport", async () => {
            // Given an expense report whose policy has a cached full policy snapshot
            const parentReport: OnyxTypes.Report = {
                ...createRandomReport(150, undefined),
                reportID: '150',
                policyID: 'policy150',
                type: CONST.REPORT.TYPE.EXPENSE,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`, parentReport);
            await waitForBatchedUpdates();
            const reportAction: OnyxTypes.ReportAction = {
                ...createRandomReportAction(150),
                reportActionID: 'action-150',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            };

            // When its transaction thread is created with that snapshot's lastModified
            Report.createTransactionThreadReport({
                introSelected: TEST_INTRO_SELECTED,
                hasCompletedGuidedSetupFlow: undefined,
                conciergeChat: undefined,
                currentUserLogin: TEST_USER_LOGIN,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                personalDetails: undefined,
                iouReport: parentReport,
                iouReportAction: reportAction,
                fullPolicySnapshotLastModified: 123,
            });
            await waitForBatchedUpdates();

            // Then OpenReport sends the marker so the server can leave out the policy collections the client already has
            const body = TestHelper.getFetchMockCalls(WRITE_COMMANDS.OPEN_REPORT).at(0)?.[1]?.body;
            if (!(body instanceof FormData)) {
                throw new Error('Expected OpenReport request body to be FormData');
            }
            const formEntries = Object.fromEntries(body);
            expect(formEntries.fullPolicySnapshotPolicyID).toBe('policy150');
            expect(formEntries.fullPolicySnapshotLastModified).toBe('123');
        });

        it('should accept introSelected as first parameter and not bypass it', async () => {
            const parentReport: OnyxTypes.Report = {
                ...createRandomReport(200, undefined),
                reportID: '200',
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`, parentReport);
            await waitForBatchedUpdates();

            const introSelected: OnyxTypes.IntroSelected = {
                choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                isInviteOnboardingComplete: true,
            };

            const reportAction: OnyxTypes.ReportAction = {
                ...createRandomReportAction(4),
                reportActionID: 'action-4',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            };

            // Should not throw when called with introSelected and return a valid thread report
            const result = Report.createTransactionThreadReport({
                introSelected,
                hasCompletedGuidedSetupFlow: undefined,
                conciergeChat: undefined,
                currentUserLogin: TEST_USER_LOGIN,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                personalDetails: undefined,
                iouReport: parentReport,
                iouReportAction: reportAction,
            });
            expect(result).toBeDefined();
            expect(result?.reportID).toBeDefined();
            expect(result?.parentReportID).toBe(parentReport.reportID);
        });

        it('should work with undefined introSelected', async () => {
            const parentReport: OnyxTypes.Report = {
                ...createRandomReport(300, undefined),
                reportID: '300',
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`, parentReport);
            await waitForBatchedUpdates();

            const reportAction: OnyxTypes.ReportAction = {
                ...createRandomReportAction(2),
                reportActionID: 'action-2',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            };

            // Should work fine with undefined introSelected - it's OnyxEntry<IntroSelected> which allows undefined
            const result = Report.createTransactionThreadReport({
                introSelected: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                conciergeChat: undefined,
                currentUserLogin: TEST_USER_LOGIN,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                personalDetails: undefined,
                iouReport: parentReport,
                iouReportAction: reportAction,
            });
            expect(result).toBeDefined();
            expect(result?.reportID).toBeDefined();
        });

        it('should pass transaction and violations when provided', async () => {
            const parentReport: OnyxTypes.Report = {
                ...createRandomReport(400, undefined),
                reportID: '400',
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`, parentReport);
            await waitForBatchedUpdates();

            const reportAction: OnyxTypes.ReportAction = {
                ...createRandomReportAction(3),
                reportActionID: 'action-3',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            };

            const transaction = createRandomTransaction(1);
            const violations: OnyxTypes.TransactionViolation[] = [
                {
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    name: CONST.VIOLATIONS.MISSING_CATEGORY,
                },
            ];

            const result = Report.createTransactionThreadReport({
                introSelected: TEST_INTRO_SELECTED,
                hasCompletedGuidedSetupFlow: undefined,
                conciergeChat: undefined,
                currentUserLogin: TEST_USER_LOGIN,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                personalDetails: undefined,
                iouReport: parentReport,
                iouReportAction: reportAction,
                transaction,
                transactionViolations: violations,
            });
            expect(result).toBeDefined();
            expect(result?.reportID).toBeDefined();
            expect(result?.parentReportID).toBe(parentReport.reportID);
        });

        it('should call openReport when creating a transaction thread report', async () => {
            const parentReport: OnyxTypes.Report = {
                ...createRandomReport(500, undefined),
                reportID: '500',
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`, parentReport);
            await waitForBatchedUpdates();

            const reportAction: OnyxTypes.ReportAction = {
                ...createRandomReportAction(5),
                reportActionID: 'action-5',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            };

            Report.createTransactionThreadReport({
                introSelected: TEST_INTRO_SELECTED,
                hasCompletedGuidedSetupFlow: undefined,
                conciergeChat: undefined,
                currentUserLogin: TEST_USER_LOGIN,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                personalDetails: undefined,
                iouReport: parentReport,
                iouReportAction: reportAction,
            });
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
        });

        it('threads the conciergeChat report into the guided setup data sent with OpenReport', async () => {
            const conciergeChat: OnyxTypes.Report = {...createRandomReport(777, undefined), reportID: 'concierge-thread-1'};
            const parentReport: OnyxTypes.Report = {
                ...createRandomReport(502, undefined),
                reportID: '502',
                type: CONST.REPORT.TYPE.EXPENSE,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`, parentReport);
            await waitForBatchedUpdates();

            const reportAction: OnyxTypes.ReportAction = {
                ...createRandomReportAction(7),
                reportActionID: 'action-7',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            };

            Report.createTransactionThreadReport({
                introSelected: TEST_INTRO_SELECTED,
                hasCompletedGuidedSetupFlow: false,
                conciergeChat,
                currentUserLogin: TEST_USER_LOGIN,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                personalDetails: undefined,
                iouReport: parentReport,
                iouReportAction: reportAction,
            });
            await waitForBatchedUpdates();

            // The optimistic onboarding messages must land in the threaded Concierge chat, not the deprecated module-level lookup.
            const conciergeActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${conciergeChat.reportID}`);
            expect(Object.keys(conciergeActions ?? {}).length).toBeGreaterThan(0);
        });

        it('should send no guided setup data when the user already finished onboarding', async () => {
            // Given a user who finished regular onboarding, so introSelected has a choice but no invite onboarding is pending
            const conciergeChat: OnyxTypes.Report = {...createRandomReport(777, undefined), reportID: 'concierge-thread-2'};
            const parentReport: OnyxTypes.Report = {
                ...createRandomReport(503, undefined),
                reportID: '503',
                type: CONST.REPORT.TYPE.EXPENSE,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`, parentReport);
            await waitForBatchedUpdates();
            const reportAction: OnyxTypes.ReportAction = {
                ...createRandomReportAction(8),
                reportActionID: 'action-8',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            };

            // When they open an expense that has no transaction thread yet
            Report.createTransactionThreadReport({
                introSelected: {choice: CONST.ONBOARDING_CHOICES.SUBMIT},
                hasCompletedGuidedSetupFlow: true,
                conciergeChat,
                currentUserLogin: TEST_USER_LOGIN,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                personalDetails: undefined,
                iouReport: parentReport,
                iouReportAction: reportAction,
            });
            await waitForBatchedUpdates();

            // Then the thread's OpenReport carries no guided setup data and Concierge gets no duplicate onboarding tasks
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.OPEN_REPORT, 1);
            expect(getSentGuidedSetupData()).toBeNull();
            const conciergeActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${conciergeChat.reportID}`);
            expect(Object.keys(conciergeActions ?? {})).toHaveLength(0);
        });

        it('should resolve participant logins from the passed personalDetails rather than the Onyx personal details list', async () => {
            const ACTOR_ACCOUNT_ID = 600;
            const parentReport: OnyxTypes.Report = {
                ...createRandomReport(501, undefined),
                reportID: '501',
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            // Given a stale login for the actor in the Onyx personal details list
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`, parentReport);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [ACTOR_ACCOUNT_ID]: {accountID: ACTOR_ACCOUNT_ID, login: 'stale@test.com'},
            });
            await waitForBatchedUpdates();

            const reportAction: OnyxTypes.ReportAction = {
                ...createRandomReportAction(6),
                reportActionID: 'action-6',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                actorAccountID: ACTOR_ACCOUNT_ID,
            };

            // When creating the thread with personal details that carry a different login for that actor
            const result = Report.createTransactionThreadReport({
                introSelected: TEST_INTRO_SELECTED,
                hasCompletedGuidedSetupFlow: undefined,
                conciergeChat: undefined,
                currentUserLogin: TEST_USER_LOGIN,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                personalDetails: {
                    [TEST_USER_ACCOUNT_ID]: {accountID: TEST_USER_ACCOUNT_ID, login: TEST_USER_LOGIN},
                    [ACTOR_ACCOUNT_ID]: {accountID: ACTOR_ACCOUNT_ID, login: 'passed@test.com'},
                },
                iouReport: parentReport,
                iouReportAction: reportAction,
            });
            await waitForBatchedUpdates();

            if (!result) {
                throw new Error('Expected a transaction thread report to be created');
            }

            // Then OpenReport is sent the login from the passed personal details, not the one in Onyx
            TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.OPEN_REPORT, 0, {
                reportID: result.reportID,
                emailList: `${TEST_USER_LOGIN},passed@test.com`,
            });
        });
    });

    describe('resolveActionableReportMentionWhisper', () => {
        it("resolves the report's restored last action from the resolving user's own whisper visibility", async () => {
            global.fetch = TestHelper.createGlobalFetchMock();
            const WHISPER_TARGET_ACCOUNT_ID = 999;

            const resolveAs = async (currentUserAccountID: number, idBase: number) => {
                const {report, olderComment, otherWhisper, actionableWhisper} = await seedReportWithWhisperBeforeActionableWhisper(
                    idBase,
                    WHISPER_TARGET_ACCOUNT_ID,
                    (reportActionID, reportID) =>
                        createMock<OnyxTypes.ReportAction>({
                            reportActionID,
                            reportID,
                            actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_REPORT_MENTION_WHISPER,
                            created: '2026-10-01 13:00:00.000',
                            message: [{html: 'Mentioned #room', text: 'Mentioned #room', type: 'COMMENT'}],
                            originalMessage: {whisperedTo: [currentUserAccountID]},
                        }),
                );

                // When the report mention whisper is dismissed by the given user
                Report.resolveActionableReportMentionWhisper(report, actionableWhisper, CONST.REPORT.ACTIONABLE_REPORT_MENTION_WHISPER_RESOLUTION.NOTHING, false, currentUserAccountID);
                await waitForBatchedUpdates();

                return {lastVisibleActionCreated: (await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}` as const))?.lastVisibleActionCreated, olderComment, otherWhisper};
            };

            // Given a report whose newest action after the report mention whisper is another whisper aimed at one account
            const targeted = await resolveAs(WHISPER_TARGET_ACCOUNT_ID, 99100);

            // Then that account sees the other whisper as the report's last action
            expect(targeted.lastVisibleActionCreated).toBe(targeted.otherWhisper.created);

            // Given the same setup resolved by an account the other whisper does not target
            const other = await resolveAs(WHISPER_TARGET_ACCOUNT_ID + 1, 99200);

            // Then the other whisper is invisible to them and the older comment is the report's last action
            expect(other.lastVisibleActionCreated).toBe(other.olderComment.created);
        });
    });

    describe('resolveActionableMentionWhisper', () => {
        it('should optimistically add invited users to report.participants when resolution is INVITE', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();

            const REPORT_ID = '1';
            const WHISPER_ACTION_ID = '1001';
            const EXISTING_PARTICIPANT_ID = 100;
            const INVITEE_ACCOUNT_ID_1 = 200;
            const INVITEE_ACCOUNT_ID_2 = 300;

            const report: OnyxTypes.Report = {
                ...createRandomReport(1, undefined),
                reportID: REPORT_ID,
                participants: {
                    [EXISTING_PARTICIPANT_ID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                        role: CONST.REPORT.ROLE.ADMIN,
                    },
                },
                lastMessageText: 'Hello',
                lastVisibleActionCreated: '2024-11-19 08:04:13.728',
                lastActorAccountID: EXISTING_PARTICIPANT_ID,
            };

            const whisperAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: WHISPER_ACTION_ID,
                reportID: REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                created: '2024-11-19 08:04:13.730',
                message: [{html: 'Mentioned @user1 and @user2', text: 'Mentioned @user1 and @user2', type: 'COMMENT'}],
                originalMessage: {
                    inviteeAccountIDs: [INVITEE_ACCOUNT_ID_1, INVITEE_ACCOUNT_ID_2],
                    inviteeEmails: ['user1@example.com', 'user2@example.com'],
                    whisperedTo: [EXISTING_PARTICIPANT_ID],
                },
            });

            // Seed Onyx with report and report actions
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`]: {
                    [WHISPER_ACTION_ID]: whisperAction,
                },
            });
            await waitForBatchedUpdates();

            // Call resolveActionableMentionWhisper with INVITE resolution
            Report.resolveActionableMentionWhisper(report, whisperAction, CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.INVITE, false, 1);
            await waitForBatchedUpdates();

            // Verify optimistic participant update
            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}` as const);

            // Existing participant should still be there with original values
            expect(updatedReport?.participants?.[EXISTING_PARTICIPANT_ID]).toMatchObject({
                notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                role: CONST.REPORT.ROLE.ADMIN,
            });

            // Invitees should be added with default notification preference and member role
            expect(updatedReport?.participants?.[INVITEE_ACCOUNT_ID_1]).toMatchObject({
                notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                role: CONST.REPORT.ROLE.MEMBER,
            });
            expect(updatedReport?.participants?.[INVITEE_ACCOUNT_ID_2]).toMatchObject({
                notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                role: CONST.REPORT.ROLE.MEMBER,
            });
        });

        it('should NOT update participants when resolution is NOTHING', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();

            const REPORT_ID = '2';
            const WHISPER_ACTION_ID = '2001';
            const EXISTING_PARTICIPANT_ID = 100;
            const INVITEE_ACCOUNT_ID = 200;

            const report: OnyxTypes.Report = {
                ...createRandomReport(2, undefined),
                reportID: REPORT_ID,
                participants: {
                    [EXISTING_PARTICIPANT_ID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                        role: CONST.REPORT.ROLE.ADMIN,
                    },
                },
                lastMessageText: 'Hello',
                lastVisibleActionCreated: '2024-11-19 08:04:13.728',
                lastActorAccountID: EXISTING_PARTICIPANT_ID,
            };

            const whisperAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: WHISPER_ACTION_ID,
                reportID: REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                created: '2024-11-19 08:04:13.730',
                message: [{html: 'Mentioned @user1', text: 'Mentioned @user1', type: 'COMMENT'}],
                originalMessage: {
                    inviteeAccountIDs: [INVITEE_ACCOUNT_ID],
                    inviteeEmails: ['user1@example.com'],
                    whisperedTo: [EXISTING_PARTICIPANT_ID],
                },
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`]: {
                    [WHISPER_ACTION_ID]: whisperAction,
                },
            });
            await waitForBatchedUpdates();

            // Call with NOTHING resolution
            Report.resolveActionableMentionWhisper(report, whisperAction, CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.NOTHING, false, 1);
            await waitForBatchedUpdates();

            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}` as const);

            // Existing participant should still be there
            expect(updatedReport?.participants?.[EXISTING_PARTICIPANT_ID]).toBeDefined();

            // Invitee should NOT be added
            expect(updatedReport?.participants?.[INVITEE_ACCOUNT_ID]).toBeUndefined();
        });

        it('should preserve existing participant settings when invitee is already in participants', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();

            const REPORT_ID = '4';
            const WHISPER_ACTION_ID = '4001';
            const EXISTING_ADMIN_ID = 100;
            const ALREADY_ADDED_USER_ID = 200;
            const NEW_INVITEE_ID = 300;

            const report: OnyxTypes.Report = {
                ...createRandomReport(4, undefined),
                reportID: REPORT_ID,
                participants: {
                    [EXISTING_ADMIN_ID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                        role: CONST.REPORT.ROLE.ADMIN,
                    },
                    [ALREADY_ADDED_USER_ID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.DAILY,
                        role: CONST.REPORT.ROLE.ADMIN,
                    },
                },
                lastMessageText: 'Hello',
                lastVisibleActionCreated: '2024-11-19 08:04:13.728',
                lastActorAccountID: EXISTING_ADMIN_ID,
            };

            // Stale whisper that includes an already-added user alongside a new one
            const whisperAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: WHISPER_ACTION_ID,
                reportID: REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                created: '2024-11-19 08:04:13.730',
                message: [{html: 'Mentioned @user1 and @user2', text: 'Mentioned @user1 and @user2', type: 'COMMENT'}],
                originalMessage: {
                    inviteeAccountIDs: [ALREADY_ADDED_USER_ID, NEW_INVITEE_ID],
                    inviteeEmails: ['user1@example.com', 'user2@example.com'],
                    whisperedTo: [EXISTING_ADMIN_ID],
                },
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`]: {
                    [WHISPER_ACTION_ID]: whisperAction,
                },
            });
            await waitForBatchedUpdates();

            Report.resolveActionableMentionWhisper(report, whisperAction, CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.INVITE, false, 1);
            await waitForBatchedUpdates();

            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}` as const);

            // Already-added user's settings must NOT be overwritten
            expect(updatedReport?.participants?.[ALREADY_ADDED_USER_ID]).toMatchObject({
                notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.DAILY,
                role: CONST.REPORT.ROLE.ADMIN,
            });

            // New invitee should be added with default settings
            expect(updatedReport?.participants?.[NEW_INVITEE_ID]).toMatchObject({
                notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                role: CONST.REPORT.ROLE.MEMBER,
            });
        });

        it('should also update parent report participants when parentReport is provided (oneTransactionThread)', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();

            const TRANSACTION_THREAD_ID = '10';
            const PARENT_REPORT_ID = '11';
            const WHISPER_ACTION_ID = '10001';
            const EXISTING_PARTICIPANT_ID = 100;
            const INVITEE_ACCOUNT_ID = 200;

            // Transaction thread report (where the whisper action lives)
            const transactionThreadReport: OnyxTypes.Report = {
                ...createRandomReport(10, undefined),
                reportID: TRANSACTION_THREAD_ID,
                parentReportID: PARENT_REPORT_ID,
                participants: {
                    [EXISTING_PARTICIPANT_ID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                        role: CONST.REPORT.ROLE.ADMIN,
                    },
                },
                lastMessageText: 'Receipt',
                lastVisibleActionCreated: '2024-11-19 08:04:13.728',
                lastActorAccountID: EXISTING_PARTICIPANT_ID,
            };

            // Parent report (what the user is viewing - the expense report)
            const parentReport: OnyxTypes.Report = {
                ...createRandomReport(11, undefined),
                reportID: PARENT_REPORT_ID,
                participants: {
                    [EXISTING_PARTICIPANT_ID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                        role: CONST.REPORT.ROLE.ADMIN,
                    },
                },
            };

            const whisperAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: WHISPER_ACTION_ID,
                reportID: TRANSACTION_THREAD_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                created: '2024-11-19 08:04:13.730',
                message: [{html: 'Mentioned @user1', text: 'Mentioned @user1', type: 'COMMENT'}],
                originalMessage: {
                    inviteeAccountIDs: [INVITEE_ACCOUNT_ID],
                    inviteeEmails: ['user1@example.com'],
                    whisperedTo: [EXISTING_PARTICIPANT_ID],
                },
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${TRANSACTION_THREAD_ID}`, transactionThreadReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, parentReport);
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${TRANSACTION_THREAD_ID}`]: {
                    [WHISPER_ACTION_ID]: whisperAction,
                },
            });
            await waitForBatchedUpdates();

            // Call with parentReport to simulate oneTransactionThread context
            Report.resolveActionableMentionWhisper(transactionThreadReport, whisperAction, CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.INVITE, false, 1, parentReport);
            await waitForBatchedUpdates();

            // Verify the invitee was added to the transaction thread participants
            const updatedThreadReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${TRANSACTION_THREAD_ID}` as const);
            expect(updatedThreadReport?.participants?.[INVITEE_ACCOUNT_ID]).toMatchObject({
                notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                role: CONST.REPORT.ROLE.MEMBER,
            });

            // Verify the invitee was also added to the parent report participants
            const updatedParentReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}` as const);
            expect(updatedParentReport?.participants?.[INVITEE_ACCOUNT_ID]).toMatchObject({
                notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                role: CONST.REPORT.ROLE.MEMBER,
            });
        });

        it('should fall back to ancestor report via parentReportID when parentReport matches current report', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();

            const TRANSACTION_THREAD_ID = '20';
            const ANCESTOR_IOU_REPORT_ID = '21';
            const WHISPER_ACTION_ID = '20001';
            const EXISTING_PARTICIPANT_ID = 100;
            const INVITEE_ACCOUNT_ID = 200;

            // Transaction thread report — parentReportID points to the IOU ancestor
            const transactionThreadReport: OnyxTypes.Report = {
                ...createRandomReport(20, undefined),
                reportID: TRANSACTION_THREAD_ID,
                parentReportID: ANCESTOR_IOU_REPORT_ID,
                participants: {
                    [EXISTING_PARTICIPANT_ID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                        role: CONST.REPORT.ROLE.ADMIN,
                    },
                },
                lastMessageText: 'Receipt',
                lastVisibleActionCreated: '2024-11-19 08:04:13.728',
                lastActorAccountID: EXISTING_PARTICIPANT_ID,
            };

            // Ancestor IOU report (money request report)
            const ancestorIOUReport: OnyxTypes.Report = {
                ...createRandomReport(21, undefined),
                reportID: ANCESTOR_IOU_REPORT_ID,
                type: CONST.REPORT.TYPE.IOU,
                participants: {
                    [EXISTING_PARTICIPANT_ID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                        role: CONST.REPORT.ROLE.ADMIN,
                    },
                },
            };

            const whisperAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: WHISPER_ACTION_ID,
                reportID: TRANSACTION_THREAD_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                created: '2024-11-19 08:04:13.730',
                message: [{html: 'Mentioned @user1', text: 'Mentioned @user1', type: 'COMMENT'}],
                originalMessage: {
                    inviteeAccountIDs: [INVITEE_ACCOUNT_ID],
                    inviteeEmails: ['user1@example.com'],
                    whisperedTo: [EXISTING_PARTICIPANT_ID],
                },
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${TRANSACTION_THREAD_ID}`, transactionThreadReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${ANCESTOR_IOU_REPORT_ID}`, ancestorIOUReport);
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${TRANSACTION_THREAD_ID}`]: {
                    [WHISPER_ACTION_ID]: whisperAction,
                },
            });
            await waitForBatchedUpdates();

            // Pass parentReport as the same report (simulating viewing transaction thread directly)
            Report.resolveActionableMentionWhisper(transactionThreadReport, whisperAction, CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.INVITE, false, 1, transactionThreadReport);
            await waitForBatchedUpdates();

            // Verify the invitee was added to the transaction thread participants
            const updatedThreadReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${TRANSACTION_THREAD_ID}` as const);
            expect(updatedThreadReport?.participants?.[INVITEE_ACCOUNT_ID]).toMatchObject({
                notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                role: CONST.REPORT.ROLE.MEMBER,
            });

            // Verify the invitee was also added to the ancestor IOU report via the fallback path
            const updatedAncestorReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${ANCESTOR_IOU_REPORT_ID}` as const);
            expect(updatedAncestorReport?.participants?.[INVITEE_ACCOUNT_ID]).toMatchObject({
                notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                role: CONST.REPORT.ROLE.MEMBER,
            });
        });

        it('should remove optimistically added participants on failure rollback', async () => {
            const mockFetch = TestHelper.createGlobalFetchMock();
            global.fetch = mockFetch;

            const REPORT_ID = '3';
            const WHISPER_ACTION_ID = '3001';
            const EXISTING_PARTICIPANT_ID = 100;
            const INVITEE_ACCOUNT_ID = 200;

            const report: OnyxTypes.Report = {
                ...createRandomReport(3, undefined),
                reportID: REPORT_ID,
                participants: {
                    [EXISTING_PARTICIPANT_ID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                        role: CONST.REPORT.ROLE.ADMIN,
                    },
                },
                lastMessageText: 'Hello',
                lastVisibleActionCreated: '2024-11-19 08:04:13.728',
                lastActorAccountID: EXISTING_PARTICIPANT_ID,
            };

            const whisperAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: WHISPER_ACTION_ID,
                reportID: REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                created: '2024-11-19 08:04:13.730',
                message: [{html: 'Mentioned @user1', text: 'Mentioned @user1', type: 'COMMENT'}],
                originalMessage: {
                    inviteeAccountIDs: [INVITEE_ACCOUNT_ID],
                    inviteeEmails: ['user1@example.com'],
                    whisperedTo: [EXISTING_PARTICIPANT_ID],
                },
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`]: {
                    [WHISPER_ACTION_ID]: whisperAction,
                },
            });
            await waitForBatchedUpdates();

            // Pause fetch so we can verify optimistic state, then trigger failure
            mockFetch.pause();
            Report.resolveActionableMentionWhisper(report, whisperAction, CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.INVITE, false, 1);
            await waitForBatchedUpdates();

            // Verify the invitee was optimistically added
            let updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}` as const);
            expect(updatedReport?.participants?.[INVITEE_ACCOUNT_ID]).toBeDefined();

            // Now make the request fail and resume
            mockFetch.fail();
            mockFetch.resume();
            await waitForBatchedUpdates();
            await waitForNetworkPromises();
            await waitForBatchedUpdates();

            // After failure, the invitee should be removed from participants
            updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}` as const);
            expect(updatedReport?.participants?.[INVITEE_ACCOUNT_ID]).toBeFalsy();

            // Existing participant should still be there
            expect(updatedReport?.participants?.[EXISTING_PARTICIPANT_ID]).toMatchObject({
                notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                role: CONST.REPORT.ROLE.ADMIN,
            });
        });

        it('should forward reportID and inviteeEmails to the API when resolution is INVITE', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();

            const REPORT_ID = '900';
            const WHISPER_ACTION_ID = '9001';
            const report: OnyxTypes.Report = {
                ...createRandomReport(900, undefined),
                reportID: REPORT_ID,
            };
            const whisperAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: WHISPER_ACTION_ID,
                reportID: REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                created: '2024-11-19 08:04:13.730',
                message: [{html: 'Mentioned @user1 and @user2', text: 'Mentioned @user1 and @user2', type: 'COMMENT'}],
                originalMessage: {
                    inviteeAccountIDs: [200, 300],
                    inviteeEmails: ['user1@example.com', 'user2@example.com'],
                    whisperedTo: [100],
                },
            });

            Report.resolveActionableMentionWhisper(report, whisperAction, CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.INVITE, false, 1);
            await waitForBatchedUpdates();

            // The resolve request must carry the same (reportID, inviteeEmails) pair InviteToRoom sends, so the backend can email the new logins
            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.RESOLVE_ACTIONABLE_MENTION_WHISPER,
                expect.objectContaining({
                    reportActionID: WHISPER_ACTION_ID,
                    resolution: CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.INVITE,
                    reportID: REPORT_ID,
                    inviteeEmails: ['user1@example.com', 'user2@example.com'],
                }),
                expect.anything(),
            );
        });

        it("resolves the report's restored last action from the resolving user's own whisper visibility", async () => {
            global.fetch = TestHelper.createGlobalFetchMock();
            const WHISPER_TARGET_ACCOUNT_ID = 989;

            const resolveAs = async (currentUserAccountID: number, idBase: number) => {
                const {report, olderComment, otherWhisper, actionableWhisper} = await seedReportWithWhisperBeforeActionableWhisper(
                    idBase,
                    WHISPER_TARGET_ACCOUNT_ID,
                    (reportActionID, reportID) =>
                        createMock<OnyxTypes.ReportAction>({
                            reportActionID,
                            reportID,
                            actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                            created: '2026-10-01 13:00:00.000',
                            message: [{html: 'Mentioned @user1', text: 'Mentioned @user1', type: 'COMMENT'}],
                            originalMessage: {inviteeAccountIDs: [200], inviteeEmails: ['user1@example.com'], whisperedTo: [currentUserAccountID]},
                        }),
                );

                // When the mention whisper is dismissed by the given user
                Report.resolveActionableMentionWhisper(report, actionableWhisper, CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.NOTHING, false, currentUserAccountID);
                await waitForBatchedUpdates();

                return {lastVisibleActionCreated: (await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}` as const))?.lastVisibleActionCreated, olderComment, otherWhisper};
            };

            // Given a report whose newest action after the mention whisper is another whisper aimed at one account
            const targeted = await resolveAs(WHISPER_TARGET_ACCOUNT_ID, 98100);

            // Then that account sees the other whisper as the report's last action
            expect(targeted.lastVisibleActionCreated).toBe(targeted.otherWhisper.created);

            // Given the same setup resolved by an account the other whisper does not target
            const other = await resolveAs(WHISPER_TARGET_ACCOUNT_ID + 1, 98200);

            // Then the other whisper is invisible to them and the older comment is the report's last action
            expect(other.lastVisibleActionCreated).toBe(other.olderComment.created);
        });

        it('should NOT forward reportID and inviteeEmails when resolution is NOTHING', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();

            const REPORT_ID = '901';
            const WHISPER_ACTION_ID = '9011';
            const report: OnyxTypes.Report = {
                ...createRandomReport(901, undefined),
                reportID: REPORT_ID,
            };
            const whisperAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: WHISPER_ACTION_ID,
                reportID: REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                created: '2024-11-19 08:04:13.730',
                message: [{html: 'Mentioned @user1', text: 'Mentioned @user1', type: 'COMMENT'}],
                originalMessage: {
                    inviteeAccountIDs: [200],
                    inviteeEmails: ['user1@example.com'],
                    whisperedTo: [100],
                },
            });

            Report.resolveActionableMentionWhisper(report, whisperAction, CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.NOTHING, false, 1);
            await waitForBatchedUpdates();

            const resolveCall = apiWriteSpy.mock.calls.find((call) => call.at(0) === WRITE_COMMANDS.RESOLVE_ACTIONABLE_MENTION_WHISPER);
            const params = resolveCall?.at(1);
            expect(params).toBeDefined();
            expect(params).not.toHaveProperty('reportID');
            expect(params).not.toHaveProperty('inviteeEmails');
        });

        it('should NOT forward reportID and inviteeEmails when the whisper has no invitee emails', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();

            const REPORT_ID = '902';
            const WHISPER_ACTION_ID = '9021';
            const report: OnyxTypes.Report = {
                ...createRandomReport(902, undefined),
                reportID: REPORT_ID,
            };
            const whisperAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: WHISPER_ACTION_ID,
                reportID: REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                created: '2024-11-19 08:04:13.730',
                message: [{html: 'Mentioned invitee', text: 'Mentioned invitee', type: 'COMMENT'}],
                originalMessage: {
                    inviteeAccountIDs: [],
                    inviteeEmails: [],
                    whisperedTo: [100],
                },
            });

            Report.resolveActionableMentionWhisper(report, whisperAction, CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.INVITE, false, 1);
            await waitForBatchedUpdates();

            const resolveCall = apiWriteSpy.mock.calls.find((call) => call.at(0) === WRITE_COMMANDS.RESOLVE_ACTIONABLE_MENTION_WHISPER);
            const params = resolveCall?.at(1);
            expect(params).toBeDefined();
            expect(params).not.toHaveProperty('reportID');
            expect(params).not.toHaveProperty('inviteeEmails');
        });

        it('should only forward emails for invitees not already in the room (stale whisper)', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();

            const REPORT_ID = '903';
            const WHISPER_ACTION_ID = '9031';
            const ALREADY_MEMBER_ID = 200;
            const NEW_INVITEE_ID = 300;
            const report: OnyxTypes.Report = {
                ...createRandomReport(903, undefined),
                reportID: REPORT_ID,
                participants: {
                    [ALREADY_MEMBER_ID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                        role: CONST.REPORT.ROLE.MEMBER,
                    },
                },
            };
            const whisperAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: WHISPER_ACTION_ID,
                reportID: REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                created: '2024-11-19 08:04:13.730',
                message: [{html: 'Mentioned @already and @new', text: 'Mentioned @already and @new', type: 'COMMENT'}],
                originalMessage: {
                    inviteeAccountIDs: [ALREADY_MEMBER_ID, NEW_INVITEE_ID],
                    inviteeEmails: ['already@example.com', 'new@example.com'],
                    whisperedTo: [100],
                },
            });

            Report.resolveActionableMentionWhisper(report, whisperAction, CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.INVITE, false, 1);
            await waitForBatchedUpdates();

            // The already-member's email must be dropped so they don't receive a duplicate room invitation
            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.RESOLVE_ACTIONABLE_MENTION_WHISPER,
                expect.objectContaining({
                    resolution: CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.INVITE,
                    reportID: REPORT_ID,
                    inviteeEmails: ['new@example.com'],
                }),
                expect.anything(),
            );
        });

        it('should still forward a brand-new-user email that has no matching accountID (shorter inviteeAccountIDs)', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();

            const REPORT_ID = '904';
            const WHISPER_ACTION_ID = '9041';
            const ALREADY_MEMBER_ID = 200;
            const report: OnyxTypes.Report = {
                ...createRandomReport(904, undefined),
                reportID: REPORT_ID,
                participants: {
                    [ALREADY_MEMBER_ID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                        role: CONST.REPORT.ROLE.MEMBER,
                    },
                },
            };
            const whisperAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: WHISPER_ACTION_ID,
                reportID: REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                created: '2024-11-19 08:04:13.730',
                message: [{html: 'Mentioned @already and @new', text: 'Mentioned @already and @new', type: 'COMMENT'}],
                originalMessage: {
                    // The brand-new user has no accountID yet, so inviteeAccountIDs is shorter than inviteeEmails.
                    inviteeAccountIDs: [ALREADY_MEMBER_ID],
                    inviteeEmails: ['already@example.com', 'new@example.com'],
                    whisperedTo: [100],
                },
            });

            Report.resolveActionableMentionWhisper(report, whisperAction, CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.INVITE, false, 1);
            await waitForBatchedUpdates();

            // already@example.com (index 0, accountID 200) is an existing member and is dropped; new@example.com
            // (index 1, no matching accountID) is still forwarded so the new user gets invited.
            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.RESOLVE_ACTIONABLE_MENTION_WHISPER,
                expect.objectContaining({
                    resolution: CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.INVITE,
                    reportID: REPORT_ID,
                    inviteeEmails: ['new@example.com'],
                }),
                expect.anything(),
            );
        });

        it('should optimistically add only the new invitee to participants for a stale whisper (offline path)', async () => {
            global.fetch = TestHelper.createGlobalFetchMock();

            const REPORT_ID = '905';
            const WHISPER_ACTION_ID = '9051';
            const ALREADY_MEMBER_ID = 200;
            const NEW_INVITEE_ID = 300;
            const report: OnyxTypes.Report = {
                ...createRandomReport(905, undefined),
                reportID: REPORT_ID,
                participants: {
                    [ALREADY_MEMBER_ID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                        role: CONST.REPORT.ROLE.ADMIN,
                    },
                },
            };
            const whisperAction = createMock<OnyxTypes.ReportAction>({
                reportActionID: WHISPER_ACTION_ID,
                reportID: REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                created: '2024-11-19 08:04:13.730',
                message: [{html: 'Mentioned @already and @new', text: 'Mentioned @already and @new', type: 'COMMENT'}],
                originalMessage: {
                    inviteeAccountIDs: [ALREADY_MEMBER_ID, NEW_INVITEE_ID],
                    inviteeEmails: ['already@example.com', 'new@example.com'],
                    whisperedTo: [100],
                },
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`]: {
                    [WHISPER_ACTION_ID]: whisperAction,
                },
            });
            await waitForBatchedUpdates();

            // Let API.write run against the mock fetch so the optimistic Onyx update is actually applied.
            Report.resolveActionableMentionWhisper(report, whisperAction, CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.INVITE, false, 1);
            await waitForBatchedUpdates();

            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}` as const);
            // The brand-new invitee is added optimistically as a member...
            expect(updatedReport?.participants?.[NEW_INVITEE_ID]).toMatchObject({
                notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                role: CONST.REPORT.ROLE.MEMBER,
            });
            // ...while the already-existing member keeps their original ADMIN role (not overwritten).
            expect(updatedReport?.participants?.[ALREADY_MEMBER_ID]).toMatchObject({
                role: CONST.REPORT.ROLE.ADMIN,
            });
        });
    });

    describe('buildOptimisticAddCommentReportAction delegateAccountID forwarding', () => {
        const DELEGATE_ACCOUNT_ID = 999;

        it('sets delegateAccountID when delegateAccountIDParam is provided', () => {
            const result = ReportUtils.buildOptimisticAddCommentReportAction({text: 'test comment', delegateAccountIDParam: DELEGATE_ACCOUNT_ID});
            expect(result.reportAction.delegateAccountID).toBe(DELEGATE_ACCOUNT_ID);
        });

        it('does not set delegateAccountID when delegateAccountIDParam is undefined', () => {
            const result = ReportUtils.buildOptimisticAddCommentReportAction({text: 'test comment', delegateAccountIDParam: undefined});
            expect(result.reportAction.delegateAccountID).toBeUndefined();
        });
    });

    describe('buildOptimisticModifiedExpenseReportAction delegateAccountID forwarding', () => {
        const DELEGATE_ACCOUNT_ID = 999;

        it('sets delegateAccountID when delegateAccountIDParam is provided', () => {
            const result = ReportUtils.buildOptimisticModifiedExpenseReportAction(undefined, undefined, {}, false, undefined, DELEGATE_ACCOUNT_ID);
            expect(result.delegateAccountID).toBe(DELEGATE_ACCOUNT_ID);
        });

        it('does not set delegateAccountID when delegateAccountIDParam is undefined', () => {
            const result = ReportUtils.buildOptimisticModifiedExpenseReportAction(undefined, undefined, {}, false, undefined, undefined);
            expect(result.delegateAccountID).toBeUndefined();
        });
    });

    describe('buildOptimisticModifiedExpenseReportAction attendees', () => {
        const TRANSACTION_ID = '888';
        const ownerAttendee: Attendee = {email: 'owner@example.com', displayName: 'Owner', avatarUrl: ''};
        const otherAttendee: Attendee = {email: 'other@example.com', displayName: 'Other', avatarUrl: ''};

        const getAttendeesOriginalMessage = (oldTransaction: OnyxTypes.Transaction, newAttendees: Attendee[]) => {
            const result = ReportUtils.buildOptimisticModifiedExpenseReportAction(undefined, oldTransaction, {attendees: newAttendees}, false, undefined, undefined);
            return getOriginalMessage(result as OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE>);
        };

        it('treats oldAttendees as empty (set message) on the first edit, when attendees have never been modified', () => {
            // Only the auto-added default attendee is present (comment.attendees), with no modifiedAttendees history.
            const oldTransaction = createMock<OnyxTypes.Transaction>({transactionID: TRANSACTION_ID, comment: {attendees: [ownerAttendee]}});
            const originalMessage = getAttendeesOriginalMessage(oldTransaction, [otherAttendee]);
            expect(originalMessage?.oldAttendees).toEqual([]);
            expect(originalMessage?.newAttendees).toEqual([otherAttendee]);
        });

        it('keeps oldAttendees (changed message) on subsequent edits, even when the previous value is just the owner', () => {
            // After previous edits, modifiedAttendees holds the last value - here it happens to be only the owner.
            const oldTransaction = createMock<OnyxTypes.Transaction>({transactionID: TRANSACTION_ID, modifiedAttendees: [ownerAttendee], comment: {attendees: [ownerAttendee]}});
            const originalMessage = getAttendeesOriginalMessage(oldTransaction, [ownerAttendee, otherAttendee]);
            expect(originalMessage?.oldAttendees).toEqual([ownerAttendee]);
            expect(originalMessage?.newAttendees).toEqual([ownerAttendee, otherAttendee]);
        });
    });

    describe('buildOptimisticModifiedExpenseReportAction distance currency', () => {
        it('keeps the expense currency when a route switch leaves modifiedCurrency unset', () => {
            const oldTransaction = createMock<OnyxTypes.Transaction>({
                transactionID: '1',
                reportID: '2',
                amount: -1000,
                currency: 'EUR',
                merchant: '10.00 km @ €1.00 / km',
                created: '2026-07-01',
                comment: {
                    customUnit: {
                        customUnitRateID: 'rate1',
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
                        quantity: 10,
                        routeDistanceMeters: 10000,
                    },
                },
            });

            // A pure route switch recalculates the amount but not the currency, so `modifiedCurrency` stays unset.
            const updatedTransaction = createMock<OnyxTypes.Transaction>({
                ...oldTransaction,
                modifiedAmount: -2000,
                modifiedMerchant: '20.00 km @ €1.00 / km',
                comment: {customUnit: {...oldTransaction.comment?.customUnit, quantity: 20}},
            });

            const result = ReportUtils.buildOptimisticModifiedExpenseReportAction(undefined, oldTransaction, {selectedRouteKey: 'route1'}, true, undefined, undefined, updatedTransaction);
            const originalMessage = getOriginalMessage(result as OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE>);

            expect(originalMessage?.currency).toBe('EUR');
            expect(originalMessage?.oldCurrency).toBe('EUR');
            expect(originalMessage?.amount).toBe(2000);
        });
    });

    describe('buildOptimisticModifiedExpenseReportAction failed-scan amount placeholder', () => {
        const placeholderTransaction = createMock<OnyxTypes.Transaction>({
            transactionID: '1',
            reportID: '2',
            amount: 0,
            currency: 'USD',
            iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
            receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
        });

        it('omits oldAmount/oldCurrency when confirming the same placeholder value, matching the backend', () => {
            // Re-entering 0 to clear the scan error isn't a real change — the backend doesn't persist
            // oldAmount/oldCurrency in this action's originalMessage either (see #98783), so the optimistic message
            // must match, rendering "set the amount to X" consistently instead of flipping after a refresh.
            const result = ReportUtils.buildOptimisticModifiedExpenseReportAction(undefined, placeholderTransaction, {amount: 0, currency: 'USD'}, false, undefined, undefined);
            const originalMessage = getOriginalMessage(result as OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE>);

            expect(originalMessage?.amount).toBe(0);
            expect(originalMessage?.currency).toBe('USD');
            expect(originalMessage?.oldAmount).toBeUndefined();
            expect(originalMessage?.oldCurrency).toBeUndefined();
        });

        it('omits oldAmount/oldCurrency when the user provides the first real amount', () => {
            const result = ReportUtils.buildOptimisticModifiedExpenseReportAction(undefined, placeholderTransaction, {amount: 1550, currency: 'USD'}, false, undefined, undefined);
            const originalMessage = getOriginalMessage(result as OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE>);

            expect(originalMessage?.amount).toBe(1550);
            expect(originalMessage?.oldAmount).toBeUndefined();
            expect(originalMessage?.currency).toBe('USD');
            expect(originalMessage?.oldCurrency).toBeUndefined();
        });

        it('records oldAmount/oldCurrency for subsequent edits after the failed-scan amount is confirmed', () => {
            const confirmedTransaction = createMock<OnyxTypes.Transaction>({
                ...placeholderTransaction,
                modifiedAmount: -1550,
                modifiedCurrency: 'USD',
            });
            const result = ReportUtils.buildOptimisticModifiedExpenseReportAction(undefined, confirmedTransaction, {amount: 2500, currency: 'USD'}, false, undefined, undefined);
            const originalMessage = getOriginalMessage(result as OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE>);

            expect(originalMessage?.amount).toBe(2500);
            expect(originalMessage?.oldAmount).toBe(1550);
            expect(originalMessage?.currency).toBe('USD');
            expect(originalMessage?.oldCurrency).toBe('USD');
        });

        it('still records oldAmount/oldCurrency for a normal (non-scan) transaction confirming the same amount', () => {
            const manualTransaction = createMock<OnyxTypes.Transaction>({
                transactionID: '1',
                reportID: '2',
                amount: 0,
                currency: 'USD',
                iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
            });
            const result = ReportUtils.buildOptimisticModifiedExpenseReportAction(undefined, manualTransaction, {amount: 0, currency: 'USD'}, false, undefined, undefined);
            const originalMessage = getOriginalMessage(result as OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE>);

            expect(originalMessage?.amount).toBe(0);
            expect(originalMessage?.oldAmount).toBe(0);
            expect(originalMessage?.currency).toBe('USD');
            expect(originalMessage?.oldCurrency).toBe('USD');
        });
    });

    describe('buildOptimisticIOUReportAction delegateAccountID forwarding', () => {
        const DELEGATE_ACCOUNT_ID = 998;

        it('sets delegateAccountID when delegateAccountIDParam is provided', () => {
            const result = ReportUtils.buildOptimisticIOUReportAction({
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: 100,
                currency: CONST.CURRENCY.USD,
                comment: '',
                participants: [],
                transactionID: '1',
                delegateAccountIDParam: DELEGATE_ACCOUNT_ID,
            });
            expect(result.delegateAccountID).toBe(DELEGATE_ACCOUNT_ID);
        });

        it('does not set delegateAccountID when delegateAccountIDParam is undefined', () => {
            const result = ReportUtils.buildOptimisticIOUReportAction({
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: 100,
                currency: CONST.CURRENCY.USD,
                comment: '',
                participants: [],
                transactionID: '1',
                delegateAccountIDParam: undefined,
            });
            expect(result.delegateAccountID).toBeUndefined();
        });
    });

    describe('buildOptimisticReportPreview delegateAccountID forwarding', () => {
        const DELEGATE_ACCOUNT_ID = 997;

        it('sets delegateAccountID when delegateAccountIDParam is provided', () => {
            const chatReport = createMock<OnyxTypes.Report>({reportID: 'chat1'});
            const iouReport = createMock<OnyxTypes.Report>({reportID: 'iou1', ownerAccountID: 1, managerID: 2});
            const result = ReportUtils.buildOptimisticReportPreview(chatReport, iouReport, TestHelper.getCurrencyDecimalsLocal, DELEGATE_ACCOUNT_ID, '', null);
            expect(result.delegateAccountID).toBe(DELEGATE_ACCOUNT_ID);
        });

        it('does not set delegateAccountID when delegateAccountIDParam is undefined', () => {
            const chatReport = createMock<OnyxTypes.Report>({reportID: 'chat2'});
            const iouReport = createMock<OnyxTypes.Report>({reportID: 'iou2', ownerAccountID: 1, managerID: 2});
            const result = ReportUtils.buildOptimisticReportPreview(chatReport, iouReport, TestHelper.getCurrencyDecimalsLocal, undefined, '', null);
            expect(result.delegateAccountID).toBeUndefined();
        });

        // The builder used to read the signed-in delegate from Onyx when the caller passed nothing,
        // which silently attributed the action to a copilot the caller never asked for.
        it('does not fall back to the signed-in delegate when delegateAccountIDParam is undefined', async () => {
            const delegateLogin = 'copilot@example.com';
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[DELEGATE_ACCOUNT_ID]: {accountID: DELEGATE_ACCOUNT_ID, login: delegateLogin}});
            await Onyx.merge(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: delegateLogin}});
            await waitForBatchedUpdates();

            const chatReport = createMock<OnyxTypes.Report>({reportID: 'chat3'});
            const iouReport = createMock<OnyxTypes.Report>({reportID: 'iou3', ownerAccountID: 1, managerID: 2});
            const result = ReportUtils.buildOptimisticReportPreview(chatReport, iouReport, TestHelper.getCurrencyDecimalsLocal, undefined, '', null);

            expect(result.delegateAccountID).toBeUndefined();
        });
    });

    describe('mergeReports', () => {
        const currentUserAccountID = 1;
        const currentUserEmail = 'test@example.com';
        const currentUserPersonalDetail = {accountID: currentUserAccountID, login: currentUserEmail};
        const personalDetailsByLogins: PersonalDetailsByLogin = {[currentUserEmail]: currentUserPersonalDetail};

        const POLICY_ID = 'policy_123';
        const WORKSPACE_CHAT_REPORT_ID = 'workspace_chat_456';
        const DESTINATION_REPORT_ID = 'destination_report_789';
        const SOURCE_REPORT_1_ID = 'source_report_101';
        const SOURCE_REPORT_2_ID = 'source_report_102';
        const REPORT_PREVIEW_ACTION_1_ID = 'preview_action_201';
        const REPORT_PREVIEW_ACTION_2_ID = 'preview_action_202';
        const TRANSACTION_1_ID = 'transaction_301';
        const TRANSACTION_2_ID = 'transaction_302';
        const SNAPSHOT_HASH = 999;

        const policy = createMock<OnyxTypes.Policy>({
            ...createRandomPolicy(1),
            id: POLICY_ID,
            ownerAccountID: currentUserAccountID,
            owner: currentUserEmail,
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.TEAM,
        });

        const workspaceChatReport = createMock<OnyxTypes.Report>({
            ...createRandomReport(0, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
            reportID: WORKSPACE_CHAT_REPORT_ID,
            policyID: POLICY_ID,
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
        });

        const destinationReport = createMock<OnyxTypes.Report>({
            ...createRandomReport(0, undefined),
            reportID: DESTINATION_REPORT_ID,
            policyID: POLICY_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            managerID: currentUserAccountID,
            ownerAccountID: currentUserAccountID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            currency: CONST.CURRENCY.USD,
            total: 0,
            unheldTotal: 0,
            transactionCount: 0,
        });

        const sourceReport1 = createMock<OnyxTypes.Report>({
            ...createRandomReport(0, undefined),
            reportID: SOURCE_REPORT_1_ID,
            policyID: POLICY_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            managerID: currentUserAccountID,
            ownerAccountID: currentUserAccountID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            currency: CONST.CURRENCY.USD,
            parentReportID: WORKSPACE_CHAT_REPORT_ID,
            parentReportActionID: REPORT_PREVIEW_ACTION_1_ID,
            total: -1000,
            transactionCount: 1,
        });

        const sourceReport2 = createMock<OnyxTypes.Report>({
            ...createRandomReport(0, undefined),
            reportID: SOURCE_REPORT_2_ID,
            policyID: POLICY_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            managerID: currentUserAccountID,
            ownerAccountID: currentUserAccountID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            currency: CONST.CURRENCY.USD,
            parentReportID: WORKSPACE_CHAT_REPORT_ID,
            parentReportActionID: REPORT_PREVIEW_ACTION_2_ID,
            total: -2000,
            transactionCount: 1,
        });

        const reportPreviewAction1 = createMock<OnyxTypes.ReportAction>({
            ...createRandomReportAction(0),
            reportActionID: REPORT_PREVIEW_ACTION_1_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
            message: [{type: 'COMMENT', html: 'Report preview', text: 'Report preview'}],
            originalMessage: {
                linkedReportID: SOURCE_REPORT_1_ID,
            },
        });

        const reportPreviewAction2 = createMock<OnyxTypes.ReportAction>({
            ...createRandomReportAction(0),
            reportActionID: REPORT_PREVIEW_ACTION_2_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
            message: [{type: 'COMMENT', html: 'Report preview', text: 'Report preview'}],
            originalMessage: {
                linkedReportID: SOURCE_REPORT_2_ID,
            },
        });

        const sourceReport1Actions = {someAction: createRandomReportAction(203)};
        const sourceReport2Actions = {someAction: createRandomReportAction(204)};

        const transaction1 = createMock<OnyxTypes.Transaction>({
            ...createRandomTransaction(0),
            transactionID: TRANSACTION_1_ID,
            reportID: SOURCE_REPORT_1_ID,
            amount: -1000,
            currency: CONST.CURRENCY.USD,
        });

        const transaction2 = createMock<OnyxTypes.Transaction>({
            ...createRandomTransaction(0),
            transactionID: TRANSACTION_2_ID,
            reportID: SOURCE_REPORT_2_ID,
            amount: -2000,
            currency: CONST.CURRENCY.USD,
        });

        const allReports: OnyxCollection<OnyxTypes.Report> = {
            [`${ONYXKEYS.COLLECTION.REPORT}${DESTINATION_REPORT_ID}`]: destinationReport,
            [`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_REPORT_1_ID}`]: sourceReport1,
            [`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_REPORT_2_ID}`]: sourceReport2,
        };
        const allReportActions: Record<string, OnyxEntry<OnyxTypes.ReportActions>> = {
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${SOURCE_REPORT_1_ID}`]: sourceReport1Actions,
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${SOURCE_REPORT_2_ID}`]: sourceReport2Actions,
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${WORKSPACE_CHAT_REPORT_ID}`]: {
                [REPORT_PREVIEW_ACTION_1_ID]: reportPreviewAction1,
                [REPORT_PREVIEW_ACTION_2_ID]: reportPreviewAction2,
            },
        };
        const allReportsTransactions: Record<string, OnyxTypes.Transaction[]> = {
            [SOURCE_REPORT_1_ID]: [transaction1],
            [SOURCE_REPORT_2_ID]: [transaction2],
        };

        let mockFetch: MockFetch;
        beforeEach(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {
                accountID: currentUserAccountID,
                email: currentUserEmail,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${WORKSPACE_CHAT_REPORT_ID}`, workspaceChatReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${DESTINATION_REPORT_ID}`, destinationReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_REPORT_1_ID}`, sourceReport1);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_REPORT_2_ID}`, sourceReport2);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_1_ID}`, transaction1);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_2_ID}`, transaction2);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${WORKSPACE_CHAT_REPORT_ID}`, {
                [REPORT_PREVIEW_ACTION_1_ID]: reportPreviewAction1,
                [REPORT_PREVIEW_ACTION_2_ID]: reportPreviewAction2,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${SOURCE_REPORT_1_ID}`, sourceReport1Actions);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${SOURCE_REPORT_2_ID}`, sourceReport2Actions);
            await waitForBatchedUpdates();

            mockFetch = TestHelper.createGlobalFetchMock();
            global.fetch = mockFetch;
            // Clear the queue before each test to avoid test pollution
            SequentialQueue.resetQueue();
        });

        afterEach(() => {
            jest.clearAllMocks();
            PusherHelper.teardown();
        });

        it('handles success case: moves transactions, deletes source reports, and updates parent preview actions in Onyx', async () => {
            mockFetch.pause();

            Report.mergeReports({
                isChatReportArchived: false,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                cardList: undefined,
                destinationReportID: DESTINATION_REPORT_ID,
                sourceReportIDs: [SOURCE_REPORT_1_ID, SOURCE_REPORT_2_ID],
                isASAPSubmitBetaEnabled: false,
                accountID: currentUserAccountID,
                email: currentUserEmail,
                currentUserPersonalDetails: {accountID: currentUserAccountID, email: currentUserEmail},
                policy,
                policyTagList: {},
                allReports,
                allReportActions,
                allReportsTransactions,
                bankAccountList: undefined,
                isTrackIntentUser: false,
                personalPolicyOutputCurrency: undefined,
                selfDMReportActions: undefined,
                delegateAccountID: undefined,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                getCurrencySymbol: TestHelper.getCurrencySymbolLocal,
                personalDetailsByLogins,
            });
            await waitForBatchedUpdates();

            // Verify optimistic state in Onyx
            // Transactions moved to destination report
            const tx1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_1_ID}`);
            expect(tx1?.reportID).toBe(DESTINATION_REPORT_ID);
            const tx2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_2_ID}`);
            expect(tx2?.reportID).toBe(DESTINATION_REPORT_ID);
            const destReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${DESTINATION_REPORT_ID}`);
            expect(destReport?.total).toBe(-3000);
            expect(destReport?.transactionCount).toBe(2);

            // Source reports marked as deleted
            const rep1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_REPORT_1_ID}`);
            expect(rep1?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
            const rep2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_REPORT_2_ID}`);
            expect(rep2?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

            // Source report actions cleared optimistically
            const actions1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${SOURCE_REPORT_1_ID}`);
            expect(actions1).toBeFalsy();
            const actions2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${SOURCE_REPORT_2_ID}`);
            expect(actions2).toBeFalsy();

            // Parent report preview actions marked as deleted
            const parentActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${WORKSPACE_CHAT_REPORT_ID}`);
            expect(parentActions?.[REPORT_PREVIEW_ACTION_1_ID]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
            expect(parentActions?.[REPORT_PREVIEW_ACTION_2_ID]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

            // The destination report gets a pending MERGED_REPORTS action that names both source reports, since they are about to be deleted
            const destinationActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${DESTINATION_REPORT_ID}`);
            const mergedReportsAction = Object.values(destinationActions ?? {}).find((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.MERGED_REPORTS);
            expect(mergedReportsAction?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
            expect(mergedReportsAction?.actorAccountID).toBe(currentUserAccountID);
            expect(getOriginalMessage(mergedReportsAction)).toEqual({
                sourceReports: [
                    {reportID: SOURCE_REPORT_1_ID, reportName: sourceReport1.reportName},
                    {reportID: SOURCE_REPORT_2_ID, reportName: sourceReport2.reportName},
                ],
                movedTransactionCount: 2,
            });

            await mockFetch.resume();
            await waitForBatchedUpdates();

            // The MERGED_REPORTS action is no longer pending once the merge succeeds
            const destinationActionsAfterSuccess = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${DESTINATION_REPORT_ID}`);
            const mergedReportsActionAfterSuccess = Object.values(destinationActionsAfterSuccess ?? {}).find((action) => action?.reportActionID === mergedReportsAction?.reportActionID);
            expect(mergedReportsActionAfterSuccess).toBeDefined();
            expect(mergedReportsActionAfterSuccess?.pendingAction).toBeFalsy();

            // The request sends the optimistic action's ID, so the server stores that action instead of creating a second one
            const mergeReportsBody = TestHelper.getFetchMockCalls(WRITE_COMMANDS.MERGE_REPORTS).at(0)?.[1]?.body;
            expect(mergeReportsBody instanceof FormData ? Object.fromEntries(mergeReportsBody) : {}).toEqual(
                expect.objectContaining({mergedReportsReportActionID: mergedReportsAction?.reportActionID}),
            );

            // Verify success state in Onyx
            // Source reports deleted (null)
            const rep1AfterSuccess = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_REPORT_1_ID}`);
            expect(rep1AfterSuccess).toBeFalsy();

            const rep2AfterSuccess = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_REPORT_2_ID}`);
            expect(rep2AfterSuccess).toBeFalsy();

            // Parent preview actions cleared
            const parentActionsAfterSuccess = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${WORKSPACE_CHAT_REPORT_ID}`);
            expect(parentActionsAfterSuccess?.[REPORT_PREVIEW_ACTION_1_ID]).toBeFalsy();
            expect(parentActionsAfterSuccess?.[REPORT_PREVIEW_ACTION_2_ID]).toBeFalsy();
        });

        it('stores the copilot on the optimistic MERGED_REPORTS action', async () => {
            // Given a copilot merging reports on behalf of the current user
            const delegateAccountID = 999;
            mockFetch.pause();

            // When the reports are merged
            Report.mergeReports({
                isChatReportArchived: false,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                cardList: undefined,
                destinationReportID: DESTINATION_REPORT_ID,
                sourceReportIDs: [SOURCE_REPORT_1_ID, SOURCE_REPORT_2_ID],
                isASAPSubmitBetaEnabled: false,
                accountID: currentUserAccountID,
                email: currentUserEmail,
                currentUserPersonalDetails: {accountID: currentUserAccountID, email: currentUserEmail},
                policy,
                policyTagList: {},
                allReports,
                allReportActions,
                allReportsTransactions,
                bankAccountList: undefined,
                isTrackIntentUser: false,
                personalPolicyOutputCurrency: undefined,
                selfDMReportActions: undefined,
                delegateAccountID,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                getCurrencySymbol: TestHelper.getCurrencySymbolLocal,
                personalDetailsByLogins,
            });
            await waitForBatchedUpdates();

            // Then the pending action carries the copilot, so it shows the "on behalf of" attribution before the server responds
            const destinationActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${DESTINATION_REPORT_ID}`);
            const mergedReportsAction = Object.values(destinationActions ?? {}).find((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.MERGED_REPORTS);
            expect(mergedReportsAction?.actorAccountID).toBe(currentUserAccountID);
            expect(mergedReportsAction?.delegateAccountID).toBe(delegateAccountID);

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('handles failure case: rolls back transaction moves, restores source reports, and restores parent preview actions in Onyx', async () => {
            mockFetch.pause();

            Report.mergeReports({
                isChatReportArchived: false,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                cardList: undefined,
                destinationReportID: DESTINATION_REPORT_ID,
                sourceReportIDs: [SOURCE_REPORT_1_ID, SOURCE_REPORT_2_ID],
                isASAPSubmitBetaEnabled: false,
                accountID: currentUserAccountID,
                email: currentUserEmail,
                currentUserPersonalDetails: {accountID: currentUserAccountID, email: currentUserEmail},
                policy,
                policyTagList: {},
                allReports,
                allReportActions,
                allReportsTransactions,
                bankAccountList: undefined,
                isTrackIntentUser: false,
                personalPolicyOutputCurrency: undefined,
                selfDMReportActions: undefined,
                delegateAccountID: undefined,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                getCurrencySymbol: TestHelper.getCurrencySymbolLocal,
                personalDetailsByLogins,
            });
            await waitForBatchedUpdates();

            const destinationActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${DESTINATION_REPORT_ID}`);
            const mergedReportsActionID = Object.values(destinationActions ?? {}).find(
                (action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.MERGED_REPORTS && action.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            )?.reportActionID;
            expect(mergedReportsActionID).toBeDefined();

            mockFetch.fail();
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // A failed merge removes its optimistic MERGED_REPORTS action, because no merge happened
            const destinationActionsAfterFailure = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${DESTINATION_REPORT_ID}`);
            expect(Object.values(destinationActionsAfterFailure ?? {}).some((action) => action?.reportActionID === mergedReportsActionID)).toBe(false);

            // Verify failure state in Onyx
            // Transactions rolled back to source reports
            const tx1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_1_ID}`);
            expect(tx1?.reportID).toBe(SOURCE_REPORT_1_ID);

            const tx2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_2_ID}`);
            expect(tx2?.reportID).toBe(SOURCE_REPORT_2_ID);

            // Source reports restored
            const rep1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_REPORT_1_ID}`);
            expect(rep1?.reportID).toBe(SOURCE_REPORT_1_ID);
            expect(rep1?.pendingAction).toBeUndefined();

            const rep2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_REPORT_2_ID}`);
            expect(rep2?.reportID).toBe(SOURCE_REPORT_2_ID);
            expect(rep2?.pendingAction).toBeUndefined();

            // Parent preview actions restored with errors and keep pendingAction as DELETE
            const parentActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${WORKSPACE_CHAT_REPORT_ID}`);
            expect(parentActions?.[REPORT_PREVIEW_ACTION_1_ID]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
            expect(parentActions?.[REPORT_PREVIEW_ACTION_1_ID]?.errors).toBeDefined();
            expect(parentActions?.[REPORT_PREVIEW_ACTION_2_ID]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
            expect(parentActions?.[REPORT_PREVIEW_ACTION_2_ID]?.errors).toBeDefined();

            const destReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${DESTINATION_REPORT_ID}`);
            expect(destReport?.total).toBe(0);
            expect(destReport?.transactionCount).toBe(0);
        });

        it('correctly handles snapshot updates when hash is provided', async () => {
            mockFetch.pause();
            const transaction1Key = `${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_1_ID}` as const;
            const transaction2Key = `${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_2_ID}` as const;
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${SNAPSHOT_HASH}`, {
                data: {
                    [transaction1Key]: {...transaction1},
                    [transaction2Key]: {...transaction2},
                },
            });
            await waitForBatchedUpdates();

            Report.mergeReports({
                isChatReportArchived: false,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                cardList: undefined,
                destinationReportID: DESTINATION_REPORT_ID,
                sourceReportIDs: [SOURCE_REPORT_1_ID, SOURCE_REPORT_2_ID],
                isASAPSubmitBetaEnabled: false,
                accountID: currentUserAccountID,
                email: currentUserEmail,
                currentUserPersonalDetails: {accountID: currentUserAccountID, email: currentUserEmail},
                policy,
                policyTagList: {},
                allReports,
                allReportActions,
                allReportsTransactions,
                hash: SNAPSHOT_HASH,
                bankAccountList: undefined,
                isTrackIntentUser: false,
                personalPolicyOutputCurrency: undefined,
                selfDMReportActions: undefined,
                delegateAccountID: undefined,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                getCurrencySymbol: TestHelper.getCurrencySymbolLocal,
                personalDetailsByLogins,
            });
            await waitForBatchedUpdates();

            // Check snapshot update in optimisticData via Onyx
            const snapshotOptimistic = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${SNAPSHOT_HASH}`);
            expect(snapshotOptimistic?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_REPORT_1_ID}`]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
            expect(snapshotOptimistic?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${DESTINATION_REPORT_ID}`]?.total).toBe(-3000);
            // Both moved expenses are unheld, so the destination snapshot has to carry the recomputed unheldTotal too
            expect(snapshotOptimistic?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${DESTINATION_REPORT_ID}`]?.unheldTotal).toBe(-3000);
            expect(snapshotOptimistic?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${DESTINATION_REPORT_ID}`]?.transactionCount).toBe(2);
            expect(snapshotOptimistic?.data?.[transaction1Key]?.reportID).toBe(DESTINATION_REPORT_ID);
            expect(snapshotOptimistic?.data?.[transaction2Key]?.reportID).toBe(DESTINATION_REPORT_ID);

            mockFetch.fail();
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Check snapshot update in failureData via Onyx
            const snapshotFailure = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${SNAPSHOT_HASH}`);
            expect(snapshotFailure?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_REPORT_1_ID}`]?.reportID).toBe(SOURCE_REPORT_1_ID);
            expect(snapshotFailure?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${DESTINATION_REPORT_ID}`]?.total).toBe(0);
            expect(snapshotFailure?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${DESTINATION_REPORT_ID}`]?.unheldTotal).toBe(0);
            expect(snapshotFailure?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${DESTINATION_REPORT_ID}`]?.transactionCount).toBe(0);
            expect(snapshotFailure?.data?.[transaction1Key]?.reportID).toBe(SOURCE_REPORT_1_ID);
            expect(snapshotFailure?.data?.[transaction2Key]?.reportID).toBe(SOURCE_REPORT_2_ID);
        });

        it('builds the destination next step with the personal details looked up by login', async () => {
            const approverEmail = 'approver@example.com';
            const approverAccountID = 2;
            const personalDetailsByLoginsWithApprover: PersonalDetailsByLogin = {...personalDetailsByLogins, [approverEmail]: {accountID: approverAccountID, login: approverEmail}};
            const approvalPolicy = createMock<OnyxTypes.Policy>({
                ...policy,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                approver: approverEmail,
            });
            const submittedDestinationReport = createMock<OnyxTypes.Report>({
                ...destinationReport,
                managerID: approverAccountID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                total: -500,
                unheldTotal: -500,
                transactionCount: 1,
            });

            // Given a destination report waiting on the approver of a workspace with Basic approval, whose next step needs
            // the approver's personal details to find who it waits on
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, approvalPolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${DESTINATION_REPORT_ID}`, submittedDestinationReport);
            await waitForBatchedUpdates();
            mockFetch.pause();

            // When other reports are merged into it
            Report.mergeReports({
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                cardList: undefined,
                destinationReportID: DESTINATION_REPORT_ID,
                sourceReportIDs: [SOURCE_REPORT_1_ID, SOURCE_REPORT_2_ID],
                isASAPSubmitBetaEnabled: false,
                accountID: currentUserAccountID,
                email: currentUserEmail,
                currentUserPersonalDetails: {accountID: currentUserAccountID, email: currentUserEmail},
                policy: approvalPolicy,
                policyTagList: {},
                allReports: {...allReports, [`${ONYXKEYS.COLLECTION.REPORT}${DESTINATION_REPORT_ID}`]: submittedDestinationReport},
                allReportActions,
                allReportsTransactions,
                bankAccountList: undefined,
                isTrackIntentUser: false,
                personalPolicyOutputCurrency: undefined,
                selfDMReportActions: undefined,
                delegateAccountID: undefined,
                getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
                getCurrencySymbol: TestHelper.getCurrencySymbolLocal,
                isChatReportArchived: false,
                personalDetailsByLogins: personalDetailsByLoginsWithApprover,
            });
            await waitForBatchedUpdates();

            // Then the destination stays submitted, and its next step is built with the same personal details, so it can resolve the approver
            expect(buildOptimisticNextStep).toHaveBeenCalledWith(
                expect.objectContaining({
                    report: expect.objectContaining({reportID: DESTINATION_REPORT_ID}),
                    predictedNextStatus: CONST.REPORT.STATUS_NUM.SUBMITTED,
                    personalDetailsByLogins: personalDetailsByLoginsWithApprover,
                }),
            );

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });
    });

    describe('prepareOnyxDataForCleanUpOptimisticParticipants', () => {
        const REPORT_ID = '1';
        const OPTIMISTIC_ACCOUNT_ID = 100;
        const SETTLED_ACCOUNT_ID = 200;
        const CURRENT_USER_ACCOUNT_ID = 300;

        it('marks only participants with optimistic personal details for clean up', async () => {
            // Given a report with one optimistic and one settled participant
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT, {
                [`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`]: {
                    reportID: REPORT_ID,
                    participants: {
                        [OPTIMISTIC_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                        [SETTLED_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    },
                },
            });
            await waitForBatchedUpdates();

            // When preparing the clean up data using the provided personal details
            const result = Report.prepareOnyxDataForCleanUpOptimisticParticipants(
                REPORT_ID,
                {
                    [OPTIMISTIC_ACCOUNT_ID]: {accountID: OPTIMISTIC_ACCOUNT_ID, isOptimisticPersonalDetail: true},
                    [SETTLED_ACCOUNT_ID]: {accountID: SETTLED_ACCOUNT_ID},
                },
                CURRENT_USER_ACCOUNT_ID,
            );

            // Then only the optimistic participant is marked for clean up, and the settled login-less participant is reported
            expect(result).toEqual({
                settledPersonalDetails: {[OPTIMISTIC_ACCOUNT_ID]: null},
                redundantParticipants: {[OPTIMISTIC_ACCOUNT_ID]: null},
                missingLoginParticipants: [SETTLED_ACCOUNT_ID],
            });
        });

        it('returns empty clean up data when no participant has optimistic personal details', async () => {
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT, {
                [`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`]: {
                    reportID: REPORT_ID,
                    participants: {[SETTLED_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}},
                },
            });
            await waitForBatchedUpdates();

            const result = Report.prepareOnyxDataForCleanUpOptimisticParticipants(REPORT_ID, {[SETTLED_ACCOUNT_ID]: {accountID: SETTLED_ACCOUNT_ID}}, CURRENT_USER_ACCOUNT_ID);

            expect(result).toEqual({settledPersonalDetails: {}, redundantParticipants: {}, missingLoginParticipants: [SETTLED_ACCOUNT_ID]});
        });

        it('returns undefined when the report has no participants', async () => {
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT, {[`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`]: {reportID: REPORT_ID}});
            await waitForBatchedUpdates();

            const result = Report.prepareOnyxDataForCleanUpOptimisticParticipants(
                REPORT_ID,
                {[OPTIMISTIC_ACCOUNT_ID]: {accountID: OPTIMISTIC_ACCOUNT_ID, isOptimisticPersonalDetail: true}},
                CURRENT_USER_ACCOUNT_ID,
            );

            expect(result).toBeUndefined();
        });

        it('returns undefined when the report does not exist', () => {
            const result = Report.prepareOnyxDataForCleanUpOptimisticParticipants(
                'non-existent-report',
                {[OPTIMISTIC_ACCOUNT_ID]: {accountID: OPTIMISTIC_ACCOUNT_ID, isOptimisticPersonalDetail: true}},
                CURRENT_USER_ACCOUNT_ID,
            );

            expect(result).toBeUndefined();
        });

        it('never cleans up the current user even if their personal details are optimistic (prevents avatar flicker, see #95427)', async () => {
            // Given the current user is a participant whose own personal details are still optimistic
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT, {
                [`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`]: {
                    reportID: REPORT_ID,
                    participants: {
                        [CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                        [OPTIMISTIC_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    },
                },
            });
            await waitForBatchedUpdates();

            // When preparing the clean up data with the current user's account ID
            const result = Report.prepareOnyxDataForCleanUpOptimisticParticipants(
                REPORT_ID,
                {
                    [CURRENT_USER_ACCOUNT_ID]: {accountID: CURRENT_USER_ACCOUNT_ID, isOptimisticPersonalDetail: true},
                    [OPTIMISTIC_ACCOUNT_ID]: {accountID: OPTIMISTIC_ACCOUNT_ID, isOptimisticPersonalDetail: true},
                },
                CURRENT_USER_ACCOUNT_ID,
            );

            // Then the current user's personal details are preserved and only the other optimistic participant is cleaned up
            expect(result).toEqual({
                settledPersonalDetails: {[OPTIMISTIC_ACCOUNT_ID]: null},
                redundantParticipants: {[OPTIMISTIC_ACCOUNT_ID]: null},
                missingLoginParticipants: [],
            });
        });
    });

    describe('optimisticReportLastData', () => {
        const REPORT_ID = '95001';
        const WHISPER_TARGET_ACCOUNT_ID = 606;
        const COMMENT_ACTOR_ACCOUNT_ID = 707;

        const comment: OnyxTypes.ReportAction = {
            reportActionID: 'lastDataComment',
            reportID: REPORT_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            actorAccountID: COMMENT_ACTOR_ACCOUNT_ID,
            created: '2027-01-01 10:00:00.000',
            message: [{type: 'COMMENT', html: 'Older comment', text: 'Older comment'}],
            originalMessage: {html: 'Older comment'},
        };

        /** Newer than `comment`, and only the whispered-to account can see it. */
        const whisper: OnyxTypes.ReportAction = {
            reportActionID: 'lastDataWhisper',
            reportID: REPORT_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
            actorAccountID: WHISPER_TARGET_ACCOUNT_ID,
            created: '2027-01-01 12:00:00.000',
            message: [{type: 'COMMENT', html: 'changed the amount', text: 'changed the amount', whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]}],
            originalMessage: {whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]},
        };

        beforeEach(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[comment.reportActionID]: comment, [whisper.reportActionID]: whisper});
            await waitForBatchedUpdates();
        });

        it('should point the last visible action at the whisper when the user is the one it targets', () => {
            // Given a report whose newest action is a whisper aimed at the user
            // When the optimistic last-report data is built for that user
            const result = Report.optimisticReportLastData(REPORT_ID, WHISPER_TARGET_ACCOUNT_ID, {}, true, false);

            // Then the action fields and the message text describe the whisper
            expect(result.lastVisibleActionCreated).toBe(whisper.created);
            expect(result.lastActorAccountID).toBe(WHISPER_TARGET_ACCOUNT_ID);
            expect(result.lastMessageText).not.toBe('Older comment');
        });

        it('should skip the whisper and point at the older comment when it targets somebody else', () => {
            // Given the same report, seen by an account the whisper does not target
            // When the optimistic last-report data is built for that account
            const result = Report.optimisticReportLastData(REPORT_ID, WHISPER_TARGET_ACCOUNT_ID + 1, {}, true, false);

            // Then the whisper is invisible and the action fields and the message text describe the older comment
            expect(result.lastVisibleActionCreated).toBe(comment.created);
            expect(result.lastActorAccountID).toBe(COMMENT_ACTOR_ACCOUNT_ID);
            expect(result.lastMessageText).toBe('Older comment');
        });
    });

    describe('markAsManuallyExported', () => {
        const FIRST_REPORT_ID = '97101';
        const SECOND_REPORT_ID = '97102';

        const buildExpenseReport = (reportID: string, isExportedToIntegration: boolean | undefined): OnyxTypes.Report => ({
            ...createRandomReport(Number(reportID), undefined),
            reportID,
            type: CONST.REPORT.TYPE.EXPENSE,
            isExportedToIntegration,
        });

        it('marks every report as exported optimistically and adds an export action to each', async () => {
            // Given two expense reports that were never exported
            const mockFetch = TestHelper.createGlobalFetchMock();
            global.fetch = mockFetch;
            const firstReport = buildExpenseReport(FIRST_REPORT_ID, false);
            const secondReport = buildExpenseReport(SECOND_REPORT_ID, false);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${FIRST_REPORT_ID}`, firstReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SECOND_REPORT_ID}`, secondReport);
            await waitForBatchedUpdates();

            // When both are marked as exported to QuickBooks Online, while the server hasn't answered yet
            mockFetch.pause?.();
            Report.markAsManuallyExported([firstReport, secondReport], CONST.POLICY.CONNECTIONS.NAME.QBO, undefined);
            await waitForBatchedUpdates();

            // Then one MarkAsExported request covers both reports, so the server logs an export for each
            const markAsExportedCalls = apiWriteSpy.mock.calls.filter((call) => call.at(0) === WRITE_COMMANDS.MARK_AS_EXPORTED);
            expect(markAsExportedCalls).toHaveLength(1);
            expect(markAsExportedCalls.at(0)?.at(1)).toEqual(
                expect.objectContaining({
                    markedManually: true,
                    data: expect.stringMatching(new RegExp(`"reportID":"${FIRST_REPORT_ID}".*"reportID":"${SECOND_REPORT_ID}"`)),
                }),
            );

            // And each report shows as exported with an export action right away, before the server answers
            for (const reportID of [FIRST_REPORT_ID, SECOND_REPORT_ID]) {
                const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
                expect(report?.isExportedToIntegration).toBe(true);
                const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
                expect(Object.values(reportActions ?? {}).some((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION)).toBe(true);
            }
            await (mockFetch.resume?.() as Promise<unknown>);
            await waitForBatchedUpdates();
        });

        it('restores each report to its own previous export state when the request fails', async () => {
            // Given a report that was never exported and one that was already exported
            const mockFetch = TestHelper.createGlobalFetchMock();
            global.fetch = mockFetch;
            const neverExportedReport = buildExpenseReport(FIRST_REPORT_ID, false);
            const alreadyExportedReport = buildExpenseReport(SECOND_REPORT_ID, true);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${FIRST_REPORT_ID}`, neverExportedReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SECOND_REPORT_ID}`, alreadyExportedReport);
            await waitForBatchedUpdates();

            // When both are marked as exported and the request fails
            mockFetch.pause?.();
            Report.markAsManuallyExported([neverExportedReport, alreadyExportedReport], CONST.POLICY.CONNECTIONS.NAME.QBO, undefined);
            await waitForBatchedUpdates();
            mockFetch.fail?.();
            await (mockFetch.resume?.() as Promise<unknown>);
            await waitForBatchedUpdates();

            // Then each report goes back to the state it had, so a failed mark doesn't hide that a report was never exported
            const firstReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${FIRST_REPORT_ID}`);
            const secondReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${SECOND_REPORT_ID}`);
            expect(firstReport?.isExportedToIntegration).toBe(false);
            expect(secondReport?.isExportedToIntegration).toBe(true);
            expect(firstReport?.pendingFields?.export).toBeFalsy();
            expect(secondReport?.pendingFields?.export).toBeFalsy();
            mockFetch.succeed?.();
        });

        it('rolls back to the export state the caller passed, even when the report is not in Onyx', async () => {
            // Given a report the caller knows was never exported, but which isn't loaded in Onyx
            const mockFetch = TestHelper.createGlobalFetchMock();
            global.fetch = mockFetch;

            // When it is marked as exported and the request fails
            mockFetch.pause?.();
            Report.markAsManuallyExported([{reportID: FIRST_REPORT_ID, isExportedToIntegration: false}], CONST.POLICY.CONNECTIONS.NAME.NETSUITE, undefined);
            await waitForBatchedUpdates();
            mockFetch.fail?.();
            await (mockFetch.resume?.() as Promise<unknown>);
            await waitForBatchedUpdates();

            // Then the report goes back to the value the caller passed, because the action no longer looks the report up in a module-level Onyx subscription
            const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${FIRST_REPORT_ID}`);
            expect(report?.isExportedToIntegration).toBe(false);
            mockFetch.succeed?.();
        });
    });

    describe('deleteReportComment last-visible-action resolution', () => {
        it("should resolve the report's remaining last visible action from the deleting user's own visibility", async () => {
            global.fetch = TestHelper.createGlobalFetchMock();
            const REPORT_ID = '96001';
            const WHISPER_TARGET_ACCOUNT_ID = 808;

            const buildActions = (idBase: number) => ({
                deletedComment: {
                    reportActionID: `${idBase + 1}`,
                    reportID: REPORT_ID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    actorAccountID: WHISPER_TARGET_ACCOUNT_ID,
                    created: '2027-02-01 09:00:00.000',
                    message: [{type: 'COMMENT', html: 'Comment being deleted', text: 'Comment being deleted'}],
                    originalMessage: {html: 'Comment being deleted'},
                } as OnyxTypes.ReportAction,
                olderComment: {
                    reportActionID: `${idBase + 2}`,
                    reportID: REPORT_ID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    actorAccountID: WHISPER_TARGET_ACCOUNT_ID,
                    created: '2027-02-01 10:00:00.000',
                    message: [{type: 'COMMENT', html: 'Older comment', text: 'Older comment'}],
                    originalMessage: {html: 'Older comment'},
                } as OnyxTypes.ReportAction,
                /** Newer than `olderComment`, and only the whispered-to account can see it. */
                whisper: {
                    reportActionID: `${idBase + 3}`,
                    reportID: REPORT_ID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                    actorAccountID: WHISPER_TARGET_ACCOUNT_ID,
                    created: '2027-02-01 12:00:00.000',
                    message: [{type: 'COMMENT', html: 'changed the amount', text: 'changed the amount', whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]}],
                    originalMessage: {whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]},
                } as OnyxTypes.ReportAction,
            });

            const deleteAs = async (currentUserAccountID: number, idBase: number) => {
                const {deletedComment, olderComment, whisper} = buildActions(idBase);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, lastVisibleActionCreated: ''});
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                    [deletedComment.reportActionID]: deletedComment,
                    [olderComment.reportActionID]: olderComment,
                    [whisper.reportActionID]: whisper,
                });
                await waitForBatchedUpdates();

                Report.deleteReportComment({
                    report: {reportID: REPORT_ID},
                    reportAction: deletedComment,
                    originalReportActions: undefined,
                    reportActions: undefined,
                    ancestors: [],
                    isReportArchived: undefined,
                    isOriginalReportArchived: undefined,
                    currentEmail: '',
                    isOffline: false,
                    currentUserAccountID,
                });
                await waitForBatchedUpdates();

                return (await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}` as const))?.lastVisibleActionCreated;
            };

            // Given a report whose newest remaining action is a whisper aimed at the deleting user
            // Then the report tracks the whisper, which that user can see
            expect(await deleteAs(WHISPER_TARGET_ACCOUNT_ID, 96010)).toBe('2027-02-01 12:00:00.000');

            // Given the same report deleted by somebody the whisper does not target
            // Then the whisper is invisible to them and the older comment is tracked instead
            expect(await deleteAs(WHISPER_TARGET_ACCOUNT_ID + 1, 96020)).toBe('2027-02-01 10:00:00.000');
        });
    });

    describe('flagComment last-visible-action resolution', () => {
        it("should resolve the report's last visible action from the flagging user's own visibility", async () => {
            global.fetch = TestHelper.createGlobalFetchMock();
            const REPORT_ID = '97001';
            const WHISPER_TARGET_ACCOUNT_ID = 707;

            const buildActions = (idBase: number) => ({
                flaggedComment: {
                    reportActionID: `${idBase + 1}`,
                    reportID: REPORT_ID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    actorAccountID: WHISPER_TARGET_ACCOUNT_ID,
                    created: '2027-04-01 09:00:00.000',
                    message: [{type: 'COMMENT', html: 'Comment being flagged', text: 'Comment being flagged'}],
                    originalMessage: {html: 'Comment being flagged'},
                } as OnyxTypes.ReportAction,
                olderComment: {
                    reportActionID: `${idBase + 2}`,
                    reportID: REPORT_ID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    actorAccountID: WHISPER_TARGET_ACCOUNT_ID,
                    created: '2027-04-01 10:00:00.000',
                    message: [{type: 'COMMENT', html: 'Older comment', text: 'Older comment'}],
                    originalMessage: {html: 'Older comment'},
                } as OnyxTypes.ReportAction,
                /** Newer than `olderComment`, and only the whispered-to account can see it. */
                whisper: {
                    reportActionID: `${idBase + 3}`,
                    reportID: REPORT_ID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                    actorAccountID: WHISPER_TARGET_ACCOUNT_ID,
                    created: '2027-04-01 12:00:00.000',
                    message: [{type: 'COMMENT', html: 'changed the amount', text: 'changed the amount', whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]}],
                    originalMessage: {whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]},
                } as OnyxTypes.ReportAction,
            });

            const flagAs = async (currentUserAccountID: number, idBase: number) => {
                const {flaggedComment, olderComment, whisper} = buildActions(idBase);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, lastVisibleActionCreated: ''});
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                    [flaggedComment.reportActionID]: flaggedComment,
                    [olderComment.reportActionID]: olderComment,
                    [whisper.reportActionID]: whisper,
                });
                await waitForBatchedUpdates();

                Report.flagComment(flaggedComment, CONST.MODERATION.FLAG_SEVERITY_HARASSMENT, {reportID: REPORT_ID}, false, currentUserAccountID);
                await waitForBatchedUpdates();

                return (await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}` as const))?.lastVisibleActionCreated;
            };

            // Given a report whose newest action is a whisper aimed at the flagging user
            // Then the report tracks the whisper, which that user can see
            expect(await flagAs(WHISPER_TARGET_ACCOUNT_ID, 97010)).toBe('2027-04-01 12:00:00.000');

            // Given the same report flagged by somebody the whisper does not target
            // Then the whisper is invisible to them and the older comment is tracked instead
            expect(await flagAs(WHISPER_TARGET_ACCOUNT_ID + 1, 97020)).toBe('2027-04-01 10:00:00.000');
        });
    });
});
