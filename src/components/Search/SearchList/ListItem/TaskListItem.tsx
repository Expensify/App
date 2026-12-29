import FSClassView from '@components/FSClassView';
import useIsSearchRowFocused from '@components/Search/hooks/useIsSearchRowFocused';
import {useRowSelection} from '@components/Search/SearchSelectionProvider';
import ListItemComposed from '@components/SelectionList/ListItemComposed';

import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useOnyx from '@hooks/useOnyx';
import {useReportName} from '@hooks/useReportAttributes';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import FS from '@libs/Fullstory';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {isTaskListItemType} from '@libs/SearchUIUtils';

import variables from '@styles/variables';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';

import type {SearchListItem, TaskListItemProps, TaskListItemType} from './types';

import TaskListItemRow from './TaskListItemRow';

/**
 * A task row in search results showing date, title, description, creator, assignee,
 * and a complete/completed badge action.
 */
function TaskListItem({item, ...props}: TaskListItemProps<SearchListItem>) {
    // The task list only renders task rows here. Any other row has no task to show.
    if (!isTaskListItemType(item)) {
        return null;
    }
    return (
        <TaskListItemInner
            {...props}
            item={item}
        />
    );
}

function TaskListItemInner({
    item,
    showTooltip,
    isDisabled,
    canSelectMultiple,
    onSelectRow,
    onFocus,
    onLongPressRow,
    shouldSyncFocus,
    isLastItem,
    delegateAccountID,
}: Omit<TaskListItemProps<SearchListItem>, 'item'> & {item: TaskListItemType}) {
    const isFocused = useIsSearchRowFocused(item.keyForList);
    const parentReportID = item.parentReportID;
    // The task is masked like the chat it belongs to, so the row reads that chat itself and keeps only its class
    const [fsClass] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(parentReportID)}`, {selector: FS.getChatFSClass});
    const liveParentReportAttributeName = useReportName(parentReportID);
    const liveTaskItem: TaskListItemType =
        liveParentReportAttributeName && liveParentReportAttributeName !== item.parentReportName ? {...item, parentReportName: liveParentReportAttributeName} : item;
    const styles = useThemeStyles();
    const {pageGutterMargin} = useLayoutSpacing();
    const StyleUtils = useStyleUtils();

    const {isLargeScreenWidth} = useResponsiveLayout();
    const {isSelected} = useRowSelection(item.keyForList);

    const listItemPressableStyle = [
        styles.selectionListPressableItemWrapper,
        styles.pv3,
        styles.ph3,
        // Background is applied on the parent wrapper, so keep this transparent
        styles.bgTransparent,
        isSelected && styles.activeComponentBG,
        styles.mh0,
        isLargeScreenWidth && StyleUtils.getSearchTableRowPressableStyle(!!isLastItem, isSelected, {vertical: variables.tableRowPaddingVertical}),
    ];

    const listItemWrapperStyle = [
        styles.flex1,
        styles.userSelectNone,
        isLargeScreenWidth ? {...styles.flexRow, ...styles.justifyContentBetween, ...styles.alignItemsCenter} : {...styles.flexColumn, ...styles.alignItemsStretch},
    ];

    return (
        <ListItemComposed
            item={item}
            shouldAllowTextSelection
            pressableStyle={listItemPressableStyle}
            containerStyle={!isLargeScreenWidth && styles.mb2}
            isFocused={isFocused}
            isDisabled={isDisabled}
            shouldShowTooltip={showTooltip}
            canSelectMultiple={canSelectMultiple}
            onSelectRow={onSelectRow}
            onFocus={onFocus}
            onLongPressRow={onLongPressRow}
            shouldSyncFocus={shouldSyncFocus}
            shouldHandBackFocusOnRecycle
            hoverStyle={isSelected && styles.activeComponentBG}
            pressableWrapperStyle={[
                pageGutterMargin,
                StyleUtils.getSearchRowBackgroundStyle(isSelected),
                !isLargeScreenWidth && styles.br2,
                isLargeScreenWidth && isLastItem && [styles.tableBottomRadius, styles.overflowHidden],
            ]}
        >
            <FSClassView
                style={listItemWrapperStyle}
                forwardedFSClass={fsClass}
            >
                <TaskListItemRow
                    item={liveTaskItem}
                    showTooltip={showTooltip}
                    delegateAccountID={delegateAccountID}
                />
            </FSClassView>
        </ListItemComposed>
    );
}

export default TaskListItem;
