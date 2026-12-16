import Log from '@libs/Log';

import BootSplash from '@expensify/react-native-bootsplash';
import {useEffect, useEffectEvent} from 'react';

import type {SplashScreenHiderProps, SplashScreenHiderReturnType} from './types';

const MAX_WAIT_FOR_IDLE_MS = 1000;

function SplashScreenHider({onHide, shouldHideSplash}: SplashScreenHiderProps): SplashScreenHiderReturnType {
    const onSplashHidden = useEffectEvent(onHide);

    useEffect(() => {
        if (!shouldHideSplash) {
            return;
        }

        // The native exit starts as soon as it is called, so wait for React to finish rendering the first screen.
        // Fabric mounts on the main thread in order, so that content lands before the animation.
        const idleCallbackID = requestIdleCallback(
            () => {
                Log.info('[BootSplash] hiding splash screen', false);
                BootSplash.hide().then(() => onSplashHidden());
            },
            {timeout: MAX_WAIT_FOR_IDLE_MS},
        );
        return () => cancelIdleCallback(idleCallbackID);
    }, [shouldHideSplash]);

    return null;
}

export default SplashScreenHider;
