import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';
import useStyleUtils from '@hooks/useStyleUtils';

import {isMobileWebKit} from '@libs/Browser';

import variables from '@styles/variables';

import KeyboardUtil from '@src/utils/keyboard';

import {useSyncExternalStore} from 'react';

const isIOSWebKit = isMobileWebKit();

/** iOS browsers open the keyboard over the page without shrinking it, so the tab bar pinned to its bottom ends up under the keyboard. */
const getIsTabBarUnderKeyboard = () => isIOSWebKit && KeyboardUtil.isKeyboardVisible();

/** The floating tab bar, the gap under it and the bottom safe area it sits on cover the bottom of a narrow tab root screen. */
function useTabBarCoveredHeight(): number {
    const {shouldUseNarrowLayout, isInLandscapeMode} = useResponsiveLayout();
    const StyleUtils = useStyleUtils();
    const {paddingBottom: safeAreaPaddingBottom} = useSafeAreaPaddings(true);
    const isTabBarUnderKeyboard = useSyncExternalStore(KeyboardUtil.subscribeKeyboardVisibilityChange, getIsTabBarUnderKeyboard);

    if (!shouldUseNarrowLayout || isTabBarUnderKeyboard) {
        return 0;
    }
    return StyleUtils.getFloatingTabBarHeight(isInLandscapeMode) + variables.floatingTabBarBottomInset + safeAreaPaddingBottom;
}

export default useTabBarCoveredHeight;
