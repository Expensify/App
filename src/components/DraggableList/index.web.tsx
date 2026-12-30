import ScrollView from '@components/ScrollView';

import useListKeyboardNav from '@hooks/useListKeyboardNav';
import useThemeStyles from '@hooks/useThemeStyles';

import {cancelDndKeyboardDrag} from '@libs/cancelDndKeyboardDrag';
import DragCursor from '@libs/DragCursor';

import CONST from '@src/CONST';

import type {DragEndEvent, DragStartEvent} from '@dnd-kit/core';
import type {ComponentRef} from 'react';
// eslint-disable-next-line no-restricted-imports
import type {ScrollView as RNScrollView} from 'react-native';

import {closestCenter, DndContext, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors} from '@dnd-kit/core';
import {restrictToParentElement, restrictToVerticalAxis} from '@dnd-kit/modifiers';
import {arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy} from '@dnd-kit/sortable';
import React, {useEffect, useId, useRef} from 'react';

import type DraggableListProps from './types';

import SortableItem from './SortableItem';

const minimumActivationDistance = 5; // pointer must move at least this much before starting to drag

// A touch that moves sooner is a scroll. Holding still this long starts a drag instead, like the long-press on native,
// and it fires before the browser's own long-press text selection.
const touchActivationDelayMs = 250;

// A touch that moves more than this before the delay ends is a scroll, not a drag
const touchScrollTolerance = 5;

/**
 * Drags rows with a mouse or pen. It listens to pointer events and not mouse events because list rows cancel
 * mousedown to keep focus, and dnd-kit ignores a cancelled event. Touches are left to the TouchSensor.
 */
class NonTouchPointerSensor extends PointerSensor {
    static activators: typeof PointerSensor.activators = [
        {
            eventName: 'onPointerDown',
            handler: (event, options) => event.nativeEvent.pointerType !== 'touch' && PointerSensor.activators[0].handler(event, options),
        },
    ];
}

/**
 * Draggable (vertical) list using dnd-kit. Dragging is restricted to the vertical axis only.
 *
 * Supports two modes:
 * - **Uncontrolled** (default): manages its own keyboard navigation internally
 * - **Controlled**: when `focusedIndex` prop is provided, skips internal keyboard nav
 *   and uses the external value. The parent is responsible for arrow keys, Enter/Space, and focus tracking.
 */
function DraggableList<T>({
    data = [],
    renderItem,
    keyExtractor,
    onDragEnd: onDragEndCallback,
    onSelectRow,
    isItemDragDisabled,
    isItemDisabled,
    ListFooterComponent,
    disableScroll,
    focusedIndex: controlledFocusedIndex,
    ref,
}: DraggableListProps<T> & {ref?: React.ForwardedRef<ComponentRef<typeof RNScrollView>>}) {
    const styles = useThemeStyles();
    const isControlled = controlledFocusedIndex !== undefined;
    const hasKeyboardNav = !isControlled && !!onSelectRow;
    const containerRef = useRef<HTMLDivElement>(null);

    // Unique ID per mount to ensure DndContext state resets when component remounts
    const instanceId = useId();

    // Track if a drag is currently active to avoid dispatching global Escape when not needed
    const isDraggingRef = useRef(false);

    // Cancel any active keyboard drag when the component unmounts to prevent ghost drag state
    useEffect(() => {
        return () => {
            if (!isDraggingRef.current) {
                return;
            }

            // No drag end event fires for a list that unmounts mid-drag, which would strand the grabbing cursor.
            DragCursor.hide();
            cancelDndKeyboardDrag();
        };
    }, []);

    const items = data.map((item, index) => {
        return keyExtractor(item, index);
    });

    const disabledArrowKeyIndexes = isItemDisabled ? data.flatMap((item, index) => (isItemDisabled(item) ? [index] : [])) : [];

    const {focusedIndex: internalFocusedIndex, setFocusedIndex: setInternalFocusedIndex} = useListKeyboardNav({
        containerRef,
        isActive: hasKeyboardNav,
        itemKeys: items,
        disabledIndexes: disabledArrowKeyIndexes,
    });

    const activeFocusedIndex = isControlled ? controlledFocusedIndex : internalFocusedIndex;

    const onDragStart = (event: DragStartEvent) => {
        isDraggingRef.current = true;

        // A keyboard drag is driven by arrow keys, so forcing a cursor the user isn't holding would be noise.
        if (event.activatorEvent instanceof KeyboardEvent) {
            return;
        }

        // Rows prevent the default mouse-down focus change, so a pointer drag must explicitly end text input focus.
        const activeElement = document.activeElement;
        if (activeElement instanceof HTMLInputElement || activeElement instanceof HTMLTextAreaElement) {
            activeElement.blur();
        }
        DragCursor.show();
    };

    /**
     * Function to be called when the user finishes dragging an item
     * It will reorder the list and call the callback function
     * to notify the parent component about the change
     */
    const onDragEnd = (event: DragEndEvent) => {
        isDraggingRef.current = false;
        DragCursor.hide();
        const {active, over} = event;

        if (over !== null && active.id !== over.id) {
            const oldIndex = items.indexOf(active.id.toString());
            const newIndex = items.indexOf(over.id.toString());

            const reorderedItems = arrayMove(data, oldIndex, newIndex);
            onDragEndCallback?.({data: reorderedItems});
            if (!isControlled) {
                setInternalFocusedIndex(-1);
            }
        }
    };

    const onDragCancel = () => {
        isDraggingRef.current = false;
        DragCursor.hide();
    };

    const sortableItems = data.map((item, index) => {
        const key = keyExtractor(item, index);
        const isDragDisabled = isItemDragDisabled?.(item) ?? false;
        const isDisabled = isItemDisabled?.(item) ?? false;
        const isItemFocused = index === activeFocusedIndex && !isDisabled;

        const renderedItem = renderItem({
            item,
            getIndex: () => index,
            isActive: false,
            drag: () => {},
            isFocused: isItemFocused,
        });

        return (
            <SortableItem
                id={key}
                key={key}
                disabled={isDragDisabled}
                isFocused={isItemFocused}
            >
                {renderedItem}
            </SortableItem>
        );
    });

    const sensors = useSensors(
        useSensor(NonTouchPointerSensor, {
            activationConstraint: {
                distance: minimumActivationDistance,
            },
        }),
        useSensor(TouchSensor, {
            activationConstraint: {
                delay: touchActivationDelayMs,
                tolerance: touchScrollTolerance,
            },
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
            keyboardCodes: {
                start: [CONST.KEYBOARD_SHORTCUTS.SPACE.shortcutKey],
                cancel: [CONST.KEYBOARD_SHORTCUTS.ESCAPE.shortcutKey],
                end: [CONST.KEYBOARD_SHORTCUTS.SPACE.shortcutKey],
            },
        }),
    );

    const content = (
        <>
            <div ref={isControlled ? undefined : containerRef}>
                <DndContext
                    key={instanceId}
                    onDragStart={onDragStart}
                    onDragEnd={onDragEnd}
                    onDragCancel={onDragCancel}
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    modifiers={[restrictToParentElement, restrictToVerticalAxis]}
                >
                    <SortableContext
                        items={items}
                        strategy={verticalListSortingStrategy}
                    >
                        {sortableItems}
                    </SortableContext>
                </DndContext>
            </div>
            {ListFooterComponent}
        </>
    );

    if (disableScroll) {
        return content;
    }

    return (
        <ScrollView
            ref={ref}
            style={styles.flex1}
            contentContainerStyle={styles.flex1}
        >
            {content}
        </ScrollView>
    );
}

export default DraggableList;
