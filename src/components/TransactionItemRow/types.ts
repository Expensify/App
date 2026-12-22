import type {InlineEditSaveResult} from '@components/EditableCell/types';
import type {TransactionWithOptionalHighlight} from '@components/MoneyRequestReportView/MoneyRequestReportTransactionList';
import type {SearchColumnType, TableColumnSize} from '@components/Search/types';

import type {ModifiedMouseEvent} from '@libs/Navigation/helpers/openInternalRouteInNewTab';

import type {CardList, PersonalDetails, Policy, PolicyCategories, PolicyTagLists, Report, ReportAction, TransactionViolation} from '@src/types/onyx';
import type {Attendee} from '@src/types/onyx/IOU';
import type {SearchTransaction, SearchTransactionAction} from '@src/types/onyx/SearchResults';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {StyleProp, ViewStyle} from 'react-native';

type TransactionWithOptionalSearchFields = TransactionWithOptionalHighlight & {
    /** The action that can be performed for the transaction */
    action?: SearchTransactionAction;

    /** Function passed to the action button, triggered when the button is pressed */
    onButtonPress?: (event?: ModifiedMouseEvent) => void | Promise<void>;

    /** The personal details of the user requesting money */
    from?: PersonalDetails;

    /** The personal details of the user paying the request */
    to?: PersonalDetails;

    /** The date the report was submitted, derived from the report and its live actions on the Search page */
    submitted?: string;

    /** The date the report was approved, derived from the report and its live actions on the Search page */
    approved?: string;

    /** The date the report was paid, derived from the report and its live actions on the Search page */
    paid?: string;

    /** The date the report was exported */
    exported?: string;

    /** The date of the current failed export of the report */
    exportFailed?: string;

    /** The text of the integration message that tells why the current export of the report failed */
    exportFailedReason?: string;

    /** formatted "to" value used for displaying and sorting on Reports page */
    formattedTo?: string;

    /** formatted "from" value used for displaying and sorting on Reports page */
    formattedFrom?: string;

    /** formatted "merchant" value used for displaying and sorting on Reports page */
    formattedMerchant?: string;

    /** Violation messages for the Violations column */
    formattedViolations?: string;

    /** information about whether to show merchant, that is provided on Reports page */
    shouldShowMerchant?: boolean;

    /** information about whether to show the description, that is provided on Reports page */
    shouldShowDescription?: boolean;

    /** Precomputed violations */
    violations?: TransactionViolation[];

    /** Used to initiate payment from search page */
    hash?: number;

    /** Report to which the transaction belongs */
    report?: Report;

    /** Policy to which the transaction belongs */
    policy?: Policy;

    /** ID of the policy the transaction belongs to, provided on search transactions */
    policyID?: string;

    /** Whether the expense was ever rejected, provided on search transactions when the Rejected column is shown or sorted by */
    declined?: SearchTransaction['declined'];

    /** Submit-time violation names, included when there is a has:submitted-violation filter */
    submittedViolations?: SearchTransaction['submittedViolations'];

    /** Approve-time violation names, included when there is a has:approved-violation filter */
    approvedViolations?: SearchTransaction['approvedViolations'];

    /** The feed name provided on search transactions */
    feedName?: SearchTransaction['feedName'];

    /** Feed label provided on search transactions */
    feedLabel?: SearchTransaction['feedLabel'];
};

/**
 * A row that shows a checkbox needs a label for it. Wide rows show it unless they show a radio button, whatever
 * `shouldShowCheckbox` says, so only a narrow row without `shouldShowCheckbox` can skip the label.
 */
type CheckboxSentryLabelProps =
    | {
          shouldShowCheckbox?: boolean;
          checkboxSentryLabel: SentryLabel;
      }
    | {
          shouldUseNarrowLayout: true;
          shouldShowCheckbox?: false;
          checkboxSentryLabel?: undefined;
      };

type TransactionItemRowProps = CheckboxSentryLabelProps & {
    transactionItem: TransactionWithOptionalSearchFields;
    report?: Report;
    chatReport?: Report;
    policy?: Policy;
    policyCategories?: PolicyCategories;
    policyTagLists?: PolicyTagLists;
    shouldUseNarrowLayout: boolean;
    isSelected: boolean;
    shouldShowTooltip: boolean;
    dateColumnSize: TableColumnSize;
    isDateColumnCreated?: boolean;
    submittedColumnSize?: TableColumnSize;
    approvedColumnSize?: TableColumnSize;
    paidColumnSize?: TableColumnSize;
    postedColumnSize?: TableColumnSize;
    exportedColumnSize?: TableColumnSize;
    amountColumnSize: TableColumnSize;
    taxAmountColumnSize: TableColumnSize;
    onCheckboxPress?: (transactionID: string, shiftKey?: boolean) => void;
    columns?: SearchColumnType[];
    onButtonPress?: (event?: ModifiedMouseEvent) => void | Promise<void>;
    style?: StyleProp<ViewStyle>;
    dataSet?: Record<string, unknown>;
    isReportItemChild?: boolean;
    isActionLoading?: boolean;
    isInSingleTransactionReport?: boolean;
    shouldShowRadioButton?: boolean;
    onRadioButtonPress?: (transactionID: string) => void;
    shouldStopRadioButtonMouseDownPropagation?: boolean;
    radioButtonContainerStyle?: StyleProp<ViewStyle>;
    radioButtonWrapperStyle?: StyleProp<ViewStyle>;
    shouldShowErrors?: boolean;
    shouldShowCategoryOnNarrowLayout?: boolean;
    shouldHighlightItemWhenSelected?: boolean;
    isDisabled?: boolean;
    shouldDisableActionPointerEvents?: boolean;
    violations?: TransactionViolation[];
    shouldShowBottomBorder?: boolean;
    onArrowRightPress?: (event?: ModifiedMouseEvent) => void;
    isHover?: boolean;
    shouldShowArrowRightOnNarrowLayout?: boolean;
    reportActions?: ReportAction[];
    /** Precomputed transaction-thread report ID. When provided, skips the per-row report-actions scan used to derive it
     * (lets callers that already know the thread mapping avoid O(transactions × actions) work). */
    transactionThreadReportID?: string;
    isLargeScreenWidth?: boolean;
    /** Precomputed shouldShowAttendees(SUBMIT, policyForMovingExpenses); drilled instead of the policy object
     * to keep the prop ref content-stable across unrelated policy updates. */
    isAttendeesEnabledForMovingPolicy?: boolean;
    nonPersonalAndWorkspaceCards?: CardList;
    isActionColumnWide?: boolean;
    shouldRemoveTotalColumnFlex?: boolean;
    /** Enables the full-height hover target layout for the main table row content. */
    shouldUseFullHeightEditableCellHoverTarget?: boolean;
    /** Callbacks for inline cell editing */
    onEditDate?: (newDate: string) => InlineEditSaveResult;
    onEditMerchant?: (newMerchant: string) => InlineEditSaveResult;
    onEditDescription?: (newDescription: string) => InlineEditSaveResult;
    /** The optional categories include a category just created, before Onyx subscribers have rendered it. */
    onEditCategory?: (newCategory: string, updatedPolicyCategories?: PolicyCategories) => InlineEditSaveResult;
    onEditAmount?: (newAmount: number) => InlineEditSaveResult;
    onEditTag?: (newTag: string) => InlineEditSaveResult;

    /** Per-field edit permissions — controls whether the cell shows editable affordance */
    canEditDate?: boolean;
    canEditMerchant?: boolean;
    canEditDescription?: boolean;
    canEditCategory?: boolean;
    canEditAmount?: boolean;
    canEditTag?: boolean;

    /** Set while the Spend table is in edit mode, so Merchant and Description draft their edits under this expense until the table saves */
    draftTransactionID?: string;

    /** When true, RBR content renders immediately instead of via useDeferredValue. Use in FlashList contexts. */
    shouldSkipDeferRBR?: boolean;
};

/** Derived from shouldSkipDeferRBR; passed to layout variants for DeferredTransactionItemRowRBR. */
type TransactionItemRowRBRDeferControlProps = {
    /** When false, RBR content renders immediately instead of via useDeferredValue. */
    shouldDeferRBR?: boolean;
};

/** Window position of the hovered cell used to anchor the receipt preview beside the row. */
type AnchorPosition = {top: number; left: number; width: number; height: number};

/**
 * Data computed by the dispatcher and consumed by the Narrow variant.
 */
type TransactionItemRowNarrowComputedData = {
    bgActiveStyles: StyleProp<ViewStyle>;
    merchant: string;
    merchantOrDescription: string;
    selectionAccessibilityLabel: string;
    missingFieldError: string;
    categoryForDisplay: string;
    createdAt: string;
    transactionThreadReportID: string | undefined;
    shouldRenderChatBubbleCell: boolean;
};

/**
 * Data computed by the dispatcher and consumed by the Wide variant.
 * Extends the shared base with fields only the wide layout needs.
 */
type TransactionItemRowWideComputedData = Omit<TransactionItemRowNarrowComputedData, 'merchantOrDescription' | 'shouldRenderChatBubbleCell' | 'categoryForDisplay'> & {
    description: string;
    exchangeRateMessage: string | undefined;
    cardName: string | undefined;
    transactionAttendees: Attendee[];
    shouldShowAttendees: boolean;
    totalPerAttendee: number | undefined;
    shouldShowMarkAsDoneCopy: boolean;
};

export type {
    AnchorPosition,
    TransactionWithOptionalSearchFields,
    TransactionItemRowProps,
    TransactionItemRowRBRDeferControlProps,
    TransactionItemRowNarrowComputedData,
    TransactionItemRowWideComputedData,
};
