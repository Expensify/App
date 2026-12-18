import NativeModules from '@libs/NativeModules';

import type NavBarManager from './types';

const navBarManager: NavBarManager = {
    setButtonStyle: (style) => {
        NativeModules.RNNavBarManager.setButtonStyle(style);
    },
    getType: () => {
        return NativeModules.RNNavBarManager.getType();
    },
};

export default navBarManager;
