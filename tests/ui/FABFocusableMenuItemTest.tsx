import {render, renderHook, screen} from '@testing-library/react-native';

import CompactMenuContext from '@components/CompactMenuContext';
import MenuItem from '@components/MenuItem';

import useThemeStyles from '@hooks/useThemeStyles';

import FABFocusableMenuItem from '@pages/inbox/sidebar/FABPopoverContent/FABFocusableMenuItem';
import {FABMenuContext} from '@pages/inbox/sidebar/FABPopoverContent/FABMenuContext';
import type {FABMenuContextType} from '@pages/inbox/sidebar/FABPopoverContent/FABMenuContext';
import FABMenuItemIcon from '@pages/inbox/sidebar/FABPopoverContent/FABMenuItemIcon';

import colors from '@styles/theme/colors';

import CONST from '@src/CONST';

import type {View as ViewType} from 'react-native';

import React from 'react';
import {StyleSheet} from 'react-native';

const ICON_TEST_ID = 'icon';
const ROW_TEST_ID = 'menu-row';
const ROW_TITLE = 'Title';
const SECTION_LABEL = 'Quick action';
// A plain icon component, which the row draws itself without tiles and the tile draws when the design gives it no icon
// eslint-disable-next-line hosted/function-component-definition
const ROW_ICON = () => null;
const ROW_ICON_LABEL = String(ROW_ICON);

// Icons are replaced with markers that carry what they draw and in which color, so the tests can tell the tile from the plain icon.
jest.mock('@components/Icon', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- require() returns untyped modules; the typeof annotations enforce the expected shape
    const {createElement}: typeof React = require('react');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- require() returns untyped modules; the typeof annotations enforce the expected shape
    const {View}: {View: typeof ViewType} = require('react-native');
    return {
        __esModule: true,
        default: ({src, fill}: {src: unknown; fill: string}) =>
            createElement(View, {
                testID: 'icon',
                accessibilityLabel: `${String(src)}|${fill}`,
            }),
    };
});

// Each lazily loaded icon resolves to its own name, so the tests can tell which one the tile drew.
jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: () => new Proxy({}, {get: (_target, name) => String(name)}),
}));

let mockShouldUseNarrowLayout = false;
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: mockShouldUseNarrowLayout, isSmallScreenWidth: mockShouldUseNarrowLayout}));

function createContext(overrides: Partial<FABMenuContextType> = {}): FABMenuContextType {
    return {
        focusedIndex: -1,
        setFocusedIndex: jest.fn(),
        onItemPress: jest.fn(),
        isVisible: true,
        registeredItems: [],
        registerItem: jest.fn(),
        unregisterItem: jest.fn(),
        shouldShowIconTiles: false,
        ...overrides,
    };
}

function renderItem(itemId: string, context: FABMenuContextType, props: {isVisible?: boolean; label?: string} = {}) {
    // Like the create menu, the row sits in a compact menu, so the tests also cover the compact popover styles
    return render(
        <CompactMenuContext.Provider value>
            <FABMenuContext.Provider value={context}>
                <FABFocusableMenuItem
                    itemId={itemId}
                    sentryLabel={CONST.SENTRY_LABEL.FAB_MENU.START_CHAT}
                    testID={ROW_TEST_ID}
                    onPress={jest.fn()}
                    isVisible={props.isVisible}
                    label={props.label}
                >
                    <MenuItem.Leading>
                        <FABMenuItemIcon src={ROW_ICON} />
                    </MenuItem.Leading>
                    <MenuItem.Content>
                        <MenuItem.Title>{ROW_TITLE}</MenuItem.Title>
                    </MenuItem.Content>
                </FABFocusableMenuItem>
            </FABMenuContext.Provider>
        </CompactMenuContext.Provider>,
    );
}

/** The closest host view around a node, which is where a wrapper's style lands */
function getParentView(node: ReturnType<typeof screen.getByText>) {
    let parent = node.parent;
    while (parent && String(parent.type) !== 'View') {
        parent = parent.parent;
    }
    return parent;
}

describe('FABFocusableMenuItem', () => {
    beforeEach(() => {
        mockShouldUseNarrowLayout = false;
    });

    const {result} = renderHook(() => useThemeStyles());
    // The divider composes the shared line style with its spacing, so it is found by the line's height and color in its flattened style
    const hasDivider = () =>
        screen.UNSAFE_root.findAll((node) => {
            const flatStyle: unknown = typeof node.type === 'string' ? StyleSheet.flatten(node.props.style) : undefined;
            return (
                typeof flatStyle === 'object' &&
                flatStyle !== null &&
                'height' in flatStyle &&
                'backgroundColor' in flatStyle &&
                flatStyle.height === result.current.sectionDividerLine.height &&
                flatStyle.backgroundColor === result.current.sectionDividerLine.backgroundColor
            );
        }).length > 0;

    it('renders the regular row without a tile or divider when icon tiles are off', () => {
        // Given the menu does not show icon tiles
        const context = createContext({shouldShowIconTiles: false});

        // When a row that would get a tile and a divider is rendered
        renderItem(CONST.FAB_MENU_ITEM_IDS.NEW_WORKSPACE, context);

        // Then the old rendering stays: the row draws its own icon and no divider appears
        expect(String(screen.getByTestId(ICON_TEST_ID).props.accessibilityLabel).startsWith(`${ROW_ICON_LABEL}|`)).toBe(true);
        expect(hasDivider()).toBe(false);
    });

    it('draws the design icon on the tile when icon tiles are on', () => {
        // Given the menu shows icon tiles
        const context = createContext({shouldShowIconTiles: true});

        // When a row whose tile has a design icon is rendered
        renderItem(CONST.FAB_MENU_ITEM_IDS.EXPENSE, context);

        // Then only the tile icon is drawn, with the design icon in the tile's color
        expect(screen.getAllByTestId(ICON_TEST_ID)).toHaveLength(1);
        expect(screen.getByTestId(ICON_TEST_ID).props.accessibilityLabel).toBe(`ReceiptMultiple|${colors.green200}`);
    });

    it('falls back to the row icon on the tile when the design has no icon (quick action)', () => {
        // Given icon tiles are on and the quick action tile has no design icon
        const context = createContext({shouldShowIconTiles: true});

        // When the quick action row is rendered with its own icon
        renderItem(CONST.FAB_MENU_ITEM_IDS.QUICK_ACTION, context);

        // Then the tile draws the icon the row passed in
        expect(screen.getByTestId(ICON_TEST_ID).props.accessibilityLabel).toBe(`${ROW_ICON_LABEL}|${colors.green200}`);
    });

    it('keeps the plain icon for a row with an unknown id when icon tiles are on', () => {
        // Given icon tiles are on but the id has no tile
        const context = createContext({shouldShowIconTiles: true});

        // When the row is rendered
        renderItem('unknown-item', context);

        // Then the row draws its own icon and keeps the menu's default height
        expect(screen.getByTestId(ICON_TEST_ID).props.accessibilityLabel).not.toContain(colors.green200);
        expect(screen.getByTestId(ROW_TEST_ID)).not.toHaveStyle({paddingTop: 0, paddingBottom: 0});
    });

    it.each([
        [CONST.FAB_MENU_ITEM_IDS.NEW_WORKSPACE, true],
        [CONST.FAB_MENU_ITEM_IDS.QUICK_ACTION, true],
        [CONST.FAB_MENU_ITEM_IDS.EXPENSE, false],
        [CONST.FAB_MENU_ITEM_IDS.TRAVEL, false],
    ])('shows a divider above "%s": %s', (itemId, expected) => {
        // Given icon tiles are on
        const context = createContext({shouldShowIconTiles: true});

        // When the row is rendered
        renderItem(itemId, context);

        // Then only the rows that set themselves apart from the create actions get a divider
        expect(hasDivider()).toBe(expected);
    });

    it.each([
        ['wide', false, 52],
        ['narrow', true, 64],
    ])('sets the tile row to its design height on a %s layout', (_layout, shouldUseNarrowLayout, expectedMinHeight) => {
        // Given icon tiles are on and the layout is narrow (mobile) or wide (web)
        mockShouldUseNarrowLayout = shouldUseNarrowLayout;
        const context = createContext({shouldShowIconTiles: true});

        // When a tile row is rendered
        renderItem(CONST.FAB_MENU_ITEM_IDS.QUICK_ACTION, context);

        // Then the row is as tall as the design asks for that layout, 64px on mobile and 52px on web, even after the compact popover styles,
        // with its content centered in that height
        expect(screen.getByTestId(ROW_TEST_ID)).toHaveStyle({minHeight: expectedMinHeight, paddingTop: 0, paddingBottom: 0, alignItems: 'center'});
    });

    it('keeps the row height untouched when icon tiles are off', () => {
        // Given the menu does not show icon tiles on a narrow layout
        mockShouldUseNarrowLayout = true;
        const context = createContext({shouldShowIconTiles: false});

        // When a row is rendered
        renderItem(CONST.FAB_MENU_ITEM_IDS.EXPENSE, context);

        // Then the row keeps the menu's default sizing, so menus without tiles look as before
        expect(screen.getByTestId(ROW_TEST_ID)).not.toHaveStyle({minHeight: 64});
        expect(screen.getByTestId(ROW_TEST_ID)).not.toHaveStyle({paddingTop: 0, paddingBottom: 0});
    });

    it('moves the section label closer to the divider when icon tiles are on', () => {
        // Given icon tiles are on, so the quick action row gets a divider above its label
        const context = createContext({shouldShowIconTiles: true});

        // When the quick action row is rendered with its label
        renderItem(CONST.FAB_MENU_ITEM_IDS.QUICK_ACTION, context, {label: SECTION_LABEL});

        // Then the label uses the tighter spacing, so the divider and label take 45px like in the design
        const labelWrapper = getParentView(screen.getByText(SECTION_LABEL));
        expect(labelWrapper).toHaveStyle({paddingTop: 6, paddingBottom: 2});
    });

    it('keeps the old label spacing when icon tiles are off', () => {
        // Given the menu does not show icon tiles
        const context = createContext({shouldShowIconTiles: false});

        // When the quick action row is rendered with its label
        renderItem(CONST.FAB_MENU_ITEM_IDS.QUICK_ACTION, context, {label: SECTION_LABEL});

        // Then the label keeps the spacing of the old menu
        const labelWrapper = getParentView(screen.getByText(SECTION_LABEL));
        expect(labelWrapper).toHaveStyle({paddingTop: 12, paddingBottom: 8});
    });

    it('keeps the label out of the pressable row', () => {
        // Given a row with a section label
        const context = createContext();

        // When the row is rendered
        renderItem(CONST.FAB_MENU_ITEM_IDS.QUICK_ACTION, context, {label: SECTION_LABEL});

        // Then the label sits above the row, so pressing it does nothing and it doesn't pick up the row's hover background
        expect(screen.getByTestId(ROW_TEST_ID)).not.toContainElement(screen.getByText(SECTION_LABEL));
        expect(screen.getByTestId(ROW_TEST_ID)).toContainElement(screen.getByText(ROW_TITLE));
    });

    it('renders nothing when the item is not visible', () => {
        // Given icon tiles are on
        const context = createContext({shouldShowIconTiles: true});

        // When a hidden row is rendered
        renderItem(CONST.FAB_MENU_ITEM_IDS.NEW_WORKSPACE, context, {isVisible: false});

        // Then neither the row, the icon nor the divider is output
        expect(screen.queryByTestId(ROW_TEST_ID)).toBeNull();
        expect(screen.queryByTestId(ICON_TEST_ID)).toBeNull();
        expect(hasDivider()).toBe(false);
    });
});
