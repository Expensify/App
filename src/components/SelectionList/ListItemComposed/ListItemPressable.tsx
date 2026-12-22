import OfflineWithFeedback from '@components/OfflineWithFeedback';
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import type {ListItem, ListItemPressableProps} from '@components/SelectionList/ListItem/types';
import {ListItemContext, ListItemHoverContext, useListItemOptionRole} from '@components/SelectionList/ListItemContext';
import getListItemAccessibilityProps from '@components/SelectionList/utils/getListItemAccessibilityProps';
import isListItemSelected from '@components/SelectionList/utils/isListItemSelected';
import isRoleHandlingOwnEnter from '@components/SelectionList/utils/isRoleHandlingOwnEnter';

import useCopyableTextRowPress, {isPressStartOnCopyableText} from '@hooks/useCopyableTextRowPress';
import useHover from '@hooks/useHover';
import useIsFSLabelMasked from '@hooks/useIsFSLabelMasked';
import useIsFSMasked from '@hooks/useIsFSMasked';
import {useMouseActions, useMouseState} from '@hooks/useMouseContext';
import useStyleUtils from '@hooks/useStyleUtils';
import useSyncFocus from '@hooks/useSyncFocus';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {isTextFieldElement} from '@libs/FormElementUtils';
import {COPYABLE_ROW_DATA_SET} from '@libs/SelectionScraper';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {ViewKeyDownEvent, ViewMouseLeaveEvent} from '@src/types/utils/ReactNativeCompat';

import type {ComponentRef} from 'react';
import type {View} from 'react-native';

import React, {useId, useRef} from 'react';

/**
 * The interaction core every list item row builds on: offline/error feedback, press/hover/focus states,
 * keyboard activation, and accessibility roles. Carries zero layout opinions - callers own the row
 * structure through children.
 */
function ListItemPressable<TItem extends ListItem>({
    item,
    pressableStyle,
    pressableWrapperStyle,
    containerStyle,
    isDisabled = false,
    shouldPreventEnterKeySubmit = false,
    canSelectMultiple = false,
    onSelectRow,
    onDismissError = () => {},
    children,
    isFocused,
    isFocusVisible = isFocused,
    shouldSyncFocus = true,
    onFocus = () => {},
    hoverStyle,
    onLongPressRow,
    shouldHighlightSelectedItem = false,
    shouldDisableHoverStyle,
    shouldAllowTextSelection = false,
    accessible,
    accessibilityLabel,
    accessibilityDescribedBy,
    accessibilityRole = CONST.ROLE.BUTTON,
    shouldUseOptionRole,
    isSelected,
    shouldShowTooltip,
}: ListItemPressableProps<TItem>) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {
        hovered,
        bind: {onMouseEnter, onMouseLeave},
    } = useHover();
    const shouldListUseOptionRole = useListItemOptionRole();
    const {isMouseDownOnInput} = useMouseState();
    const {setMouseUp} = useMouseActions();
    const pressableRef = useRef<ComponentRef<typeof View>>(null);
    const {markMouseDownOnCopyableText, markTouchStartOnCopyableText, shouldSuppressCopyableTextRowFocus, shouldSuppressCopyableTextRowLongPress, shouldSuppressCopyableTextRowPress} =
        useCopyableTextRowPress();

    // FullStory records attributes even on masked elements, and the item's key and text can be the masked value, like a state code and name.
    // Without a label, screen readers name the row from its text.
    const isMasked = useIsFSMasked();
    const isLabelMasked = useIsFSLabelMasked();
    const maskedRowID = useId();
    const rowKey = isMasked ? maskedRowID : item.keyForList;

    // Sync focus on an item
    useSyncFocus(pressableRef, !!isFocused, shouldSyncFocus);

    // List items use role="option" which doesn't natively respond to Enter key presses.
    // When the list-level keyboard shortcut is disabled (disableKeyboardShortcuts), we handle
    // Enter activation here at the item level so each row can still be activated individually
    // without interfering with other focusable controls (e.g. footer inputs) on the same screen.
    const selectRowOnEnterKey = (event: ViewKeyDownEvent) => {
        if (
            shouldPreventEnterKeySubmit ||
            accessible === false ||
            event.nativeEvent.key !== CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey ||
            event.nativeEvent.shiftKey ||
            event.nativeEvent.metaKey ||
            event.nativeEvent.ctrlKey ||
            item.isInteractive === false ||
            // Enter from a text field inside the row can bubble up here, and it belongs to the field (submit or newline)
            isTextFieldElement(event.target)
        ) {
            return;
        }

        event.preventDefault();
        onSelectRow(item);
    };

    const clearHoverAndMouseDownState = (e: ViewMouseLeaveEvent) => {
        onMouseLeave();
        e.stopPropagation();
        setMouseUp();
    };

    const isRowSelected = isListItemSelected(item, isSelected);

    const {role, tabIndex, accessibilityState, accessibleAndAccessibilityLabel, ariaCurrent} = getListItemAccessibilityProps({
        role: accessibilityRole,
        accessible,
        accessibilityLabel: accessibilityLabel ?? (isLabelMasked ? '' : undefined),
        tabIndex: item.tabIndex,
        item,
        isFocused,
        canSelectMultiple,
        shouldUseOptionRole: shouldUseOptionRole ?? shouldListUseOptionRole,
        isSelected: isRowSelected,
    });

    return (
        <OfflineWithFeedback
            onClose={() => onDismissError(item)}
            pendingAction={item.pendingAction}
            errors={item.errors}
            errorRowStyles={styles.mh5}
            contentContainerStyle={containerStyle}
        >
            <PressableWithFeedback
                sentryLabel={CONST.SENTRY_LABEL.SELECTION_LIST.BASE_LIST_ITEM}
                onMouseEnter={onMouseEnter}
                ref={pressableRef}
                lang={item.lang}
                accessibilityLanguage={item.lang}
                onLongPress={() => {
                    if (shouldAllowTextSelection && shouldSuppressCopyableTextRowLongPress()) {
                        return;
                    }
                    onLongPressRow?.(item);
                }}
                onPress={(e) => {
                    if (shouldSuppressCopyableTextRowPress() || isMouseDownOnInput) {
                        e?.stopPropagation(); // Preventing the click action
                        return;
                    }
                    // The list's Enter shortcut stands aside while a row with such a role is focused, so the row presses itself.
                    if (shouldPreventEnterKeySubmit && !isRoleHandlingOwnEnter(role) && e && 'key' in e && e.key === CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey) {
                        return;
                    }
                    onSelectRow(item, undefined, e);
                }}
                disabled={!!isDisabled && !isRowSelected}
                interactive={item.isInteractive}
                isNested
                shouldAllowTextSelection={shouldAllowTextSelection}
                hoverDimmingValue={1}
                pressDimmingValue={item.isInteractive === false ? 1 : variables.pressDimValue}
                hoverStyle={!shouldDisableHoverStyle ? [(!item.isDisabled || isRowSelected) && item.isInteractive !== false && styles.hoveredComponentBG, hoverStyle] : undefined}
                dataSet={{
                    ...(shouldAllowTextSelection ? COPYABLE_ROW_DATA_SET : {[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true}),
                    [CONST.INNER_BOX_SHADOW_ELEMENT]: true,
                }}
                onMouseDown={(e) => {
                    const target = e?.target;
                    const isCopyableTarget = markMouseDownOnCopyableText(target);
                    if ((target instanceof HTMLElement && target.tagName === CONST.ELEMENT_NAME.INPUT) || isCopyableTarget) {
                        return;
                    }
                    e.preventDefault();
                }}
                onTouchStart={(event) => {
                    markTouchStartOnCopyableText(event, shouldAllowTextSelection && isPressStartOnCopyableText(event));
                }}
                id={rowKey ?? ''}
                testID={`${CONST.BASE_LIST_ITEM_TEST_ID}${rowKey}`}
                style={[
                    pressableStyle,
                    isFocusVisible &&
                        StyleUtils.getItemBackgroundColorStyle(
                            shouldHighlightSelectedItem && !!isRowSelected,
                            !!isFocusVisible,
                            !!item.isDisabled,
                            theme.activeComponentBG,
                            theme.hoverComponentBG,
                        ),
                ]}
                onFocus={(event) => {
                    if (shouldSuppressCopyableTextRowFocus()) {
                        return;
                    }
                    onFocus(event);
                }}
                role={role}
                tabIndex={tabIndex}
                {...accessibleAndAccessibilityLabel}
                aria-describedby={accessibilityDescribedBy}
                accessibilityState={accessibilityState}
                aria-current={ariaCurrent}
                onMouseLeave={clearHoverAndMouseDownState}
                // When the list-level Enter shortcut is disabled (disableKeyboardShortcuts), items with role="option"
                // won't natively fire click on Enter, so we handle it manually via onKeyDown.
                onKeyDown={!shouldPreventEnterKeySubmit ? selectRowOnEnterKey : undefined}
                wrapperStyle={pressableWrapperStyle}
            >
                <ListItemContext.Provider
                    value={{
                        isFocused: !!isFocused,
                        isFocusVisible: !!isFocusVisible,
                        shouldShowTooltip,
                        isDisabled: !!isDisabled,
                        isInteractive: item.isInteractive !== false,
                        shouldDisableAccessibleGrouping: accessible === false,
                    }}
                >
                    <ListItemHoverContext.Provider value={hovered && !shouldDisableHoverStyle}>{children}</ListItemHoverContext.Provider>
                </ListItemContext.Provider>
            </PressableWithFeedback>
        </OfflineWithFeedback>
    );
}

export default ListItemPressable;
