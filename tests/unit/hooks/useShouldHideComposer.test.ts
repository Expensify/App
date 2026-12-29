import {act, renderHook} from '@testing-library/react-native';

import useShouldHideComposer from '@pages/inbox/report/useShouldHideComposer';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

const REPORT_KEY = `${ONYXKEYS.COLLECTION.REPORT}1` as const;
const PARENT_REPORT_KEY = `${ONYXKEYS.COLLECTION.REPORT}2` as const;
const PARENT_ACTIONS_KEY = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}2` as const;
const PARENT_ACTION_ID = '3';
const POLICY_KEY = `${ONYXKEYS.COLLECTION.POLICY}1` as const;

describe('useShouldHideComposer', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    afterEach(() => act(() => Onyx.clear()));

    it('shows the composer in an admins-only room once the user becomes a workspace admin', async () => {
        // Given a member viewing a room where only admins can post
        await Onyx.merge(POLICY_KEY, {id: '1', role: CONST.POLICY.ROLE.USER});
        await Onyx.merge(REPORT_KEY, {reportID: '1', type: CONST.REPORT.TYPE.CHAT, policyID: '1', writeCapability: CONST.REPORT.WRITE_CAPABILITIES.ADMINS});
        const {result} = renderHook(() => useShouldHideComposer('1'));
        expect(result.current).toBe(true);

        // When only their workspace role changes, because the report itself gets no update
        await act(() => Onyx.merge(POLICY_KEY, {role: CONST.POLICY.ROLE.ADMIN}));

        // Then they can post without reopening the room
        expect(result.current).toBe(false);
    });

    it('hides the composer once the open expense report is being deleted', async () => {
        // Given an expense report whose preview lives in the workspace chat
        await Onyx.merge(PARENT_ACTIONS_KEY, {[PARENT_ACTION_ID]: {reportActionID: PARENT_ACTION_ID, actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW}});
        await Onyx.merge(REPORT_KEY, {reportID: '1', type: CONST.REPORT.TYPE.EXPENSE, parentReportID: '2', parentReportActionID: PARENT_ACTION_ID});
        const {result} = renderHook(() => useShouldHideComposer('1'));
        expect(result.current).toBe(false);

        // When the deletion marks only the preview, because the report itself gets no update
        await act(() => Onyx.merge(PARENT_ACTIONS_KEY, {[PARENT_ACTION_ID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}}));

        // Then nobody can comment on a report that is going away
        expect(result.current).toBe(true);
    });

    it('shows the composer in an archived expense thread once its expense report loads', async () => {
        // Given an archived thread that looks like an ordinary chat because its parent report is not loaded yet
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}1`, {private_isArchived: '2026-01-01'});
        await Onyx.merge(PARENT_ACTIONS_KEY, {
            [PARENT_ACTION_ID]: {
                reportActionID: PARENT_ACTION_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: '1'},
            },
        });
        await Onyx.merge(REPORT_KEY, {reportID: '1', type: CONST.REPORT.TYPE.CHAT, parentReportID: '2', parentReportActionID: PARENT_ACTION_ID});
        const {result} = renderHook(() => useShouldHideComposer('1'));
        expect(result.current).toBe(true);

        // When the parent arrives and shows the thread belongs to an expense
        await act(() => Onyx.merge(PARENT_REPORT_KEY, {reportID: '2', type: CONST.REPORT.TYPE.EXPENSE}));

        // Then the composer appears, because archiving a workspace does not close its expenses to comments
        expect(result.current).toBe(false);
    });

    it('keeps the composer in an archived expense report', async () => {
        // Given an expense report whose workspace was archived
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}1`, {private_isArchived: '2026-01-01'});
        await Onyx.merge(REPORT_KEY, {reportID: '1', type: CONST.REPORT.TYPE.EXPENSE});

        // When the report is opened
        const {result} = renderHook(() => useShouldHideComposer('1'));

        // Then people can still discuss it, because archiving a workspace only closes its rooms
        expect(result.current).toBe(false);
    });
});
