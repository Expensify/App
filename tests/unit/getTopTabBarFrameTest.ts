import type {getTopTabBarFrame as getTopTabBarFrameType} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useNativeTabBarOptions/index.ios';

import {Platform} from 'react-native';

const mockIsTablet = jest.fn<boolean, []>(() => false);

jest.mock('@libs/isTablet', () => ({
    __esModule: true,
    default: () => mockIsTablet(),
}));

/** The iOS options read `isTablet()` once when they are loaded, so they are loaded again for each kind of device. */
function loadGetTopTabBarFrame(isTabletDevice: boolean): typeof getTopTabBarFrameType {
    mockIsTablet.mockReturnValue(isTabletDevice);

    let getTopTabBarFrame: typeof getTopTabBarFrameType | undefined;
    jest.isolateModules(() => {
        getTopTabBarFrame = jest.requireActual<{getTopTabBarFrame: typeof getTopTabBarFrameType}>(
            '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useNativeTabBarOptions/index.ios',
        ).getTopTabBarFrame;
    });

    if (!getTopTabBarFrame) {
        throw new Error('Failed to load getTopTabBarFrame');
    }
    return getTopTabBarFrame;
}

/** An iPad (A16) in portrait with the five items of the flat nav bar. */
const IPAD_PARAMS = {windowWidth: 820, topInset: 32, itemCount: 5};

describe('getTopTabBarFrame on iOS', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('finds the floating bar of an iPad where UIKit draws it', () => {
        // Given an iPad on iPadOS 26, which draws the bar floating at the top of the window
        jest.spyOn(Platform, 'Version', 'get').mockReturnValue('26.5');
        const getTopTabBarFrame = loadGetTopTabBarFrame(true);

        // When the frame of the bar is read for a window 820 wide with a top inset of 32
        const frame = getTopTabBarFrame(IPAD_PARAMS);

        // Then it is the frame UIKit gives the bar there: 248 wide in the middle of the window, from the inset down to 76
        expect(frame).toEqual({left: 286, right: 286, bottom: 76});
    });

    it('finds no bar at the top on an iPad before iPadOS 18', () => {
        // Given an iPad on iPadOS 17, which draws the bar at the bottom of the window
        jest.spyOn(Platform, 'Version', 'get').mockReturnValue('17.5');
        const getTopTabBarFrame = loadGetTopTabBarFrame(true);

        // When the frame of a bar at the top is read
        // Then there is none, so the More menu keeps one area over the whole screen above the bar
        expect(getTopTabBarFrame(IPAD_PARAMS)).toBeUndefined();
    });

    it('finds no bar at the top on a phone', () => {
        // Given an iPhone on iOS 26, whose bar is at the bottom of the window
        jest.spyOn(Platform, 'Version', 'get').mockReturnValue('26.5');
        const getTopTabBarFrame = loadGetTopTabBarFrame(false);

        // When the frame of a bar at the top is read
        // Then there is none
        expect(getTopTabBarFrame({windowWidth: 402, topInset: 62, itemCount: 5})).toBeUndefined();
    });
});
