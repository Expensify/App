import {isMobileWebKit} from '@libs/Browser';

import KeyboardUtil from '@src/utils/keyboard';

import {useSyncExternalStore} from 'react';

const isIOSWebKit = isMobileWebKit();

const getIsKeyboardVisible = () => isIOSWebKit && KeyboardUtil.isKeyboardVisible();

/** iOS browsers open the keyboard over the page without shrinking it, so the tab bar pinned to its bottom ends up under the keyboard. */
function useIsTabBarUnderKeyboard(): boolean {
    return useSyncExternalStore(KeyboardUtil.subscribeKeyboardVisibilityChange, getIsKeyboardVisible);
}

export default useIsTabBarUnderKeyboard;
