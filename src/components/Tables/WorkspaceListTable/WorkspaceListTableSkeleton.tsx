/**
 * Stands in for the workspace table until it mounts. It is often painted for a single frame, so nothing in it can
 * depend on a measured width.
 */
import Skeleton from '@components/Skeleton';
import ItemListSkeletonView from '@components/Skeletons/ItemListSkeletonView';

import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import React from 'react';
import {View} from 'react-native';

const MAX_ROWS = 12;
const BAR_HEIGHT = 8;
const AVATAR_GAP = 12;
const CHECKBOX_GAP = 12;
const NARROW_ROW_HEIGHT = 72;
const COLUMN_HEADER_HEIGHT = 36;
const NAME_BAR_WIDTH = 120;
const DETAILS_BAR_WIDTH = 160;
const OWNER_BAR_WIDTH = 100;
const TYPE_BAR_WIDTH = 60;

// Where the owner and type columns start at their default widths.
const OWNER_COLUMN_X = '32%';
const TYPE_COLUMN_X = '63%';

const SEARCH_BAR = {
    wide: {width: 200, height: 32, sectionHeight: 44},
    narrow: {width: '100%', height: 44, sectionHeight: 56},
} as const;

type WorkspaceListTableSkeletonProps = {
    /** How many workspaces the table will show, so a short list doesn't flash a full page of rows */
    rowCount: number;
};

function WorkspaceListTableSkeleton({rowCount}: WorkspaceListTableSkeletonProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {pageGutterMargin} = useLayoutSpacing();
    const {shouldUseNarrowLayout, isMediumScreenWidth} = useResponsiveLayout();
    const isNarrowTable = shouldUseNarrowLayout || isMediumScreenWidth;

    const rowHeight = isNarrowTable ? NARROW_ROW_HEIGHT : variables.tableRowHeight;
    const avatarSize = isNarrowTable ? variables.avatarSizeMedium : variables.avatarSizeSmall;
    const padding = isNarrowTable ? variables.tableRowPaddingVerticalCompact : variables.tableRowPaddingHorizontal;
    // The table only hides its checkboxes on the narrow layout, so the medium width rows have them too.
    const hasCheckboxColumn = !shouldUseNarrowLayout;
    const avatarX = padding + (hasCheckboxColumn ? variables.tableCheckboxColumnWidth + CHECKBOX_GAP : 0);
    const textX = avatarX + avatarSize + AVATAR_GAP;
    const barY = (rowHeight - BAR_HEIGHT) / 2;
    const searchBar = isNarrowTable ? SEARCH_BAR.narrow : SEARCH_BAR.wide;

    if (rowCount === 0) {
        return null;
    }

    return (
        <View
            testID="WorkspaceListTableSkeleton"
            style={[pageGutterMargin, styles.flex1, styles.overflowHidden]}
        >
            <View style={StyleUtils.getHeight(searchBar.sectionHeight)}>
                <ItemListSkeletonView
                    fixedNumItems={1}
                    itemViewHeight={searchBar.sectionHeight}
                    itemViewStyle={styles.mr0}
                    renderSkeletonItem={() => (
                        <Skeleton.Rect
                            width={searchBar.width}
                            height={searchBar.height}
                            borderRadius={variables.componentBorderRadiusNormal}
                        />
                    )}
                />
            </View>
            <View style={[styles.highlightBG, styles.borderBottom, styles.tableTopRadius, StyleUtils.getHeight(COLUMN_HEADER_HEIGHT + variables.borderTopWidth)]} />
            <ItemListSkeletonView
                fixedNumItems={Math.min(rowCount, MAX_ROWS)}
                itemViewHeight={rowHeight - variables.borderTopWidth}
                itemViewStyle={[styles.highlightBG, styles.mr0]}
                itemContainerStyle={styles.borderBottom}
                renderSkeletonItem={() => (
                    <>
                        {hasCheckboxColumn && (
                            <Skeleton.Rect
                                x={padding}
                                y={(rowHeight - variables.checkboxSize) / 2}
                                width={variables.checkboxSize}
                                height={variables.checkboxSize}
                                borderRadius={variables.componentBorderRadiusSmall}
                            />
                        )}
                        <Skeleton.Rect
                            x={avatarX}
                            y={(rowHeight - avatarSize) / 2}
                            width={avatarSize}
                            height={avatarSize}
                            borderRadius={variables.componentBorderRadiusSmall}
                        />
                        <Skeleton.Rect
                            x={textX}
                            y={isNarrowTable ? barY - BAR_HEIGHT : barY}
                            width={NAME_BAR_WIDTH}
                            height={BAR_HEIGHT}
                        />
                        {isNarrowTable ? (
                            <Skeleton.Rect
                                x={textX}
                                y={barY + BAR_HEIGHT}
                                width={DETAILS_BAR_WIDTH}
                                height={BAR_HEIGHT}
                            />
                        ) : (
                            <>
                                <Skeleton.Rect
                                    x={OWNER_COLUMN_X}
                                    y={barY}
                                    width={OWNER_BAR_WIDTH}
                                    height={BAR_HEIGHT}
                                />
                                <Skeleton.Rect
                                    x={TYPE_COLUMN_X}
                                    y={barY}
                                    width={TYPE_BAR_WIDTH}
                                    height={BAR_HEIGHT}
                                />
                            </>
                        )}
                    </>
                )}
            />
        </View>
    );
}

export default WorkspaceListTableSkeleton;
