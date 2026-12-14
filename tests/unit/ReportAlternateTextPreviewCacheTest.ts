import * as NetworkState from '@libs/NetworkState';
import * as ReportActionsUtils from '@libs/ReportActionsUtils';
import {getLastMessageTextForReport} from '@libs/ReportAlternateTextUtils';
import {buildOptimisticIOUReportAction} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportActions} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import {convertToDisplayString, formatPhoneNumber, getCurrencyDecimalsLocal, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const CURRENT_USER_ACCOUNT_ID = 5;

function makeCommentActions(reportID: string, reportActionID: string, created: string): ReportActions {
    return {
        [reportActionID]: {
            reportActionID,
            reportID,
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            created,
            actorAccountID: CURRENT_USER_ACCOUNT_ID,
            message: [{type: 'COMMENT', html: 'Hello', text: 'Hello'}],
        },
    };
}

async function setReport(report: Report, reportActions?: ReportActions) {
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
    if (reportActions) {
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
    }
}

/** Collects the report IDs the cache rechecked the one-transaction thread for, and what each check returned. */
function getThreadChecks(spy: jest.SpyInstance<string | undefined, Parameters<typeof ReportActionsUtils.getOneTransactionThreadReportID>>) {
    return spy.mock.calls.map(([report, chatReport, , isOffline], index) => {
        const result: unknown = spy.mock.results.at(index)?.value;
        return {
            reportID: report && 'reportID' in report ? report.reportID : undefined,
            chatType: chatReport?.chatType,
            isOffline,
            result: typeof result === 'string' ? result : undefined,
        };
    });
}

describe('ReportAlternateTextUtils preview cache', () => {
    let sortSpy: jest.SpyInstance;
    let threadSpy: jest.SpyInstance<string | undefined, Parameters<typeof ReportActionsUtils.getOneTransactionThreadReportID>>;

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        IntlStore.load(CONST.LOCALES.EN);
        return waitForBatchedUpdates();
    });

    beforeEach(() => {
        sortSpy = jest.spyOn(ReportActionsUtils, 'getSortedReportActions');
        threadSpy = jest.spyOn(ReportActionsUtils, 'getOneTransactionThreadReportID');
    });

    afterEach(async () => {
        jest.restoreAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('sorts only the report whose actions a write changed', async () => {
        // Given two chats whose actions the cache has already sorted
        await setReport({reportID: '1001', type: CONST.REPORT.TYPE.CHAT}, makeCommentActions('1001', '1', '2024-01-01 00:00:00.000'));
        await setReport({reportID: '1002', type: CONST.REPORT.TYPE.CHAT}, makeCommentActions('1002', '2', '2024-01-01 00:00:00.000'));
        await waitForBatchedUpdates();
        sortSpy.mockClear();
        threadSpy.mockClear();

        // When a message is added to the first chat only
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}1001`, makeCommentActions('1001', '3', '2024-01-02 00:00:00.000'));
        await waitForBatchedUpdates();

        // Then only that chat is sorted and rechecked, because the other chat's inputs kept their identity
        expect(sortSpy).toHaveBeenCalledTimes(1);
        expect(getThreadChecks(threadSpy).map(({reportID}) => reportID)).toEqual(['1001']);
    });

    it('rechecks the one-transaction thread without sorting when only the report changed', async () => {
        // Given an expense report and a chat whose actions the cache has already sorted
        await setReport({reportID: '2001', type: CONST.REPORT.TYPE.CHAT}, makeCommentActions('2001', '1', '2024-01-01 00:00:00.000'));
        await setReport({reportID: '2002', type: CONST.REPORT.TYPE.EXPENSE, total: 100}, makeCommentActions('2002', '2', '2024-01-01 00:00:00.000'));
        await waitForBatchedUpdates();

        // When the expense report changes, and a later write touches only the chat's actions
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}2002`, {total: 200});
        await waitForBatchedUpdates();
        sortSpy.mockClear();
        threadSpy.mockClear();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}2001`, makeCommentActions('2001', '3', '2024-01-02 00:00:00.000'));
        await waitForBatchedUpdates();

        // Then the expense report's thread is rechecked, but its unchanged actions are not sorted again
        expect(sortSpy).toHaveBeenCalledTimes(1);
        expect(
            getThreadChecks(threadSpy)
                .map(({reportID}) => reportID)
                .sort(),
        ).toEqual(['2001', '2002']);
    });

    it('rechecks the one-transaction thread when the chat report of a payment changes', async () => {
        const payment = buildOptimisticIOUReportAction({
            type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
            amount: 100,
            currency: CONST.CURRENCY.USD,
            comment: '',
            participants: [],
            transactionID: '3004',
            iouReportID: '3002',
            reportActionID: '3003',
            getCurrencyDecimals: getCurrencyDecimalsLocal,
        });

        // Given a payment sent in a DM, whose IOU report has the payment's thread as its only transaction thread
        await setReport({reportID: '3001', type: CONST.REPORT.TYPE.CHAT});
        await setReport({reportID: '3002', type: CONST.REPORT.TYPE.IOU, chatReportID: '3001'}, {[payment.reportActionID]: {...payment, childReportID: '3005'}});
        await waitForBatchedUpdates();
        expect(getThreadChecks(threadSpy).at(-1)).toEqual({reportID: '3002', chatType: undefined, isOffline: false, result: '3005'});

        // When the chat stops being a DM, and a later write touches the chat's actions only
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}3001`, {chatType: CONST.REPORT.CHAT_TYPE.POLICY_ROOM});
        await waitForBatchedUpdates();
        sortSpy.mockClear();
        threadSpy.mockClear();
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}3001`, makeCommentActions('3001', '1', '2024-01-01 00:00:00.000'));
        await waitForBatchedUpdates();

        // Then the IOU report is rechecked with the new chat report and loses the thread, without sorting its actions again
        expect(sortSpy).toHaveBeenCalledTimes(1);
        expect(getThreadChecks(threadSpy).find(({reportID}) => reportID === '3002')).toEqual({
            reportID: '3002',
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_ROOM,
            isOffline: false,
            result: undefined,
        });
    });

    it('rechecks every one-transaction thread without sorting when the app goes offline', async () => {
        // Given two chats whose actions the cache has already sorted while online
        await setReport({reportID: '4001', type: CONST.REPORT.TYPE.CHAT}, makeCommentActions('4001', '1', '2024-01-01 00:00:00.000'));
        await setReport({reportID: '4002', type: CONST.REPORT.TYPE.EXPENSE}, makeCommentActions('4002', '2', '2024-01-01 00:00:00.000'));
        await waitForBatchedUpdates();
        sortSpy.mockClear();
        threadSpy.mockClear();

        // When the app goes offline and a write touches only the first chat's actions
        jest.spyOn(NetworkState, 'getIsOffline').mockReturnValue(true);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}4001`, makeCommentActions('4001', '3', '2024-01-02 00:00:00.000'));
        await waitForBatchedUpdates();

        // Then both threads are rechecked offline, because pending deletions count differently, but only the changed chat is sorted
        expect(sortSpy).toHaveBeenCalledTimes(1);
        const threadChecks = getThreadChecks(threadSpy);
        expect(threadChecks.map(({reportID}) => reportID).sort()).toEqual(['4001', '4002']);
        expect(threadChecks.every(({isOffline}) => isOffline)).toBe(true);
    });

    it('drops the sorted actions of a report whose actions were removed', async () => {
        const expense = buildOptimisticIOUReportAction({
            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            amount: 1000,
            currency: CONST.CURRENCY.USD,
            comment: 'Taxi',
            participants: [],
            transactionID: '5003',
            iouReportID: '5001',
            reportActionID: '5002',
            getCurrencyDecimals: getCurrencyDecimalsLocal,
        });
        const report: Report = {reportID: '5001', type: CONST.REPORT.TYPE.EXPENSE, transactionCount: 1, currency: CONST.CURRENCY.USD};
        const getPreview = () =>
            getLastMessageTextForReport({
                translate: translateLocal,
                convertToDisplayString,
                dateFnsLocale: undefined,
                report,
                personalDetails: undefined,
                lastActorDetails: null,
                lastAction: undefined,
                lastOriginalAction: undefined,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                rules: undefined,
                formatPhoneNumber,
            });

        // Given an expense report whose preview shows its only expense from the cached actions
        await setReport(report, {[expense.reportActionID]: expense});
        await waitForBatchedUpdates();
        const expensePreview = translateLocal('iou.expenseAmount', convertToDisplayString(1000, CONST.CURRENCY.USD), 'Taxi');
        expect(getPreview()).toBe(expensePreview);

        // When the report's actions are removed from Onyx
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}5001`, null);
        await waitForBatchedUpdates();

        // Then the preview no longer shows the removed expense
        expect(getPreview()).not.toBe(expensePreview);
    });
});
