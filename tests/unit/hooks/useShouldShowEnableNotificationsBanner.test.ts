import {act, renderHook, waitFor} from '@testing-library/react-native';

import type * as AddWindowFocusListenerWebModule from '@libs/addWindowFocusListener/index.web';
import type {NotificationPermissionStatus} from '@libs/Notification/notificationPermission/types';

import useShouldShowEnableNotificationsBanner from '@pages/inbox/report/useShouldShowEnableNotificationsBanner';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const CONCIERGE_REPORT_ID = '1';
const OTHER_REPORT_ID = '2';
const CURRENT_USER_ACCOUNT_ID = 100;
const REPORT_ACTIONS_KEY = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${CONCIERGE_REPORT_ID}` as const;

const acceptedMessage: ReportAction = {
    reportActionID: '1',
    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
    actorAccountID: CURRENT_USER_ACCOUNT_ID,
    created: '2026-12-01 10:00:00.000',
};

async function setReportActions(actions: ReportAction[]) {
    await Onyx.set(REPORT_ACTIONS_KEY, Object.fromEntries(actions.map((action) => [action.reportActionID, action])));
    await waitForBatchedUpdates();
}

const conciergeReport = {reportID: CONCIERGE_REPORT_ID} as Report;
const otherReport = {reportID: OTHER_REPORT_ID} as Report;

let mockCurrentPermission: NotificationPermissionStatus = 'default';

jest.mock('@libs/Notification/notificationPermission', () => ({
    __esModule: true,
    default: {
        getStatusSync: () => mockCurrentPermission,
        getStatus: () => Promise.resolve(mockCurrentPermission),
        request: () => Promise.resolve(mockCurrentPermission),
    },
}));

// The banner only shows on web, and Jest resolves the bare path to the .native file.
jest.mock('@libs/addWindowFocusListener', () => jest.requireActual<typeof AddWindowFocusListenerWebModule>('@libs/addWindowFocusListener/index.web'));

describe('useShouldShowEnableNotificationsBanner', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockCurrentPermission = 'default';
        await Onyx.clear();
        await Onyx.merge(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
        await setReportActions([acceptedMessage]);
    });

    it('returns false when the report is undefined', async () => {
        // Given no report is open.
        // When eligibility is read.
        const {result} = renderHook(() => useShouldShowEnableNotificationsBanner(undefined, CURRENT_USER_ACCOUNT_ID));
        // Then a message in Concierge cannot enable a banner elsewhere.
        await waitFor(() => expect(result.current).toBe(false));
    });

    it('returns false in a non-Concierge report', async () => {
        // Given an accepted message exists in Concierge.
        // When another report is open.
        const {result} = renderHook(() => useShouldShowEnableNotificationsBanner(otherReport, CURRENT_USER_ACCOUNT_ID));
        // Then the banner remains limited to Concierge.
        await waitFor(() => expect(result.current).toBe(false));
    });

    it('returns false when the user has already dismissed the banner this session', async () => {
        // Given a qualifying message and a dismissed banner.
        await Onyx.set(ONYXKEYS.RAM_ONLY_HAS_DISMISSED_CONCIERGE_NOTIFICATION_BANNER, true);
        // When Concierge opens again in the same session.
        const {result} = renderHook(() => useShouldShowEnableNotificationsBanner(conciergeReport, CURRENT_USER_ACCOUNT_ID));
        // Then sending does not override dismissal.
        await waitFor(() => expect(result.current).toBe(false));
    });

    it('returns false when notifications are already granted', async () => {
        // Given a qualifying message and permission already granted.
        mockCurrentPermission = 'granted';
        // When Concierge opens.
        const {result} = renderHook(() => useShouldShowEnableNotificationsBanner(conciergeReport, CURRENT_USER_ACCOUNT_ID));
        // Then there is no need to offer notifications.
        await waitFor(() => expect(result.current).toBe(false));
    });

    it('returns false when notifications are denied', async () => {
        // Given a qualifying message and permission denied.
        mockCurrentPermission = 'denied';
        // When Concierge opens.
        const {result} = renderHook(() => useShouldShowEnableNotificationsBanner(conciergeReport, CURRENT_USER_ACCOUNT_ID));
        // Then sending does not override browser permission.
        await waitFor(() => expect(result.current).toBe(false));
    });

    it('returns true in the Concierge report when permission is default and not dismissed', async () => {
        // Given an accepted user message and undecided permission.
        // When Concierge opens without a session dismissal.
        const {result} = renderHook(() => useShouldShowEnableNotificationsBanner(conciergeReport, CURRENT_USER_ACCOUNT_ID));
        // Then all eligibility conditions are met.
        await waitFor(() => expect(result.current).toBe(true));
    });

    it('shows the Concierge banner on the initial render so the chat opens with its final viewport height', () => {
        // Given notification permission is undecided and an accepted user message is already in Onyx.
        mockCurrentPermission = 'default';

        // When Concierge opens, the list and footer measure their initial layout together.
        const {result} = renderHook(() => useShouldShowEnableNotificationsBanner(conciergeReport, CURRENT_USER_ACCOUNT_ID));

        // Then the banner must occupy space before the list positions itself at the latest message.
        expect(result.current).toBe(true);
    });

    it('hides the banner when the window gets focus after notifications were allowed elsewhere', async () => {
        // Given the banner is visible because permission is undecided.
        const {result} = renderHook(() => useShouldShowEnableNotificationsBanner(conciergeReport, CURRENT_USER_ACCOUNT_ID));
        await act(waitForBatchedUpdates);
        expect(result.current).toBe(true);

        // When the user allows notifications in the browser's site settings and returns to the tab.
        mockCurrentPermission = 'granted';
        await act(async () => {
            window.dispatchEvent(new Event('focus'));
            await waitForBatchedUpdates();
        });

        // Then the banner goes away, because the permission has to be read again without a remount.
        expect(result.current).toBe(false);
    });

    it.each<{name: string; actions: ReportAction[]}>([
        {name: 'no messages', actions: []},
        {name: 'only report creation', actions: [{...acceptedMessage, actionName: CONST.REPORT.ACTIONS.TYPE.CREATED}]},
        {name: 'only proactive Concierge messages', actions: [{...acceptedMessage, actorAccountID: CONST.ACCOUNT_ID.CONCIERGE}]},
        {name: 'an optimistic first send', actions: [{...acceptedMessage, isOptimisticAction: true}]},
        {name: 'a pending first add', actions: [{...acceptedMessage, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}]},
        {
            name: 'a failed first send',
            actions: [{...acceptedMessage, isOptimisticAction: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, errors: {send: 'Failed to send'}}],
        },
        {
            name: 'an offline first send edited before acknowledgement',
            actions: [{...acceptedMessage, isOptimisticAction: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}],
        },
    ])('stays hidden with $name', async ({actions}) => {
        // Given no acknowledged user add exists in Concierge.
        await setReportActions(actions);
        // When Concierge opens.
        const {result} = renderHook(() => useShouldShowEnableNotificationsBanner(conciergeReport, CURRENT_USER_ACCOUNT_ID));
        // Then creation, incoming messages and unaccepted sends cannot qualify.
        expect(result.current).toBe(false);
    });

    it('does not qualify an unsent draft', async () => {
        // Given the user has not sent anything.
        await setReportActions([]);
        const {result} = renderHook(() => useShouldShowEnableNotificationsBanner(conciergeReport, CURRENT_USER_ACCOUNT_ID));
        // When the user types a draft without sending.
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${CONCIERGE_REPORT_ID}`, 'An unsent question');
        await waitForBatchedUpdates();
        // Then the banner remains hidden.
        expect(result.current).toBe(false);
    });

    it('becomes eligible only when the first add is acknowledged, including attachments', async () => {
        // Given an attachment queued while offline.
        await setReportActions([{...acceptedMessage, isAttachmentOnly: true, isOptimisticAction: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}]);
        const {result} = renderHook(() => useShouldShowEnableNotificationsBanner(conciergeReport, CURRENT_USER_ACCOUNT_ID));
        expect(result.current).toBe(false);
        // When the add succeeds and its optimistic markers are cleared.
        await Onyx.merge(REPORT_ACTIONS_KEY, {[acceptedMessage.reportActionID]: {pendingAction: null, isOptimisticAction: null}});
        await waitForBatchedUpdates();
        // Then the mounted hook becomes eligible without another user action.
        expect(result.current).toBe(true);
    });

    it('stays eligible after Concierge replies and the accepted user message is deleted', async () => {
        // Given an accepted user message.
        const {result} = renderHook(() => useShouldShowEnableNotificationsBanner(conciergeReport, CURRENT_USER_ACCOUNT_ID));
        expect(result.current).toBe(true);
        // When Concierge replies and the user deletes their message.
        await setReportActions([
            {...acceptedMessage, message: [{type: 'COMMENT', html: '', text: '', isEdited: true}], pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
            {...acceptedMessage, reportActionID: '2', actorAccountID: CONST.ACCOUNT_ID.CONCIERGE},
        ]);
        // Then deletion does not undo an acknowledged send, even after reopening.
        expect(result.current).toBe(true);
        await Onyx.merge(REPORT_ACTIONS_KEY, {[acceptedMessage.reportActionID]: {pendingAction: null}});
        await waitForBatchedUpdates();
        const reopened = renderHook(() => useShouldShowEnableNotificationsBanner(conciergeReport, CURRENT_USER_ACCOUNT_ID));
        expect(reopened.result.current).toBe(true);
    });

    it.each([CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE])('keeps an accepted message eligible despite a failed %s', async (pendingAction) => {
        // Given an acknowledged message with an error from a later edit or deletion, not from adding it.
        await setReportActions([{...acceptedMessage, pendingAction, errors: {change: 'Failed to change message'}}]);
        // When Concierge opens.
        const {result} = renderHook(() => useShouldShowEnableNotificationsBanner(conciergeReport, CURRENT_USER_ACCOUNT_ID));
        // Then unrelated action errors do not erase evidence of the accepted add.
        expect(result.current).toBe(true);
    });

    it('updates eligibility when switching between reports and user identities', () => {
        // Given an accepted Concierge message, while another report is open.
        const {result, rerender} = renderHook(({report, accountID}) => useShouldShowEnableNotificationsBanner(report, accountID), {
            initialProps: {report: otherReport, accountID: CURRENT_USER_ACCOUNT_ID},
        });
        expect(result.current).toBe(false);
        // When the report or current-user identity changes without remounting.
        rerender({report: conciergeReport, accountID: CURRENT_USER_ACCOUNT_ID});
        expect(result.current).toBe(true);
        rerender({report: conciergeReport, accountID: CURRENT_USER_ACCOUNT_ID + 1});
        // Then only the author of an accepted message qualifies.
        expect(result.current).toBe(false);
    });
});
