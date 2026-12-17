import {render, screen} from '@testing-library/react-native';

import NativeMoreTabTooltip from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/NativeMoreTabTooltip';
import type {NativeTabLayoutProps} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/NativeTabLayout';

import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {StyleSheet} from 'react-native';

import createMock from '../utils/createMock';

const ANCHOR_TEST_ID = 'NativeMoreTabTooltipAnchor';
const BAR_ROUTE_NAMES = [SCREENS.HOME, NAVIGATORS.REPORTS_SPLIT_NAVIGATOR, SCREENS.NATIVE_TAB_ITEM.EXPENSES, SCREENS.NATIVE_TAB_ITEM.REPORTS, SCREENS.NATIVE_TAB_ITEM.MORE];
const HIDDEN_ROUTE_NAMES = [NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, SCREENS.INSIGHTS];

const mockDismissMoreTabTooltip = jest.fn();
let mockIsMoreTabVisible: boolean | undefined;
let mockIsInLandscapeMode = false;
let mockHasVerticalBar = false;

jest.mock('@hooks/useMoreTabTooltip', () => (isMoreTabVisible: boolean) => {
    mockIsMoreTabVisible = isMoreTabVisible;
    return {educationalTooltipProps: {shouldRender: isMoreTabVisible}, shouldShowMoreTabTooltip: isMoreTabVisible, dismissMoreTabTooltip: mockDismissMoreTabTooltip};
});
jest.mock(
    '@components/Tooltip/EducationalTooltip',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@hooks/useHasVerticalBar', () => () => mockHasVerticalBar);
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: true, isInLandscapeMode: mockIsInLandscapeMode}));

type TabPressListener = () => void;
type Descriptor = NativeTabLayoutProps['descriptors'][string];

function isStyleProp(value: unknown): value is StyleProp<ViewStyle> {
    return value === undefined || value === null || typeof value === 'object';
}

function getFlex(style: unknown) {
    return isStyleProp(style) ? StyleSheet.flatten(style)?.flex : undefined;
}

/** The part of the layout props the tooltip reads: the routes, whether each has a bar item, and the More tab's press event. */
function buildLayoutProps(isTabBarShown = true) {
    const morePressListeners = new Set<TabPressListener>();
    const routes = [...BAR_ROUTE_NAMES, ...HIDDEN_ROUTE_NAMES].map((name) => ({key: `${name}-key`, name}));
    const props: Pick<NativeTabLayoutProps, 'state' | 'descriptors'> = {
        state: createMock<NativeTabLayoutProps['state']>({key: 'tab-state-key', routes, index: 0}),
        descriptors: Object.fromEntries(
            routes.map((route) => [
                route.key,
                createMock<Descriptor>({
                    options: {
                        tabBarItemHidden: HIDDEN_ROUTE_NAMES.some((name) => name === route.name),
                        tabBarStyle: {display: isTabBarShown ? 'flex' : 'none'},
                    },
                    navigation: createMock<Descriptor['navigation']>({
                        addListener: jest.fn((_eventName: string, listener: TabPressListener) => {
                            if (route.name !== SCREENS.NATIVE_TAB_ITEM.MORE) {
                                return () => {};
                            }
                            morePressListeners.add(listener);
                            return () => morePressListeners.delete(listener);
                        }),
                    }),
                }),
            ]),
        ),
    };
    const pressMore = () => {
        for (const listener of morePressListeners) {
            listener();
        }
    };
    return {props, pressMore};
}

describe('NativeMoreTabTooltip', () => {
    beforeEach(() => {
        mockDismissMoreTabTooltip.mockClear();
        mockIsMoreTabVisible = undefined;
        mockIsInLandscapeMode = false;
        mockHasVerticalBar = false;
    });

    it('anchors the tooltip over the More item, the last of the five items of the bar', () => {
        // Given the flat nav bar in portrait, with Search and Insights hidden from it
        const {props} = buildLayoutProps();

        // When the tooltip's anchor is laid over the bar
        render(
            <NativeMoreTabTooltip
                state={props.state}
                descriptors={props.descriptors}
            />,
        );

        // Then the anchor takes one item's width after the room of the four items before More, and nothing comes after it
        const items = screen.root.findAll((node) => typeof node.type === 'string' && node !== screen.root);
        expect(mockIsMoreTabVisible).toBe(true);
        expect(items.at(1)).toBe(screen.getByTestId(ANCHOR_TEST_ID));
        expect(items.map((item) => getFlex(item.props.style))).toEqual([4, 1, 0]);
    });

    it.each([
        ['the bar is hidden', {isTabBarShown: false}],
        ['the phone is in landscape', {isInLandscapeMode: true}],
        ['the bar is a column', {hasVerticalBar: true}],
    ])(
        'has no anchor while %s',
        (_case, {isTabBarShown = true, isInLandscapeMode = false, hasVerticalBar = false}: {isTabBarShown?: boolean; isInLandscapeMode?: boolean; hasVerticalBar?: boolean}) => {
            // Given a bar that does not show More in the place the anchor is computed for
            mockIsInLandscapeMode = isInLandscapeMode;
            mockHasVerticalBar = hasVerticalBar;
            const {props} = buildLayoutProps(isTabBarShown);

            // When the tooltip renders
            render(
                <NativeMoreTabTooltip
                    state={props.state}
                    descriptors={props.descriptors}
                />,
            );

            // Then the tooltip is told its anchor is not visible and nothing is laid over the bar
            expect(mockIsMoreTabVisible).toBe(false);
            expect(screen.queryByTestId(ANCHOR_TEST_ID)).toBeNull();
        },
    );

    it('dismisses the tooltip when the user presses More', () => {
        // Given the tooltip over the More item
        const {props, pressMore} = buildLayoutProps();
        render(
            <NativeMoreTabTooltip
                state={props.state}
                descriptors={props.descriptors}
            />,
        );

        // When the user presses More, which opens the menu the tooltip tells about
        pressMore();

        // Then the tooltip is dismissed for good
        expect(mockDismissMoreTabTooltip).toHaveBeenCalledTimes(1);
    });
});
