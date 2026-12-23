import {getIOUActionForTransactionID, wasActionTakenByCurrentUser} from '@libs/ReportActionsUtils';
import {isMarkAsCashActionForTransaction} from '@libs/ReportPrimaryActionUtils';
import {isSettled} from '@libs/ReportUtils';
import ViolationsUtils from '@libs/Violations/ViolationsUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Report, Transaction, TransactionViolation} from '@src/types/onyx';

import {accountIDSelector} from '@selectors/Session';

import {useCurrencyListActions} from './useCurrencyList';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useEnvironment from './useEnvironment';
import useLocalize from './useLocalize';
import useOnyx from './useOnyx';

/** The red error and violation text an expense row shows under it, as HTML */
function useTransactionRBRMessages(transaction: Transaction, violations: TransactionViolation[] | undefined, report: Report | undefined, missingFieldError: string | undefined): string {
    const {translate, dateFnsLocale} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const {environmentURL} = useEnvironment();
    const [reportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transaction.reportID}`);
    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${report?.parentReportID}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`);
    const [policyVendors] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_VENDORS}${report?.policyID}`);
    const companyCardPageURL = `${environmentURL}/${ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(report?.policyID)}`;
    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${report?.policyID}`);
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);
    const iouAction = reportActions ? getIOUActionForTransactionID(Object.values(reportActions ?? {}), transaction.transactionID) : undefined;
    const transactionThreadId = iouAction?.childReportID;
    const [transactionThreadActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadId}`);
    const {login: currentUserLogin} = useCurrentUserPersonalDetails();
    const [currentUserAccountID = CONST.DEFAULT_NUMBER_ID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    const isMarkAsCash = parentReport && currentUserLogin && violations ? isMarkAsCashActionForTransaction(currentUserLogin, currentUserAccountID, parentReport, violations, policy) : false;

    return ViolationsUtils.getRBRMessages({
        dateFnsLocale,
        transaction,
        transactionViolations: isSettled(report) ? [] : (violations ?? []),
        translate,
        convertToDisplayString,
        missingFieldError,
        transactionThreadActions: Object.values(transactionThreadActions ?? {}),
        tags: policyTags,
        companyCardPageURL,
        cardList,
        isMarkAsCash: isMarkAsCash || undefined,
        canEdit: wasActionTakenByCurrentUser(iouAction, currentUserAccountID),
        policyVendors,
    });
}

export default useTransactionRBRMessages;
