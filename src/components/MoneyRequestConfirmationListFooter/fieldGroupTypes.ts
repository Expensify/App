import type {ConfirmationFieldErrors} from '@components/MoneyRequestConfirmationList/getConfirmationFieldErrors';

import type {MileageRate} from '@libs/DistanceRequestUtils';

import type {TranslationPaths} from '@src/languages/types';
import type {Unit} from '@src/types/onyx/Policy';
import type {TransactionCustomUnit} from '@src/types/onyx/Transaction';

/** Pre-formatted amount values displayed in Amount/Attendee fields */
type AmountDisplay = {
    amount: number;
    formattedAmount: string;
    formattedAmountPerAttendee: string;
};

/** Distance-rate metadata threaded into Distance/Rate fields */
type DistanceData = {
    distance: number;
    hasRoute: boolean;
    unit: Unit | undefined;
    distanceRateName: string | undefined;
    distanceRateCurrency: string;
    mileageRate: MileageRate;
    expenseDate: string | undefined;
    customUnitRateID: string | undefined;
    shouldShowRateAutoUpdatedTooltip?: boolean;
    customUnit?: TransactionCustomUnit;
};

/** Per-field "required" flags driven by policy/workflow */
type RequiredFlags = {
    isCategoryRequired: boolean;
    isMerchantRequired: boolean | undefined;
    isDescriptionRequired: boolean;

    /** The selected category's description hint, empty when it shouldn't be shown */
    descriptionHint: string;
};

/** Caller-supplied visibility decisions before they are merged with derived flags */
type VisibilityFlags = {
    shouldShowSmartScanFields: boolean;
    shouldShowAmountField: boolean;
    shouldShowMerchant: boolean;
    shouldShowCategories: boolean;
    shouldShowTax: boolean;

    /** Whether the attendees field renders. The confirmation's validation reads the same value, so it never flags attendees on a form without them. */
    shouldShowAttendees: boolean;

    /**
     * Whether the list renders a participant section ("To" / "Paid by") above the footer. The manual form draws a
     * divider under it so the workspace row reads as its own section rather than as the first expense detail.
     */
    hasParticipantSection: boolean;
};

/** Shared error state surfaced into multiple fields */
type ErrorState = {
    shouldDisplayFieldError: boolean;
    formError: TranslationPaths | '';

    /** The errors each field shows on itself. Empty until a confirm is blocked by one of them. */
    fieldErrors: ConfirmationFieldErrors;
};

/** Shared toggle handlers + flags */
type ToggleHandlers = {
    onToggleReimbursable?: (isOn: boolean) => void;
    onToggleBillable?: (isOn: boolean) => void;
};

/** Compact-mode bookkeeping: render-time flag + lift-up handler */
type CompactState = {
    isCompactMode: boolean;
    setShowMoreFields: (showMoreFields: boolean) => void;
};

/** External-facing compact-mode controls (the footer derives `isCompactMode` itself) */
type CompactControls = {
    showMoreFields: boolean;
    setShowMoreFields: (showMoreFields: boolean) => void;
};

/** Receipt-related inputs threaded into the receipt section */
type ReceiptOptions = {
    receiptFilename?: string;
    receiptPath?: string | number;
    isLoadingReceipt?: boolean;
    isCheckingReceipt?: boolean;
    isReceiptEditable?: boolean;
    shouldDisplayReceipt: boolean;
    onPDFLoadError?: () => void;
    onPDFPassword?: () => void;
};

export type {AmountDisplay, CompactControls, CompactState, DistanceData, ErrorState, ReceiptOptions, RequiredFlags, ToggleHandlers, VisibilityFlags};
