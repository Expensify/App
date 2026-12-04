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

import colors from '@styles/theme/colors';
import type {ThemeColors} from '@styles/theme/types';

import CONST from '@src/CONST';

import {NavigationContext} from '@react-navigation/native';
import {useContext, useEffect, useEffectEvent} from 'react';

import type UseVerticalBarBackButton from './types';

/**
 * The glass color UIKit gets as the button's tint, per color scheme, so the button looks like the create button. UIKit
 * draws a prominent item's glass darker than its tint, enough in the dark scheme that the tint there is one shade
 * lighter than the create button's.
 */
const GLASS_TINT = {
    [CONST.COLOR_SCHEME.DARK]: colors.productDark500,
    [CONST.COLOR_SCHEME.LIGHT]: colors.productLight400,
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
    const arrowImageName = getArrowImageName(theme);
    const tintColor = GLASS_TINT[theme.colorScheme];

    // Not useLayoutEffect: a covered screen is frozen and loses its layout effects, so the button would blink on return.
    useEffect(() => {
        if (!isInVerticalBar || !screenNavigation) {
            return;
        }
        return addVerticalBarBackButton(screenNavigation, () => pressBackButton(), {accessibilityLabel, arrowImageName, tintColor});
    }, [isInVerticalBar, screenNavigation, accessibilityLabel, arrowImageName, tintColor]);

    return isInVerticalBar;
};

export default useVerticalBarBackButton;
