import {FOCUS_GUARD_DATA_KEY} from '@pages/inbox/report/ContextMenu/MiniReportActionContextMenu/FocusGuard.web';
import getFocusTargetFromGuard, {getFocusTargetFromGuardKeyPress} from '@pages/inbox/report/ContextMenu/MiniReportActionContextMenu/getFocusTargetFromGuard.web';

/** jsdom lays nothing out, so every element counts as shown */
function createShown<K extends keyof HTMLElementTagNameMap>(tagName: K, parent: HTMLElement): HTMLElementTagNameMap[K] {
    const element = document.createElement(tagName);
    Object.defineProperty(element, 'getClientRects', {value: () => ({length: 1})});
    parent.append(element);
    return element;
}

function createGuard(parent: HTMLElement): HTMLDivElement {
    const guard = createShown('div', parent);
    guard.tabIndex = 0;
    guard.setAttribute(`data-${FOCUS_GUARD_DATA_KEY}`, 'true');
    return guard;
}

/**
 * The DOM of a chat list on web: the hovered row with its guard and a link, the newest row with its sender button, then the
 * host with the menu between its two guards, then the composer.
 */
function createChat() {
    document.body.innerHTML = '';
    const hoveredRow = createShown('button', document.body);
    const rowGuard = createGuard(hoveredRow);
    const hoveredRowLink = createShown('a', hoveredRow);
    hoveredRowLink.href = '#';
    const newestRow = createShown('button', document.body);
    const newestRowSender = createShown('button', newestRow);
    const hostElement = createShown('div', document.body);
    const menuStartGuard = createGuard(hostElement);
    const menuElement = createShown('div', hostElement);
    const firstMenuButton = createShown('button', menuElement);
    const lastMenuButton = createShown('button', menuElement);
    const menuEndGuard = createGuard(hostElement);
    const composer = createShown('textarea', document.body);
    return {hoveredRow, rowGuard, hoveredRowLink, newestRow, newestRowSender, hostElement, menuStartGuard, menuElement, firstMenuButton, lastMenuButton, menuEndGuard, composer};
}

describe('getFocusTargetFromGuard', () => {
    it('moves focus from the row into the menu at the end it was entered from', () => {
        // Given a hovered row whose menu renders in the host, after every row in the DOM
        const chat = createChat();
        const elements = {rowGuard: chat.rowGuard, menuElement: chat.menuElement, hostElement: chat.hostElement};

        // When Tab moves on from the row, and when Shift+Tab moves back from the row's own content
        const fromRow = getFocusTargetFromGuard({guard: 'row', from: chat.hoveredRow, ...elements});
        const fromRowContent = getFocusTargetFromGuard({guard: 'row', from: chat.hoveredRowLink, ...elements});

        // Then the menu's buttons come right after the row, as they do when the menu renders inside the row
        expect(fromRow).toBe(chat.firstMenuButton);
        expect(fromRowContent).toBe(chat.lastMenuButton);
    });

    it('moves focus that leaves the menu back to the row', () => {
        // Given focus on the menu's first or last button
        const chat = createChat();
        const elements = {rowGuard: chat.rowGuard, menuElement: chat.menuElement, hostElement: chat.hostElement};

        // When Shift+Tab leaves the first button, and when Tab leaves the last one
        const beforeMenu = getFocusTargetFromGuard({guard: 'menuStart', from: chat.firstMenuButton, ...elements});
        const afterMenu = getFocusTargetFromGuard({guard: 'menuEnd', from: chat.lastMenuButton, ...elements});

        // Then focus continues from the row's place, not from the host's place after the last row
        expect(beforeMenu).toBe(chat.hoveredRow);
        expect(afterMenu).toBe(chat.hoveredRowLink);
    });

    it('moves Tab from the last row past the host to the composer', () => {
        // Given focus on the last control of the newest row, which comes right before the host in the DOM
        const chat = createChat();

        // When Tab lands on the guard at the start of the menu
        const target = getFocusTargetFromGuard({guard: 'menuStart', from: chat.newestRowSender, rowGuard: chat.rowGuard, menuElement: chat.menuElement, hostElement: chat.hostElement});

        // Then focus skips the host and reaches the composer, instead of going back to the hovered row and looping through the menu
        expect(target).toBe(chat.composer);
    });

    it('moves Shift+Tab from the composer past the host to the last row', () => {
        // Given focus on the composer, which comes right after the host in the DOM
        const chat = createChat();

        // When Shift+Tab lands on the guard at the end of the menu
        const target = getFocusTargetFromGuard({guard: 'menuEnd', from: chat.composer, rowGuard: chat.rowGuard, menuElement: chat.menuElement, hostElement: chat.hostElement});

        // Then focus reaches the newest row's last control, as it does without a menu, instead of jumping to the hovered row's content
        expect(target).toBe(chat.newestRowSender);
    });

    it('keeps focus on the host when nothing focusable follows it', () => {
        // Given a chat without a composer, such as an archived room, so nothing focusable comes after the host
        const chat = createChat();
        chat.composer.remove();
        const elements = {rowGuard: chat.rowGuard, menuElement: chat.menuElement, hostElement: chat.hostElement};

        // When Tab from the newest row lands on the guard at the start of the menu, and focus then reaches the guard at its end
        const parked = getFocusTargetFromGuard({guard: 'menuStart', from: chat.newestRowSender, ...elements});
        const afterParking = getFocusTargetFromGuard({guard: 'menuEnd', from: chat.menuStartGuard, ...elements});

        // Then focus waits on the last guard, so the next Tab leaves the page instead of looping back through the hovered row and its menu
        expect(parked).toBe(chat.menuEndGuard);
        expect(afterParking).toBeUndefined();
    });

    it('moves Shift+Tab from the guard focus waits on back to the last row', () => {
        // Given an archived room, where focus waits on the guard at the end of the menu because nothing focusable follows the host
        const chat = createChat();
        chat.composer.remove();

        // When Shift+Tab is pressed there, and when Tab is
        const backward = getFocusTargetFromGuardKeyPress({guard: 'menuEnd', isBackward: true, hostElement: chat.hostElement});
        const forward = getFocusTargetFromGuardKeyPress({guard: 'menuEnd', isBackward: false, hostElement: chat.hostElement});

        // Then Shift+Tab returns to the newest row's last control instead of entering the hovered row's menu from its end, and Tab leaves the page natively
        expect(backward).toBe(chat.newestRowSender);
        expect(forward).toBeUndefined();
    });

    it('moves Tab from the guard focus waits on at the start of the menu past the host', () => {
        // Given focus waiting on the guard at the start of the menu, where Shift+Tab from after the host leaves it when nothing focusable comes before the host
        const chat = createChat();

        // When Tab is pressed there, and when Shift+Tab is
        const forward = getFocusTargetFromGuardKeyPress({guard: 'menuStart', isBackward: false, hostElement: chat.hostElement});
        const backward = getFocusTargetFromGuardKeyPress({guard: 'menuStart', isBackward: true, hostElement: chat.hostElement});

        // Then Tab goes on past the host instead of entering the menu, and Shift+Tab moves on natively
        expect(forward).toBe(chat.composer);
        expect(backward).toBeUndefined();
    });
});
