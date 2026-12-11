import {approveTripsCountSelector} from '@hooks/useApproveTripsCount';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

describe('approveTripsCountSelector', () => {
    it('counts the trip rooms waiting on the user, once per trip', () => {
        // Given two trip rooms waiting on the user, a trip room that no longer does, and an expense report waiting on them
        const reports = {
            [`${ONYXKEYS.COLLECTION.REPORT}1`]: {reportID: '1', chatType: CONST.REPORT.CHAT_TYPE.TRIP_ROOM, hasOutstandingChildRequest: true},
            [`${ONYXKEYS.COLLECTION.REPORT}2`]: {reportID: '2', chatType: CONST.REPORT.CHAT_TYPE.TRIP_ROOM, hasOutstandingChildRequest: true},
            [`${ONYXKEYS.COLLECTION.REPORT}3`]: {reportID: '3', chatType: CONST.REPORT.CHAT_TYPE.TRIP_ROOM, hasOutstandingChildRequest: false},
            [`${ONYXKEYS.COLLECTION.REPORT}4`]: {reportID: '4', type: CONST.REPORT.TYPE.EXPENSE, hasOutstandingChildRequest: true},
        };

        // When the Needs approval badge counts them
        // Then only the trip rooms still waiting count, since the expense report belongs to the expense Needs approval
        expect(approveTripsCountSelector(reports)).toBe(2);
        expect(approveTripsCountSelector(undefined)).toBe(0);
    });
});
