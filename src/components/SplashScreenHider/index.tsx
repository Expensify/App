import Log from '@libs/Log';

import BootSplash from '@expensify/react-native-bootsplash';
import {useEffect} from 'react';

import type {SplashScreenHiderProps, SplashScreenHiderReturnType} from './types';

function SplashScreenHider({onHide, shouldHideSplash}: SplashScreenHiderProps): SplashScreenHiderReturnType {
    const hide = () => {
        Log.info('[BootSplash] hiding splash screen', false);
        BootSplash.hide().then(() => onHide());
    };

    useEffect(() => {
        if (!shouldHideSplash) {
            return;
        }
        hide();
    }, [shouldHideSplash, hide]);

    return null;
}

export default SplashScreenHider;
