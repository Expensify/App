import RadioButton from '@components/RadioButton';
import type {ListItem, ListItemProps} from '@components/SelectionList/ListItem/types';
import ListItemComposed from '@components/SelectionList/ListItemComposed';

import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import type {PersonalDetails} from '@src/types/onyx';

import React from 'react';
import {View} from 'react-native';

import type {ExpenseReportListItemRowNarrowProps} from './ExpenseReportListItemRow/types';
import type {ExpenseReportListItemType} from './types';

import ExpenseReportListItemRowNarrow from './ExpenseReportListItemRow/ExpenseReportListItemRowNarrow';
import UserInfoAndActionButtonRow from './UserInfoAndActionButtonRow';

/** A merge-reports row can come from a Search snapshot or a locally stored report, so its people can be partial details and its Search-only fields are optional */
type SearchMergeReportsListItemType = ListItem &
    ExpenseReportListItemRowNarrowProps['item'] &
    Partial<Pick<ExpenseReportListItemType, 'stateNum' | 'statusNum'>> & {
        from: Partial<PersonalDetails>;
        to: Partial<PersonalDetails>;
    };

function SearchMergeReportsListItem<TItem extends SearchMergeReportsListItemType>({
    item,
    isFocused,
    showTooltip,
    onSelectRow,
    onFocus,
    shouldSyncFocus,
    isLastItem,
    isFirstItem,
}: ListItemProps<TItem>) {
    const styles = useThemeStyles();
    const {pageGutterMargin} = useLayoutSpacing();
    const StyleUtils = useStyleUtils();
    const isSelected = item.isSelected ?? false;

    const listItemPressableStyle = [
        styles.selectionListPressableItemWrapper,
        isSelected && styles.activeComponentBG,
        styles.mh0,
        styles.noBorderRadius,
        isFirstItem && [styles.tableTopRadius, styles.overflowHidden],
        isLastItem && [styles.tableBottomRadius, styles.overflowHidden],
    ];

    const selectRow = () => {
        onSelectRow(item);
    };

    return (
        <ListItemComposed
            item={item}
            pressableStyle={listItemPressableStyle}
            isFocused={isFocused}
            shouldShowTooltip={showTooltip}
            onSelectRow={onSelectRow}
            onFocus={onFocus}
            shouldSyncFocus={shouldSyncFocus}
            hoverStyle={isSelected && styles.activeComponentBG}
            pressableWrapperStyle={[
                pageGutterMargin,
                isFirstItem && styles.tableTopRadius,
                isLastItem && styles.tableBottomRadius,
                !isLastItem && StyleUtils.getSelectedBorderBottomStyle(isSelected),
            ]}
            accessible={false}
            shouldDisableHoverStyle={false}
        >
            <View style={[styles.flex1, styles.userSelectNone, styles.flexRow, styles.alignItemsCenter, styles.justifyContentBetween, styles.gap3, styles.cursorPointer]}>
                <View style={styles.flex1}>
                    <UserInfoAndActionButtonRow
                        item={item}
                        shouldShowUserInfo={!!item?.from}
                        stateNum={item.stateNum}
                        statusNum={item.statusNum}
                        isSelected={isSelected}
                    />
                    <ExpenseReportListItemRowNarrow
                        item={item}
                        onCheckboxPress={selectRow}
                        canSelectMultiple={false}
                        isSelectAllChecked={isSelected}
                        isIndeterminate={false}
                        isDisabledCheckbox={false}
                    />
                </View>
                <RadioButton
                    onPress={selectRow}
                    isChecked={isSelected}
                    containerStyle={styles.m0}
                    disabled={false}
                    accessibilityLabel={item.text ?? ''}
                    shouldStopMouseDownPropagation
                    style={styles.cursorUnset}
                />
            </View>
        </ListItemComposed>
    );
}

export default SearchMergeReportsListItem;
