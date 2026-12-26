import {turnOffMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import {navigationRef} from '@libs/Navigation/Navigation';

import NAVIGATORS from '@src/NAVIGATORS';

import {useIsFocused} from '@react-navigation/native';
import {useEffect, useRef} from 'react';

const useCleanupSelectedOptions = (cleanupFunction?: () => void) => {
    const isFocused = useIsFocused();
    const wasFocusedRef = useRef(false);

    useEffect(() => {
        if (isFocused) {
            wasFocusedRef.current = true;
        }
        if (!cleanupFunction || isFocused) {
            return;
        }
        const state = navigationRef?.getRootState();
        const lastRoute = state?.routes.at(-1);
        const isRightModalOpening = lastRoute?.name === NAVIGATORS.RIGHT_MODAL_NAVIGATOR;

        if (isRightModalOpening) {
            return;
        }
        cleanupFunction();

        // Selection mode is app wide, so a screen that leaves it on carries it over to the next one.
        // It is only turned off as the screen loses focus, so a screen in the background leaves another screen's selection mode alone.
        if (!wasFocusedRef.current) {
            return;
        }
        wasFocusedRef.current = false;
        turnOffMobileSelectionMode();
    }, [isFocused, cleanupFunction]);

    // A screen that is popped, for example by an iOS swipe back, can unmount without losing focus first.
    useEffect(
        () => () => {
            if (!wasFocusedRef.current) {
                return;
            }
            turnOffMobileSelectionMode();
        },
        [],
    );
};

export default useCleanupSelectedOptions;
