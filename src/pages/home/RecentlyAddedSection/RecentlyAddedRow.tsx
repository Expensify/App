import OfflineWithFeedback from '@components/OfflineWithFeedback';
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import Text from '@components/Text';
import ReceiptCell from '@components/TransactionItemRow/DataCells/ReceiptCell';
import TypeCell from '@components/TransactionItemRow/DataCells/TypeCell';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import DateUtils from '@libs/DateUtils';
import {isSettled} from '@libs/ReportUtils';
import {isFailedScanAmountPlaceholder} from '@libs/TransactionUtils';

import CONST from '@src/CONST';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import type {RecentlyAddedItem} from './useRecentlyAddedData';

import {useRecentlyAddedExpense} from './useRecentlyAddedData';

type RecentlyAddedRowProps = {
    item: RecentlyAddedItem;

    /** Called when the row is pressed */
    onPress: () => void;

    /** Whether to render a separator line below the row */
    shouldShowSeparator: boolean;

    /** Whether the separator below the row is hidden, because this row or the next one is hovered */
    isSeparatorHidden: boolean;

    /** Reports the hover to the section, which hides the separators touching this row */
    onHoverIn: () => void;

    /** Clears the hover reported by onHoverIn */
    onHoverOut: () => void;

    /** Whether the hovered receipt preview may be shown. Becomes false once the screen blurs so the preview is dismissed after opening an expense. */
    shouldShowReceiptPreview: boolean;

    /** Horizontal spacing that aligns the row content with the widget title while the hover background stops short of the widget edge */
    rowStyle: StyleProp<ViewStyle>;
};

function RecentlyAddedRow({item, onPress, shouldShowSeparator, isSeparatorHidden, onHoverIn, onHoverOut, shouldShowReceiptPreview, rowStyle}: RecentlyAddedRowProps) {
    const styles = useThemeStyles();
    const {cardPaddingHorizontal} = useLayoutSpacing();
    const {convertToDisplayString} = useCurrencyListActions();
    const {dateFnsLocale, translate} = useLocalize();
    const expense = useRecentlyAddedExpense(item);

    if (!expense) {
        return null;
    }

    const formattedDate = DateUtils.formatToMonthDayWithOptionalYearInUTC(expense.created, dateFnsLocale);

    const hasFailedScanAmountPlaceholder = isFailedScanAmountPlaceholder(expense.transaction, isSettled(expense.report));
    const shouldShowScanFailureMessage = hasFailedScanAmountPlaceholder && expense.transaction.receipt?.state === CONST.IOU.RECEIPT_STATE.SCAN_FAILED;
    const formattedAmount = hasFailedScanAmountPlaceholder ? '' : convertToDisplayString(expense.amount, expense.currency);

    // The row always uses the stacked ("mobile") layout because it lives in the narrow right column on web/desktop
    // too: a thumbnail, then the merchant + amount on the first line and the date + type underneath. This mirrors the
    // Your spend transaction rows.
    const rowContent = (
        <>
            <ReceiptCell
                transactionItem={expense.transaction}
                isSelected={false}
                shouldUseNarrowLayout
                shouldShowPreview={shouldShowReceiptPreview}
            />
            <View style={[styles.flex1, styles.flexColumn, styles.gap1]}>
                <View style={[styles.flexRow, styles.alignItemsCenter, styles.justifyContentBetween, styles.gap2]}>
                    <Text
                        numberOfLines={1}
                        style={styles.flexShrink1}
                    >
                        {expense.merchant}
                    </Text>
                    <Text>{formattedAmount}</Text>
                </View>
                <View style={[styles.flexRow, styles.alignItemsCenter, styles.justifyContentBetween, styles.gap2]}>
                    <Text
                        numberOfLines={1}
                        style={[styles.mutedNormalTextLabel, styles.flexShrink1]}
                    >
                        {formattedDate}
                        {shouldShowScanFailureMessage && (
                            <>
                                {` ${CONST.DOT_SEPARATOR} `}
                                <Text style={styles.textLabelError}>{translate('violations.shortName.smartscanFailed')}</Text>
                            </>
                        )}
                    </Text>
                    <TypeCell
                        transactionItem={expense.transaction}
                        shouldShowTooltip={false}
                        shouldUseNarrowLayout
                    />
                </View>
            </View>
        </>
    );

    // A pending-delete expense is on its way out, so its row must not navigate anywhere (offline it stays
    // visible with strikethrough; online OfflineWithFeedback hides it entirely).
    const isPendingDelete = expense.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;

    return (
        <OfflineWithFeedback pendingAction={expense.pendingAction}>
            <PressableWithFeedback
                testID={`recentlyAddedRow-${expense.transactionID}`}
                accessibilityLabel={expense.merchant}
                sentryLabel={CONST.SENTRY_LABEL.HOME_PAGE.RECENTLY_ADDED_ROW}
                onPress={isPendingDelete ? () => {} : onPress}
                wrapperStyle={styles.w100}
                onHoverIn={onHoverIn}
                onHoverOut={onHoverOut}
                hoverStyle={styles.hoveredComponentBG}
                style={[styles.flexRow, styles.alignItemsCenter, styles.gap3, styles.pv3, rowStyle, isPendingDelete && styles.cursorDefault]}
            >
                {rowContent}
            </PressableWithFeedback>
            {shouldShowSeparator && (
                // The separator spans the card content, so it stays narrower than the inset hover background.
                // It keeps its height when hidden, so hovering a row doesn't shift the rows below.
                <View style={cardPaddingHorizontal}>
                    <View
                        testID={`recentlyAddedRowSeparator-${expense.transactionID}`}
                        style={[styles.borderBottom, isSeparatorHidden && styles.borderTransparent]}
                    />
                </View>
            )}
        </OfflineWithFeedback>
    );
}

export default RecentlyAddedRow;
