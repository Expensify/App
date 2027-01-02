import useIsSearchRowFocused from '@components/Search/hooks/useIsSearchRowFocused';
import ListItemComposed from '@components/SelectionList/ListItemComposed';

import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import ONYXKEYS from '@src/ONYXKEYS';
import {isActionLoadingSelector} from '@src/selectors/ReportMetaData';

import React from 'react';
import {View} from 'react-native';

import type {TripListItemProps} from './types';

import TripListItemRow from './TripListItemRow';

/**
 * A trip row in search results. Tapping the row or its Review or View action opens the trip room.
 */
function TripListItem({item, columns = [], showTooltip, isDisabled, onSelectRow, onFocus, shouldSyncFocus, isLastItem}: TripListItemProps) {
    const styles = useThemeStyles();
    const isFocused = useIsSearchRowFocused(item.keyForList);
    const StyleUtils = useStyleUtils();
    const {pageGutterMargin} = useLayoutSpacing();
    const {isLargeScreenWidth} = useResponsiveLayout();
    const {isOffline} = useNetwork();
    const [isActionLoading = false] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${item.reportID}`, {selector: isActionLoadingSelector});

    const listItemPressableStyle = [
        styles.selectionListPressableItemWrapper,
        styles.pv3,
        styles.ph3,
        // Background is applied on the parent wrapper, so keep this transparent
        styles.bgTransparent,
        styles.mh0,
        isLargeScreenWidth && StyleUtils.getSearchTableRowPressableStyle(!!isLastItem, false, {vertical: variables.tableRowPaddingVertical}),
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
            canSelectMultiple={false}
            onSelectRow={onSelectRow}
            onFocus={onFocus}
            shouldSyncFocus={shouldSyncFocus}
            shouldHandBackFocusOnRecycle
            pressableWrapperStyle={[
                pageGutterMargin,
                StyleUtils.getSearchRowBackgroundStyle(false),
                !isLargeScreenWidth && styles.br2,
                isLargeScreenWidth && isLastItem && [styles.tableBottomRadius, styles.overflowHidden],
            ]}
        >
            <View style={[styles.flex1, styles.userSelectNone]}>
                <TripListItemRow
                    item={item}
                    columns={columns}
                    showTooltip={!!showTooltip}
                    isActionLoading={!isOffline && isActionLoading}
                    onOpenTripPress={() => onSelectRow(item)}
                />
            </View>
        </ListItemComposed>
    );
}

export default TripListItem;
