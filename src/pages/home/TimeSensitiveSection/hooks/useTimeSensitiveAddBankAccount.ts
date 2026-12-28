/**
 * Identifies queued payments that require the current user to add a personal bank account.
 */
import useOnyx from '@hooks/useOnyx';
import useOnyxState from '@hooks/useOnyxState';

import hasCreditBankAccount from '@libs/actions/ReimbursementAccount/hasCreditBankAccount';
import {isBillReport} from '@libs/BillUtils';
import {isNewerReportAction, isReimbursementQueuedAction} from '@libs/ReportActionsUtils';
import {getMissingPaymentMethodForQueuedPayment, isReportWaitingOnBankAccount} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction, ReportActions} from '@src/types/onyx';

import type {OnyxCollection, OnyxStateView} from 'react-native-onyx';

import {accountIDSelector} from '@selectors/Session';
import {tierNameSelector} from '@selectors/UserWallet';

type ReimbursementQueuedAction = ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_QUEUED>;

function getLatestReimbursementQueuedAction(reportID: string, allReportActions: OnyxCollection<ReportActions>): ReimbursementQueuedAction | undefined {
    let latestAction: ReimbursementQueuedAction | undefined;
    const reportActions = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`];

    for (const action of Object.values(reportActions ?? {})) {
        if (isReimbursementQueuedAction(action) && (!latestAction || isNewerReportAction(action, latestAction))) {
            latestAction = action;
        }
    }

    return latestAction;
}

/**
 * Returns the sorted IDs of the current user's reports whose payment waits for them to add a bank account.
 * It reads the name value pairs collection and only the waiting reports, so other report writes don't rerun it.
 */
function selectWaitingReportIDs(state: OnyxStateView): string[] {
    const accountID = state[ONYXKEYS.SESSION]?.accountID;
    const waitingReportIDs: string[] = [];
    for (const [key, reportNameValuePairs] of Object.entries(state[ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS] ?? {})) {
        if (!isReportWaitingOnBankAccount(reportNameValuePairs)) {
            continue;
        }
        const reportID = key.slice(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS.length);
        const report = state[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];

        // A bill's payment waits on the vendor's bank account, not on the bill owner's, so bills never ask the owner to add one.
        if (!!report?.reportID && report.ownerAccountID === accountID && !isBillReport(report)) {
            waitingReportIDs.push(report.reportID);
        }
    }
    return waitingReportIDs.sort();
}

function useTimeSensitiveAddBankAccount() {
    const [accountID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    const waitingReportIDs = useOnyxState(selectWaitingReportIDs);
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [userWalletTierName] = useOnyx(ONYXKEYS.USER_WALLET, {selector: tierNameSelector});
    const canShowAddBankAccount = accountID !== undefined && !hasCreditBankAccount(bankAccountList);

    const shouldShowAddBankAccountSelector = (allReportActions: OnyxCollection<ReportActions>): boolean => {
        if (!canShowAddBankAccount) {
            return false;
        }

        return waitingReportIDs.some((reportID) => {
            const queuedAction = getLatestReimbursementQueuedAction(reportID, allReportActions);
            return !!queuedAction && getMissingPaymentMethodForQueuedPayment(userWalletTierName, queuedAction, bankAccountList) === CONST.MISSING_PAYMENT_METHODS.BANK_ACCOUNT;
        });
    };
    const [shouldShowAddBankAccount = false] = useOnyx(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {selector: shouldShowAddBankAccountSelector});

    return {shouldShowAddBankAccount};
}

export default useTimeSensitiveAddBankAccount;
