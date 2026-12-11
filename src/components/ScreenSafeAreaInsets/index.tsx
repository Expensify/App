import type ChildrenProps from '@src/types/utils/ChildrenProps';

import type WindowSafeAreaInsetsProps from './types';
import type {ScreenSafeAreaInsetsProps} from './types';

/** Only a foldable iPhone gives its screens a safe area the window doesn't have (its vertical bar), so elsewhere the window's insets are the screen's. */
function ScreenSafeAreaInsets({children}: ScreenSafeAreaInsetsProps) {
    return children;
}

/** Elsewhere the screen's insets are already the window's, so a modal keeps them. */
function WindowSafeAreaInsets({children}: WindowSafeAreaInsetsProps) {
    return children;
}

/** Elsewhere every screen has the window's insets, so a screen presented as a modal already has the side insets of the screens under it. */
function NavigationStackSideSafeAreaInsets({children}: ChildrenProps) {
    return children;
}

export default ScreenSafeAreaInsets;
export {WindowSafeAreaInsets, NavigationStackSideSafeAreaInsets};
