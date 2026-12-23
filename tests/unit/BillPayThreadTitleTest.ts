import {resetReportAttentionCache} from '@libs/ReportAttributes/ReportAttentionCache';
import {resetReportEmptinessCache} from '@libs/ReportAttributes/ReportEmptinessCache';
import {resetReportNamesCache} from '@libs/ReportAttributes/ReportNamesCache';
import {resetReportStatusCache} from '@libs/ReportAttributes/ReportStatusCache';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import readReportAttributes from '../utils/readReportAttributes';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const PARENT_ID = '600';
const THREAD_ID = '700';
const RECEIVER_ID = 5;
const CURRENT_USER_ID = 1;

const submitted = {
    reportActionID: '602',
    actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
    created: '2026-01-01 10:01:00.000',
    actorAccountID: 2,
    childReportID: THREAD_ID,
    originalMessage: {to: 'receiver@example.com', submittedTo: RECEIVER_ID, amount: 1000, currency: CONST.CURRENCY.USD},
    message: [{type: 'COMMENT', text: 'submitted', html: 'submitted'}],
} as ReportAction;

const thread: Report = {
    reportID: THREAD_ID,
    type: CONST.REPORT.TYPE.CHAT,
    parentReportID: PARENT_ID,
    parentReportActionID: submitted.reportActionID,
    participants: {[CURRENT_USER_ID]: {notificationPreference: 'always'}},
};

async function threadName() {
    await waitForBatchedUpdates();
    return (await readReportAttributes())?.reports?.[THREAD_ID]?.reportName;
}

describe('Bill Pay thread titles in the derived report names', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await IntlStore.load(CONST.LOCALES.EN);
    });

    beforeEach(async () => {
        await Onyx.clear();
        resetReportNamesCache();
        resetReportEmptinessCache();
        resetReportAttentionCache();
        resetReportStatusCache();
        await Onyx.set(ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING, false);
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ID, email: 'me@example.com'});
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[CURRENT_USER_ID]: {accountID: CURRENT_USER_ID, login: 'me@example.com', displayName: 'Me'}});
        await waitForBatchedUpdates();
    });

    it('renames the thread when the parent invoice link arrives later', async () => {
        // Given an invoice submission thread loaded before the invoice's bill link
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_ID}`, {reportID: PARENT_ID, type: CONST.REPORT.TYPE.INVOICE, ownerAccountID: 2, managerID: RECEIVER_ID});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_ID}`, {[submitted.reportActionID]: submitted});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_ID}`, thread);
        expect(await threadName()).toBe('submitted');

        // When only the bill link arrives
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${PARENT_ID}`, {billID: 9878});

        // Then the title follows the linked invoice history
        expect(await threadName()).toBe('sent this invoice to receiver@example.com');
    });

    it('updates the receiver name in the thread title when their details arrive later', async () => {
        // Given a bill submission thread whose receiver has no personal details yet
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_ID}`, {reportID: PARENT_ID, type: CONST.REPORT.TYPE.BILL, ownerAccountID: RECEIVER_ID});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_ID}`, {[submitted.reportActionID]: submitted});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_ID}`, thread);
        expect(await threadName()).toBe('sent this bill to receiver@example.com');

        // When the receiver's display name loads
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[RECEIVER_ID]: {accountID: RECEIVER_ID, login: 'receiver@example.com', displayName: 'Receiver Person'}});

        // Then the title uses the name, like the bill's history row
        expect(await threadName()).toBe('sent this bill to Receiver Person');
    });

    it('names the thread after the bill once the parent bill arrives after the thread', async () => {
        // Given a submission thread and the parent's actions, loaded before the parent bill itself
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_ID}`, {[submitted.reportActionID]: submitted});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_ID}`, thread);
        expect(await threadName()).toBe('submitted');

        // When the parent bill loads
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_ID}`, {reportID: PARENT_ID, type: CONST.REPORT.TYPE.BILL, ownerAccountID: RECEIVER_ID});

        // Then the title becomes the bill message
        expect(await threadName()).toBe('sent this bill to receiver@example.com');
    });

    it('updates the thread title when a receiver named only on the submission loads', async () => {
        // Given an invoice submission sent to a receiver who is not the invoice's manager and has no personal details yet
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_ID}`, {reportID: PARENT_ID, type: CONST.REPORT.TYPE.INVOICE, ownerAccountID: 2, managerID: 9});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${PARENT_ID}`, {billID: 9878});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_ID}`, {[submitted.reportActionID]: submitted});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_ID}`, thread);
        expect(await threadName()).toBe('sent this invoice to receiver@example.com');

        // When the receiver's display name loads
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[RECEIVER_ID]: {accountID: RECEIVER_ID, login: 'receiver@example.com', displayName: 'Receiver Person'}});

        // Then the title uses the name
        expect(await threadName()).toBe('sent this invoice to Receiver Person');
    });

    it('shows an HTML encoded receiver name as plain text', async () => {
        // Given a bill receiver whose display name arrives HTML encoded
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[RECEIVER_ID]: {accountID: RECEIVER_ID, login: 'receiver@example.com', displayName: 'Smith &amp; Jones'}});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_ID}`, {reportID: PARENT_ID, type: CONST.REPORT.TYPE.BILL, ownerAccountID: RECEIVER_ID});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_ID}`, {[submitted.reportActionID]: submitted});

        // When the thread on the submission is named
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_ID}`, thread);

        // Then it reads like the bill's history row
        expect(await threadName()).toBe('sent this bill to Smith & Jones');
    });

    it('goes back to the generic title when the invoice is no longer linked to a bill', async () => {
        // Given a linked invoice submission thread named after the invoice history
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_ID}`, {reportID: PARENT_ID, type: CONST.REPORT.TYPE.INVOICE, ownerAccountID: 2, managerID: RECEIVER_ID});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${PARENT_ID}`, {billID: 9878});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_ID}`, {[submitted.reportActionID]: submitted});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_ID}`, thread);
        expect(await threadName()).toBe('sent this invoice to receiver@example.com');

        // When the invoice's name-value pairs are replaced without the bill link
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${PARENT_ID}`, {});

        // Then the title is the regular submission title again
        expect(await threadName()).toBe('submitted');
    });
});
