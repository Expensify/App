import type {ConfirmationFieldViewRefs} from '@components/MoneyRequestConfirmationList/hooks/useScrollToFlaggedField';
import type {MeasurableInput} from '@components/SelectionList/SelectionListWithSections/types';

import type {IOUAction, IOUType} from '@src/CONST';
import type CONST from '@src/CONST';

import type {ReactNode} from 'react';

import React from 'react';

import type {OnActiveFieldChange} from './context';

import ConfirmationFieldsContext from './context';

type ProviderProps = {
    /** ID of the active transaction */
    transactionID: string | undefined;

    /** ID of the report the transaction belongs to */
    reportID: string;

    /** ID of the originating report action when editing */
    reportActionID?: string | undefined;

    /** Action being performed (drives section navigation targets) */
    action: IOUAction;

    /** Type of IOU being confirmed */
    iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;

    /** Policy ID associated with the active surface */
    policyID?: string | undefined;

    /** Whether the surface is read-only */
    isReadOnly?: boolean;

    /** Whether the user has confirmed (locks editable controls) */
    didConfirm?: boolean;

    /** Whether we're editing an existing split expense */
    isEditingSplitBill?: boolean;

    /** Whether this surface offers manual entry of the amount / merchant / date. False for splits, test receipts and moved tracked expenses. */
    canEnterScanFieldsManually?: boolean;

    /** Whether the surface is in a policy-expense chat */
    isPolicyExpenseChat?: boolean;

    /** Whether the Report row is shown. Defaults to `isPolicyExpenseChat`. */
    shouldShowReportField?: boolean;

    /** Whether the discard prompt covers the form, which keeps the inline inputs read-only */
    isDiscardModalVisible?: boolean;

    /** Whether the active transaction is a scan request */
    isScanRequest?: boolean;

    /** Whether the active transaction is a distance request */
    isDistanceRequest?: boolean;

    /** Whether the active transaction is a per-diem request */
    isPerDiemRequest?: boolean;

    /** Whether the active transaction is a time request */
    isTimeRequest?: boolean;

    /** Whether the surface is confirming an invoice */
    isTypeInvoice?: boolean;

    /** Whether the active transaction is a manual distance request */
    isManualDistanceRequest?: boolean;

    /** Whether the active transaction is an odometer-driven distance request */
    isOdometerDistanceRequest?: boolean;

    /** Whether the active transaction is a GPS distance request */
    isGPSDistanceRequest?: boolean;

    /** Scrolls the surface so an inline field's input is not hidden behind the keyboard when focused (new manual expense flow) */
    scrollFocusedInputIntoView?: (input: MeasurableInput) => void;

    /** The refs the fields that show their own errors attach their outer view to, so a blocked confirm can scroll to them */
    fieldViewRefs?: ConfirmationFieldViewRefs;

    /** Submits the whole expense (used by inline inputs to keep Enter-to-confirm on hardware-keyboard setups) */
    onSubmitForm?: () => void;

    /** Records the receipt whose inline tax amount input was emptied, or undefined once it holds a value, so submission can be blocked while it is left empty */
    setEmptyTaxAmountTransactionID?: (transactionID: string | undefined) => void;

    /** Switches the form to another expense type, e.g. to a track expense once the report list moves it off any report. Given by the screen that owns the form's route, which a field inside a tab can't reach with `useRoute` */
    onIOUTypeChange?: (iouType: IOUType) => void;

    /** Reports whether the inline amount field holds input the draft can't show as the user's: a sign with no digits, or a currency the user picked */
    onUnsavedAmountInputChange?: (hasUnsavedInput: boolean) => void;

    /** Reports the field the user moved to, so cancelling the discard prompt can put the cursor back in it */
    onActiveFieldChange?: OnActiveFieldChange;

    /** Block components rendered inside the Provider */
    children: ReactNode;
};

function Provider({
    transactionID,
    reportID,
    reportActionID,
    action,
    iouType,
    policyID,
    isReadOnly = false,
    didConfirm = false,
    isEditingSplitBill = false,
    canEnterScanFieldsManually = false,
    isPolicyExpenseChat = false,
    shouldShowReportField = isPolicyExpenseChat,
    isDiscardModalVisible = false,
    isScanRequest = false,
    isDistanceRequest = false,
    isPerDiemRequest = false,
    isTimeRequest = false,
    isTypeInvoice = false,
    isManualDistanceRequest = false,
    isOdometerDistanceRequest = false,
    isGPSDistanceRequest = false,
    scrollFocusedInputIntoView,
    fieldViewRefs,
    onSubmitForm,
    setEmptyTaxAmountTransactionID,
    onIOUTypeChange,
    onUnsavedAmountInputChange,
    onActiveFieldChange,
    children,
}: ProviderProps) {
    const value = {
        transactionID,
        reportID,
        reportActionID,
        action,
        iouType,
        policyID,
        isReadOnly,
        didConfirm,
        isEditingSplitBill,
        canEnterScanFieldsManually,
        isPolicyExpenseChat,
        shouldShowReportField,
        isDiscardModalVisible,
        isScanRequest,
        isDistanceRequest,
        isPerDiemRequest,
        isTimeRequest,
        isTypeInvoice,
        isManualDistanceRequest,
        isOdometerDistanceRequest,
        isGPSDistanceRequest,
        scrollFocusedInputIntoView,
        fieldViewRefs,
        onSubmitForm,
        setEmptyTaxAmountTransactionID,
        onIOUTypeChange,
        onUnsavedAmountInputChange,
        onActiveFieldChange,
    };
    return <ConfirmationFieldsContext.Provider value={value}>{children}</ConfirmationFieldsContext.Provider>;
}

export default Provider;
export type {ProviderProps};
