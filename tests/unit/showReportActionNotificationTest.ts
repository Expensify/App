import {afterEach, beforeAll, beforeEach, describe, expect, it} from '@jest/globals';

import type {LocalNotificationModule, LocalNotificationModifiedExpenseParams} from '@libs/Notification/LocalNotification/types';

import CONST from '@src/CONST';
import * as Report from '@src/libs/actions/Report';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';
import {formatPhoneNumber} from 'tests/utils/TestHelper';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/ActiveClientManager', () => ({
    isClientTheLeader: jest.fn(() => true),
    isReady: jest.fn(() => Promise.resolve()),
    init: jest.fn(),
    getLogTab: jest.fn(),
}));

const mockShowModifiedExpenseNotification = jest.fn<void, [LocalNotificationModifiedExpenseParams]>();
const mockShowCommentNotification = jest.fn<void, Parameters<LocalNotificationModule['showCommentNotification']>>();
jest.mock('@libs/Notification/LocalNotification', () => ({
    __esModule: true,
    default: {
        showModifiedExpenseNotification: (params: LocalNotificationModifiedExpenseParams) => {
            mockShowModifiedExpenseNotification(params);
        },
        showCommentNotification: (...args: Parameters<LocalNotificationModule['showCommentNotification']>) => {
            mockShowCommentNotification(...args);
        },
        clearReportNotifications: jest.fn(),
    },
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        getFocusedReportId: jest.fn(() => 'other-report-id'),
        navigate: jest.fn(),
    },
}));

jest.mock('@libs/Visibility', () => ({
    __esModule: true,
    default: {
        isVisible: jest.fn(() => false),
        hasFocus: jest.fn(() => false),
    },
}));

const CURRENT_USER_ACCOUNT_ID = 1;
const CURRENT_USER_LOGIN = 'test@user.com';
const REPORT_ID = '100';
const OTHER_USER_ACCOUNT_ID = 2;
const DERIVED_REPORT_NAME = 'Test Report';
const MENTIONED_ROOM_ID = '200';
const OTHER_ROOM_ID = '300';

describe('showReportActionNotification', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        mockShowModifiedExpenseNotification.mockClear();
        mockShowCommentNotification.mockClear();
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    afterEach(() => {
        return Onyx.clear();
    });

    async function setupReport() {
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_LOGIN});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
            reportID: REPORT_ID,
            participants: {
                [CURRENT_USER_ACCOUNT_ID]: {
                    notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                },
            },
        });
        await waitForBatchedUpdates();
    }

    it('passes reportAttributes to showModifiedExpenseNotification for MODIFIED_EXPENSE actions', async () => {
        await setupReport();

        const reportAction = {
            reportActionID: 'action1',
            actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
            actorAccountID: OTHER_USER_ACCOUNT_ID,
            created: '2026-01-01 00:00:00.000',
            message: [{type: 'COMMENT', html: 'expense modified', text: 'expense modified'}],
            person: [{type: 'TEXT', style: 'strong', text: 'Other User'}],
        };

        Report.showReportActionNotification(
            REPORT_ID,
            reportAction as Parameters<typeof Report.showReportActionNotification>[1],
            undefined,
            CURRENT_USER_ACCOUNT_ID,
            CURRENT_USER_LOGIN,
            formatPhoneNumber,
            undefined,
            DERIVED_REPORT_NAME,
        );
        await waitForBatchedUpdates();

        expect(mockShowModifiedExpenseNotification).toHaveBeenCalledTimes(1);
        const callArgs = mockShowModifiedExpenseNotification.mock.calls.at(0)?.at(0);
        expect(callArgs?.derivedMovedFromReportName).toBe(DERIVED_REPORT_NAME);
        expect(mockShowCommentNotification).not.toHaveBeenCalled();
    });

    it('passes undefined derivedMovedFromReportName to showModifiedExpenseNotification when not provided', async () => {
        await setupReport();

        const reportAction = {
            reportActionID: 'action2',
            actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
            actorAccountID: OTHER_USER_ACCOUNT_ID,
            created: '2026-01-01 00:00:00.000',
            message: [{type: 'COMMENT', html: 'expense modified', text: 'expense modified'}],
            person: [{type: 'TEXT', style: 'strong', text: 'Other User'}],
        };

        Report.showReportActionNotification(
            REPORT_ID,
            reportAction as Parameters<typeof Report.showReportActionNotification>[1],
            undefined,
            CURRENT_USER_ACCOUNT_ID,
            CURRENT_USER_LOGIN,
            formatPhoneNumber,
            undefined,
            undefined,
        );
        await waitForBatchedUpdates();

        expect(mockShowModifiedExpenseNotification).toHaveBeenCalledTimes(1);
        const callArgs = mockShowModifiedExpenseNotification.mock.calls.at(0)?.at(0);
        expect(callArgs?.derivedMovedFromReportName).toBeUndefined();
        expect(mockShowCommentNotification).not.toHaveBeenCalled();
    });

    it('routes non-MODIFIED_EXPENSE actions to showCommentNotification', async () => {
        await setupReport();

        const reportAction = {
            reportActionID: 'action3',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            actorAccountID: OTHER_USER_ACCOUNT_ID,
            created: '2026-01-01 00:00:00.000',
            message: [{type: 'COMMENT', html: 'hello', text: 'hello'}],
            person: [{type: 'TEXT', style: 'strong', text: 'Other User'}],
        };

        Report.showReportActionNotification(
            REPORT_ID,
            reportAction as Parameters<typeof Report.showReportActionNotification>[1],
            undefined,
            CURRENT_USER_ACCOUNT_ID,
            CURRENT_USER_LOGIN,
            formatPhoneNumber,
            DERIVED_REPORT_NAME,
            undefined,
        );
        await waitForBatchedUpdates();

        expect(mockShowCommentNotification).toHaveBeenCalledTimes(1);
        expect(mockShowModifiedExpenseNotification).not.toHaveBeenCalled();
    });

    it('passes the names of the rooms the comment mentions to showCommentNotification', async () => {
        // Given a comment that mentions one room by reportID, and another room the comment doesn't mention.
        // The mentioned room is cached from a partial update with only its name, so the map must be keyed by the mentioned reportID
        await setupReport();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${MENTIONED_ROOM_ID}`, {reportName: '#admins'});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${OTHER_ROOM_ID}`, {reportID: OTHER_ROOM_ID, reportName: '#announce'});
        await waitForBatchedUpdates();
        const html = `hello <mention-report reportID="${MENTIONED_ROOM_ID}"></mention-report>`;
        const reportAction = {
            reportActionID: 'action4',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            actorAccountID: OTHER_USER_ACCOUNT_ID,
            created: '2026-01-01 00:00:00.000',
            message: [{type: 'COMMENT', html, text: html}],
            person: [{type: 'TEXT', style: 'strong', text: 'Other User'}],
        };

        // When the notification is shown
        Report.showReportActionNotification(REPORT_ID, reportAction, undefined, CURRENT_USER_ACCOUNT_ID, CURRENT_USER_LOGIN, formatPhoneNumber, DERIVED_REPORT_NAME, undefined);
        await waitForBatchedUpdates();

        // Then only the mentioned room's name is passed, so the body shows it instead of #Hidden
        expect(mockShowCommentNotification).toHaveBeenCalledTimes(1);
        const reportIDToName = mockShowCommentNotification.mock.calls.at(0)?.at(5);
        expect(reportIDToName).toEqual({[MENTIONED_ROOM_ID]: '#admins'});
    });

    it("shows a whisper's notification only to the account it is whispered to", async () => {
        const WHISPER_TARGET_ACCOUNT_ID = 4;
        const reportAction = {
            reportActionID: 'action5',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            actorAccountID: OTHER_USER_ACCOUNT_ID,
            created: '2026-01-01 00:00:00.000',
            message: [{type: 'COMMENT', html: 'whisper', text: 'whisper', whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]}],
            person: [{type: 'TEXT', style: 'strong', text: 'Other User'}],
        };

        // Given a report with a comment whispered to one account
        await setupReport();
        const showNotificationFor = async (currentUserAccountID: number) => {
            Report.showReportActionNotification(REPORT_ID, reportAction, undefined, currentUserAccountID, CURRENT_USER_LOGIN, formatPhoneNumber, DERIVED_REPORT_NAME, undefined);
            await waitForBatchedUpdates();
        };

        // When the notification is shown for the whisper's target
        await showNotificationFor(WHISPER_TARGET_ACCOUNT_ID);

        // Then the target is notified
        expect(mockShowCommentNotification).toHaveBeenCalledTimes(1);

        // When the notification is shown for any other account
        mockShowCommentNotification.mockClear();
        await showNotificationFor(CURRENT_USER_ACCOUNT_ID);

        // Then that account is not notified, because the whisper is targeted to someone else
        expect(mockShowCommentNotification).not.toHaveBeenCalled();
    });
});
