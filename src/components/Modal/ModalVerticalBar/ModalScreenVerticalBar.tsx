import {NavigationStackSideSafeAreaInsets} from '@components/ScreenSafeAreaInsets';

import type ChildrenProps from '@src/types/utils/ChildrenProps';

import React from 'react';

import ModalVerticalBar from '.';

/**
 * ModalVerticalBar for a screen presented as a native modal, like onboarding, rather than for a Modal component. Such a
 * screen covers the bars of the screens under it and is remounted when its own bar is shown or hidden, so it has a bar of
 * its own, like a modal. UIKit gives it no vertical bar inset in Split View, so it takes the side insets of the screens in
 * the navigation stack, which leave room for the bar.
 */
function ModalScreenVerticalBar({children}: ChildrenProps) {
    return (
        <NavigationStackSideSafeAreaInsets>
            <ModalVerticalBar>{children}</ModalVerticalBar>
        </NavigationStackSideSafeAreaInsets>
    );
}

export default ModalScreenVerticalBar;
