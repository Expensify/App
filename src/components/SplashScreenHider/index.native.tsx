import Log from '@libs/Log';

import BootSplash from '@expensify/react-native-bootsplash';
import {useEffect, useEffectEvent} from 'react';

import type {SplashScreenHiderProps, SplashScreenHiderReturnType} from './types';

function SplashScreenHider({onHide, shouldHideSplash}: SplashScreenHiderProps): SplashScreenHiderReturnType {
    const onSplashHidden = useEffectEvent(onHide);

    useEffect(() => {
        if (!shouldHideSplash) {
            return;
        }

        // The native exit starts as soon as it is called, so wait one frame for Fabric to mount the first screen
        // under the splash.
        const frameID = requestAnimationFrame(() => {
            Log.info('[BootSplash] hiding splash screen', false);
            BootSplash.hide().then(() => onSplashHidden());
        });
        return () => cancelAnimationFrame(frameID);
    }, [shouldHideSplash]);

    return null;
}

export default SplashScreenHider;
