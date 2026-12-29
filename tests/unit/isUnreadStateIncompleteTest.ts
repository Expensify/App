import isUnreadStateIncomplete from '@libs/isUnreadStateIncomplete';

import CONST from '@src/CONST';
import type {Report, ReportAction} from '@src/types/onyx';

import createMock from '../utils/createMock';

const READ_TIME = '2026-12-20 10:00:00.000';
const BEFORE_READ_TIME = '2026-12-20 09:00:00.000';
const UNREAD_TIME = '2026-12-20 11:00:00.000';
const NEWEST_TIME = '2026-12-20 12:00:00.000';

function makeAction(created: string, actionName: ReportAction['actionName'] = CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT) {
    return createMock<ReportAction>({reportActionID: created, actionName, created});
}

const unreadReport: Report = {reportID: '1', lastReadTime: READ_TIME, lastVisibleActionCreated: NEWEST_TIME};

describe('isUnreadStateIncomplete', () => {
    it.each([
        ['the report is not stored', undefined, []],
        ['the read time is not stored', {reportID: '1', lastVisibleActionCreated: BEFORE_READ_TIME}, [makeAction(BEFORE_READ_TIME)]],
        ['no action is stored', unreadReport, []],
        ['the newest comment is not stored', unreadReport, [makeAction(UNREAD_TIME), makeAction(BEFORE_READ_TIME)]],
        ['only the newest comment is stored', unreadReport, [makeAction(NEWEST_TIME)]],
    ])('is true when %s', (_name, report, reportActions) => {
        // Given stored data that can hide a comment the user has not read

        // When the report is about to show before OpenReport answers
        const isIncomplete = isUnreadStateIncomplete(report, reportActions);

        // Then the report has to wait, because a read now would also cover the comment that is not on screen
        expect(isIncomplete).toBe(true);
    });

    it.each([
        ['the report is read, whatever is stored', {...unreadReport, lastReadTime: NEWEST_TIME}, []],
        ['the actions reach from the read time to the newest comment', unreadReport, [makeAction(NEWEST_TIME), makeAction(BEFORE_READ_TIME)]],
        [
            'the report was never read and is stored from its first action',
            {...unreadReport, lastReadTime: BEFORE_READ_TIME},
            [makeAction(NEWEST_TIME), makeAction(UNREAD_TIME, CONST.REPORT.ACTIONS.TYPE.CREATED)],
        ],
    ])('is false when %s', (_name, report, reportActions) => {
        // Given stored data that shows everything the user has not read

        // When the report is about to show before OpenReport answers
        const isIncomplete = isUnreadStateIncomplete(report, reportActions);

        // Then nothing has to wait, so reading stored comments works offline as before
        expect(isIncomplete).toBe(false);
    });
});
