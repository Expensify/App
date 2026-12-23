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

        // The exit animation starts as soon as hide() is called, so wait one frame for the first screen to be mounted
        // under the splash. On native, Fabric mounts it on the main thread after the commit.
        const frameID = requestAnimationFrame(() => {
            Log.info('[BootSplash] hiding splash screen', false);
            BootSplash.hide().then(() => onSplashHidden());
        });
        return () => cancelAnimationFrame(frameID);
    }, [shouldHideSplash]);

    return null;
}

export default SplashScreenHider;
