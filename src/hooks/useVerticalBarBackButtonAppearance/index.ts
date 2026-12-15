/**
 * How the back button in the vertical bar of a foldable iPhone looks, whether a screen's bar or a modal's bar holds it.
 * UIKit draws the button, so it is given the look the create button's glass has rather than the colors of the theme.
 */
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';

import type {VerticalBarBackButtonAppearance} from '@libs/Navigation/verticalBarHost';

import type {ThemeColors} from '@styles/theme/types';

import CONST from '@src/CONST';

import {useColorScheme} from 'react-native';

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

function useVerticalBarBackButtonAppearance(): VerticalBarBackButtonAppearance {
    const theme = useTheme();
    const {translate} = useLocalize();
    const systemColorScheme = useColorScheme() === CONST.COLOR_SCHEME.DARK ? CONST.COLOR_SCHEME.DARK : CONST.COLOR_SCHEME.LIGHT;
    return {
        accessibilityLabel: translate('common.back'),
        arrowImageName: getArrowImageName(theme),
        tintColor: GLASS_TINT[theme.colorScheme][systemColorScheme],
    };
}

export default useVerticalBarBackButtonAppearance;
