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

    it('is false for a report the user created on this device', () => {
        // Given a report created offline, which has no read time and a first action that is still pending
        const createdAction = {...makeAction(NEWEST_TIME, CONST.REPORT.ACTIONS.TYPE.CREATED), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD};

        // When it is opened before it reaches the server
        const isIncomplete = isUnreadStateIncomplete({reportID: '1', lastVisibleActionCreated: NEWEST_TIME}, [createdAction]);

        // Then nothing has to wait, because the server has no comments that are missing here
        expect(isIncomplete).toBe(false);
    });

    describe('for the thread of a one-expense report that was read', () => {
        const expenseReport: Report = {reportID: '2', lastReadTime: UNREAD_TIME};

        it('is false when the thread itself has an older read time', () => {
            // Given a thread whose newest comment was read in the report, which moves only the read time of the report
            const thread: Report = {reportID: '1', lastReadTime: BEFORE_READ_TIME, lastVisibleActionCreated: READ_TIME};

            // When the report is opened again
            const isIncomplete = isUnreadStateIncomplete(thread, [makeAction(READ_TIME)], expenseReport);

            // Then nothing has to wait, because the user has seen that comment
            expect(isIncomplete).toBe(false);
        });

        it('is true when the thread was never loaded', () => {
            // Given a thread stored from its expense only, so its last action time is the time of the expense
            const thread: Report = {reportID: '1', lastVisibleActionCreated: BEFORE_READ_TIME};

            // When the report is opened before OpenReport answers
            const isIncomplete = isUnreadStateIncomplete(thread, [], expenseReport);

            // Then the report has to wait, because the server can have a newer comment
            expect(isIncomplete).toBe(true);
        });
    });
});
