import {renderHook, waitFor} from '@testing-library/react-native';

import useTimeSensitiveAddBankAccount from '@pages/home/TimeSensitiveSection/hooks/useTimeSensitiveAddBankAccount';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {BankAccount, Report, ReportAction, ReportNameValuePairs} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const ACCOUNT_ID = 1;
const OTHER_ACCOUNT_ID = 2;
const REPORT_ID = '1';

function makeReport(reportID: string, ownerAccountID = ACCOUNT_ID): Report {
    return {reportID, ownerAccountID};
}

const WAITING_ON_BANK_ACCOUNT_NAME_VALUE_PAIRS: ReportNameValuePairs = {
    // eslint-disable-next-line @typescript-eslint/naming-convention -- Auth stores this NVP under the key expensify_waitingOnEmployeeBankAccount
    expensify_waitingOnEmployeeBankAccount: {reimbursementID: '1'},
};

/** Stores the report with name value pairs saying its payment waits for the payee to add a bank account */
async function setWaitingReport(report: Report) {
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`, WAITING_ON_BANK_ACCOUNT_NAME_VALUE_PAIRS);
}

function makeQueuedAction(
    reportActionID: string,
    paymentType: typeof CONST.IOU.PAYMENT_TYPE.VBBA | typeof CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
    created: string,
): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_QUEUED> {
    return {
        reportActionID,
        actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_QUEUED,
        created,
        originalMessage: {paymentType},
    };
}

async function setCurrentUserPaymentState() {
    await Onyx.set(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID});
    await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, {});
    await Onyx.set(ONYXKEYS.USER_WALLET, {tierName: CONST.WALLET.TIER_NAME.SILVER});
    await waitForBatchedUpdates();
}

describe('useTimeSensitiveAddBankAccount', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await setCurrentUserPaymentState();
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('reacts when an ACH action without a childReportID arrives in the waiting report collection', async () => {
        // Given Home is mounted before any report waits on a bank account
        const {result} = renderHook(() => useTimeSensitiveAddBankAccount());
        expect(result.current.shouldShowAddBankAccount).toBe(false);

        // When a report starts waiting on the user's bank account and its queued ACH action arrives
        await setWaitingReport(makeReport(REPORT_ID));
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
            action1: makeQueuedAction('action1', CONST.IOU.PAYMENT_TYPE.VBBA, '2026-07-20 10:00:00.000'),
        });

        // Then the hook asks the user to add a bank account
        await waitFor(() => expect(result.current.shouldShowAddBankAccount).toBe(true));
    });

    it('does not show when the report is not waiting on a bank account', async () => {
        // Given a report with a queued ACH action whose name value pairs don't say it waits on a bank account
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, makeReport(REPORT_ID));
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
            action1: makeQueuedAction('action1', CONST.IOU.PAYMENT_TYPE.VBBA, '2026-07-20 10:00:00.000'),
        });

        // When Home checks whether the owner needs to add a bank account
        const {result} = renderHook(() => useTimeSensitiveAddBankAccount());

        // Then it doesn't ask
        expect(result.current.shouldShowAddBankAccount).toBe(false);
    });

    it('does not show for a bill whose ACH payment waits on the vendor', async () => {
        // Given a bill owned by the current user, whose ACH payment waits on the vendor's bank account
        await setWaitingReport({...makeReport(REPORT_ID), type: CONST.REPORT.TYPE.BILL});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
            action1: makeQueuedAction('action1', CONST.IOU.PAYMENT_TYPE.VBBA, '2026-07-20 10:00:00.000'),
        });

        // When Home checks whether the owner needs to add a bank account
        const {result} = renderHook(() => useTimeSensitiveAddBankAccount());

        // Then it doesn't ask, because the vendor adds the bank account that receives the payment
        expect(result.current.shouldShowAddBankAccount).toBe(false);
    });

    it('does not show for a Wallet payment', async () => {
        // Given a waiting report whose queued payment goes to the Wallet
        await setWaitingReport(makeReport(REPORT_ID));
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
            action1: makeQueuedAction('action1', CONST.IOU.PAYMENT_TYPE.EXPENSIFY, '2026-07-20 10:00:00.000'),
        });

        // When Home checks whether the owner needs to add a bank account
        const {result} = renderHook(() => useTimeSensitiveAddBankAccount());

        // Then it doesn't ask for a bank account
        expect(result.current.shouldShowAddBankAccount).toBe(false);
    });

    it('uses the latest queued action when a report has multiple payment attempts', async () => {
        // Given a waiting report whose newest queued payment goes to the Wallet
        await setWaitingReport(makeReport(REPORT_ID));
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
            bankAction: makeQueuedAction('bankAction', CONST.IOU.PAYMENT_TYPE.VBBA, '2026-07-20 10:00:00.000'),
            walletAction: makeQueuedAction('walletAction', CONST.IOU.PAYMENT_TYPE.EXPENSIFY, '2026-07-20 10:01:00.000'),
        });

        // When Home checks whether the owner needs to add a bank account
        const {result} = renderHook(() => useTimeSensitiveAddBankAccount());

        // Then the newest attempt decides, so it doesn't ask for a bank account
        expect(result.current.shouldShowAddBankAccount).toBe(false);
    });

    it('does not show for another user waiting on a bank account', async () => {
        // Given a waiting report owned by another user
        await setWaitingReport(makeReport(REPORT_ID, OTHER_ACCOUNT_ID));
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
            action1: makeQueuedAction('action1', CONST.IOU.PAYMENT_TYPE.VBBA, '2026-07-20 10:00:00.000'),
        });

        // When Home checks whether the current user needs to add a bank account
        const {result} = renderHook(() => useTimeSensitiveAddBankAccount());

        // Then it doesn't ask
        expect(result.current.shouldShowAddBankAccount).toBe(false);
    });

    it('does not show when the user already has a default credit bank account', async () => {
        // Given a user with a default credit bank account and a waiting report
        const bankAccount: BankAccount = {
            bankCurrency: CONST.CURRENCY.USD,
            bankCountry: CONST.COUNTRY.US,
            accountData: {defaultCredit: true},
        };
        await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, {bankAccount});
        await setWaitingReport(makeReport(REPORT_ID));
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
            action1: makeQueuedAction('action1', CONST.IOU.PAYMENT_TYPE.VBBA, '2026-07-20 10:00:00.000'),
        });

        // When Home checks whether the user needs to add a bank account
        const {result} = renderHook(() => useTimeSensitiveAddBankAccount());

        // Then it doesn't ask
        expect(result.current.shouldShowAddBankAccount).toBe(false);
    });

    it('continues past a Wallet wait when another report is waiting for a bank account', async () => {
        // Given two waiting reports, one queued to the Wallet and one queued to a bank account
        const secondReportID = '3';
        await setWaitingReport(makeReport(REPORT_ID));
        await setWaitingReport(makeReport(secondReportID));
        await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`]: {
                walletAction: makeQueuedAction('walletAction', CONST.IOU.PAYMENT_TYPE.EXPENSIFY, '2026-07-20 10:00:00.000'),
            },
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${secondReportID}`]: {
                bankAction: makeQueuedAction('bankAction', CONST.IOU.PAYMENT_TYPE.VBBA, '2026-07-20 10:01:00.000'),
            },
        });

        // When Home checks whether the user needs to add a bank account
        const {result} = renderHook(() => useTimeSensitiveAddBankAccount());

        // Then the bank account wait on the second report makes it ask
        expect(result.current.shouldShowAddBankAccount).toBe(true);
    });
});
