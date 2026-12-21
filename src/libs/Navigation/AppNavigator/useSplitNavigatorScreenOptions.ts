import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSplitNavigatorSidebarWidth from '@hooks/useSplitNavigatorSidebarWidth';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {isMobileSafari} from '@libs/Browser';
import {getSplitNavigatorSidebarOffsetStyleValue, getSplitNavigatorSidebarWidthStyleValue} from '@libs/Navigation/helpers/splitNavigatorSidebarWidth';
import Animations from '@libs/Navigation/PlatformStackNavigation/navigationOptions/animation';
import type {PlatformStackNavigationOptions} from '@libs/Navigation/PlatformStackNavigation/types';
import {toViewStyle} from '@libs/WebOnlyStyleUtils';

import CONFIG from '@src/CONFIG';

import type {StackCardInterpolationProps} from '@react-navigation/stack';

import type {EnterAnimation} from './useModalCardStyleInterpolator';

import hideKeyboardOnSwipe from './hideKeyboardOnSwipe';
import useModalCardStyleInterpolator from './useModalCardStyleInterpolator';

const IS_MOBILE_SAFARI = isMobileSafari();

// `dvw` instead of `%`: a percentage resolves against the transformed parent card, whose box already has the gutters removed, insetting them twice.
const NARROW_CARD_SAFE_AREA_WIDTH = 'calc(100dvw - env(safe-area-inset-left) - env(safe-area-inset-right))';

type SplitNavigatorScreenOptions = {
    sidebarScreen: PlatformStackNavigationOptions;
    centralScreen: PlatformStackNavigationOptions;
};

const commonScreenOptions: PlatformStackNavigationOptions = {
    web: {
        cardOverlayEnabled: true,
    },
};

const useSplitNavigatorScreenOptions = (sidebarScreenName?: string) => {
    const themeStyles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const modalCardStyleInterpolator = useModalCardStyleInterpolator();

    const {styleParams: sidebarWidthStyleParams} = useSplitNavigatorSidebarWidth(sidebarScreenName);

    const centralScreenEnter: EnterAnimation = !IS_MOBILE_SAFARI && shouldUseNarrowLayout ? {kind: 'slide-from-width'} : {kind: 'none'};

    // On wide layout the split panes sit next to the flat navigation bar, whose width eases when it collapses. A card pinned to the
    // measured screen width keeps the old width until the next layout pass, so the header buttons jump. Narrow layout keeps the Safari workaround.
    const shouldPinCardToViewport = shouldUseNarrowLayout;

    return {
        sidebarScreen: {
            ...commonScreenOptions,
            title: CONFIG.SITE_TITLE,
            headerShown: false,
            animation: shouldUseNarrowLayout && !IS_MOBILE_SAFARI ? Animations.SLIDE_FROM_RIGHT : Animations.NONE,
            web: {
                // Note: The card* properties won't be applied on mobile platforms, as they use the native defaults.
                cardStyleInterpolator: (props: StackCardInterpolationProps) => modalCardStyleInterpolator({props, enter: {kind: 'slide-from-width'}, shouldPinCardToViewport}),
                cardStyle: toViewStyle({
                    ...StyleUtils.getNavigationModalCardStyle(),
                    // Both read the LHN's live width, so dragging its edge moves the card without rendering it.
                    width: shouldUseNarrowLayout ? NARROW_CARD_SAFE_AREA_WIDTH : getSplitNavigatorSidebarWidthStyleValue(sidebarWidthStyleParams),
                    marginLeft: shouldUseNarrowLayout ? 0 : getSplitNavigatorSidebarOffsetStyleValue(sidebarWidthStyleParams),
                    ...(shouldUseNarrowLayout ? {} : themeStyles.borderRight),
                }),
            },
        },

        centralScreen: {
            ...commonScreenOptions,
            ...hideKeyboardOnSwipe,
            headerShown: false,
            title: CONFIG.SITE_TITLE,
            animation: shouldUseNarrowLayout && !IS_MOBILE_SAFARI ? Animations.SLIDE_FROM_RIGHT : Animations.NONE,
            animationTypeForReplace: 'pop',
            web: {
                cardStyleInterpolator: (props: StackCardInterpolationProps) => modalCardStyleInterpolator({props, enter: centralScreenEnter, shouldPinCardToViewport}),
                cardStyle: shouldUseNarrowLayout
                    ? toViewStyle({...StyleUtils.getNavigationModalCardStyle(), width: NARROW_CARD_SAFE_AREA_WIDTH})
                    : {
                          ...themeStyles.h100,
                      },
            },
        },
    } satisfies SplitNavigatorScreenOptions;
};

export default useSplitNavigatorScreenOptions;
