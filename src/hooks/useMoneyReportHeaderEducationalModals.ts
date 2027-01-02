import {useMoneyReportTransactionThread} from '@components/MoneyReportTransactionThreadContext';

import {changeMoneyRequestHoldStatus} from '@libs/actions/IOU/Hold';
import {setNameValuePair} from '@libs/actions/User';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Navigation from '@libs/Navigation/Navigation';
import {isDM, rejectMoneyRequestReason} from '@libs/ReportUtils';

import {dismissRejectUseExplanation} from '@userActions/IOU/RejectMoneyRequest';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import type {RejectModalAction} from './useHoldRejectEducationalModal';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDelegateAccountID from './useDelegateAccountID';
import useHoldRejectEducationalModal from './useHoldRejectEducationalModal';
import useHoldSubmitterEducationalModal from './useHoldSubmitterEducationalModal';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';

/** Onyx data for the hold that runs once the explanation is dismissed. It's read at the press, because the modal's hide callback can't read Onyx */
type HoldFollowUpData = Pick<Parameters<typeof changeMoneyRequestHoldStatus>[0], 'isTrackIntentUser' | 'rules'> & {
    shouldFailAllRequests: boolean;
};

/** Opens the hold/reject educational modals for the money report header and runs the follow-up action once the user dismisses them */
function useMoneyReportHeaderEducationalModals(reportID: string | undefined) {
    const {isOffline} = useNetwork();

    const {login: currentUserLogin, accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();

    const [moneyRequestReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(moneyRequestReport?.chatReportID)}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(moneyRequestReport?.policyID)}`);
    const {iouTransactionID, requestParentReportAction, moneyRequestReportActions} = useMoneyReportTransactionThread();
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(iouTransactionID)}`);
    const [transactionReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transaction?.reportID)}`);
    const [requestParentReportActionChildReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(requestParentReportAction?.childReportID)}`);
    const [transactionViolations] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${getNonEmptyStringOnyxID(iouTransactionID)}`);

    const dismissModalAndUpdateUseHold = ({isTrackIntentUser, rules, shouldFailAllRequests}: HoldFollowUpData) => {
        setNameValuePair(ONYXKEYS.NVP_DISMISSED_HOLD_USE_EXPLANATION, true, false, !shouldFailAllRequests);
        if (requestParentReportAction) {
            changeMoneyRequestHoldStatus({
                reportAction: requestParentReportAction,
                iouTransaction: transaction,
                iouTransactionReport: transactionReport,
                iouTransactionReportActions: moneyRequestReportActions,
                reportActionChildReport: requestParentReportActionChildReport,
                policy,
                isOffline,
                currentUserLogin: currentUserLogin ?? '',
                currentUserAccountID,
                transactionViolations,
                isTrackIntentUser,
                delegateAccountID,
                rules,
            });
        }
    };

    const dismissRejectModalBasedOnAction = (rejectModalAction: RejectModalAction, holdFollowUpData?: HoldFollowUpData) => {
        if (rejectModalAction === CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.HOLD) {
            dismissRejectUseExplanation();
            if (requestParentReportAction) {
                changeMoneyRequestHoldStatus({
                    reportAction: requestParentReportAction,
                    iouTransaction: transaction,
                    iouTransactionReport: transactionReport,
                    iouTransactionReportActions: moneyRequestReportActions,
                    reportActionChildReport: requestParentReportActionChildReport,
                    policy,
                    isOffline,
                    currentUserLogin: currentUserLogin ?? '',
                    currentUserAccountID,
                    transactionViolations,
                    isTrackIntentUser: holdFollowUpData?.isTrackIntentUser,
                    delegateAccountID,
                    rules: holdFollowUpData?.rules,
                });
            }
        } else if (rejectModalAction === CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.REJECT_BULK) {
            dismissRejectUseExplanation();
            if (reportID) {
                Navigation.navigate(
                    ROUTES.SEARCH_MONEY_REQUEST_REPORT_REJECT_TRANSACTIONS.getRoute({
                        reportID,
                    }),
                );
            }
        } else if (rejectModalAction === CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.REJECT_REPORT) {
            dismissRejectUseExplanation();
            if (reportID) {
                Navigation.navigate(ROUTES.REJECT_EXPENSE_REPORT.getRoute(reportID));
            }
        } else {
            dismissRejectUseExplanation();
            if (requestParentReportAction) {
                rejectMoneyRequestReason(requestParentReportAction);
            }
        }
    };

    const {showHoldOrRejectEducationalModal} = useHoldRejectEducationalModal();
    const {showHoldSubmitterEducationalModal} = useHoldSubmitterEducationalModal();

    return {
        openHoldEducational: (holdFollowUpData: HoldFollowUpData) =>
            showHoldSubmitterEducationalModal({isDM: isDM(chatReport)}).finally(() => dismissModalAndUpdateUseHold(holdFollowUpData)),
        openRejectModal: (action: RejectModalAction, holdFollowUpData?: HoldFollowUpData) =>
            showHoldOrRejectEducationalModal().finally(() => dismissRejectModalBasedOnAction(action, holdFollowUpData)),
    };
}

export default useMoneyReportHeaderEducationalModals;
export type {HoldFollowUpData};
