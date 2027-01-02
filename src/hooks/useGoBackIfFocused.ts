/**
 * Goes back after a save that waits for the button's spinner. On a busy device the user can leave the page before the save
 * starts, and going back again would close the screen they went to.
 */
import Navigation from '@libs/Navigation/Navigation';

import {NavigationContext} from '@react-navigation/native';
import {useContext} from 'react';

function useGoBackIfFocused() {
    const navigation = useContext(NavigationContext);

    return (...args: Parameters<typeof Navigation.goBack>) => {
        if (navigation?.isFocused() === false) {
            const [, options] = args;
            // The save still ran, so what follows it, like clearing the selected members, has to run too
            if (options?.afterTransition) {
                Navigation.runAfterTransition(() => {
                    options.afterTransition?.();
                });
            }
            return;
        }
        Navigation.goBack(...args);
    };
}

export default useGoBackIfFocused;
