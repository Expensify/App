import type {NativeTabRouteName} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/nativeTabItemUtils';
import type {MoreMenuItemID} from '@libs/Navigation/MoreMenu/MORE_MENU';

import variables from '@styles/variables';

import type {NativeBottomTabNavigationOptions} from '@react-navigation/bottom-tabs/unstable';

import type NativeTabBarOptionsParams from './types';
import type {GetTabBarHorizontalInset} from './types';

type UseNativeTabBarOptions = (params: NativeTabBarOptionsParams) => {
    screenOptions: NativeBottomTabNavigationOptions;
    /** `moreTabItemID` is the More menu entry the flat nav More item shows, see getMoreTabItemID */
    getTabOptions: (name: NativeTabRouteName, moreTabItemID?: MoreMenuItemID) => NativeBottomTabNavigationOptions;
};

/** Only iOS and Android have a native tab bar, so other platforms get no options. */
const useNativeTabBarOptions: UseNativeTabBarOptions = () => ({screenOptions: {}, getTabOptions: () => ({})});

const getFloatingButtonsBottom = (bottomInset: number) => bottomInset;

/** How far above the bottom edge of the screen the native tab bar ends. */
const getTabBarTop: (bottomInset: number, isTabBarVertical?: boolean) => number = (bottomInset) => bottomInset;

const getTabBarHorizontalInset: GetTabBarHorizontalInset = () => variables.floatingTabBarHorizontalInset;

/** Other platforms have no native bar to leave a strip beside. */
const getTabBarSideGap: GetTabBarHorizontalInset = () => 0;

export default useNativeTabBarOptions;
export {getFloatingButtonsBottom, getTabBarTop, getTabBarHorizontalInset, getTabBarSideGap};
