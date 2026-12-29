import {useSession} from '@components/OnyxListItemProvider';
import {useSearchSelectionContext} from '@components/Search/SearchContext';

import type {TransactionInlineEditParams} from '@libs/actions/TransactionInlineEdit';
import {
    editTransactionAmountInline,
    editTransactionCategoryInline,
    editTransactionDateInline,
    editTransactionDescriptionInline,
    editTransactionMerchantInline,
    editTransactionTagInline,
    resolveTransactionEditPermissions,
} from '@libs/actions/TransactionInlineEdit';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getAllPersonalDetails} from '@libs/PersonalDetailsStore';
import {getDistanceRateCustomUnitRate} from '@libs/PolicyUtils';
import {getIOUActionForTransactionID} from '@libs/ReportActionsUtils';
import {applyRules, doesNeedRules, getReportNameValuePairsCollection, isTrackExpenseReportNew} from '@libs/ReportUtils';
import showInlineEditError from '@libs/showInlineEditError';
import {isDistanceRequest, isExpenseUnreported, isPerDiemRequest} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PolicyCategories, ReportAction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

/**
 * Centralizes inline-editing logic for a transaction row so that permission
 * derivation, Onyx subscriptions, and edit handlers live in one place rather
 * than being duplicated across every surface that renders a transaction.
 */
import {guidedSetupAndTourStatusSelector, isTrackIntentUserSelector} from '@selectors/Onboarding';
import {personalDetailsListSelector} from '@selectors/PersonalDetails';
import {fullPolicySnapshotLastModifiedSelector} from '@selectors/Policy';
import {searchRowReportSelector} from '@selectors/Report';
import {useEffect, useRef} from 'react';
// eslint-disable-next-line no-restricted-imports -- Need original useOnyx to avoid reading partial Search snapshot policy data.
import Onyx, {useOnyx as useOnyxWithoutSnapshots} from 'react-native-onyx';

import {useCurrencyListActions} from './useCurrencyList';
import useDelegateAccountID from './useDelegateAccountID';
import useDistanceRateOriginalPolicy from './useDistanceRateOriginalPolicy';
import {useLiveDuplicateTransactionsAndViolations} from './useDuplicateTransactionsAndViolations';
import useLocalize from './useLocalize';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';
import usePermissions from './usePermissions';
import usePersonalPolicy from './usePersonalPolicy';
import usePolicyApprovalRules from './usePolicyApprovalRules';
import usePolicyForMovingExpenses from './usePolicyForMovingExpenses';
import usePolicyForTransaction from './usePolicyForTransaction';
import useSelfDMReport from './useSelfDMReport';

type UseTransactionInlineEditParams = {
    transactionID: string;

    /**
     * Search snapshot hash.
     * When provided, edit functions will optimistically update the snapshot row.
     * Omit (or pass undefined) when editing from outside the Search table.
     */
    hash?: number;

    /**
     * Lightweight report action hint from the current surface.
     * Search rows already have this in snapshot data, which lets the hook avoid
     * scanning all report actions just to recover the thread/report action IDs.
     */
    linkedReportAction?: OnyxEntry<ReportAction>;
};

type UseTransactionInlineEditReturn = {
    canEditDate: boolean;
    canEditMerchant: boolean;
    canEditDescription: boolean;
    canEditCategory: boolean;
    canEditAmount: boolean;
    canEditTag: boolean;
    transactionThreadReportID: string | undefined;
    onEditDate: (newDate: string) => Promise<void>;
    onEditMerchant: (newMerchant: string) => Promise<void>;
    onEditDescription: (newDescription: string) => Promise<void>;
    onEditCategory: (newCategory: string, updatedPolicyCategories?: PolicyCategories) => Promise<void>;
    onEditAmount: (newAmount: number) => Promise<void>;
    onEditTag: (newTag: string) => Promise<void>;
    /**
     * Ref that should be written in onPressIn and checked in onPress to suppress
     * row navigation when a cell edit is being dismissed.
     */
    wasEditingOnMouseDownRef: React.RefObject<boolean>;
};

type EditParamsReadOnSave =
    | 'personalDetailsList'
    | 'reportPolicyTags'
    | 'policyRecentlyUsedCategories'
    | 'policyRecentlyUsedTags'
    | 'fullPolicySnapshotLastModified'
    | 'isSelfTourViewed'
    | 'hasCompletedGuidedSetupFlow'
    | 'conciergeChat'
    | 'isTrackIntentUser'
    | 'introSelected'
    | 'currentUserAccountID'
    | 'currentUserEmail'
    | 'rules';

function useTransactionInlineEdit({transactionID, hash, linkedReportAction}: UseTransactionInlineEditParams): UseTransactionInlineEditReturn {
    const {translate} = useLocalize();
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const delegateAccountID = useDelegateAccountID();
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);

    const reportID = transaction?.reportID;
    const isUnreported = isExpenseUnreported(transaction);
    const selfDMReport = useSelfDMReport();

    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`, {selector: searchRowReportSelector});
    const effectiveParentReport = isUnreported ? selfDMReport : parentReport;
    const effectiveParentReportID = effectiveParentReport?.reportID;

    const [liveParentReport] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`, {selector: searchRowReportSelector});
    const [selfDMReportID] = useOnyx(ONYXKEYS.SELF_DM_REPORT_ID);
    const [liveSelfDMReport] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(selfDMReportID)}`);
    const parentReportForAction = isUnreported ? (liveSelfDMReport ?? selfDMReport) : (effectiveParentReport ?? liveParentReport);

    const linkedReportActionID = linkedReportAction?.reportActionID;

    // Use original Onyx here because the useOnyx wrapper can read the partial Search snapshot report actions, which may miss
    // the workflow (submitted/forwarded) actions that canEditMoneyRequest needs to evaluate for the submitter.
    const [parentReportActions] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(effectiveParentReportID)}`);
    const resolvedParentReportAction = linkedReportActionID
        ? parentReportActions?.[linkedReportActionID]
        : getIOUActionForTransactionID(Object.values(parentReportActions ?? {}), transactionID);

    const parentReportAction = resolvedParentReportAction ?? linkedReportAction;

    const transactionThreadReportID = linkedReportAction?.childReportID ?? parentReportAction?.childReportID ?? transaction?.transactionThreadReportID;

    const chatReportID = effectiveParentReport?.chatReportID;

    // For unreported expenses (SelfDM), use active policy to show policy-specific fields like categories and tags.
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const reportPolicyID = effectiveParentReport?.policyID;
    const policyID = isUnreported ? activePolicyID : reportPolicyID;

    const {policy} = usePolicyForTransaction({
        transaction,
        reportPolicyID,
        action: CONST.IOU.ACTION.EDIT,
        iouType: CONST.IOU.TYPE.SUBMIT,
        isPerDiemRequest: isPerDiemRequest(transaction),
    });

    const [transactionThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transactionThreadReportID)}`);
    const [liveTransactionThreadReport] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transactionThreadReportID)}`);
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${getNonEmptyStringOnyxID(policyID)}`);
    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(policyID)}`);
    const [transactionThreadNVP] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(transactionThreadReportID)}`);
    const [chatReportNVP] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(chatReportID)}`);
    const [expenseReportNVP] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(effectiveParentReportID)}`);
    const reportNameValuePairs = getReportNameValuePairsCollection(effectiveParentReportID, expenseReportNVP);
    // Use original Onyx here because a Search snapshot RNVP can be stale, and the formula title check needs the live `expensify_text_title`
    const [liveParentReportNVP] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(parentReportForAction?.reportID)}`);
    // Use original Onyx here because the useOnyx wrapper can read partial Search snapshot policy data instead of the full policy object.
    const [completePolicy] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(policyID)}`);

    const originalTransactionID = transaction?.comment?.originalTransactionID;
    const [originalTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(originalTransactionID)}`);
    const sessionAccountID = useSession()?.accountID;
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);

    // Scoped transaction/violation collections (the edited transaction plus any duplicates) are read here and
    // passed into the pure edit actions, which need them to resolve duplicate-transaction violations. This mirrors
    // the non-inline edit flow (see DynamicIOURequestStepDate) and avoids subscribing to the full collections.
    const {duplicateTransactions, duplicateTransactionViolations} = useLiveDuplicateTransactionsAndViolations([transactionID]);

    const {hasSelectedTransactions} = useSearchSelectionContext();

    const isPerDiem = isPerDiemRequest(transaction);
    const {shouldSelectPolicy, policyForMovingExpenses} = usePolicyForMovingExpenses(isPerDiem);

    const isTrackExpense = isTrackExpenseReportNew(transactionThreadReport, effectiveParentReport, parentReportAction);

    const editPolicy = completePolicy ?? policy;
    const customUnitRateID = isDistanceRequest(transaction) ? transaction?.comment?.customUnit?.customUnitRateID : undefined;
    const shouldLookupDistancePolicy = !!customUnitRateID && !getDistanceRateCustomUnitRate(editPolicy, customUnitRateID);
    const distanceOriginalPolicy = useDistanceRateOriginalPolicy(customUnitRateID, shouldLookupDistancePolicy);

    const {isOffline} = useNetwork();
    const personalPolicy = usePersonalPolicy();

    const resolvedPermissions = resolveTransactionEditPermissions({
        transaction,
        parentReportAction,
        parentReport: effectiveParentReport,
        parentReportActions,
        policy: editPolicy,
        transactionThreadReport,
        policyCategories,
        policyTags,
        transactionThreadNVP,
        chatReportNVP,
        reportNameValuePairs,
        originalTransaction,
        disabled: hasSelectedTransactions,
        shouldSelectPolicyForUnreported: shouldSelectPolicy,
    });
    const doPermissionsNeedRules = doesNeedRules(resolvedPermissions);
    // Without a policyID the selector skips the scan.
    const policyApprovalRules = usePolicyApprovalRules(doPermissionsNeedRules ? editPolicy?.id : undefined);
    const permissions = applyRules(resolvedPermissions, policyApprovalRules);

    const wasEditingOnMouseDownRef = useRef(false);

    const getRenderedEditParams = (): Omit<TransactionInlineEditParams, EditParamsReadOnSave> => {
        return {
            isVendorMatchingBetaEnabled,
            hash,
            transactionID,
            transaction,
            parentReport: parentReportForAction,
            parentReportAction,
            transactionThreadReport: transactionThreadReport ?? liveTransactionThreadReport,
            policy: completePolicy ?? policy,
            policyForTrackExpense: isTrackExpense ? policyForMovingExpenses : undefined,
            policyCategories,
            policyTags,
            isOffline,
            distanceOriginalPolicy,
            delegateAccountID,
            getCurrencyDecimals,
            getCurrencySymbol,
            translate,
            transactions: duplicateTransactions,
            transactionViolations: duplicateTransactionViolations,
            isASAPSubmitBetaEnabled: isBetaEnabled(CONST.BETAS.ASAP_SUBMIT),
            parentReportNameValuePairs: liveParentReportNVP,
        };
    };

    const renderedEditData = {
        getRenderedEditParams,
        policyID,
        reportPolicyID,
        snapshotPolicyID: parentReportForAction?.policyID,
        personalOutputCurrency: personalPolicy?.outputCurrency,
        personalDetailsAccountIDs: [sessionAccountID, parentReportAction?.actorAccountID, parentReportForAction?.ownerAccountID],
    };
    const renderedEditDataRef = useRef(renderedEditData);
    useEffect(() => {
        renderedEditDataRef.current = renderedEditData;
    });

    const getEditParams = async (): Promise<TransactionInlineEditParams> => {
        const {
            getRenderedEditParams: getLatestRenderedEditParams,
            policyID: editPolicyID,
            reportPolicyID: editReportPolicyID,
            snapshotPolicyID,
            personalDetailsAccountIDs,
        } = renderedEditDataRef.current;
        const renderedEditParams = getLatestRenderedEditParams();
        const [reportPolicyTags, policyRecentlyUsedCategories, policyRecentlyUsedTags, fullPolicySnapshot, onboarding, introSelected, session, rules, conciergeReportID] =
            await Onyx.multiGet([
                `${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(editReportPolicyID)}`,
                `${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_CATEGORIES}${getNonEmptyStringOnyxID(editPolicyID)}`,
                `${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS}${getNonEmptyStringOnyxID(editPolicyID)}`,
                `${ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT}${getNonEmptyStringOnyxID(snapshotPolicyID)}`,
                ONYXKEYS.NVP_ONBOARDING,
                ONYXKEYS.NVP_INTRO_SELECTED,
                ONYXKEYS.SESSION,
                ONYXKEYS.COLLECTION.RULE,
                ONYXKEYS.CONCIERGE_REPORT_ID,
            ]);
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- deliberately live, with the Search results read next to it for an expense that was never opened
        const [conciergeChat, liveReport, searchResults] = await Onyx.multiGet([
            `${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`,
            `${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(renderedEditParams.parentReport?.reportID)}`,
            `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`,
        ]);
        const latestParentReport = liveReport ?? searchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${renderedEditParams.parentReport?.reportID}`];
        const {isSelfTourViewed, hasCompletedGuidedSetupFlow} = guidedSetupAndTourStatusSelector(onboarding);
        return {
            ...renderedEditParams,
            // The row leaves the next step out, but a failed save puts back the one passed here.
            parentReport: renderedEditParams.parentReport && {
                ...renderedEditParams.parentReport,
                nextStep: latestParentReport?.nextStep,
                pendingFields: latestParentReport?.pendingFields,
            },
            personalDetailsList: personalDetailsListSelector(personalDetailsAccountIDs)({...searchResults?.data?.personalDetailsList, ...getAllPersonalDetails()}),
            reportPolicyTags,
            policyRecentlyUsedCategories,
            policyRecentlyUsedTags,
            fullPolicySnapshotLastModified: fullPolicySnapshotLastModifiedSelector(fullPolicySnapshot),
            isSelfTourViewed: isSelfTourViewed ?? false,
            hasCompletedGuidedSetupFlow: hasCompletedGuidedSetupFlow ?? false,
            conciergeChat,
            isTrackIntentUser: isTrackIntentUserSelector(introSelected),
            introSelected,
            currentUserAccountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
            currentUserEmail: session?.email ?? '',
            rules,
        };
    };

    const onEditDate = (newDate: string) => getEditParams().then((editParams) => editTransactionDateInline(editParams, newDate, renderedEditDataRef.current.personalOutputCurrency));

    const onEditMerchant = (newMerchant: string) => getEditParams().then((editParams) => showInlineEditError(editTransactionMerchantInline(translate, editParams, newMerchant)));

    const onEditDescription = (newDescription: string) => getEditParams().then((editParams) => showInlineEditError(editTransactionDescriptionInline(translate, editParams, newDescription)));

    const onEditCategory = (newCategory: string, updatedPolicyCategories?: PolicyCategories) =>
        getEditParams().then((editParams) => editTransactionCategoryInline({...editParams, policyCategories: updatedPolicyCategories ?? editParams.policyCategories}, newCategory));

    const onEditAmount = (newAmount: number) => getEditParams().then((editParams) => showInlineEditError(editTransactionAmountInline(translate, editParams, newAmount)));

    const onEditTag = (newTag: string) => getEditParams().then((editParams) => editTransactionTagInline(editParams, newTag));

    return {
        ...permissions,
        transactionThreadReportID,
        onEditDate,
        onEditMerchant,
        onEditDescription,
        onEditCategory,
        onEditAmount,
        onEditTag,
        wasEditingOnMouseDownRef,
    };
}

export default useTransactionInlineEdit;
