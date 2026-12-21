import {act, renderHook} from '@testing-library/react-native';

import useSplitNavigatorSidebarWidth from '@hooks/useSplitNavigatorSidebarWidth';

import {setPaneWidth} from '@libs/actions/PaneWidth';
import type * as SplitNavigatorSidebarWidthHelpers from '@libs/Navigation/helpers/splitNavigatorSidebarWidth';

import variables from '@styles/variables';

import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// Jest resolves the native helpers, which return plain numbers, so the web ones that build the CSS clamp are loaded by their file name.
const {getSplitNavigatorSidebarWidthStyleValue} = jest.requireActual<typeof SplitNavigatorSidebarWidthHelpers>('@libs/Navigation/helpers/splitNavigatorSidebarWidth/index.web.ts');
jest.mock('@libs/Navigation/helpers/sidePanelWidth', () => jest.requireActual<Record<string, unknown>>('@libs/Navigation/helpers/sidePanelWidth/index.web.ts'));

const NAVIGATION_BAR_WIDTH = variables.navigationTabBarSize;
const SIDE_PANEL_WIDTH = variables.sidePanelDefaultWidth;

let mockWindowWidth = 1920;
let mockIsSidePanelDocked = false;
jest.mock('@hooks/useWindowDimensions', () => () => ({windowWidth: mockWindowWidth}));
jest.mock('@hooks/useResponsiveLayout', () => () => ({isExtraLargeScreenWidth: mockIsSidePanelDocked}));
jest.mock('@hooks/useSidePanelState', () => () => ({shouldHideSidePanel: !mockIsSidePanelDocked, sidePanelWidth: 400}));
jest.mock('@components/Navigation/FlatNavigationBar/useNavigationBarWidth', () => () => 72);

/**
 * Evaluates the CSS clamp the way a browser would at rest: no drag in progress, so every `var()` takes its fallback,
 * except the side panel's dock progress, which is 1 while the panel is docked.
 */
function evaluateCSSWidth(expression: string, windowWidth: number, isSidePanelDocked: boolean): number {
    const source = expression
        .replaceAll('var(--side-panel-dock-progress, 0)', String(Number(isSidePanelDocked)))
        .replaceAll(/var\(--[\w-]+, (-?[\d.]+)px\)/g, '$1')
        .replaceAll('100vw', String(windowWidth))
        .replaceAll('px', '');
    let position = 0;

    const skipSpaces = () => {
        while (source[position] === ' ') {
            position++;
        }
    };

    // Methods on one object, so the mutually recursive readers can call each other without forward references.
    const parser = {
        readSum(): number {
            let value = parser.readProduct();
            skipSpaces();
            while (source[position] === '+' || source[position] === '-') {
                const operator = source[position++];
                const operand = parser.readProduct();
                value = operator === '+' ? value + operand : value - operand;
                skipSpaces();
            }
            return value;
        },

        readProduct(): number {
            let value = parser.readOperand();
            skipSpaces();
            while (source[position] === '*') {
                position++;
                value *= parser.readOperand();
                skipSpaces();
            }
            return value;
        },

        readOperand(): number {
            skipSpaces();
            const name = /^(max|min|calc)\(/.exec(source.slice(position))?.[1];
            if (name) {
                position += name.length + 1;
                const args = [parser.readSum()];
                while (source[position] === ',') {
                    position++;
                    args.push(parser.readSum());
                }
                position++;
                if (name === 'max') {
                    return Math.max(...args);
                }
                return name === 'min' ? Math.min(...args) : (args.at(0) ?? NaN);
            }
            const number = /^-?[\d.]+/.exec(source.slice(position))?.[0];
            if (!number) {
                throw new Error(`Unexpected CSS at ${position}: ${source}`);
            }
            position += number.length;
            return Number(number);
        },
    };

    return parser.readSum();
}

describe('useSplitNavigatorSidebarWidth', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockWindowWidth = 1920;
        mockIsSidePanelDocked = false;
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('starts each LHN at its own default before anything is saved', async () => {
        // Given a user who never dragged any LHN
        // When the Inbox and the Settings LHN widths are read
        const {result: inbox} = renderHook(() => useSplitNavigatorSidebarWidth(SCREENS.INBOX));
        const {result: settings} = renderHook(() => useSplitNavigatorSidebarWidth(SCREENS.SETTINGS.ROOT));
        await waitForBatchedUpdates();

        // Then each is at the width it has without the handle, so the feature changes nothing until someone drags
        expect(inbox.current.width).toBe(variables.inboxSideBarWidth);
        expect(settings.current.width).toBe(variables.sideBarWithLHBWidth);
    });

    it('keeps the Inbox width apart from the menus width', async () => {
        // Given a width saved for the menus' LHN
        const {result: inbox} = renderHook(() => useSplitNavigatorSidebarWidth(SCREENS.INBOX));
        const {result: workspaces} = renderHook(() => useSplitNavigatorSidebarWidth(SCREENS.WORKSPACES_LIST));

        // When it is saved
        await act(async () => {
            setPaneWidth(ONYXKEYS.MENU_LHN_WIDTH, variables.sideBarWithLHBMaxWidth);
            await waitForBatchedUpdates();
        });

        // Then only the menus move, because the Inbox holds different content and keeps its own width
        expect(workspaces.current.width).toBe(variables.sideBarWithLHBMaxWidth);
        expect(inbox.current.width).toBe(variables.inboxSideBarWidth);
    });

    it('gives way to a docked side panel and returns once it closes', async () => {
        // Given an Inbox LHN dragged to its widest in a window where a docked side panel leaves less room than that
        mockWindowWidth = NAVIGATION_BAR_WIDTH + variables.centralPaneMinWidth + SIDE_PANEL_WIDTH + variables.inboxSideBarWidth + 40;
        const {result, rerender} = renderHook(() => useSplitNavigatorSidebarWidth(SCREENS.INBOX));
        await act(async () => {
            setPaneWidth(ONYXKEYS.INBOX_LHN_WIDTH, variables.inboxSideBarMaxWidth);
            await waitForBatchedUpdates();
        });
        expect(result.current.width).toBe(variables.inboxSideBarMaxWidth);

        // When the side panel docks
        mockIsSidePanelDocked = true;
        rerender({});

        // Then the LHN shrinks so the central pane keeps its minimum width
        expect(result.current.width).toBe(variables.inboxSideBarWidth + 40);

        // When the side panel closes
        mockIsSidePanelDocked = false;
        rerender({});

        // Then the LHN returns to the width the user dragged to, because the clamp never overwrote what was saved
        expect(result.current.width).toBe(variables.inboxSideBarMaxWidth);
    });

    it.each([
        // [window width, saved width, side panel docked]
        // Too little room for the default, so an LHN nobody dragged must hold its default rather than shrink
        [820, undefined, false],
        [820, 300, false],
        [820, 500, false],
        [1200, undefined, true],
        [900, undefined, false],
        [900, 300, false],
        [900, 500, false],
        [1100, 500, false],
        [1440, 500, true],
        [1440, 290, true],
        [1600, 520, true],
        [1920, 520, false],
        [2560, 400, true],
    ])('paints the same Inbox width in CSS as the bounds commit in a %ipx window with %p saved (side panel docked: %p)', async (windowWidth, savedWidth, isSidePanelDocked) => {
        // Given an Inbox LHN in a given window, with or without a saved width and a docked side panel
        mockWindowWidth = windowWidth;
        mockIsSidePanelDocked = isSidePanelDocked;
        const {result} = renderHook(() => useSplitNavigatorSidebarWidth(SCREENS.INBOX));
        await act(async () => {
            if (savedWidth !== undefined) {
                setPaneWidth(ONYXKEYS.INBOX_LHN_WIDTH, savedWidth);
            }
            await waitForBatchedUpdates();
        });

        // When the width the browser paints from the CSS clamp is worked out
        const cssWidth = evaluateCSSWidth(String(getSplitNavigatorSidebarWidthStyleValue(result.current.styleParams)), windowWidth, isSidePanelDocked);

        // Then it matches the width the JS bounds commit, so the handle, the card and the central pane offset never disagree once a drag ends
        expect(cssWidth).toBe(result.current.width);
    });
});
