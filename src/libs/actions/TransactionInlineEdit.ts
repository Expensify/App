import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import {isCategoryMissing} from '@libs/CategoryUtils';
import {convertToBackendAmount} from '@libs/CurrencyUtils';
import {getInlineDescriptionErrorMessage} from '@libs/isValidMoneyRequestDescription';
import {isMerchantRequired, isValidMoneyRequestAmount} from '@libs/MoneyRequestUtils';
import {hasEnabledOptions} from '@libs/OptionsListUtils';
import {getLoginByAccountID} from '@libs/PersonalDetailsUtils';
import {getTagLists, isGroupPolicy, isMultiLevelTags, resolveCurrentTaxCode} from '@libs/PolicyUtils';
import {isMoneyRequestAction} from '@libs/ReportActionsUtils';
import {
    applyRules,
    canUserPerformWriteAction,
    doesNeedRules,
    isArchivedReport,
    isInvoiceReport,
    isIOUReport,
    resolveCanEditFieldOfMoneyRequest,
    resolveCanEditMoneyRequest,
    shouldEnableNegative,
} from '@libs/ReportUtils';
import type {RuleDependent} from '@libs/ReportUtils';
import StringUtils from '@libs/StringUtils';
import {hasEnabledTags} from '@libs/TagsOptionsListUtils';
import {
    calculateTaxAmount,
    getCurrency,
    getOriginalTransactionWithSplitInfo,
    getTaxValue,
    isDistanceRequest,
    isExpenseUnreported,
    isPerDiemRequest,
    isScanning,
    isUnreportedExpenseEditableByCurrentUser,
} from '@libs/TransactionUtils';
import {getInlineMerchantErrorMessage} from '@libs/ValidationUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {
    CardList,
    IntroSelected,
    PersonalDetailsList,
    Policy,
    PolicyCategories,
    PolicyTagLists,
    RecentlyUsedCategories,
    RecentlyUsedTags,
    Report,
    ReportAction,
    ReportActions,
    ReportNameValuePairs,
    Rule,
    Transaction,
    TransactionViolations,
} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

/**
 * Actions for inline editing of transactions from the Search results table and the Expense Report page.
 *
 * These functions are pure: every Onyx value they need (the transaction and violation
 * collections, the resolved reports/report action, session, etc.) is passed in by
 * the caller (`useTransactionInlineEdit`), which reads it via `useOnyx`. Each function
 * delegates to the corresponding IOU action which owns the canonical Onyx record, the API
 * write, failure rollback, and snapshot updates (when a hash is provided).
 */
import {
    updateMoneyRequestAmountAndCurrency,
    updateMoneyRequestCategory,
    updateMoneyRequestDate,
    updateMoneyRequestDescription,
    updateMoneyRequestMerchant,
    updateMoneyRequestTag,
} from './IOU/UpdateMoneyRequest';
import {createTransactionThreadReport} from './Report';
import {markInFlightSearchRequestsStale} from './Search';

type TransactionEditPermissions = {
    canEditDate: boolean;
    canEditMerchant: boolean;
    canEditDescription: boolean;
    canEditCategory: boolean;
    canEditAmount: boolean;
    canEditTag: boolean;
};

const NO_EDIT: Readonly<TransactionEditPermissions> = Object.freeze({
    canEditDate: false,
    canEditMerchant: false,
    canEditDescription: false,
    canEditCategory: false,
    canEditAmount: false,
    canEditTag: false,
});

type TransactionEditPermissionsParams = {
    transaction: OnyxEntry<Transaction>;

    parentReportAction: OnyxEntry<ReportAction>;

    parentReport: OnyxEntry<Report>;

    /** Actions of the parent (money request) report, used by canEditMoneyRequest to check whether the report was forwarded since the last submit */
    parentReportActions: OnyxEntry<ReportActions>;

    rules: OnyxCollection<Rule>;

    policy?: OnyxEntry<Policy>;

    transactionThreadReport?: OnyxEntry<Report>;

    policyCategories?: OnyxEntry<PolicyCategories>;

    policyTags?: OnyxEntry<PolicyTagLists>;

    transactionThreadNVP?: OnyxEntry<ReportNameValuePairs>;

    chatReportNVP?: OnyxEntry<ReportNameValuePairs>;

    reportNameValuePairs?: OnyxCollection<ReportNameValuePairs>;

    originalTransaction?: OnyxEntry<Transaction>;

    /** The viewer's cards, which tell whether an unreported card expense is theirs. Whoever added the expense stands in for a card the list lacks. */
    cardList?: OnyxEntry<CardList>;

    /** Without it, no unreported card expense counts as the viewer's */
    currentUserAccountID?: number;

    /** When true, all editing is disabled regardless of permissions. */
    disabled?: boolean;

    /** When true, unreported expenses require workspace selection before category can be edited. */
    shouldSelectPolicyForUnreported?: boolean;
};

type GetIouParamsInput = {
    translate: LocalizedTranslate;
    transactionID: string;
    transaction: OnyxEntry<Transaction>;
    parentReport: OnyxEntry<Report>;

    /** All transactions on parentReport, used to recompute the report's violations after the edit. */
    parentReportTransactions: Transaction[];
    parentReportAction: OnyxEntry<ReportAction>;
    transactionThreadReport: OnyxEntry<Report>;
    policy: OnyxEntry<Policy>;
    policyForTrackExpense?: OnyxEntry<Policy>;

    /** The lastModified of the full policy snapshot for the parent report's policy */
    fullPolicySnapshotLastModified?: number;

    policyCategories: OnyxEntry<PolicyCategories>;
    policyTags: OnyxEntry<PolicyTagLists>;
    reportPolicyTags: OnyxEntry<PolicyTagLists>;
    policyRecentlyUsedCategories: OnyxEntry<RecentlyUsedCategories>;
    policyRecentlyUsedTags: OnyxEntry<RecentlyUsedTags>;
    isSelfTourViewed: boolean | undefined;
    hasCompletedGuidedSetupFlow: boolean | undefined;
    conciergeChat: OnyxEntry<Report>;
    distanceOriginalPolicy?: OnyxEntry<Policy>;
    personalDetailsList: OnyxEntry<PersonalDetailsList>;
    delegateAccountID: number | undefined;
    isTrackIntentUser: boolean | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];

    /** The transaction being edited plus any of its duplicates, scoped by the caller. */
    transactions: OnyxCollection<Transaction>;

    /** Violations for the transaction being edited plus any of its duplicates, scoped by the caller. */
    transactionViolations: OnyxCollection<TransactionViolations>;

    /** Resolved by the caller through usePermissions so local beta overrides apply here too. */
    isASAPSubmitBetaEnabled: boolean;

    /** Onboarding intro data, needed to build a transaction thread report when one doesn't exist yet. */
    introSelected: OnyxEntry<IntroSelected>;

    /** The current user's account ID. */
    currentUserAccountID: number;

    /** The current user's email/login. */
    currentUserEmail: string;

    rules: OnyxCollection<Rule>;
    isVendorMatchingBetaEnabled: boolean | undefined;

    /** RNVP of `parentReport`, which the writes need to tell a formula report title from a manual one */
    parentReportNameValuePairs: OnyxEntry<ReportNameValuePairs>;
};

type TransactionInlineEditParams = GetIouParamsInput & {
    hash: number | undefined;
    isOffline: boolean;
};

/**
 * @private
 * Builds all params needed for IOU action calls.
 * The returned object can be spread directly into any updateMoneyRequest* call
 * (all shared fields are at the top level); field-specific extras like
 * policyTagList, policyRecentlyUsedCategories, and transaction are also included.
 */
function getIouParamsForTransaction({
    translate,
    transactionID,
    transaction,
    parentReport,
    parentReportTransactions,
    parentReportAction,
    transactionThreadReport,
    policy,
    policyForTrackExpense,
    fullPolicySnapshotLastModified,
    policyCategories,
    policyTags,
    reportPolicyTags,
    policyRecentlyUsedCategories,
    policyRecentlyUsedTags,
    conciergeChat,
    isSelfTourViewed,
    hasCompletedGuidedSetupFlow,
    personalDetailsList,
    delegateAccountID,
    isTrackIntentUser,
    getCurrencyDecimals,
    getCurrencySymbol,
    transactionViolations,
    isASAPSubmitBetaEnabled,
    introSelected,
    currentUserAccountID,
    currentUserEmail,
    rules,
    parentReportNameValuePairs,
}: GetIouParamsInput) {
    // transaction is passed in by the caller; only the violations scoped to this transaction are derived here.
    const transactionViolationsForTransaction = transactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`];

    // parentReport (already resolved to the self DM for unreported expenses), parentReportAction, and
    // transactionThreadReport are resolved by the caller (useTransactionInlineEdit) via useOnyx, so they
    // are used directly here. The only remaining resolution is building a transaction thread report when
    // one doesn't exist in Onyx yet.
    let resolvedTransactionThreadReport = transactionThreadReport;
    if (!resolvedTransactionThreadReport && parentReportAction && transaction) {
        resolvedTransactionThreadReport = createTransactionThreadReport({
            introSelected,
            conciergeChat,
            currentUserLogin: currentUserEmail,
            currentUserAccountID,
            iouReport: parentReport,
            iouReportAction: parentReportAction,
            transaction,
            transactionViolations: transactionViolationsForTransaction ?? undefined,
            personalDetails: personalDetailsList,
            isSelfTourViewed,
            hasCompletedGuidedSetupFlow,
            fullPolicySnapshotLastModified,
        });
    }

    return {
        translate,
        transactionID,
        transactionThreadReport: resolvedTransactionThreadReport,
        parentReport,
        iouReportTransactions: parentReportTransactions,
        iouReportOwnerLogin: getLoginByAccountID(parentReport?.ownerAccountID, personalDetailsList),
        policy,
        policyForTrackExpense,
        policyCategories,
        currentUserAccountIDParam: currentUserAccountID,
        currentUserEmailParam: currentUserEmail,
        isASAPSubmitBetaEnabled,
        delegateAccountID,
        isTrackIntentUser,
        getCurrencyDecimals,
        getCurrencySymbol,
        reportPolicyTags,
        rules,
        violations: transactionViolationsForTransaction,
        parentReportNameValuePairs,
        // Field-specific extras
        transaction,
        policyTagList: policyTags,
        policyRecentlyUsedCategories,
        policyRecentlyUsedTags,
    };
}

/** Updates the date of an expense from the Search results table or the Expense Report page. */
function editTransactionDateInline(params: TransactionInlineEditParams, newDate: string, personalPolicyOutputCurrency: string | undefined) {
    const iouParams = getIouParamsForTransaction(params);

    markInFlightSearchRequestsStale(params.hash);
    updateMoneyRequestDate({
        isVendorMatchingBetaEnabled: params.isVendorMatchingBetaEnabled,
        ...iouParams,
        // updateMoneyRequestDate uses 'policyTags' (not policyTagList)
        policyTags: iouParams.policyTagList,
        value: newDate,
        transactions: params.transactions,
        transactionViolations: params.transactionViolations,
        isOffline: params.isOffline,
        hash: params.hash,
        distanceOriginalPolicy: params.distanceOriginalPolicy,
        personalPolicyOutputCurrency,
    });
}

/** Updates the merchant of an expense from the Search results table or the Expense Report page. */
function editTransactionMerchantInline(translate: LocalizedTranslate, params: TransactionInlineEditParams, newMerchant: string): string | undefined {
    const merchantErrorMessage = getInlineMerchantErrorMessage(translate, newMerchant, isMerchantRequired(params.parentReport, params.transaction));
    if (merchantErrorMessage) {
        return merchantErrorMessage;
    }

    // Building params can create a transaction thread, so do it only once the merchant is valid.
    const iouParams = getIouParamsForTransaction(params);

    markInFlightSearchRequestsStale(params.hash);
    updateMoneyRequestMerchant({
        isVendorMatchingBetaEnabled: params.isVendorMatchingBetaEnabled,
        ...iouParams,
        value: newMerchant || CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
        hash: params.hash,
        isOffline: params.isOffline,
    });
}

/** Updates the description of an expense from the Search results table or the Expense Report page. */
function editTransactionDescriptionInline(translate: LocalizedTranslate, params: TransactionInlineEditParams, newDescription: string): string | undefined {
    // The description step validates and saves the value after FormProvider strips invisible characters and trims it.
    // The cell passes the raw text, so prepare it the same way. Otherwise trailing spaces past the limit toast a value the step would save.
    const description = StringUtils.removeInvisibleCharacters(newDescription);
    const descriptionErrorMessage = getInlineDescriptionErrorMessage(translate, description);
    if (descriptionErrorMessage) {
        return descriptionErrorMessage;
    }

    const iouParams = getIouParamsForTransaction(params);
    markInFlightSearchRequestsStale(params.hash);
    updateMoneyRequestDescription({
        isVendorMatchingBetaEnabled: params.isVendorMatchingBetaEnabled,
        ...iouParams,
        comment: description,
        hash: params.hash,
    });
}

/** Updates the category of an expense from the Search results table or the Expense Report page. */
function editTransactionCategoryInline(params: TransactionInlineEditParams, newCategory: string) {
    const iouParams = getIouParamsForTransaction(params);
    markInFlightSearchRequestsStale(params.hash);
    updateMoneyRequestCategory({
        isVendorMatchingBetaEnabled: params.isVendorMatchingBetaEnabled,
        ...iouParams,
        category: newCategory,
        hash: params.hash,
    });
}

/** Updates the amount and currency of an expense from the Search results table or the Expense Report page. */
function editTransactionAmountInline(translate: LocalizedTranslate, params: TransactionInlineEditParams, newAmount: number): string | undefined {
    // Validate before building iouParams: getIouParamsForTransaction can call createTransactionThreadReport,
    // which fires Onyx.merge + openReport (an API call). Building params first would optimistically create a
    // thread report for an edit we're about to discard, so validate against params directly first.
    const iouType = isInvoiceReport(params.parentReport) ? CONST.IOU.TYPE.INVOICE : CONST.IOU.TYPE.SUBMIT;
    const allowNegative = shouldEnableNegative(params.parentReport, params.policy, iouType);
    const isP2P = isIOUReport(params.parentReport);

    if (!isValidMoneyRequestAmount(newAmount, iouType, allowNegative, isP2P)) {
        return translate('iou.error.invalidAmount');
    }

    const iouParams = getIouParamsForTransaction(params);

    // Keep the existing currency — only the amount is changing from the search table
    const currency = getCurrency(iouParams.transaction);
    // Recalculate tax from the existing tax code and the new amount
    const taxCode = resolveCurrentTaxCode(iouParams.policy, iouParams.transaction?.taxCode ?? '');
    const taxPercentage = getTaxValue(iouParams.policy, iouParams.transaction, taxCode) ?? '';
    const decimals = params.getCurrencyDecimals(getCurrency(iouParams.transaction));
    const taxAmount = convertToBackendAmount(calculateTaxAmount(taxPercentage, newAmount, decimals));
    markInFlightSearchRequestsStale(params.hash);
    updateMoneyRequestAmountAndCurrency({
        isVendorMatchingBetaEnabled: params.isVendorMatchingBetaEnabled,
        ...iouParams,
        amount: newAmount,
        currency,
        taxAmount,
        taxCode,
        taxValue: taxPercentage,
        allowNegative,
        transactions: params.transactions,
        transactionViolations: params.transactionViolations,
        policyRecentlyUsedCurrencies: [],
        hash: params.hash,
    });
}

/** Updates the tag of an expense from the Search results table or the Expense Report page. */
function editTransactionTagInline(params: TransactionInlineEditParams, newTag: string) {
    const iouParams = getIouParamsForTransaction(params);
    markInFlightSearchRequestsStale(params.hash);
    updateMoneyRequestTag({
        isVendorMatchingBetaEnabled: params.isVendorMatchingBetaEnabled,
        ...iouParams,
        tag: newTag,
        policyRecentlyUsedTags: iouParams.policyRecentlyUsedTags,
        hash: params.hash,
        isOffline: params.isOffline,
    });
}

/**
 * Core inline-edit permission check, shared by the Search table and the Expense Report page.
 * Mirrors MoneyRequestView's permission logic:
 * 1. isEditable = canUserPerformWriteAction(transactionThreadReport)
 * 2. canEdit = isMoneyRequestAction(parentReportAction) && canEditMoneyRequest(...) && isEditable
 * 3. Restricted fields (date, merchant, amount): canEditFieldOfMoneyRequest per field
 * 4. Non-restricted fields (description, category, tag): canEdit + policy feature flags
 */
function getTransactionEditPermissions({rules, ...params}: TransactionEditPermissionsParams): TransactionEditPermissions {
    return applyRules(resolveTransactionEditPermissions(params), rules);
}

/** getTransactionEditPermissions without the rules, see RuleDependent. Lets each Search row skip reading the rules collection. */
function resolveTransactionEditPermissions({
    transaction,
    parentReportAction,
    parentReport,
    parentReportActions,
    policy,
    transactionThreadReport,
    policyCategories,
    policyTags,
    transactionThreadNVP,
    chatReportNVP,
    reportNameValuePairs,
    originalTransaction,
    cardList,
    currentUserAccountID,
    disabled,
    shouldSelectPolicyForUnreported,
}: Omit<TransactionEditPermissionsParams, 'rules'>): RuleDependent<TransactionEditPermissions> {
    if (disabled || !transaction) {
        return NO_EDIT;
    }

    const isUnreported = isExpenseUnreported(transaction);
    const isChatReportArchived = isArchivedReport(chatReportNVP);
    const isTransactionThreadArchived = isArchivedReport(transactionThreadNVP);
    const isTransactionScanning = isScanning(transaction);

    // Matches MoneyRequestView's isEditable.
    // Unreported expenses skip the write access check, and canEdit below decides whether they belong to the user.
    // When the transaction thread report hasn't been loaded into Onyx yet (common in Search), we can't evaluate
    // canUserPerformWriteAction, so canEdit decides too instead of blocking all editing.
    const isEditable = isUnreported || !transactionThreadReport || !!canUserPerformWriteAction(transactionThreadReport, isTransactionThreadArchived);
    if (!isEditable) {
        return NO_EDIT;
    }

    // Matches MoneyRequestView's canEdit.
    // For unreported expenses, parentReportAction may not be loaded, so their owner comes from the card list first.
    const canEdit = isUnreported
        ? isUnreportedExpenseEditableByCurrentUser(transaction, cardList, currentUserAccountID, !!currentUserAccountID && parentReportAction?.actorAccountID === currentUserAccountID)
        : isMoneyRequestAction(parentReportAction) &&
          resolveCanEditMoneyRequest(parentReportAction, transaction, isChatReportArchived, parentReport, policy, parentReportActions, false, reportNameValuePairs);
    // A function still depends on the rules, so only a settled false returns early.
    if (canEdit === false) {
        return NO_EDIT;
    }

    // For restricted fields, delegate to canEditFieldOfMoneyRequest.
    // Unreported expenses bypass this (all restricted fields editable by owner).
    const canEditRestricted = (field: ValueOf<typeof CONST.EDIT_REQUEST_FIELD>): RuleDependent<boolean> => {
        if (field === CONST.EDIT_REQUEST_FIELD.AMOUNT) {
            // Split expense children cannot have their amount edited inline
            const {isExpenseSplit} = getOriginalTransactionWithSplitInfo(transaction, originalTransaction);

            if (isExpenseSplit) {
                return false;
            }

            // Per diem amount is derived from the rate and cannot be edited
            if (isPerDiemRequest(transaction)) {
                return false;
            }

            // Amount field shows "Scanning..." during SmartScan
            if (isTransactionScanning) {
                return false;
            }
        }

        if (field === CONST.EDIT_REQUEST_FIELD.MERCHANT) {
            // Distance and per diem expenses cannot have their merchant edited
            if (isDistanceRequest(transaction) || isPerDiemRequest(transaction)) {
                return false;
            }

            // Merchant field shows "Scanning..." during SmartScan
            if (isTransactionScanning) {
                return false;
            }
        }

        if (field === CONST.EDIT_REQUEST_FIELD.CATEGORY) {
            if (!policy?.areCategoriesEnabled && isCategoryMissing(transaction?.category)) {
                return false;
            }
            // An absent categories collection only means the lazy-loaded account has not fetched them yet, so treat it
            // as unknown and keep the cell editable. Otherwise the edit icon stays hidden on an expense with a missing
            // category, so CategoryPicker never mounts to backfill the list.
            const areCategoriesEnabledButUnloaded = !!policy?.areCategoriesEnabled && policyCategories === undefined;
            // Matches MoneyRequestView's shouldShowCategory logic
            // For policy expenses, check if there's a category or enabled options
            if (isGroupPolicy(policy)) {
                return !!(transaction?.category ?? '') || areCategoriesEnabledButUnloaded || hasEnabledOptions(policyCategories ?? {});
            }
            // For unreported expenses, disable inline category editing while workspace selection is required.
            if (isUnreported) {
                return !shouldSelectPolicyForUnreported && (areCategoriesEnabledButUnloaded || hasEnabledOptions(policyCategories ?? {}));
            }
        }

        if (field === CONST.EDIT_REQUEST_FIELD.TAG) {
            // Single-level tags only (multi-level needs a picker UI not available inline)
            if (isMultiLevelTags(policyTags)) {
                return false;
            }
            // Same reasoning as categories above, so TagPicker can mount and backfill. If the tags turn out to be
            // multi-level once they arrive, the check above flips this back to false and usePopoverEditState closes
            // the open popover.
            const areTagsEnabledButUnloaded = !!policy?.areTagsEnabled && policyTags === undefined;
            return !!transaction?.tag || areTagsEnabledButUnloaded || hasEnabledTags(getTagLists(policyTags));
        }

        return (
            isUnreported ||
            resolveCanEditFieldOfMoneyRequest({
                reportAction: parentReportAction,
                reportActions: parentReportActions,
                fieldToEdit: field,
                isChatReportArchived,
                reportNameValuePairs,
                transaction,
                report: parentReport,
                policy,
            })
        );
    };

    const resolveFieldPermissions = () => ({
        canEditDate: canEditRestricted(CONST.EDIT_REQUEST_FIELD.DATE),
        canEditMerchant: canEditRestricted(CONST.EDIT_REQUEST_FIELD.MERCHANT),
        canEditCategory: canEditRestricted(CONST.EDIT_REQUEST_FIELD.CATEGORY),
        canEditAmount: canEditRestricted(CONST.EDIT_REQUEST_FIELD.AMOUNT),
        canEditTag: canEditRestricted(CONST.EDIT_REQUEST_FIELD.TAG),
    });

    const applyFieldRules = (fields: ReturnType<typeof resolveFieldPermissions>, rules: OnyxCollection<Rule>): TransactionEditPermissions => ({
        canEditDate: applyRules(fields.canEditDate, rules),
        canEditMerchant: applyRules(fields.canEditMerchant, rules),
        // Non-restricted; always editable when canEdit is true
        canEditDescription: true,
        canEditCategory: applyRules(fields.canEditCategory, rules),
        canEditAmount: applyRules(fields.canEditAmount, rules),
        canEditTag: applyRules(fields.canEditTag, rules),
    });

    // Fields are resolved only once canEdit is known to be true.
    if (doesNeedRules(canEdit)) {
        return (rules) => (canEdit(rules) ? applyFieldRules(resolveFieldPermissions(), rules) : NO_EDIT);
    }

    const fields = resolveFieldPermissions();
    return Object.values(fields).some(doesNeedRules) ? (rules) => applyFieldRules(fields, rules) : applyFieldRules(fields, undefined);
}

export {
    editTransactionDateInline,
    editTransactionMerchantInline,
    editTransactionDescriptionInline,
    editTransactionCategoryInline,
    editTransactionAmountInline,
    editTransactionTagInline,
    getTransactionEditPermissions,
    resolveTransactionEditPermissions,
};

export type {TransactionInlineEditParams, TransactionEditPermissions, TransactionEditPermissionsParams};
