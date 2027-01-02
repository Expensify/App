/** One expense inside an expanded group. It reads its own checked state, so ticking an expense doesn't redraw every other row of the group. */
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import {PressableWithFeedback} from '@components/Pressable';
import {useRowSelection} from '@components/Search/SearchSelectionProvider';
import type {ListItem} from '@components/SelectionList/types';
import type {TransactionItemRowProps} from '@components/TransactionItemRow/types';

import type useCopyableTextRowPress from '@hooks/useCopyableTextRowPress';
import {isPressStartOnCopyableText} from '@hooks/useCopyableTextRowPress';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ModifiedMouseEvent} from '@libs/Navigation/helpers/openInternalRouteInNewTab';
import {COPYABLE_ROW_DATA_SET} from '@libs/SelectionScraper';
import {isDeletedTransaction, isTransactionPendingDelete} from '@libs/TransactionUtils';

import CONST from '@src/CONST';

import React from 'react';

import type {TransactionGroupListExpandedProps, TransactionListItemType} from './types';

import ExpandedTransactionItemRow from './ExpandedTransactionItemRow';

type ExpandedTransactionRowProps = Pick<
    TransactionItemRowProps,
    | 'violations'
    | 'dateColumnSize'
    | 'submittedColumnSize'
    | 'approvedColumnSize'
    | 'paidColumnSize'
    | 'postedColumnSize'
    | 'exportedColumnSize'
    | 'amountColumnSize'
    | 'taxAmountColumnSize'
    | 'shouldShowTooltip'
    | 'columns'
    | 'isInSingleTransactionReport'
    | 'shouldShowBottomBorder'
    | 'reportActions'
    | 'nonPersonalAndWorkspaceCards'
    | 'isActionColumnWide'
> &
    Pick<TransactionGroupListExpandedProps<ListItem>, 'canSelectMultiple' | 'onSelectionButtonPress' | 'onLongPress'> &
    Pick<ReturnType<typeof useCopyableTextRowPress>, 'markMouseDownOnCopyableText' | 'markTouchStartOnCopyableText' | 'shouldSuppressCopyableTextRowLongPress'> & {
        /** Carries its group's key but not its live checked state, which the row reads for itself */
        transaction: TransactionListItemType;

        policyID: string | undefined;
        isLargeScreenWidth: boolean;
        onPress: (transaction: TransactionListItemType, event?: ModifiedMouseEvent) => void;
        onButtonPress: (transaction: TransactionListItemType, event?: ModifiedMouseEvent) => void;
        onArrowRightPress: (transaction: TransactionListItemType, event?: ModifiedMouseEvent) => void;
    };

function ExpandedTransactionRow({
    transaction,
    canSelectMultiple,
    isLargeScreenWidth,
    onPress,
    onButtonPress,
    onArrowRightPress,
    onLongPress,
    onSelectionButtonPress,
    markMouseDownOnCopyableText,
    markTouchStartOnCopyableText,
    shouldSuppressCopyableTextRowLongPress,
    ...rowProps
}: ExpandedTransactionRowProps) {
    const styles = useThemeStyles();
    const {isSelected} = useRowSelection(transaction.keyForList, transaction.selectionGroupKey);
    const isPendingDelete = isTransactionPendingDelete(transaction);
    const isDeletedOrPendingDelete = isDeletedTransaction(transaction) || isPendingDelete;

    return (
        <OfflineWithFeedback pendingAction={transaction.pendingAction}>
            <PressableWithFeedback
                onPress={isDeletedOrPendingDelete && !canSelectMultiple ? undefined : (event) => onPress(transaction, event)}
                disabled={isPendingDelete && !isSelected}
                onLongPress={() => {
                    if (shouldSuppressCopyableTextRowLongPress()) {
                        return;
                    }
                    onLongPress(transaction);
                }}
                accessibilityRole={CONST.ROLE.BUTTON}
                accessibilityLabel={transaction.text ?? ''}
                isNested
                shouldAllowTextSelection
                onMouseDown={(e) => {
                    const isCopyableTarget = markMouseDownOnCopyableText(e?.target);
                    if (isCopyableTarget) {
                        return;
                    }
                    e.preventDefault();
                }}
                onTouchStart={(event) => {
                    markTouchStartOnCopyableText(event, isPressStartOnCopyableText(event));
                }}
                hoverStyle={[!transaction.isDisabled && styles.hoveredComponentBG, isSelected && styles.activeComponentBG]}
                wrapperStyle={isDeletedOrPendingDelete ? styles.cursorDisabled : undefined}
                dataSet={{...COPYABLE_ROW_DATA_SET, [CONST.INNER_BOX_SHADOW_ELEMENT]: true}}
                id={transaction.transactionID}
                sentryLabel={CONST.SENTRY_LABEL.SEARCH.EXPANDED_TRANSACTION_ROW}
            >
                {({hovered}) => (
                    <ExpandedTransactionItemRow
                        {...rowProps}
                        report={transaction.report}
                        policy={transaction.policy}
                        transactionItem={transaction}
                        isSelected={isSelected}
                        isDisabled={isPendingDelete}
                        shouldUseFullHeightEditableCellHoverTarget={isLargeScreenWidth}
                        shouldUseNarrowLayout={!isLargeScreenWidth}
                        shouldShowCheckbox={!!canSelectMultiple}
                        checkboxSentryLabel={CONST.SENTRY_LABEL.SEARCH.EXPANDED_TRANSACTION_ROW_CHECKBOX}
                        onCheckboxPress={(_transactionID, shiftKey) => onSelectionButtonPress?.(transaction, undefined, shiftKey)}
                        onButtonPress={(event) => onButtonPress(transaction, event)}
                        style={[styles.noBorderRadius, isLargeScreenWidth ? styles.ph3 : styles.p4, styles.flex1]}
                        isReportItemChild
                        onArrowRightPress={isDeletedOrPendingDelete ? undefined : (event) => onArrowRightPress(transaction, event)}
                        shouldShowArrowRightOnNarrowLayout
                        isHover={hovered}
                    />
                )}
            </PressableWithFeedback>
        </OfflineWithFeedback>
    );
}

export default ExpandedTransactionRow;
