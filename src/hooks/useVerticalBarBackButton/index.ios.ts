/**
 * Moves the back button of a header into the vertical bar of a foldable iPhone, where UIKit keeps the back button of a
 * navigation bar: at the top, under the status items.
 */
import ModalContext from '@components/Modal/ModalContext';

import useHasVerticalBar from '@hooks/useHasVerticalBar';
import useIsInSidePanel from '@hooks/useIsInSidePanel';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';

import {addVerticalBarBackButton} from '@libs/Navigation/verticalBarHost';

import type {ThemeColors} from '@styles/theme/types';

import CONST from '@src/CONST';

import {NavigationContext} from '@react-navigation/native';
import {useContext, useEffect, useEffectEvent} from 'react';
import {useColorScheme} from 'react-native';

import type UseVerticalBarBackButton from './types';

/**
 * The tint that makes UIKit fill the button's glass with the color the create button's glass shows, by the app's
 * theme, then by the system's appearance. UIKit doesn't fill a prominent item's glass with its tint as it is: it
 * changes the tint, and differently in the system's light and dark appearance, which the app doesn't follow. So these
 * aren't colors of the theme but tints measured on iOS 27 to come out as the create button's colors.
 */
const GLASS_TINT = {
    [CONST.COLOR_SCHEME.DARK]: {[CONST.COLOR_SCHEME.LIGHT]: '#244C3B', [CONST.COLOR_SCHEME.DARK]: '#1B3D2F'},
    [CONST.COLOR_SCHEME.LIGHT]: {[CONST.COLOR_SCHEME.LIGHT]: '#EAE6E1', [CONST.COLOR_SCHEME.DARK]: '#D7D0C8'},
};

/**
 * The arrow's image in the app's asset catalog, drawn in the theme's icon color. It can't be tinted like the arrow of
 * a header: UIKit draws a template image white on a prominent item. The high contrast dark theme has the same icon
 * color as the dark one.
 */
function getArrowImageName(theme: ThemeColors): string {
    if (theme.colorScheme === CONST.COLOR_SCHEME.DARK) {
        return 'VerticalBarBackArrowDark';
    }
    return theme.isHighContrast ? 'VerticalBarBackArrowLightHighContrast' : 'VerticalBarBackArrowLight';
}

const useVerticalBarBackButton: UseVerticalBarBackButton = (goBack, shouldShowBackButton = true) => {
    // useNavigation() throws outside a navigator, and headers are rendered there too, so read the context, which is then empty.
    const screenNavigation = useContext(NavigationContext);
    const hasVerticalBar = useHasVerticalBar();
    const theme = useTheme();
    const {translate} = useLocalize();
    // A modal covers the screen and its bars, so a button there could not be reached.
    const isInModal = !useContext(ModalContext).default;
    // The side panel is not a screen with a bar of its own, so a header in it keeps its button.
    const isInSidePanel = useIsInSidePanel();
    const isInVerticalBar = shouldShowBackButton && hasVerticalBar && !isInModal && !isInSidePanel && !!screenNavigation;
    // The handler gets a new identity on most renders. Read through an effect event, a press runs the latest one
    // without the button being handed over again each time.
    const pressBackButton = useEffectEvent(goBack);
    const accessibilityLabel = translate('common.back');
    const systemColorScheme = useColorScheme() === CONST.COLOR_SCHEME.DARK ? CONST.COLOR_SCHEME.DARK : CONST.COLOR_SCHEME.LIGHT;

    // Not useLayoutEffect: a covered screen is frozen and loses its layout effects, so the button would blink on return.
    useEffect(() => {
        if (!isInVerticalBar || !screenNavigation) {
            return;
        }
        const arrowImageName = getArrowImageName(theme);
        const tintColor = GLASS_TINT[theme.colorScheme][systemColorScheme];
        return addVerticalBarBackButton(screenNavigation, () => pressBackButton(), {accessibilityLabel, arrowImageName, tintColor});
    }, [isInVerticalBar, screenNavigation, accessibilityLabel, theme, systemColorScheme]);

    return isInVerticalBar;
};

export default useVerticalBarBackButton;
