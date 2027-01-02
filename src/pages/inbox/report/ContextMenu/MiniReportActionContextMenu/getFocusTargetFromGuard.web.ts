/**
 * Picks where focus goes when one of the hover menu's focus guards receives it. The menu renders in the chat list's host, after
 * every row in the DOM, so the guards move its buttons to their row's place in the Tab order.
 */
import FOCUSABLE_SELECTOR from '@libs/focusableSelector';

import {FOCUS_GUARD_DATA_KEY} from './FocusGuard.web';

/** The guard in the row, or one of the two guards around the menu in the host */
type FocusGuardPosition = 'row' | 'menuStart' | 'menuEnd';

type Direction = 'previous' | 'next';

type GetFocusTargetFromGuardParams = {
    /** The guard that received focus */
    guard: FocusGuardPosition;

    /** The element that had focus before the guard */
    from: Element | null;

    /** The guard in the row, which marks the row's place in the Tab order */
    rowGuard: Element;

    /** The menu's element in the host */
    menuElement: Element;

    /** The element that holds the host */
    hostElement: Element;
};

type GetFocusTargetFromGuardKeyPressParams = {
    /** The guard around the menu that has focus */
    guard: Exclude<FocusGuardPosition, 'row'>;

    /** Whether the key press is Shift+Tab */
    isBackward: boolean;

    /** The element that holds the host */
    hostElement: Element;
};

const FOCUS_GUARD_SELECTOR = `[data-${FOCUS_GUARD_DATA_KEY}]`;

function getFocusTargetFromGuard({guard, from, rowGuard, menuElement, hostElement}: GetFocusTargetFromGuardParams): HTMLElement | undefined {
    // A guard that another guard moved focus to keeps it, so focus waiting there doesn't bounce on
    if (from?.closest(FOCUS_GUARD_SELECTOR)) {
        return undefined;
    }
    if (guard === 'row') {
        const buttons = getFocusableElements(menuElement, null);
        // The host comes after every row in the DOM, so focus that leaves the menu itself would otherwise look like it came from after the row
        const isComingBack = !!from && hasDocumentPosition(rowGuard, from, Node.DOCUMENT_POSITION_FOLLOWING) && !hostElement.contains(from);
        return isComingBack ? buttons.at(-1) : buttons.at(0);
    }
    if (from && menuElement.contains(from)) {
        return findFocusableNextTo(rowGuard, guard === 'menuStart' ? 'previous' : 'next', hostElement);
    }
    // Focus from outside the menu reached these guards only because the host sits after the last row in the DOM, so it passes over the host
    const direction = guard === 'menuStart' ? 'next' : 'previous';
    const hostGuards = [...hostElement.querySelectorAll<HTMLElement>(FOCUS_GUARD_SELECTOR)];
    // With nothing focusable past the host, focus waits on the host's outermost guard, so the next key press leaves the page as it would without the menu
    return findFocusableNextTo(hostElement, direction, hostElement) ?? (direction === 'next' ? hostGuards.at(-1) : hostGuards.at(0));
}

/**
 * Picks where Tab or Shift+Tab goes from a guard around the menu that focus waits on. Focus waits there only when nothing focusable
 * lies past the host on one side, so the key press that would enter the menu passes over the host instead. The other one leaves natively.
 */
function getFocusTargetFromGuardKeyPress({guard, isBackward, hostElement}: GetFocusTargetFromGuardKeyPressParams): HTMLElement | undefined {
    const isIntoMenu = guard === 'menuEnd' ? isBackward : !isBackward;
    return isIntoMenu ? findFocusableNextTo(hostElement, isBackward ? 'previous' : 'next', hostElement) : undefined;
}

/** Finds the closest element before or after `reference` in the Tab order, outside `excludedRoot` */
function findFocusableNextTo(reference: Element, direction: Direction, excludedRoot: Element): HTMLElement | undefined {
    const position = direction === 'previous' ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
    const candidates = getFocusableElements(document, excludedRoot).filter((element) => hasDocumentPosition(reference, element, position));
    return direction === 'previous' ? candidates.at(-1) : candidates.at(0);
}

function getFocusableElements(root: ParentNode, excludedRoot: Element | null): HTMLElement[] {
    return [...root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].filter(
        (element) =>
            element.tabIndex >= 0 && !element.matches(':disabled') && element.getClientRects().length > 0 && !element.closest(FOCUS_GUARD_SELECTOR) && !excludedRoot?.contains(element),
    );
}

function hasDocumentPosition(reference: Element, other: Element, position: number): boolean {
    // eslint-disable-next-line no-bitwise -- bit-test required to read DOM bit-field flags
    return !!(reference.compareDocumentPosition(other) & position);
}

export default getFocusTargetFromGuard;
export {getFocusTargetFromGuardKeyPress};
export type {FocusGuardPosition};
