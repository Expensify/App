/**
 * Identifies queued payments that require the current user to add a personal bank account.
 */
import useOnyx from '@hooks/useOnyx';

import hasCreditBankAccount from '@libs/actions/ReimbursementAccount/hasCreditBankAccount';
import {isBillReport} from '@libs/BillUtils';
import {isNewerReportAction, isReimbursementQueuedAction} from '@libs/ReportActionsUtils';
import {getMissingPaymentMethodForQueuedPayment} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction, ReportActions} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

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

function useTimeSensitiveAddBankAccount() {
    const [accountID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    // A bill's payment waits on the vendor's bank account, not on the bill owner's, so bills never ask the owner to add one.
    const waitingReportIDsSelector = (allReports: OnyxCollection<Report>): string[] =>
        Object.values(allReports ?? {})
            .filter((report): report is Report => !!report?.reportID && report.isWaitingOnBankAccount === true && report.ownerAccountID === accountID && !isBillReport(report))
            .map((report) => report.reportID);
    const [waitingReportIDs] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {selector: waitingReportIDsSelector});
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [userWalletTierName] = useOnyx(ONYXKEYS.USER_WALLET, {selector: tierNameSelector});
    const canShowAddBankAccount = accountID !== undefined && !hasCreditBankAccount(bankAccountList);

    const shouldShowAddBankAccountSelector = (allReportActions: OnyxCollection<ReportActions>): boolean => {
        if (!canShowAddBankAccount) {
            return false;
        }

        return (waitingReportIDs ?? []).some((reportID) => {
            const queuedAction = getLatestReimbursementQueuedAction(reportID, allReportActions);
            return !!queuedAction && getMissingPaymentMethodForQueuedPayment(userWalletTierName, queuedAction, bankAccountList) === CONST.MISSING_PAYMENT_METHODS.BANK_ACCOUNT;
        });
    };
    const [shouldShowAddBankAccount = false] = useOnyx(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {selector: shouldShowAddBankAccountSelector});

    return {shouldShowAddBankAccount};
}

export default useTimeSensitiveAddBankAccount;
