import {showOriginalReceipt, showReceiptTranslation, translateReceipt} from '@libs/actions/ReceiptTranslation';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Growl from '@libs/Growl';
// eslint-disable-next-line no-restricted-imports -- Translate receipt is a paid feature.
import {getPolicyRole, hasReadOnlyAllReportsAccess, isControlPolicy, isPaidGroupPolicy, isPolicyAdmin, isWorkflowApprover} from '@libs/PolicyUtils';
import {isExpenseReport, isOpenExpenseReport, isReportManager} from '@libs/ReportUtils';
import {getAmount, getCurrency, getOriginalAmount, hasReceiptSource, isDistanceRequest, isPerDiemRequest, isReceiptScanBlockingEdit} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, Transaction, TranslatedReceiptRow} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {loginSelector} from '@selectors/PersonalDetails';
import {emailAndAccountIDSelector} from '@selectors/Session';

import {useCurrencyListActions} from './useCurrencyList';
import useLocalize from './useLocalize';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';
import usePermissions from './usePermissions';
import {usePersonalDetail} from './usePersonalDetails';
import usePolicy from './usePolicy';

const expenseReportApproverSelector = (report: OnyxEntry<Report>) =>
    report && {
        reportID: report.reportID,
        policyID: report.policyID,
        managerID: report.managerID,
        ownerAccountID: report.ownerAccountID,
        type: report.type,
        stateNum: report.stateNum,
        statusNum: report.statusNum,
        total: report.total,
    };

type ExpenseReportApprover = ReturnType<typeof expenseReportApproverSelector>;

/**
 * Reads an amount printed on a receipt, like "¥1,010", "€120,00" or "1.234,50", in cents.
 * A separator followed by one or two digits is the decimal point, any other separator groups thousands.
 */
function getPrintedAmountInCents(printedAmount: string | undefined): number | undefined {
    const amount = printedAmount
        ?.match(/\d[\d.,\s]*/)?.[0]
        .replaceAll(/\s/g, '')
        .replace(/[.,]$/, '');
    if (!amount) {
        return undefined;
    }
    const decimals = amount.match(/[.,](\d{1,2})$/)?.[1];
    const wholeUnits = Number((decimals === undefined ? amount : amount.slice(0, -decimals.length - 1)).replaceAll(/[.,]/g, ''));
    return wholeUnits * 100 + Number((decimals ?? '').padEnd(2, '0'));
}

// A hook of its own so the compiler memoizes the rules selector
function useIsOpenReportWorkflowApprover(
    expenseReport: ExpenseReportApprover,
    policy: OnyxEntry<Policy>,
    ownerLogin: string | undefined,
    email: string | undefined,
    isRoleReviewerOrReportApprover: boolean,
): boolean {
    // A draft report's managerID can be stale, so we also check the policy's approver. Admins, auditors and the report's approver skip the rules scan.
    const [isOpenReportWorkflowApprover = false] = useOnyx(ONYXKEYS.COLLECTION.RULE, {
        selector: (rules) => !isRoleReviewerOrReportApprover && isOpenExpenseReport(expenseReport) && isWorkflowApprover(policy, ownerLogin, rules, expenseReport?.total ?? 0, email),
    });
    return isOpenReportWorkflowApprover;
}

/**
 * Payment rows like "VISA ¥1,010" can repeat the total after the totals block, so we take the last match within the first block of total rows that has one.
 */
function getGrandTotalRowIndex(rows: TranslatedReceiptRow[] | undefined, originalAmount: number): number {
    const isMatchingTotal = (row: TranslatedReceiptRow | undefined) => row?.type === CONST.RECEIPT.TRANSLATION_ROW_TYPE.TOTAL && getPrintedAmountInCents(row.right) === originalAmount;
    const firstMatchIndex = rows?.findIndex(isMatchingTotal) ?? -1;
    if (!rows || firstMatchIndex === -1) {
        return -1;
    }
    let grandTotalRowIndex = firstMatchIndex;
    for (let index = firstMatchIndex + 1; index < rows.length && rows.at(index)?.type === CONST.RECEIPT.TRANSLATION_ROW_TYPE.TOTAL; index++) {
        if (isMatchingTotal(rows.at(index))) {
            grandTotalRowIndex = index;
        }
    }
    return grandTotalRowIndex;
}

function useReceiptTranslation(transaction: OnyxEntry<Transaction>) {
    const {translate, preferredLocale} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const {isBetaEnabled} = usePermissions();
    const {isOffline} = useNetwork();
    const transactionID = transaction?.transactionID;
    const [receiptTranslation] = useOnyx(`${ONYXKEYS.COLLECTION.RECEIPT_TRANSLATIONS}${getNonEmptyStringOnyxID(transactionID)}`);
    const [receiptTranslationState] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_RECEIPT_TRANSLATION_STATE}${getNonEmptyStringOnyxID(transactionID)}`);
    const [expenseReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transaction?.reportID)}`, {selector: expenseReportApproverSelector});
    const policy = usePolicy(expenseReport?.policyID);
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: emailAndAccountIDSelector});
    const [ownerLogin] = usePersonalDetail(expenseReport?.ownerAccountID, loginSelector);

    // People admins can translate any receipt they can open. A people admin role left over from a downgrade to Collect doesn't count.
    const isPeopleAdmin = getPolicyRole(policy) === CONST.POLICY.ROLE.PEOPLE_ADMIN && isControlPolicy(policy);
    const isRoleReviewerOrReportApprover = isPolicyAdmin(policy) || hasReadOnlyAllReportsAccess(policy) || isPeopleAdmin || isReportManager(expenseReport, session?.accountID);
    const isOpenReportWorkflowApprover = useIsOpenReportWorkflowApprover(expenseReport, policy, ownerLogin, session?.email, isRoleReviewerOrReportApprover);

    const locale = preferredLocale ?? CONST.LOCALES.DEFAULT;
    const receiptID = transaction?.receipt?.receiptID;
    const savedTranslation = receiptTranslation?.[locale];

    // The server sends the transaction's receiptID as a string but the translation's as a number
    const isSameReceipt = !!receiptID && !!savedTranslation && String(savedTranslation.receiptID) === String(receiptID);
    const savedTranslationState = isSameReceipt ? savedTranslation.state : undefined;
    const savedTranslationRows = savedTranslationState === CONST.RECEIPT.TRANSLATION_STATE.TRANSLATED ? savedTranslation?.rows : undefined;
    const isTranslating = receiptTranslationState?.requestState === CONST.RECEIPT.TRANSLATION_REQUEST_STATE.LOADING;
    const visibleTranslationRows = receiptTranslationState?.isShowingTranslation && !isTranslating ? savedTranslationRows : undefined;
    const translatedReceiptCurrency = visibleTranslationRows ? savedTranslation?.currency : undefined;

    // Approvers compare the receipt's total with what the card was charged. Only the total row matching the original amount is the grand total, since Cash, Change and tax rows are also totals.
    const expenseCurrency = getCurrency(transaction);
    const originalAmount = transaction ? getOriginalAmount(transaction) : 0;
    const isReceiptInForeignCurrency = !!translatedReceiptCurrency && translatedReceiptCurrency !== expenseCurrency && !!originalAmount;
    const grandTotalRowIndex = isReceiptInForeignCurrency ? getGrandTotalRowIndex(visibleTranslationRows, originalAmount) : -1;
    const shouldShowExpenseAmount = grandTotalRowIndex !== -1;
    const expenseAmount = shouldShowExpenseAmount ? convertToDisplayString(getAmount(transaction, isExpenseReport(expenseReport)), expenseCurrency) : '';
    const translatedReceiptRows = shouldShowExpenseAmount
        ? visibleTranslationRows?.map((row, index) =>
              index === grandTotalRowIndex ? {...row, right: translate('receipt.translationTotalWithExpenseAmount', {total: row.right ?? '', expenseAmount})} : row,
          )
        : visibleTranslationRows;

    const showTranslationError = (state: ValueOf<typeof CONST.RECEIPT.TRANSLATION_STATE> | undefined) => {
        if (state === CONST.RECEIPT.TRANSLATION_STATE.TRANSLATED) {
            return;
        }
        Growl.error({bodyText: translate(state ? `receipt.translationError.${state}` : 'receipt.translationError.generic')});
    };

    const startTranslation = () => {
        if (!transactionID || !receiptID) {
            return;
        }
        if (savedTranslationRows) {
            showReceiptTranslation(transactionID);
            return;
        }
        if (savedTranslationState && savedTranslationState !== CONST.RECEIPT.TRANSLATION_STATE.TRANSLATED) {
            showTranslationError(savedTranslationState);
            return;
        }
        translateReceipt(transactionID, locale).then(showTranslationError);
    };

    const showOriginal = () => {
        if (!transactionID) {
            return;
        }
        showOriginalReceipt(transactionID);
    };

    // Distance and per diem receipts are generated by us, so there is nothing to translate
    const isGeneratedReceipt = isDistanceRequest(transaction) || isPerDiemRequest(transaction);

    // Employees often open Translate and then do nothing with it
    const isReceiptReviewer = isRoleReviewerOrReportApprover || isOpenReportWorkflowApprover;

    return {
        canTranslate: isBetaEnabled(CONST.BETAS.RECEIPT_TRANSLATION) && hasReceiptSource(transaction) && !isGeneratedReceipt && isPaidGroupPolicy(policy) && isReceiptReviewer,
        isTranslateDisabled: (isOffline && !savedTranslationRows) || isTranslating || !receiptID || !!transaction?.pendingFields?.receipt || isReceiptScanBlockingEdit(transaction),
        isTranslating,
        translatedReceiptRows,
        translatedReceiptCurrency,
        startTranslation,
        showOriginal,
    };
}

export default useReceiptTranslation;
