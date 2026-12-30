/** Builds the red error and violation text an expense row shows under it, so the row and its screen reader label read the same text */
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import hasTransactionRowErrorText from '@libs/hasTransactionRowErrorText';
import {getIOUActionForTransactionID, wasActionTakenByCurrentUser} from '@libs/ReportActionsUtils';
import {isMarkAsCashActionForTransaction} from '@libs/ReportPrimaryActionUtils';
import {isSettled} from '@libs/ReportUtils';
import ViolationsUtils from '@libs/Violations/ViolationsUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Report, Transaction, TransactionViolation} from '@src/types/onyx';

import {useCurrencyListActions} from './useCurrencyList';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useEnvironment from './useEnvironment';
import useLocalize from './useLocalize';
import useOnyxState from './useOnyxState';

type UseTransactionRBRMessagesParams = {
    transaction: Transaction;
    violations: TransactionViolation[] | undefined;
    report: Report | undefined;
    missingFieldError: string | undefined;

    /** When given, a row whose thread has no errors and that has nothing else to show skips reading the report's actions */
    transactionThreadReportID?: string;
};

/** Returns the row's red error text as HTML, or an empty string when there's none */
function useTransactionRBRMessages({transaction, violations, report, missingFieldError, transactionThreadReportID}: UseTransactionRBRMessagesParams): string {
    const {translate, dateFnsLocale} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const {environmentURL} = useEnvironment();
    const {login: currentUserLogin} = useCurrentUserPersonalDetails();

    return useOnyxState((state) => {
        if (
            transactionThreadReportID !== undefined &&
            !hasTransactionRowErrorText(transaction, violations, missingFieldError, state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(transactionThreadReportID)}`])
        ) {
            return '';
        }

        const policyID = getNonEmptyStringOnyxID(report?.policyID);
        const reportActions = state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(transaction.reportID)}`];
        const iouAction = reportActions ? getIOUActionForTransactionID(Object.values(reportActions), transaction.transactionID) : undefined;
        const transactionThreadActions = state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(iouAction?.childReportID)}`];
        const parentReport = state[`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(report?.parentReportID)}`];
        const policy = state[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`];
        const currentUserAccountID = state[ONYXKEYS.SESSION]?.accountID ?? CONST.DEFAULT_NUMBER_ID;
        const isMarkAsCash =
            parentReport && currentUserLogin && violations ? isMarkAsCashActionForTransaction(currentUserLogin, currentUserAccountID, parentReport, violations, policy) : false;

        return ViolationsUtils.getRBRMessages({
            dateFnsLocale,
            transaction,
            transactionViolations: isSettled(report) ? [] : (violations ?? []),
            translate,
            convertToDisplayString,
            missingFieldError,
            transactionThreadActions: Object.values(transactionThreadActions ?? {}),
            tags: state[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`],
            companyCardPageURL: `${environmentURL}/${ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(report?.policyID)}`,
            cardList: state[ONYXKEYS.CARD_LIST],
            isMarkAsCash: isMarkAsCash || undefined,
            canEdit: wasActionTakenByCurrentUser(iouAction, currentUserAccountID),
            policyVendors: state[`${ONYXKEYS.COLLECTION.POLICY_VENDORS}${policyID}`],
        });
    });
}

export default useTransactionRBRMessages;
