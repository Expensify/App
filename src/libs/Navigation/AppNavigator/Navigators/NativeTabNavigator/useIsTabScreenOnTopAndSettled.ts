import type {ParamListBase} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';

import {useNavigation} from '@react-navigation/native';
import {useEffect, useState} from 'react';

/**
 * Whether the screen with the tabs is on top and no screen moves over it or away from it. Only a pushed screen covers the
 * tabs. A transparent modal is presented over them without a transition of their screen, so they stay settled under it.
 *
 * The state follows the transitions of the screen, which a component mounted later never sees. So it is kept by the tab
 * bar's buttons, which stay mounted while a turn or a fold of a foldable iPhone moves them in and out of the vertical bar.
 */
function useIsTabScreenOnTopAndSettled() {
    // The tab bar's buttons render inside the tab navigator, so this is the navigation of the root stack screen that
    // holds the tabs.
    const navigation = useNavigation<NativeStackNavigationProp<ParamListBase>>();
    const [isOnTopAndSettled, setIsOnTopAndSettled] = useState(() => navigation.isFocused());
    useEffect(() => {
        // Whether a screen pushed over the tabs covers them, so they settle only once it has animated away. A transparent
        // modal is presented over the tabs without a transition of their screen, so they settle as soon as it closes.
        let isCoveredByPushedScreen = false;
        const removeTransitionStartListener = navigation.addListener('transitionStart', (event) => {
            if (!event.data.closing) {
                return;
            }
            isCoveredByPushedScreen = true;
            setIsOnTopAndSettled(false);
        });
        const removeTransitionEndListener = navigation.addListener('transitionEnd', (event) => {
            if (event.data.closing) {
                return;
            }
            isCoveredByPushedScreen = false;
            setIsOnTopAndSettled(true);
        });
        const removeFocusListener = navigation.addListener('focus', () => {
            if (isCoveredByPushedScreen) {
                return;
            }
            setIsOnTopAndSettled(true);
        });
        return () => {
            removeTransitionStartListener();
            removeTransitionEndListener();
            removeFocusListener();
        };
    }, [navigation]);

    return isOnTopAndSettled;
}

export default useIsTabScreenOnTopAndSettled;
