import {useEditingCellState} from '@components/EditableCell';
import ErrorMessageRow from '@components/ErrorMessageRow';
import type {OfflineWithFeedbackProps} from '@components/OfflineWithFeedback';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import type {PressableWithFeedbackProps} from '@components/Pressable/PressableWithFeedback';
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';

import useAnimatedHighlightStyle from '@hooks/useAnimatedHighlightStyle';
import useCopyableTextRowPress, {isPressStartOnCopyableText} from '@hooks/useCopyableTextRowPress';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {COPYABLE_ROW_DATA_SET} from '@libs/SelectionScraper';
import {getShiftKeyFromEvent} from '@libs/shiftRangeSelection';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type WithSentryLabel from '@src/types/utils/SentryLabel';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import type {GestureResponderEvent, PressableStateCallbackType, ViewStyle} from 'react-native';

import React, {useContext, useEffect, useRef, useState} from 'react';
import {View} from 'react-native';
import Animated from 'react-native-reanimated';

import {rendersColumnHeader} from './buildTableListData';
import {TABLE_ROW_DATA_SET} from './columnResize/columnWidthExpressions';
import getGridTemplateColumns from './getGridTemplateColumns';
import {assignCellColumnIndexes, getCellAccessibilityProps, getRowAccessibilityProps, shouldUseTableSemantics} from './tableAccessibility';
import TableCheckbox from './TableCheckbox';
import {TableActionsContext, useTableContext, useTableRowSemanticID} from './TableContext';

// An interactive row handles presses, Enter/Space and the long press that starts mobile selection on its own, even
// without onPress, so it always needs a label. The long press is the row's own, so callers can't pass `onLongPress`.
type TableRowInteractivityProps =
    | (WithRequiredSentryLabel & {
          /** Whether or not the table row is pressable or not */
          interactive: true;
      })
    | (WithSentryLabel & {
          interactive: false;

          /** A row that isn't interactive ignores presses */
          onPress?: undefined;
      });

type TableRowProps = TableRowInteractivityProps &
    Omit<PressableWithFeedbackProps, 'accessible' | 'accessibilityLabel' | 'sentryLabel' | 'interactive' | 'onLongPress'> & {
        /** When true, indicates that the view is an accessibility element.  By default, all the rows are accessible. */
        accessible?: true;

        /** Describes the row's content to assistive technology, e.g. `Workspace name: Acme, Owner: Jane Doe`. */
        accessibilityLabel: string;

        disabled?: boolean;
        rowIndex: number;

        /** Attributes for when the client is offline and there is an error related to the table row */
        offlineWithFeedback?: OfflineWithFeedbackProps;

        /** Custom element to render in place of the selection checkbox (e.g. a lock icon for non-selectable rows) */
        checkboxReplacementElement?: React.ReactNode;

        /** Optional content rendered below the row grid */
        rowFooter?: React.ReactNode;

        /** Whether the row is a group header, i.e. a row that labels the rows below it instead of holding data */
        isGroupHeader?: boolean;
    };

export default function TableRow({
    children,
    accessible,
    accessibilityLabel,
    rowIndex,
    disabled,
    sentryLabel,
    interactive,
    onPress,
    onPressIn,
    onHoverIn,
    offlineWithFeedback,
    checkboxReplacementElement,
    rowFooter,
    isGroupHeader = false,
    id,
    'aria-hidden': ariaHidden,
    focusable,
    fullDisabled,
    tabIndex,
    shouldAllowTextSelection = false,
    dataSet,
    ...props
}: TableRowProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const {pageGutterMargin} = useLayoutSpacing();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth, shouldUseNarrowLayout, isInNarrowPaneModal} = useResponsiveLayout();
    const {
        processedData,
        columns,
        shouldUseNarrowTableLayout,
        tableMethods,
        selectionEnabled,
        isMobileSelectionEnabled,
        shouldEnableSelectionInNarrowPaneModal = false,
        tableListMetadata,
        dynamicGridTemplateColumns,
        listProps,
        shouldFooterRenderAsLastRow,
        rowWidth,
    } = useTableContext();
    const {showSelectionMenu} = useContext(TableActionsContext);
    const {handleCopyableTextRowPress, markMouseDownOnCopyableText, markTouchStartOnCopyableText, shouldSuppressCopyableTextRowLongPress} = useCopyableTextRowPress();
    const semanticRowID = useTableRowSemanticID();

    // Inline cell editing shares this app-global state. While any cell is being edited, a row press is the click that
    // dismisses the editor rather than a navigation intent, so navigation must be suppressed for that tap.
    const {isEditingCell, wasRecentlyEditingCell} = useEditingCellState();
    const wasEditingOnMouseDownRef = useRef(false);
    const [shouldDisableHoverStyle, setShouldDisableHoverStyle] = useState(false);

    // Saving an inline edit can unmount the cell Hoverable without firing onHoverOut, which leaves hoveredComponentBG stuck.
    // Disable hover until the next intentional hover. Same workaround as spend transaction rows.
    // See: https://github.com/Expensify/App/pull/83127#issuecomment-4114490080
    useEffect(() => {
        if (!wasRecentlyEditingCell) {
            return;
        }
        queueMicrotask(() => setShouldDisableHoverStyle(true));
    }, [wasRecentlyEditingCell]);

    const semanticTableHasHeader = rendersColumnHeader(tableListMetadata);
    const isAccessibilityHidden = semanticRowID === null || ariaHidden === true;
    const inertProps = isAccessibilityHidden ? {inert: true} : {};

    // Tables inside a narrow pane modal (RHP) opt into keying the selection UX off the real screen size (isSmallScreenWidth),
    // because shouldUseNarrowLayout is always true in an RHP and would otherwise suppress selection entirely. All other
    // tables keep the original shouldUseNarrowLayout behavior. Visual layout still uses shouldUseNarrowTableLayout.
    const selectionUsesNarrowLayout = shouldEnableSelectionInNarrowPaneModal ? isSmallScreenWidth : shouldUseNarrowLayout;
    const shouldEnableMobileSelectionLongPress = isSmallScreenWidth && (shouldEnableSelectionInNarrowPaneModal || !isInNarrowPaneModal);

    const item = processedData.at(rowIndex);
    const rowCount = processedData.length;
    const isTableSemanticsEnabled = shouldUseTableSemantics(shouldUseNarrowTableLayout);
    // The tracks resolved from the columns' content are shared by the header and every row, so they take precedence over
    // the static ones. They're only ever set on wide web layouts.
    const gridTemplateColumns = dynamicGridTemplateColumns ? [...dynamicGridTemplateColumns] : getGridTemplateColumns(columns);
    const isSelectionCheckboxVisible = selectionEnabled && (isMobileSelectionEnabled || !selectionUsesNarrowLayout);
    const rowDataSet = {...dataSet, ...TABLE_ROW_DATA_SET, ...(shouldAllowTextSelection ? COPYABLE_ROW_DATA_SET : {})};

    const isDisabled = !!disabled || isAccessibilityHidden;
    const isFirstRow = rowIndex === 0;
    // A footer that continues the rows owns the rounded bottom corners instead of the last row.
    const doesFooterOwnBottomRadius = !!shouldFooterRenderAsLastRow && !!listProps?.ListFooterComponent;
    const isLastRow = rowIndex === rowCount - 1 && !doesFooterOwnBottomRadius;

    if (selectionEnabled && isSelectionCheckboxVisible) {
        gridTemplateColumns.unshift(`${variables.tableCheckboxColumnWidth}px`);
    }

    const animatedHighlightStyle = useAnimatedHighlightStyle({
        shouldHighlight: !!item?.shouldAnimateInHighlight,
        highlightKey: item?.keyForList,
        highlightColor: theme.messageHighlightBG,
        backgroundColor: theme.transparent,
    });

    if (!item) {
        return null;
    }

    // A group header only labels the rows below it, so it sizes to its own content rather than being pinned to a data-row
    // height, and keeps the same padding on every layout.
    let rowHeightStyle: ViewStyle | undefined = styles.tableRowHeight;
    let rowVerticalPaddingStyle: ViewStyle = styles.tableRowVerticalPadding;
    let selectionCellPaddingBleedStyle: ViewStyle = styles.tableRowSelectionCellPaddingBleed;
    let rowContentHeightStyle: ViewStyle | undefined = styles.tableRowContentHeight;
    if (isGroupHeader) {
        rowHeightStyle = undefined;
        rowContentHeightStyle = undefined;
    } else if (shouldUseNarrowTableLayout) {
        rowHeightStyle = styles.tableRowHeightCompact;
        rowVerticalPaddingStyle = styles.tableRowVerticalPaddingCompact;
        selectionCellPaddingBleedStyle = styles.tableRowSelectionCellPaddingBleedCompact;
        rowContentHeightStyle = styles.tableRowContentHeightCompact;
    }

    const tableRowPressableStyles = [
        pageGutterMargin,
        // The list sizes rows from a measurement, so without this the background wouldn't follow a drag.
        !!rowWidth && StyleUtils.getWidthStyle(rowWidth),
        isGroupHeader ? styles.hoveredComponentBG : styles.highlightBG,
        !shouldAllowTextSelection && styles.userSelectNone,
        !isFirstRow && styles.borderTop,
        isLastRow && styles.tableBottomRadius,
        item.selected && [styles.activeComponentBG, {borderColor: theme.borderSelected}],
        rowHeightStyle,
    ];

    const tableRowContentContainerStyles = [
        styles.flex1,
        styles.gap3,
        animatedHighlightStyle,
        isLastRow && styles.tableBottomRadius,
        shouldUseNarrowTableLayout ? styles.ph4 : styles.ph3,
        rowVerticalPaddingStyle,
    ];

    const tableRowContentStyles = [
        styles.flex1,
        styles.flexRow,
        styles.alignItemsCenter,
        styles.alignContentCenter,
        styles.gap3,
        styles.dFlex,
        rowContentHeightStyle,
        // Use Grid on web when available (will override flex if supported)
        // The grid must not grow, because rowContentHeightStyle already gives it the row's min height. In older Safari (17.5), a growing grid
        // inside the list's absolutely positioned cell centers the first row's cells against the whole list's height, behind the next row.
        // The row track fills the row's min height, so the checkbox cell can stretch across it. The other cells stay centered.
        !shouldUseNarrowTableLayout && [styles.dGrid, styles.flexGrow0, styles.alignContentStretch, {gridTemplateColumns: gridTemplateColumns.join(' ')}],
    ];

    const tableRowPressableHoverStyle = (() => {
        if (isDisabled || !interactive || shouldDisableHoverStyle) {
            return undefined;
        }
        if (item.selected) {
            return styles.activeComponentBG;
        }
        return styles.hoveredComponentBG;
    })();

    const enableHoverStyle: PressableWithFeedbackProps['onHoverIn'] = (event) => {
        setShouldDisableHoverStyle(false);
        onHoverIn?.(event);
    };

    const renderChildren = (state: PressableStateCallbackType) => {
        if (typeof children === 'function') {
            return children({...state, hovered: !!state.hovered && !shouldDisableHoverStyle});
        }

        return children;
    };

    const handleCheckboxPress = (event?: GestureResponderEvent | KeyboardEvent | undefined) => {
        if (getShiftKeyFromEvent(event)) {
            tableMethods.handleMultipleRowSelection(item.keyForList);
            return;
        }

        tableMethods.handleSingleRowSelection(item.keyForList);
    };

    const renderSelectionCheckbox = () => {
        const checkbox = checkboxReplacementElement ?? (
            <TableCheckbox
                sentryLabel={CONST.SENTRY_LABEL.TABLE.ROW_CHECKBOX}
                // While editing, let mousedown reach the row so it can snapshot the dismiss tap
                // and skip preventDefault. Spend checkboxes do the same.
                shouldStopMouseDownPropagation={!isEditingCell}
                // The table cell below reaches through the row padding itself, so the checkbox only fills it
                wrapperStyle={isTableSemanticsEnabled ? undefined : selectionCellPaddingBleedStyle}
                isChecked={!!item.selected}
                disabled={isAccessibilityHidden || !!item.disabled || !!item.isSelectionDisabled}
                accessibilityLabel={[translate('common.select'), accessibilityLabel].filter(Boolean).join(', ')}
                onPress={(event) => handleCheckboxPress(event)}
                tabIndex={isAccessibilityHidden ? -1 : undefined}
            />
        );

        // When table semantics apply (web wide layout), the checkbox occupies the leading grid column and is exposed as
        // a table cell to keep the row's cell count aligned with `aria-colcount` (which counts the selection column).
        // The CSS grid track (`variables.tableCheckboxColumnWidth`) sizes the cell's width, and the cell spans the row's
        // full height, so a checkbox inside it reacts across the whole row. Otherwise the checkbox is rendered directly,
        // without an extra wrapper that would shift its alignment in the native and narrow card layouts.
        if (!isTableSemanticsEnabled) {
            return checkbox;
        }

        return (
            <View
                style={[styles.alignSelfStretch, selectionCellPaddingBleedStyle, styles.flexRow, styles.alignItemsCenter]}
                {...getCellAccessibilityProps(true)}
            >
                {checkbox}
            </View>
        );
    };

    const handleRowPress = (event?: GestureResponderEvent | KeyboardEvent | undefined) => {
        // Consume the tap that dismissed an editing cell. A second tap will activate the row.
        // We check the ref rather than isEditingCell because blur fires before onPress and resets the state.
        if (wasEditingOnMouseDownRef.current) {
            wasEditingOnMouseDownRef.current = false;
            return;
        }

        // react-native-web fires onPress on Space for role="button" elements. Suppress it while a cell is being edited.
        if (isEditingCell) {
            return;
        }

        handleCopyableTextRowPress(
            () => {
                if (isDisabled || !interactive) {
                    return;
                }

                if (!selectionUsesNarrowLayout || !isMobileSelectionEnabled || !selectionEnabled) {
                    onPress?.(event);
                    return;
                }

                if (item.disabled) {
                    return;
                }

                if (!item.isSelectionDisabled) {
                    handleCheckboxPress(event);
                }
            },
            {shouldCheck: shouldAllowTextSelection},
        );
    };

    const handleRowLongPress = () => {
        if (shouldSuppressCopyableTextRowLongPress(shouldAllowTextSelection)) {
            return;
        }

        if (isDisabled || item.disabled || !selectionEnabled || isMobileSelectionEnabled || !shouldEnableMobileSelectionLongPress || !interactive || item.isSelectionDisabled) {
            return;
        }

        showSelectionMenu(item.keyForList);
    };

    // Snapshot at pointer down because blur clears isEditingCell before onPress.
    // Overwrite so a press that never reaches onPress (popover dismiss) cannot stick.
    const captureEditingOnMouseDown = () => {
        wasEditingOnMouseDownRef.current = isEditingCell;
    };

    // Native never fires onMouseDown. On web, keep a flag already set by mousedown if
    // blur cleared isEditingCell between the two events.
    const captureEditingOnPressIn = () => {
        wasEditingOnMouseDownRef.current = wasEditingOnMouseDownRef.current || isEditingCell;
    };

    // Only an interactive row handles presses, and its props require a label.
    const pressProps = interactive ? {sentryLabel, onPress: handleRowPress, onLongPress: handleRowLongPress} : {};

    return (
        <OfflineWithFeedback
            {...offlineWithFeedback}
            shouldShowErrorMessages={false}
        >
            <PressableWithFeedback
                accessible={accessible}
                accessibilityLabel={accessibilityLabel}
                id={isAccessibilityHidden ? undefined : (semanticRowID ?? id ?? `table-row-${item.keyForList}`)}
                aria-hidden={isAccessibilityHidden ? true : undefined}
                style={tableRowPressableStyles}
                interactive={interactive}
                shouldAllowTextSelection={shouldAllowTextSelection}
                disabled={isDisabled}
                hoverStyle={tableRowPressableHoverStyle}
                onHoverIn={enableHoverStyle}
                pressDimmingValue={!interactive ? undefined : 1}
                role={interactive ? CONST.ROLE.BUTTON : CONST.ROLE.PRESENTATION}
                {...getRowAccessibilityProps(isTableSemanticsEnabled, rowIndex, false, semanticTableHasHeader)}
                onMouseDown={(e) => {
                    captureEditingOnMouseDown();

                    const target = e?.target;
                    const isCopyableTextMouseDown = shouldAllowTextSelection && isPressStartOnCopyableText(e);
                    const isCopyableTarget = markMouseDownOnCopyableText(target, isCopyableTextMouseDown, {shouldSuppressNextPress: e.detail > 1});

                    if (isCopyableTarget) {
                        return;
                    }

                    // Inputs must receive the mousedown so they can take focus.
                    if (target instanceof HTMLElement && target.tagName === CONST.ELEMENT_NAME.INPUT) {
                        return;
                    }

                    // Keep the filter bar focused. While an inline editor is open, let the browser blur it so the value saves.
                    if (!isEditingCell) {
                        e.preventDefault();
                    }
                }}
                onTouchStart={(e) => {
                    const isCopyableTextTouchStart = shouldAllowTextSelection && isPressStartOnCopyableText(e);
                    markTouchStartOnCopyableText(e, isCopyableTextTouchStart);
                }}
                {...pressProps}
                onPressIn={(event) => {
                    captureEditingOnPressIn();
                    onPressIn?.(event);
                }}
                {...props}
                {...inertProps}
                dataSet={rowDataSet}
                focusable={isAccessibilityHidden ? false : focusable}
                fullDisabled={isAccessibilityHidden || fullDisabled}
                tabIndex={isAccessibilityHidden ? -1 : tabIndex}
            >
                {(state) => {
                    const rowCells = (
                        <>
                            {!!isSelectionCheckboxVisible && renderSelectionCheckbox()}
                            {renderChildren(state)}
                        </>
                    );

                    return (
                        // When semantics apply, these two layout wrappers are marked presentational so the cells become
                        // direct children of the row in the accessibility tree. macOS VoiceOver otherwise sees a generic
                        // group between the row and its cells and cannot navigate columns (Ctrl+Option+Up/Down).
                        <Animated.View
                            style={tableRowContentContainerStyles}
                            role={isTableSemanticsEnabled ? CONST.ROLE.PRESENTATION : undefined}
                        >
                            {/* Each cell is also tagged with a 1-based aria-colindex so the screen reader can align columns across rows. */}
                            <View
                                style={tableRowContentStyles}
                                role={isTableSemanticsEnabled ? CONST.ROLE.PRESENTATION : undefined}
                            >
                                {isTableSemanticsEnabled ? assignCellColumnIndexes(rowCells) : rowCells}
                            </View>

                            {rowFooter}

                            {!!offlineWithFeedback?.errors && (
                                <ErrorMessageRow
                                    errors={offlineWithFeedback.errors}
                                    errorRowStyles={offlineWithFeedback.errorRowStyles}
                                    dismissError={offlineWithFeedback.dismissError}
                                    onDismiss={offlineWithFeedback.onClose}
                                />
                            )}
                        </Animated.View>
                    );
                }}
            </PressableWithFeedback>
        </OfflineWithFeedback>
    );
}
