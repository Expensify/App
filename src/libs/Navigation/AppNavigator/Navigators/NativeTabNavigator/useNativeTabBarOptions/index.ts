import type {NativeTabRouteName} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/nativeTabItemUtils';
import type {MoreMenuItemID} from '@libs/Navigation/MoreMenu/MORE_MENU';

import variables from '@styles/variables';

import type {NativeBottomTabNavigationOptions} from '@react-navigation/bottom-tabs/unstable';

import type NativeTabBarOptionsParams from './types';
import type {GetTabBarHorizontalInset, GetTabBarTop} from './types';

type UseNativeTabBarOptions = (params: NativeTabBarOptionsParams) => {
    screenOptions: NativeBottomTabNavigationOptions;
    /** `moreTabItemID` is the More menu entry the flat nav More item shows, see getMoreTabItemID */
    getTabOptions: (name: NativeTabRouteName, moreTabItemID?: MoreMenuItemID) => NativeBottomTabNavigationOptions;
};

/** Only iOS and Android have a native tab bar, so other platforms get no options. */
const useNativeTabBarOptions: UseNativeTabBarOptions = () => ({screenOptions: {}, getTabOptions: () => ({})});

const getFloatingButtonsBottom = (bottomInset: number) => bottomInset;

/** Distance from the bottom of the window to the top edge of the floating JS bar that narrow layouts draw here. */
const getTabBarTop: GetTabBarTop = (bottomInset, isTabBarVertical, isInLandscapeMode) =>
    bottomInset + variables.floatingTabBarBottomInset + (isInLandscapeMode ? variables.floatingTabBarLandscapeHeight : variables.floatingTabBarHeight);

const getTabBarHorizontalInset: GetTabBarHorizontalInset = () => variables.floatingTabBarHorizontalInset;

export default useNativeTabBarOptions;
export {getFloatingButtonsBottom, getTabBarTop, getTabBarHorizontalInset};
