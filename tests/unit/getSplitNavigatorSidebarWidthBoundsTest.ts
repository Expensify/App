import {getSplitNavigatorSidebarWidthLimits} from '@libs/Navigation/AppNavigator/getSplitNavigatorSidebarWidth';
import getSidePanelWidthBounds from '@libs/Navigation/helpers/sidePanelWidth/getSidePanelWidthBounds';
import getSplitNavigatorSidebarWidthBounds from '@libs/Navigation/helpers/splitNavigatorSidebarWidth/getSplitNavigatorSidebarWidthBounds';

import variables from '@styles/variables';

import SCREENS from '@src/SCREENS';

// jest-expo resolves bare specifiers to index.native.ts, where the wide RHP has no width, so the web module is loaded explicitly.
jest.mock('@libs/Navigation/helpers/calculateReceiptPaneRHPWidth', () => jest.requireActual<Record<string, unknown>>('@libs/Navigation/helpers/calculateReceiptPaneRHPWidth/index.ts'));

const inboxLimits = getSplitNavigatorSidebarWidthLimits(SCREENS.INBOX);
const menuLimits = getSplitNavigatorSidebarWidthLimits(SCREENS.SETTINGS.ROOT);

describe('getSplitNavigatorSidebarWidthBounds', () => {
    it.each([
        ['Inbox', inboxLimits, variables.inboxSideBarWidth],
        ['menu', menuLimits, variables.sideBarWithLHBWidth],
    ])('lets the %s LHN be dragged narrower and wider than its default', (_name, limits, defaultWidth) => {
        // Given a wide window with room for the LHN's whole range
        const layout = {windowWidth: 1920, navigationBarWidth: variables.navigationTabBarSize, defaultWidth, limits, dockedSidePanelWidth: 0};

        // When its bounds are read
        const {min, max} = getSplitNavigatorSidebarWidthBounds(layout);

        // Then the default sits inside the range, so a user can give the central pane room back or widen the LHN
        expect(min).toBeLessThan(defaultWidth);
        expect(max).toBeGreaterThan(defaultWidth);
    });

    it.each([1920, 2560])('caps the LHN at its own maximum in a %ipx window', (windowWidth) => {
        // Given a window wide enough that the central pane would allow a much wider LHN
        const layout = {windowWidth, navigationBarWidth: variables.navigationTabBarSize, defaultWidth: variables.inboxSideBarWidth, limits: inboxLimits, dockedSidePanelWidth: 0};

        // When the LHN's bounds are read
        const {max} = getSplitNavigatorSidebarWidthBounds(layout);

        // Then the LHN stops at its cap, so the list never stretches across the page
        expect(max).toBe(inboxLimits.max);
    });

    it('keeps the central pane at its minimum width when the window is too narrow for the cap', () => {
        // Given a window where the central pane's minimum leaves less room than the LHN's cap
        const windowWidth = variables.navigationTabBarSize + variables.centralPaneMinWidth + inboxLimits.max - 50;
        expect(windowWidth - variables.navigationTabBarSize - variables.centralPaneMinWidth).toBeGreaterThan(variables.inboxSideBarWidth);

        // When the LHN's bounds are read
        const {max} = getSplitNavigatorSidebarWidthBounds({windowWidth, navigationBarWidth: variables.navigationTabBarSize, defaultWidth: variables.inboxSideBarWidth, limits: inboxLimits, dockedSidePanelWidth: 0});

        // Then the widest LHN leaves the central pane exactly its minimum width, so the chat never gets squeezed
        expect(windowWidth - variables.navigationTabBarSize - max).toBe(variables.centralPaneMinWidth);
    });

    it.each([1440, 1920, 2560])('gives way to the widest docked side panel in a %ipx window', (windowWidth) => {
        // Given a side panel docked at the widest width its own bounds allow
        const navigationBarWidth = variables.navigationTabBarSize;
        const {max: dockedSidePanelWidth} = getSidePanelWidthBounds(windowWidth, {navigationBarWidth, isWideRHPDisplayed: false});

        // When the Inbox LHN's bounds are read beside it
        const {min, max} = getSplitNavigatorSidebarWidthBounds({windowWidth, navigationBarWidth, defaultWidth: variables.inboxSideBarWidth, limits: inboxLimits, dockedSidePanelWidth});

        // Then the range stays valid, and at its widest the central pane keeps its minimum width
        expect(max).toBeGreaterThanOrEqual(min);
        expect(windowWidth - navigationBarWidth - max - dockedSidePanelWidth).toBeGreaterThanOrEqual(variables.centralPaneMinWidth);
    });

    it('keeps the default width when the central pane leaves less room than that', () => {
        // Given a window where the central pane's minimum leaves less room than the Inbox LHN's default
        const windowWidth = variables.navigationTabBarSize + variables.centralPaneMinWidth + variables.inboxSideBarWidth - 50;

        // When the LHN's bounds are read
        const {min, max} = getSplitNavigatorSidebarWidthBounds({
            windowWidth,
            navigationBarWidth: variables.navigationTabBarSize,
            defaultWidth: variables.inboxSideBarWidth,
            limits: inboxLimits,
            dockedSidePanelWidth: 0,
        });

        // Then an LHN nobody dragged stays at its default as it does without the handle, and only a drag can take it narrower
        expect(max).toBe(variables.inboxSideBarWidth);
        expect(min).toBe(inboxLimits.min);
    });
});
