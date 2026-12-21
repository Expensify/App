import {cancelDndKeyboardDrag} from '@libs/cancelDndKeyboardDrag';

import CONST from '@src/CONST';

import {useSortable} from '@dnd-kit/sortable';
import {CSS} from '@dnd-kit/utilities';
import React, {useEffect, useLayoutEffect} from 'react';

import type {SortableItemProps} from './types';

const PRESSABLE_SELECTOR = '[data-tag="pressable"]';
const FOCUSABLE_ELEMENTS_SELECTOR = 'button, [tabindex]:not([tabindex="-1"])';

function SortableItem({id, children, disabled = false, isFocused = false}: SortableItemProps) {
    const {attributes, listeners, setNodeRef, transform, transition, isDragging, node} = useSortable({id, disabled});

    useEffect(() => {
        if (!isFocused || !node.current) {
            return;
        }
        if (!node.current.contains(document.activeElement)) {
            node.current.focus();
        }
        node.current.scrollIntoView({block: 'nearest'});
    }, [isFocused, node]);

    // Every row's transform makes it its own stacking context, so rows paint in DOM order and a later sibling
    // covers an earlier one. Lift the dragged row above the rest, otherwise dragging downward tucks it under
    // the row it overlaps.
    const style: React.CSSProperties = {
        // Rows fill the list, so they must let the browser pan or a touch list can't scroll. Touch drags start with a
        // long-press instead, and the touch sensor blocks the scroll once a drag starts.
        touchAction: 'manipulation',
        transform: CSS.Transform.toString(transform),
        transition,
        outline: 'none',
        position: isDragging ? 'relative' : undefined,
        zIndex: isDragging ? 1 : undefined,
    };

    // The sortable wrapper is the single Tab stop (tabIndex: 0 via dnd-kit attributes).
    // Inner pressables must be non-focusable to avoid a double Tab stop per item.
    useLayoutEffect(() => {
        if (!node.current) {
            return;
        }
        for (const el of Array.from(node.current.querySelectorAll<HTMLElement>(PRESSABLE_SELECTOR))) {
            el.setAttribute('tabindex', '-1');
        }
    }, [children, node]);

    const handleKeyDown = (e: React.KeyboardEvent) => {
        // Cancel drag on Tab but let default Tab behavior move focus naturally.
        // This must happen in capture phase (before blur) so the drag ends
        // before the browser moves focus, avoiding a render that eats the Tab.
        if (isDragging && e.key === CONST.KEYBOARD_SHORTCUTS.TAB.shortcutKey) {
            cancelDndKeyboardDrag();
            return;
        }

        if (e.key !== CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey) {
            return;
        }

        // Block Enter during active drag
        if (isDragging) {
            e.preventDefault();
            e.stopPropagation();
            return;
        }

        // Forward Enter to the inner pressable for navigation
        const innerPressable = node.current?.querySelector<HTMLElement>(PRESSABLE_SELECTOR);
        if (innerPressable) {
            innerPressable.click();
            e.preventDefault();
            e.stopPropagation();
        }
    };

    // Screen readers (e.g. JAWS in Virtual PC Cursor mode) activate elements via the
    // accessibility API rather than dispatching a keydown event. This produces a click
    // on the focused wrapper div instead of the inner pressable. Forward that click to
    // the inner pressable so Enter works correctly with assistive technology.
    const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
        if (isDragging || e.target !== node.current) {
            return;
        }
        const innerPressable = node.current?.querySelector<HTMLElement>(PRESSABLE_SELECTOR);
        if (innerPressable) {
            innerPressable.click();
        }
    };

    return (
        <div
            ref={setNodeRef}
            style={style}
            // Use capture phase to intercept Enter before inner MenuItem handles it
            onKeyDownCapture={handleKeyDown}
            onClick={handleClick}
            // Cancel keyboard drag when focus leaves the sortable wrapper.
            // dnd-kit attaches its KeyboardSensor listener on `document`, so arrow
            // keys keep reordering even after focus moves (e.g. Tab to the map).
            onBlur={(e) => {
                if (!isDragging || (e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))) {
                    return;
                }
                cancelDndKeyboardDrag();
            }}
            // Maintain single tab stop per item (WCAG 1.3.2): when focus lands on a
            // nested interactive element via Tab, pull it back to the sortable wrapper
            // and remove the child from tab order so the next Tab advances correctly.
            onFocus={(e) => {
                for (const element of Array.from(e.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE_ELEMENTS_SELECTOR))) {
                    element.setAttribute('tabindex', '-1');
                }
                if (e.target === e.currentTarget) {
                    return;
                }
                e.currentTarget.focus();
            }}
            {...attributes}
            {...(disabled ? {} : listeners)}
            role="button"
            tabIndex={0}
        >
            {children}
        </div>
    );
}

export default SortableItem;
