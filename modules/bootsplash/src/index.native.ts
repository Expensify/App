import type BootSplashModule from './types';

import NativeBootSplash from './NativeBootSplash';

const BootSplash: BootSplashModule = {
    hide() {
        return NativeBootSplash.hide();
    },
};

export default BootSplash;
