import {findSelfDMReport} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import {createRandomReport} from '../utils/collections/reports';

const buildSelfDM = (index: number, overrides: Partial<Report> = {}): Report => ({...createRandomReport(index, CONST.REPORT.CHAT_TYPE.SELF_DM), ownerAccountID: 1, ...overrides});
const toCollection = (reports: Report[]) => Object.fromEntries(reports.map((report) => [`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report]));
const PENDING = {pendingFields: {createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}};

describe('findSelfDMReport', () => {
    it('should prefer a confirmed self-DM over a pending one', () => {
        // Given a pending self-DM listed before the confirmed one
        const reports = toCollection([buildSelfDM(1, PENDING), buildSelfDM(2)]);

        // When the self-DM is looked up
        // Then it is the confirmed one, because the server may not know the other
        expect(findSelfDMReport(reports)?.reportID).toBe('2');
    });

    it('should return the pending self-DM when it is the only one', () => {
        // Given only a pending self-DM
        const reports = toCollection([buildSelfDM(1, PENDING)]);

        // When the self-DM is looked up
        // Then it is found, because the app would create a second one otherwise
        expect(findSelfDMReport(reports)?.reportID).toBe('1');
    });

    it('should skip threads, replaced self-DMs and self-DMs of other owners', () => {
        // Given reports that look like the user's self-DM, but are a thread, a replaced self-DM and another user's self-DM
        const reports = toCollection([buildSelfDM(1, {parentReportID: '4', parentReportActionID: '10'}), buildSelfDM(2, {preexistingReportID: '4'}), buildSelfDM(3, {ownerAccountID: 2})]);

        // When the user's self-DM is looked up
        // Then none is returned, because expenses must not go to any of them
        expect(findSelfDMReport(reports, 1)).toBeUndefined();
    });

    it('should accept any owner when none is given', () => {
        // Given a self-DM without an owner
        const reports = toCollection([buildSelfDM(1, {ownerAccountID: undefined})]);

        // When the self-DM is looked up without an owner
        // Then it is found, because some callers do not know the current user
        expect(findSelfDMReport(reports)?.reportID).toBe('1');
    });
});
