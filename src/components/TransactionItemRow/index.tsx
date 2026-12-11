import useAttendees from '@hooks/useAttendees';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {getCompanyCardDescription} from '@libs/CardUtils';
import {getDecodedCategoryName, isCategoryMissing} from '@libs/CategoryUtils';
import {getIOUActionForTransactionID} from '@libs/ReportActionsUtils';
import {isExpenseOrBillReport, isSettled, shouldShowMarkAsDone} from '@libs/ReportUtils';
import {
    getAmount,
    getDescription,
    getExchangeRate,
    getMerchantName,
    getTransactionSelectionAccessibilityLabel,
    getCreated as getTransactionCreated,
    hasMissingSmartscanFields,
    isAmountMissing,
    isMerchantMissing,
    shouldShowAttendees as shouldShowAttendeesUtils,
} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {StyleProp, ViewStyle} from 'react-native';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import React from 'react';

import type {TransactionItemRowProps} from './types';

import TransactionItemRowNarrow from './TransactionItemRowNarrow';
import TransactionItemRowWide from './TransactionItemRowWide';

const EMPTY_ACTIVE_STYLE: StyleProp<ViewStyle> = [];

function TransactionItemRow({
    transactionItem,
    report,
    chatReport,
    policy,
    policyCategories,
    policyTagLists,
    shouldUseNarrowLayout,
    isSelected,
    shouldShowTooltip,
    dateColumnSize,
    isDateColumnCreated,
    submittedColumnSize,
    approvedColumnSize,
    paidColumnSize,
    postedColumnSize,
    exportedColumnSize,
    amountColumnSize,
    taxAmountColumnSize,
    onCheckboxPress = () => {},
    shouldShowCheckbox,
    columns,
    onButtonPress = () => {},
    style,
    dataSet,
    isReportItemChild = false,
    isActionLoading,
    isInSingleTransactionReport = false,
    shouldShowRadioButton = false,
    onRadioButtonPress = () => {},
    shouldStopRadioButtonMouseDownPropagation = false,
    radioButtonContainerStyle,
    radioButtonWrapperStyle,
    shouldShowErrors = true,
    shouldShowCategoryOnNarrowLayout = true,
    shouldHighlightItemWhenSelected = true,
    isDisabled = false,
    shouldDisableActionPointerEvents = false,
    violations,
    shouldShowBottomBorder,
    onArrowRightPress,
    isHover = false,
    shouldShowArrowRightOnNarrowLayout,
    reportActions,
    transactionThreadReportID: transactionThreadReportIDProp,
    checkboxSentryLabel,
    nonPersonalAndWorkspaceCards = {},
    isAttendeesEnabledForMovingPolicy,
    isActionColumnWide: isActionColumnWideProp,
    shouldRemoveTotalColumnFlex,
    shouldUseFullHeightEditableCellHoverTarget = false,
    onEditDate,
    onEditMerchant,
    onEditDescription,
    onEditCategory,
    onEditAmount,
    onEditTag,
    canEditDate,
    canEditMerchant,
    canEditDescription,
    canEditCategory,
    canEditAmount,
    canEditTag,
    draftTransactionID,
    shouldSkipDeferRBR = false,
}: TransactionItemRowProps) {
    const shouldDeferRBR = !shouldSkipDeferRBR;
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const shouldShowMarkAsDoneCopy = shouldShowMarkAsDone({
        policy,
        report,
        isTrackIntentUser,
        rules,
    });
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const createdAt = getTransactionCreated(transactionItem);
    const transactionThreadReportID =
        transactionThreadReportIDProp ?? (reportActions ? getIOUActionForTransactionID(reportActions, transactionItem.transactionID)?.childReportID : undefined);
    const transactionAttendees = useAttendees(transactionItem);

    const bgActiveStyles = isSelected && shouldHighlightItemWhenSelected ? styles.activeComponentBG : EMPTY_ACTIVE_STYLE;
    const merchant = getMerchantName(transactionItem, translate);
    const selectionAccessibilityLabel = getTransactionSelectionAccessibilityLabel(transactionItem, translate);

    const getMissingFieldError = () => {
        if (isSettled(report)) {
            return '';
        }

        const hasFieldErrors = hasMissingSmartscanFields(transactionItem, report);
        if (hasFieldErrors) {
            const amountMissing = isAmountMissing(transactionItem);
            const merchantMissing = isMerchantMissing(transactionItem);

            if (amountMissing && merchantMissing) {
                return translate('violations.reviewRequired');
            }
            if (amountMissing) {
                return translate('iou.missingAmount');
            }
            if (merchantMissing) {
                return translate('iou.missingMerchant');
            }
        }

        return '';
    };
    const missingFieldError = getMissingFieldError();

    if (shouldUseNarrowLayout) {
        const description = getDescription(transactionItem);
        const merchantOrDescription = merchant || description;
        const categoryForDisplay = !shouldShowCategoryOnNarrowLayout || isCategoryMissing(transactionItem?.category) ? '' : getDecodedCategoryName(transactionItem?.category ?? '');
        const shouldRenderChatBubbleCell = columns?.includes(CONST.SEARCH.TABLE_COLUMNS.COMMENTS) ?? false;

        // TransactionItemRowNarrow intentionally omits column sizing, hover, action button, and related table-only props that only the wide layout consumes.
        // A narrow row needs a checkbox label only when it shows the checkbox.
        const checkboxProps = shouldShowCheckbox ? {shouldShowCheckbox, checkboxSentryLabel} : {};
        const narrowForwardedProps = {
            transactionItem,
            report,
            policy,
            isSelected,
            shouldShowTooltip,
            onCheckboxPress,
            style,
            dataSet,
            isInSingleTransactionReport,
            shouldShowRadioButton,
            onRadioButtonPress,
            shouldStopRadioButtonMouseDownPropagation,
            radioButtonContainerStyle,
            radioButtonWrapperStyle,
            shouldShowErrors,
            isDisabled,
            violations,
            shouldShowBottomBorder,
            onArrowRightPress,
            shouldShowArrowRightOnNarrowLayout,
        };

        return (
            <TransactionItemRowNarrow
                {...narrowForwardedProps}
                {...checkboxProps}
                bgActiveStyles={bgActiveStyles}
                merchant={merchant}
                merchantOrDescription={merchantOrDescription}
                selectionAccessibilityLabel={selectionAccessibilityLabel}
                missingFieldError={missingFieldError}
                categoryForDisplay={categoryForDisplay}
                createdAt={createdAt}
                transactionThreadReportID={transactionThreadReportID}
                shouldRenderChatBubbleCell={shouldRenderChatBubbleCell}
                shouldDeferRBR={shouldDeferRBR}
            />
        );
    }

    const wideForwardedProps = {
        transactionItem,
        report,
        chatReport,
        policy,
        policyCategories,
        policyTagLists,
        isSelected,
        shouldShowTooltip,
        dateColumnSize,
        isDateColumnCreated,
        submittedColumnSize,
        approvedColumnSize,
        paidColumnSize,
        postedColumnSize,
        exportedColumnSize,
        amountColumnSize,
        taxAmountColumnSize,
        onCheckboxPress,
        columns,
        onButtonPress,
        style,
        dataSet,
        isReportItemChild,
        isActionLoading,
        isInSingleTransactionReport,
        shouldShowRadioButton,
        onRadioButtonPress,
        shouldStopRadioButtonMouseDownPropagation,
        radioButtonContainerStyle,
        shouldShowErrors,
        shouldHighlightItemWhenSelected,
        isDisabled,
        shouldDisableActionPointerEvents,
        violations,
        shouldShowBottomBorder,
        onArrowRightPress,
        isHover,
        shouldShowArrowRightOnNarrowLayout,
        reportActions,
        checkboxSentryLabel,
        nonPersonalAndWorkspaceCards,
        isActionColumnWide: isActionColumnWideProp,
        shouldRemoveTotalColumnFlex,
        shouldUseFullHeightEditableCellHoverTarget,
        onEditDate,
        onEditMerchant,
        onEditDescription,
        onEditCategory,
        onEditAmount,
        onEditTag,
        canEditDate,
        canEditMerchant,
        canEditDescription,
        canEditCategory,
        canEditAmount,
        canEditTag,
        draftTransactionID,
    };

    const description = getDescription(transactionItem);
    const exchangeRateMessage = getExchangeRate(transactionItem, report?.currency ?? policy?.outputCurrency, true);
    const cardName = getCompanyCardDescription(translate, transactionItem?.cardName, transactionItem?.cardID, nonPersonalAndWorkspaceCards, transactionItem?.feedCountry);
    const isUnreported = transactionItem.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
    const shouldShowAttendees = (isUnreported ? !!isAttendeesEnabledForMovingPolicy : shouldShowAttendeesUtils(CONST.IOU.TYPE.SUBMIT, policy)) && transactionAttendees.length > 0;

    const attendeesCount = transactionAttendees.length ?? 0;
    const totalAmount = getAmount(transactionItem, isExpenseOrBillReport(report));

    return (
        <TransactionItemRowWide
            {...wideForwardedProps}
            bgActiveStyles={bgActiveStyles}
            merchant={merchant}
            description={description}
            selectionAccessibilityLabel={selectionAccessibilityLabel}
            missingFieldError={missingFieldError}
            exchangeRateMessage={exchangeRateMessage}
            cardName={cardName}
            transactionAttendees={transactionAttendees}
            shouldShowAttendees={shouldShowAttendees}
            totalPerAttendee={!attendeesCount || totalAmount === undefined ? undefined : totalAmount / attendeesCount}
            createdAt={createdAt}
            transactionThreadReportID={transactionThreadReportID}
            shouldDeferRBR={shouldDeferRBR}
            shouldShowMarkAsDoneCopy={shouldShowMarkAsDoneCopy}
        />
    );
}

export default TransactionItemRow;
