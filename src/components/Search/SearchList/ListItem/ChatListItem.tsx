import FSClassView from '@components/FSClassView';
import useIsSearchRowFocused from '@components/Search/hooks/useIsSearchRowFocused';
import {useRowSelection} from '@components/Search/SearchSelectionProvider';
import ListItemComposed from '@components/SelectionList/ListItemComposed';

import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useOnyx from '@hooks/useOnyx';
import useReportsParentHierarchy from '@hooks/useReportsParentHierarchy';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import FS from '@libs/Fullstory';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {isReportActionListItemType} from '@libs/SearchUIUtils';

import ReportActionItem from '@pages/inbox/report/ReportActionItem';

import ONYXKEYS from '@src/ONYXKEYS';
import {getStableReportSelector} from '@src/selectors/Report';

import React from 'react';

import type {ChatListItemProps, ReportActionListItemType, SearchListItem} from './types';

/**
 * A chat message (report action) row in search results.
 */
function ChatListItem({item, ...props}: ChatListItemProps<SearchListItem>) {
    // The chat list only renders report action rows here. Any other row has no message to show.
    if (!isReportActionListItemType(item)) {
        return null;
    }
    return (
        <ChatListItemInner
            {...props}
            item={item}
        />
    );
}

function ChatListItemInner({
    item,
    showTooltip,
    isDisabled,
    canSelectMultiple,
    onSelectRow,
    onDismissError,
    onFocus,
    onLongPressRow,
    shouldSyncFocus,
}: Omit<ChatListItemProps<SearchListItem>, 'item'> & {item: ReportActionListItemType}) {
    const isFocused = useIsSearchRowFocused(item.keyForList);
    const [reportStable] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${item.reportID}`, {selector: getStableReportSelector});
    const [transactionThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${item.childReportID}`);
    const [chatReportStable] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportStable?.chatReportID)}`, {selector: getStableReportSelector});
    const reportsParentHierarchy = useReportsParentHierarchy(item.reportID);
    const styles = useThemeStyles();
    const {pageGutterMargin} = useLayoutSpacing();
    const StyleUtils = useStyleUtils();
    const {isSelected} = useRowSelection(item.keyForList);
    const pressableStyle = [
        styles.selectionListPressableItemWrapper,
        styles.p0,
        styles.textAlignLeft,
        styles.overflowHidden,
        // Background is applied on the parent wrapper, so keep this transparent
        styles.bgTransparent,
        isSelected && styles.activeComponentBG,
        styles.mh0,
    ];

    const fsClass = FS.getChatFSClass(reportStable);

    const handlePress = () => onSelectRow(item);

    return (
        <ListItemComposed
            item={item}
            pressableStyle={pressableStyle}
            containerStyle={styles.mb2}
            isFocused={isFocused}
            isDisabled={isDisabled}
            shouldShowTooltip={showTooltip}
            canSelectMultiple={canSelectMultiple}
            onLongPressRow={onLongPressRow}
            onSelectRow={onSelectRow}
            onDismissError={onDismissError}
            onFocus={onFocus}
            shouldSyncFocus={shouldSyncFocus}
            shouldHandBackFocusOnRecycle
            pressableWrapperStyle={[pageGutterMargin, StyleUtils.getSearchRowBackgroundStyle(isSelected), styles.br2]}
            hoverStyle={isSelected && styles.activeComponentBG}
        >
            <FSClassView
                style={[styles.flex1, styles.justifyContentBetween, styles.userSelectNone]}
                forwardedFSClass={fsClass}
            >
                <ReportActionItem
                    action={item}
                    report={reportStable}
                    transactionThreadReport={transactionThreadReport}
                    chatReport={chatReportStable}
                    onPress={handlePress}
                    parentReportAction={undefined}
                    displayAsGroup={false}
                    shouldDisplayNewMarker={false}
                    isFirstVisibleReportAction={false}
                    shouldDisplayContextMenu={false}
                    shouldShowBorder
                    reportsParentHierarchy={reportsParentHierarchy}
                />
            </FSClassView>
        </ListItemComposed>
    );
}

export default ChatListItem;
