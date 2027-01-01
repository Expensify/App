import {act, renderHook} from '@testing-library/react-native';

import useConciergeTabIndicatorStatus from '@hooks/useConciergeTabIndicatorStatus';
import useTheme from '@hooks/useTheme';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAttributesDerivedValue} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const CONCIERGE_REPORT_ID = '100';
const THREAD_ID = '10';

const mockReportAttributes: ReportAttributesDerivedValue = {reports: {}, locale: null};

jest.mock('@hooks/useReportAttributes', () => ({
    useReportAttributesSelector: <TOutput>(selector: (attributes: ReportAttributesDerivedValue) => TOutput) => selector(mockReportAttributes),
}));

function setBrickRoad(reportID: string, brickRoadStatus: ReportAttributesDerivedValue['reports'][string]['brickRoadStatus']) {
    mockReportAttributes.reports[reportID] = {reportName: '', isEmpty: false, brickRoadStatus, requiresAttention: false, reportErrors: {}};
}

describe('useConciergeTabIndicatorStatus', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockReportAttributes.reports = {};
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
            await Onyx.set(ONYXKEYS.DERIVED.RAM_ONLY_CONCIERGE_THREADS, {lastActivities: {[THREAD_ID]: '2026-12-07 10:00:00.000'}, conciergeReportID: CONCIERGE_REPORT_ID, accountID: 1});
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('shows nothing when no Concierge conversation needs attention', () => {
        // Given Concierge conversations without errors, open tasks or unread messages
        // When the status is read
        const {result} = renderHook(() => useConciergeTabIndicatorStatus());

        // Then there is no dot, because nothing waits on the user
        expect(result.current).toEqual({status: undefined, indicatorColor: undefined});
    });

    it('shows green for an open task and red once a thread has an error', () => {
        const {result: theme} = renderHook(() => useTheme());
        // Given an open onboarding task, which sets the status of the Concierge DM
        setBrickRoad(CONCIERGE_REPORT_ID, CONST.BRICK_ROAD_INDICATOR_STATUS.INFO);

        // When the status is read before and after a thread fails
        const {result: withTask} = renderHook(() => useConciergeTabIndicatorStatus());
        setBrickRoad(THREAD_ID, CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
        const {result: withError} = renderHook(() => useConciergeTabIndicatorStatus());

        // Then the task shows, because the Inbox hides these chats, and the error wins over it
        expect(withTask.current).toEqual({status: CONST.BRICK_ROAD_INDICATOR_STATUS.INFO, indicatorColor: theme.current.iconSuccessFill});
        expect(withError.current).toEqual({status: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR, indicatorColor: theme.current.danger});
    });
});
