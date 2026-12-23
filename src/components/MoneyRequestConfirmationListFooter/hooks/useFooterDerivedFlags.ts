import {derivedFlagsSliceSelector} from '@components/MoneyRequestConfirmationList/sections/selectors';
import useTransactionSelector from '@components/MoneyRequestConfirmationList/sections/useTransactionSelector';

import usePermissions from '@hooks/usePermissions';
import usePolicyForMovingExpenses from '@hooks/usePolicyForMovingExpenses';

import {isBillableEnabledOnPolicy} from '@libs/MoneyRequestReportUtils';
import {shouldShowConfirmationDate} from '@libs/MoneyRequestUtils';
import {canShowReimbursableToggleForPolicy, hasVendorFeature, isSubmitPolicy} from '@libs/PolicyUtils';
import {hasEnabledTags} from '@libs/TagsOptionsListUtils';
import {getCurrency, isCardTransactionReimbursableEditable, isManagedCardTransaction} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import type {IOUAction, IOUType} from '@src/CONST';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

type UseFooterDerivedFlagsParams = {
    /** Action being performed (create / edit / submit / etc.) */
    action: IOUAction;

    /** Type of IOU being confirmed (excluding REQUEST and SEND) */
    iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;

    /** ID of the active transaction (the hook resolves a narrow slice internally) */
    transactionID: string | undefined;

    /** The policy that owns the confirmation context */
    policy: OnyxEntry<OnyxTypes.Policy>;

    /** Tag lists for the active policy, indexed in policy declaration order */
    policyTagLists: Array<ValueOf<OnyxTypes.PolicyTagLists>>;

    /** Whether the confirmation is happening inside a policy-expense chat */
    isPolicyExpenseChat: boolean;

    /** Whether the confirmation surface is read-only (no editing allowed) */
    isReadOnly: boolean;

    /** Whether the active transaction is a distance request */
    isDistanceRequest: boolean;

    /** Whether the active transaction is a per-diem request */
    isPerDiemRequest: boolean;

    /** Whether the active transaction is a time-tracking request */
    isTimeRequest: boolean;

    /** Whether the IOU type is invoice */
    isTypeInvoice: boolean;

    /** Whether smart-scan-driven fields (amount, merchant, date) should be shown */
    shouldShowSmartScanFields: boolean;
};

function useFooterDerivedFlags({
    action,
    iouType,
    transactionID,
    policy,
    policyTagLists,
    isPolicyExpenseChat,
    isReadOnly,
    isDistanceRequest,
    isPerDiemRequest,
    isTimeRequest,
    isTypeInvoice,
    shouldShowSmartScanFields,
}: UseFooterDerivedFlagsParams) {
    const {policyForMovingExpenses, shouldSelectPolicy, shouldNavigateToUpgradePath: canNavigateToUpgradePath} = usePolicyForMovingExpenses();
    const {isBetaEnabled} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabled(CONST.BETAS.VENDOR_MATCHING);

    const transaction = useTransactionSelector(transactionID, derivedFlagsSliceSelector);

    // Self-derived iou* values from the slice
    const iouCurrencyCode = getCurrency(transaction);

    const isTrackExpense = iouType === CONST.IOU.TYPE.TRACK;
    const isUnreported = transaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
    const isCreatingTrackExpense = action === CONST.IOU.ACTION.CREATE && iouType === CONST.IOU.TYPE.TRACK;

    const shouldShowTags = (isPolicyExpenseChat || isUnreported || isCreatingTrackExpense) && hasEnabledTags(policyTagLists);
    const shouldShowVendor =
        action === CONST.IOU.ACTION.CREATE && isPolicyExpenseChat && !isTypeInvoice && !isDistanceRequest && !isPerDiemRequest && hasVendorFeature(policy, isVendorMatchingBetaEnabled);

    // For distance requests, don't show the merchant as there's already another "Distance" menu item.
    const shouldShowDate = shouldShowConfirmationDate(shouldShowSmartScanFields, isDistanceRequest);

    // Determines whether the tax fields can be modified.
    // The tax fields can only be modified if the component is not in read-only mode
    // and it is not a distance request.
    const canModifyTaxFields = !isReadOnly && !isDistanceRequest && !isPerDiemRequest;

    // A flag for showing the billable field
    const shouldShowBillable = !isTypeInvoice && isBillableEnabledOnPolicy(policy);
    // The workspace cash expense rules don't apply to card expenses, which follow their card feed's reimbursable setting instead
    const shouldShowReimbursable =
        (isPolicyExpenseChat || isTrackExpense) &&
        !!policy &&
        (isManagedCardTransaction(transaction) || canShowReimbursableToggleForPolicy(policy, transaction?.reimbursable)) &&
        isCardTransactionReimbursableEditable(transaction) &&
        !isTypeInvoice;
    // Submit workspaces ship Categories/Distance enabled by default, so never route their fields to the upgrade gate.
    const isSubmitWorkspace = isSubmitPolicy(policy);
    const shouldNavigateToUpgradePath = !isSubmitWorkspace && canNavigateToUpgradePath;
    const shouldShowTimeRequestFields = isTimeRequest && action === CONST.IOU.ACTION.CREATE;

    return {
        iouCurrencyCode,
        isTrackExpense,
        isUnreported,
        isCreatingTrackExpense,
        shouldShowTags,
        shouldShowVendor,
        shouldShowDate,
        canModifyTaxFields,
        shouldShowBillable,
        shouldShowReimbursable,
        shouldNavigateToUpgradePath,
        shouldShowTimeRequestFields,
        policyForMovingExpenses,
        shouldSelectPolicy,
    };
}

export default useFooterDerivedFlags;
