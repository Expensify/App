/**
 * Goes back after a save that starts only once the button's spinner is drawn. On a busy device the user can leave the page
 * before that, and going back again would close the screen they went to.
 */
import Navigation from '@libs/Navigation/Navigation';

import {NavigationContext} from '@react-navigation/native';
import {useContext} from 'react';

function useGoBackIfFocused() {
    const navigation = useContext(NavigationContext);

    return (...args: Parameters<typeof Navigation.goBack>) => {
        if (navigation?.isFocused() === false) {
            const [, options] = args;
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
