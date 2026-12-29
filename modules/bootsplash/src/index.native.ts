// A TurboModule method can't receive a view, only its tag.
// eslint-disable-next-line no-restricted-imports
import {findNodeHandle} from 'react-native';

import type BootSplashModule from './types';

import NativeBootSplash from './NativeBootSplash';

const BootSplash: BootSplashModule = {
    hide(viewToWaitFor) {
        return NativeBootSplash.hide(findNodeHandle(viewToWaitFor ?? null) ?? null);
    },
};

export default BootSplash;
