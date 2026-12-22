import {getTabBarHorizontalInset, getTabBarSideGap} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useNativeTabBarOptions/index.ios';

import variables from '@styles/variables';

import {isLiquidGlassAvailable} from 'expo-glass-effect';

jest.mock('expo-glass-effect', () => ({isLiquidGlassAvailable: jest.fn()}));
// The bar options draw their icons with Skia, which this test has no use for.
jest.mock('@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/tabIconRasterizer', () => jest.fn());

/** An iPhone 17 in landscape, with the widths of the five flat nav icons and of the bar UIKit drew around them, read off a screenshot. */
const WINDOW_WIDTH = 874;
const ITEM_ICON_WIDTHS = [64, 61, 82, 73, 74];
const MEASURED_BAR_WIDTH = 472;

describe('getTabBarHorizontalInset on iOS', () => {
    beforeEach(() => {
        jest.mocked(isLiquidGlassAvailable).mockReturnValue(true);
    });

    it('centers a bar as wide as its items on a phone in landscape', () => {
        // Given the liquid glass bar in landscape, which UIKit sizes to its items and centers
        const inset = getTabBarHorizontalInset({windowWidth: WINDOW_WIDTH, isInLandscapeMode: true, isTabBarVertical: false, itemIconWidths: ITEM_ICON_WIDTHS});

        // When the bar's width is read back from the inset on both sides
        const barWidth = WINDOW_WIDTH - 2 * inset;

        // Then it is the width UIKit drew, so the More card over it lines up with the bar's sides
        expect(barWidth).toBe(MEASURED_BAR_WIDTH);
    });

    it.each([
        ['in portrait', {isInLandscapeMode: false, isTabBarVertical: false}],
        ['as a column on a foldable', {isInLandscapeMode: true, isTabBarVertical: true}],
    ])('keeps the edge inset of the bar %s', (_, layout) => {
        // Given a bar that spans the window, whatever its items
        // When its inset is read
        const inset = getTabBarHorizontalInset({windowWidth: WINDOW_WIDTH, itemIconWidths: ITEM_ICON_WIDTHS, ...layout});

        // Then it is the fixed distance UIKit keeps from the screen edge, so the card stays as wide as it was
        expect(inset).toBe(variables.iosNativeTabBarEdgeInset);
    });

    it('keeps the edge inset in landscape below iOS 26', () => {
        // Given the classic bar, which spans the window in landscape too
        jest.mocked(isLiquidGlassAvailable).mockReturnValue(false);

        // When its inset is read
        const inset = getTabBarHorizontalInset({windowWidth: WINDOW_WIDTH, isInLandscapeMode: true, isTabBarVertical: false, itemIconWidths: ITEM_ICON_WIDTHS});

        // Then the card keeps the edge inset
        expect(inset).toBe(variables.iosNativeTabBarEdgeInset);
    });

    it('never lets the card past the edge inset when the items are wider than the window', () => {
        // Given labels long enough that the items no longer fit the window
        const itemIconWidths = ITEM_ICON_WIDTHS.map((width) => width * 3);

        // When the inset is read
        const inset = getTabBarHorizontalInset({windowWidth: WINDOW_WIDTH, isInLandscapeMode: true, isTabBarVertical: false, itemIconWidths});

        // Then the card stays within the screen, at the inset it has in portrait
        expect(inset).toBe(variables.iosNativeTabBarEdgeInset);
    });
});

describe('getTabBarSideGap on iOS', () => {
    beforeEach(() => {
        jest.mocked(isLiquidGlassAvailable).mockReturnValue(true);
    });

    it('is the free strip on each side of a bar as wide as its items on a phone in landscape', () => {
        // Given the liquid glass bar in landscape, which UIKit sizes to its items and centers
        // When the strip beside it is read
        const sideGap = getTabBarSideGap({windowWidth: WINDOW_WIDTH, isInLandscapeMode: true, isTabBarVertical: false, itemIconWidths: ITEM_ICON_WIDTHS});

        // Then it ends where the bar UIKit drew starts, so a tap there never lands on the bar
        expect(sideGap).toBe((WINDOW_WIDTH - MEASURED_BAR_WIDTH) / 2);
    });

    it.each([
        ['in portrait', {isInLandscapeMode: false, isTabBarVertical: false, itemIconWidths: ITEM_ICON_WIDTHS}],
        ['as a column on a foldable', {isInLandscapeMode: true, isTabBarVertical: true, itemIconWidths: ITEM_ICON_WIDTHS}],
        ['when its items are wider than the window', {isInLandscapeMode: true, isTabBarVertical: false, itemIconWidths: ITEM_ICON_WIDTHS.map((width) => width * 3)}],
    ])('is zero for a bar %s', (_, layout) => {
        // Given a bar whose edges sit at the edge inset or beside the content, with no strip worth covering
        // When the strip beside it is read
        const sideGap = getTabBarSideGap({windowWidth: WINDOW_WIDTH, ...layout});

        // Then there is none, so nothing drawn over the bar's edges takes their taps
        expect(sideGap).toBe(0);
    });

    it('is zero in landscape below iOS 26', () => {
        // Given the classic bar, which spans the window in landscape too
        jest.mocked(isLiquidGlassAvailable).mockReturnValue(false);

        // When the strip beside it is read
        const sideGap = getTabBarSideGap({windowWidth: WINDOW_WIDTH, isInLandscapeMode: true, isTabBarVertical: false, itemIconWidths: ITEM_ICON_WIDTHS});

        // Then there is none
        expect(sideGap).toBe(0);
    });
});
