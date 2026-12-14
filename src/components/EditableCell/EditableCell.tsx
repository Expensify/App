import Pencil from '@assets/images/pencil.svg';

import Hoverable from '@components/Hoverable';
import Icon from '@components/Icon';
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';

import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import {useIsDisplayedInWideRHP} from '@hooks/useResponsiveLayoutOnWideRHP';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import blurActiveElement from '@libs/Accessibility/blurActiveElement';

import CONST from '@src/CONST';

import type {ComponentRef, ReactNode, RefObject} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import React, {useDeferredValue, useEffect, useId, useState} from 'react';
import {View} from 'react-native';

import {useEditingCellActions} from './EditingCellContext';

type EditIconPosition = 'left' | 'right';

type EditableCellProps = {
    /** Content to display when not editing */
    children: ReactNode;

    /** Content to display when editing (inline replacement like TextInput). If omitted while isEditing, children are shown with an active border (popover mode). */
    editContent?: ReactNode;

    /** Applies only to the inline edit box, not display or popover containers. */
    editContentContainerStyle?: StyleProp<ViewStyle>;

    /** Popover or modal rendered as a sibling to the cell (e.g. date picker, category picker). Rendered for all edit-capable branches. */
    popoverContent?: ReactNode;

    /** Whether the cell is currently in editing mode */
    isEditing: boolean;

    /**
     * Whether editing is currently permitted.
     * Only meaningful when the layout supports editing. When false the styled container is still rendered (maintaining layout
     * consistency) but the pressable is disabled and editing cannot be triggered.
     */
    canEdit?: boolean;

    /** Callback when edit mode should be activated */
    onStartEditing: () => void;

    /** Ref attached to the cell wrapper — used as popover anchor for date/category pickers */
    anchorRef?: RefObject<ComponentRef<typeof View> | null>;

    /** Which side should show the edit icon in display mode */
    editIconPosition?: EditIconPosition;

    /**
     * Whether display mode wraps children in the padded, bordered `editableCell` box.
     * A composite cell whose display content is taller than one line owns its own layout,
     * and the box would add height to it. Edit mode still draws the box around its input.
     */
    shouldRenderDisplayChrome?: boolean;

    /** Names the cell for its edit button, e.g. the column and the value, so each row's button reads differently */
    accessibilityLabel?: string;
};

/**
 * A stateless wrapper that handles hover highlight + click-to-edit for table cells.
 * Does not manage editing state — the consumer controls that via hooks.
 *
 * Modes:
 *   1. isEditable=false           → renders children as-is (narrow/mobile layout — no container needed)
 *   2. isEditing + editContent    → replaces children with editContent (inline edit)
 *   3. isEditing + no editContent → shows children with active border (popover edit)
 *   4. canEdit=false              → styled container View, no pressable (transient: loading / no permission)
 *   5. default                    → passive cell body with hover/focus edit icon button
 */
function EditableCell({
    children,
    editContent,
    editContentContainerStyle,
    popoverContent,
    isEditing,
    canEdit,
    onStartEditing,
    anchorRef,
    editIconPosition = 'right',
    shouldRenderDisplayChrome = true,
    accessibilityLabel,
}: EditableCellProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();
    const responsiveLayout = useResponsiveLayout();
    const {isLargeScreenWidth, shouldUseNarrowLayout} = responsiveLayout;
    const isDisplayedInWideRHP = useIsDisplayedInWideRHP(responsiveLayout);
    const [isEditIconFocused, setIsEditIconFocused] = useState(false);
    const isEditable = isLargeScreenWidth && (!shouldUseNarrowLayout || isDisplayedInWideRHP);
    const cellId = useId();
    const {setIsEditingCell, setFocusedCellId, getShouldPreserveEditorFocus} = useEditingCellActions();
    const isInteractive = useDeferredValue(true, false);

    useEffect(() => {
        if (!isEditable || !isEditing) {
            return;
        }
        setIsEditingCell(true);
        return () => setIsEditingCell(false);
    }, [isEditing, isEditable, setIsEditingCell]);

    useEffect(() => {
        if (!isEditable || !isEditing) {
            return;
        }

        const animationFrame = requestAnimationFrame(() => {
            setIsEditIconFocused(false);
            setFocusedCellId(null);
        });

        return () => cancelAnimationFrame(animationFrame);
    }, [isEditing, isEditable, setFocusedCellId]);

    const handleEditIconFocus = () => {
        setIsEditIconFocused(true);
        setFocusedCellId(cellId);
    };

    const handleEditIconBlur = () => {
        setIsEditIconFocused(false);
        setFocusedCellId(null);
    };

    // Architectural exclusion (e.g. narrow layout) — no container, no padding.
    if (!isEditable) {
        return children;
    }

    // Inline edit mode: replace display content with the edit input
    if (isEditing && editContent) {
        return <View style={[styles.editableCell, styles.editableCellFocus, editContentContainerStyle]}>{editContent}</View>;
    }

    // Popover edit mode: keep showing display content with active border
    if (isEditing && popoverContent) {
        return (
            <>
                <View
                    ref={anchorRef}
                    style={[styles.editableCell, styles.editableCellFocus]}
                >
                    {children}
                </View>
                {popoverContent}
            </>
        );
    }

    // Render a layout-identical plain View when editing isn't permitted OR while the
    // PressableWithFeedback tree is deferred.  This avoids mounting the expensive
    // Tooltip / Hoverable / BoundsObserver subtree during the initial skeleton render,
    // unblocking the main thread so the network response can be processed sooner.
    if (!canEdit || !isInteractive) {
        return shouldRenderDisplayChrome ? <View style={[styles.editableCell]}>{children}</View> : children;
    }

    return (
        <Hoverable>
            {(isCellHovered) => {
                const shouldShowEditIcon = isEditIconFocused || isCellHovered;

                return (
                    <View style={[styles.flex1, styles.w100, styles.justifyContentCenter]}>
                        {shouldRenderDisplayChrome ? <View style={styles.editableCell}>{children}</View> : children}
                        <View
                            pointerEvents={shouldShowEditIcon ? 'box-none' : 'none'}
                            style={[
                                styles.editableCellEditButtonContainer,
                                editIconPosition === 'left' ? styles.editableCellEditButtonContainerLeft : styles.editableCellEditButtonContainerRight,
                            ]}
                        >
                            <PressableWithFeedback
                                accessibilityRole={CONST.ROLE.BUTTON}
                                accessibilityLabel={accessibilityLabel ? `${translate('common.edit')}, ${accessibilityLabel}` : translate('common.edit')}
                                accessible={shouldShowEditIcon}
                                tabIndex={0}
                                sentryLabel={CONST.SENTRY_LABEL.TABLE.EDITABLE_CELL}
                                // Only expanding editors can move this button on blur. Other inputs must blur on mouse-down so confirmation dialogs can intercept the press.
                                onMouseDown={(event) => {
                                    if (!getShouldPreserveEditorFocus()) {
                                        return;
                                    }
                                    event.preventDefault();
                                }}
                                onPress={() => {
                                    if (getShouldPreserveEditorFocus()) {
                                        blurActiveElement();
                                    }
                                    onStartEditing();
                                }}
                                onFocus={handleEditIconFocus}
                                onBlur={handleEditIconBlur}
                                style={[styles.editableCellEditButton, shouldShowEditIcon ? styles.opacity1 : styles.opacity0]}
                                hoverStyle={styles.editableCellEditButtonActive}
                                focusStyle={styles.editableCellEditButtonActive}
                                shouldUseAutoHitSlop
                            >
                                <Icon
                                    src={Pencil}
                                    size={CONST.ICON_SIZE.EXTRA_SMALL}
                                    fill={theme.icon}
                                />
                            </PressableWithFeedback>
                        </View>
                    </View>
                );
            }}
        </Hoverable>
    );
}

EditableCell.displayName = 'EditableCell';

export default EditableCell;
