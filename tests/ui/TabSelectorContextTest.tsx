import {act, render} from '@testing-library/react-native';

import {NO_REACH} from '@components/HorizontalSafeArea/useHorizontalSafeAreaReach';
import scrollToTab from '@components/TabSelector/scrollToTab';
import TabSelectorContextProvider, {useTabSelectorActions, useTabSelectorState} from '@components/TabSelector/TabSelectorContext';
import type {TabSelectorActionsContextType} from '@components/TabSelector/types.context';

import variables from '@styles/variables';

import type {ComponentRef} from 'react';
// eslint-disable-next-line no-restricted-imports -- the row scrolls through the ScrollView of react-native, which is the type its ref holds
import type {LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, ScrollView} from 'react-native';

import React, {useEffect} from 'react';

import createMock from '../utils/createMock';

// The real function runs behind the mock, so a test can check either what the row was asked to show or where it scrolled
jest.mock('@components/TabSelector/scrollToTab', () => {
    const actual = jest.requireActual<{default: typeof scrollToTab}>('@components/TabSelector/scrollToTab');
    return jest.fn(actual.default);
});

const CONTAINER_WIDTH = 300;
const TAB_WIDTH = 100;
const TAB_KEYS = ['expenses', 'reports', 'approve', 'pay', 'export', 'saved'];
const LAST_TAB_KEY = 'saved';
const FIRST_TAB_KEY = 'expenses';
const SECOND_TAB_KEY = 'reports';
const FOURTH_TAB_KEY = 'pay';
const CONTENT_WIDTH = TAB_KEYS.length * TAB_WIDTH;
const ROW_END_X = CONTENT_WIDTH - CONTAINER_WIDTH;
const ROW_SCROLL_MARGIN = variables.tabSelectorScrollMarginInline;

const actionsRef: {current: TabSelectorActionsContextType | undefined} = {current: undefined};

const scrollRowTo = jest.fn<void, Parameters<ComponentRef<typeof ScrollView>['scrollTo']>>();
const rowScrollView = createMock<ComponentRef<typeof ScrollView>>({scrollTo: scrollRowTo});
const containerRefHolder: {current: ReturnType<typeof useTabSelectorState>['containerRef'] | undefined} = {current: undefined};

/**
 * Hands the test the actions the tabs of a row call, so it can lay the row out and press a tab without rendering the row,
 * and stands in for the ScrollView of the row, so the test sees every scroll the row is sent on.
 */
function ActionsProbe() {
    const actions = useTabSelectorActions();
    const {containerRef} = useTabSelectorState();
    useEffect(() => {
        actionsRef.current = actions;
        containerRefHolder.current = containerRef;
        containerRef.current = rowScrollView;
    });
    return null;
}

function buildScrollEvent(x: number) {
    return createMock<NativeSyntheticEvent<NativeScrollEvent>>({
        nativeEvent: {contentOffset: {x, y: 0}, contentSize: {width: CONTENT_WIDTH, height: 40}, layoutMeasurement: {width: CONTAINER_WIDTH, height: 40}},
    });
}

/** Reports the row at the given offsets one after another, as the scroll events of a moving row do. */
function reportRowAt(...offsets: number[]) {
    act(() => {
        for (const x of offsets) {
            actionsRef.current?.onContainerScroll(buildScrollEvent(x));
        }
    });
}

function buildLayoutEvent(x: number, width: number) {
    return createMock<LayoutChangeEvent>({nativeEvent: {layout: {x, y: 0, width, height: 40}}});
}

function buildRow(activeTabKey: string) {
    return (
        <TabSelectorContextProvider activeTabKey={activeTabKey}>
            <ActionsProbe />
        </TabSelectorContextProvider>
    );
}

function renderRow(activeTabKey: string) {
    const view = render(buildRow(activeTabKey));
    act(() => {
        actionsRef.current?.onContainerLayout(buildLayoutEvent(0, CONTAINER_WIDTH), NO_REACH);
        for (const [index, tabKey] of TAB_KEYS.entries()) {
            actionsRef.current?.onTabLayout(tabKey, buildLayoutEvent(index * TAB_WIDTH, TAB_WIDTH));
        }
    });
    return (nextActiveTabKey: string) => view.rerender(buildRow(nextActiveTabKey));
}

describe('TabSelectorContextProvider', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('scrolls to a tab made active from outside the row before any tab in it was pressed', () => {
        // Given a row wider than its container, laid out with its last tab active and no tab pressed yet, as the Search
        // type tabs are after a saved search is opened from the More menu
        const setActiveTabKey = renderRow(LAST_TAB_KEY);
        jest.mocked(scrollToTab).mockClear();

        // When the first tab becomes active from outside the row, as it does when the bottom bar opens Expenses
        setActiveTabKey(FIRST_TAB_KEY);

        // Then the row scrolls to that tab, because the active tab would otherwise stay off screen
        expect(scrollToTab).toHaveBeenCalledTimes(1);
        expect(scrollToTab).toHaveBeenCalledWith(expect.objectContaining({tabX: 0, tabWidth: TAB_WIDTH, containerWidth: CONTAINER_WIDTH}));
    });

    it('does not scroll a second time for a tab the user pressed in the row', () => {
        // Given a laid out row whose first tab is active
        const setActiveTabKey = renderRow(FIRST_TAB_KEY);
        jest.mocked(scrollToTab).mockClear();

        // When the user presses the last tab, which scrolls to it, and the tab then becomes the active one
        act(() => actionsRef.current?.scrollToTab(LAST_TAB_KEY));
        setActiveTabKey(LAST_TAB_KEY);

        // Then only the press scrolled, since a second scroll to the same tab would restart its animation
        expect(scrollToTab).toHaveBeenCalledTimes(1);
    });

    it('leaves the first scroll of a mounting row to its layout', () => {
        // Given a row whose last tab is the active one

        // When the row mounts and its tabs are laid out
        renderRow(LAST_TAB_KEY);

        // Then it scrolls there without an animation, from the layout of that tab alone, so the row does not slide in on mount
        expect(scrollToTab).toHaveBeenCalledTimes(1);
        expect(scrollToTab).toHaveBeenCalledWith(expect.objectContaining({tabX: (TAB_KEYS.length - 1) * TAB_WIDTH, animated: false}));
    });

    it('scrolls back to a tab made active from outside before the scroll to the previous one was reported', () => {
        // Given a laid out row whose first tab is active, sent on a scroll to its last tab that no scroll event has reported yet,
        // as when a saved search is opened from the More menu while the JS thread is busy
        const setActiveTabKey = renderRow(FIRST_TAB_KEY);
        setActiveTabKey(LAST_TAB_KEY);
        scrollRowTo.mockClear();

        // When the first tab becomes active from outside the row again, as it does when the bottom bar opens Reports right after
        setActiveTabKey(FIRST_TAB_KEY);

        // Then the row scrolls back to the first tab, because the row is on its way to the last tab and the first one would end up
        // off screen, however visible it looks at the offset the row last reported
        expect(scrollRowTo).toHaveBeenCalledTimes(1);
        expect(scrollRowTo).toHaveBeenCalledWith({x: -ROW_SCROLL_MARGIN, animated: true});
    });

    it('goes by the reported offset again once the row arrives where it was sent', () => {
        // Given a row sent on a scroll to its last tab, which asks for an offset past the end of the row, and a scroll event
        // reporting the row at its end
        const setActiveTabKey = renderRow(FIRST_TAB_KEY);
        setActiveTabKey(LAST_TAB_KEY);
        reportRowAt(ROW_END_X);
        scrollRowTo.mockClear();

        // When a tab that starts exactly at the left edge of the row at its end becomes active from outside
        setActiveTabKey(FOURTH_TAB_KEY);

        // Then the row stays put, because that tab is fully visible where the row is, and only looks cut off at the offset
        // past the end the row was sent to
        expect(scrollRowTo).not.toHaveBeenCalled();
    });

    it('goes by the reported offset again once the row moves away from where it was sent', () => {
        // Given a row sent on a scroll to its last tab that the user stops by dragging the row back to its start
        const setActiveTabKey = renderRow(FIRST_TAB_KEY);
        setActiveTabKey(LAST_TAB_KEY);
        reportRowAt(120, 60, 0);
        scrollRowTo.mockClear();

        // When the second tab becomes active from outside the row
        setActiveTabKey(SECOND_TAB_KEY);

        // Then the row stays put, because that tab is visible at the start of the row, where the user left it, and the row
        // never got to the last tab
        expect(scrollRowTo).not.toHaveBeenCalled();
    });

    it('keeps the offset a remounting row was sent to', () => {
        // Given a row sent on a scroll to its last tab that no scroll event has reported yet
        const setActiveTabKey = renderRow(FIRST_TAB_KEY);
        setActiveTabKey(LAST_TAB_KEY);
        const requestedScroll = scrollRowTo.mock.lastCall?.[0];
        const requestedX = typeof requestedScroll === 'object' ? requestedScroll.x : undefined;
        scrollRowTo.mockClear();

        // When the row remounts under the same provider, as a row rendered per tab does, and is laid out again
        const remountedRow = createMock<ComponentRef<typeof ScrollView>>({scrollTo: scrollRowTo});
        act(() => {
            if (containerRefHolder.current) {
                containerRefHolder.current.current = remountedRow;
            }
            actionsRef.current?.onContainerLayout(buildLayoutEvent(0, CONTAINER_WIDTH), NO_REACH);
        });

        // Then the new row is first put where the old one was heading, not at the offset last reported, since the active tab
        // is then checked against the offset the row was sent to
        expect(scrollRowTo).toHaveBeenNthCalledWith(1, {x: requestedX, animated: false});
    });
});
