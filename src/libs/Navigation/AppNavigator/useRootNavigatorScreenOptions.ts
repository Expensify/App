import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSidePanelState from '@hooks/useSidePanelState';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import Animations, {InternalPlatformAnimations} from '@libs/Navigation/PlatformStackNavigation/navigationOptions/animation';
import Presentation from '@libs/Navigation/PlatformStackNavigation/navigationOptions/presentation';
import type {PlatformStackNavigationOptions} from '@libs/Navigation/PlatformStackNavigation/types';
import {toViewStyle} from '@libs/WebOnlyStyleUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {StackCardInterpolationProps} from '@react-navigation/stack';

import type {EnterAnimation} from './useModalCardStyleInterpolator';

import getAttachmentTransitionSpec from './getAttachmentTransitionSpec';
import hideKeyboardOnSwipe from './hideKeyboardOnSwipe';
import RHP_WEB_TRANSITION_SPEC, {getNarrowLayoutTransitionSpec} from './RHPTransitionSpec';
import useModalCardStyleInterpolator from './useModalCardStyleInterpolator';

type RootNavigatorScreenOptions = {
    rightModalNavigator: PlatformStackNavigationOptions;
    centeredModalNavigator: PlatformStackNavigationOptions;
    basicModalNavigator: PlatformStackNavigationOptions;
    onboardingModalNavigator: PlatformStackNavigationOptions;
    splitNavigator: PlatformStackNavigationOptions;
    fullScreen: PlatformStackNavigationOptions;
    fullScreenTabPage: PlatformStackNavigationOptions;
    attachmentScreen: PlatformStackNavigationOptions;
};

const commonScreenOptions: PlatformStackNavigationOptions = {
    web: {
        cardOverlayEnabled: true,
    },
};

const useRootNavigatorScreenOptions = () => {
    const theme = useTheme();
    const StyleUtils = useStyleUtils();
    const modalCardStyleInterpolator = useModalCardStyleInterpolator();
    const {shouldUseNarrowLayout, onboardingIsMediumOrLargerScreenWidth} = useResponsiveLayout();
    const themeStyles = useThemeStyles();
    const {shouldHideSidePanel} = useSidePanelState();

    const fullScreenEnter: EnterAnimation = shouldUseNarrowLayout ? {kind: 'slide-from-width'} : {kind: 'none'};
    const onboardingEnter: EnterAnimation = onboardingIsMediumOrLargerScreenWidth ? {kind: 'fade'} : {kind: 'slide-from-width'};
    const rhpEnter: EnterAnimation = shouldUseNarrowLayout ? {kind: 'slide-from-width'} : {kind: 'slide-and-fade', distancePx: CONST.MODAL.RHP_ENTER_OFFSET_PX_WEB};

    // On a narrow layout the side panel fills the window and hides as soon as an attachment opens. Without a slide the attachment
    // takes its place at once, instead of showing the page behind the panel until the slide ends.
    const attachmentNarrowEnter: EnterAnimation = shouldHideSidePanel ? {kind: 'slide-from-width'} : {kind: 'none'};
    const attachmentEnter: EnterAnimation = shouldUseNarrowLayout ? attachmentNarrowEnter : {kind: 'fade'};

    // Web dims the screen behind a centered modal with the modal's Overlay. Native has no Overlay, so the modal screen's
    // own background dims it.
    const dimmedBackdropNativeOptions: PlatformStackNavigationOptions['native'] = {
        contentStyle: StyleUtils.getBackgroundColorWithOpacityStyle(theme.overlay, variables.overlayOpacity),
    };

    const basicModalNavigator: PlatformStackNavigationOptions = {
        presentation: Presentation.TRANSPARENT_MODAL,
        web: {
            cardOverlayEnabled: false,
            cardStyle: toViewStyle({
                ...StyleUtils.getNavigationModalCardStyle(),
                backgroundColor: 'transparent',
                width: '100%',
                top: 0,
                left: 0,
                position: 'fixed',
                paddingLeft: 'env(safe-area-inset-left)',
                paddingRight: 'env(safe-area-inset-right)',
            }),
            cardStyleInterpolator: (props: StackCardInterpolationProps) => modalCardStyleInterpolator({props, enter: onboardingEnter}),
        },
    };

    return {
        rightModalNavigator: {
            ...commonScreenOptions,
            ...hideKeyboardOnSwipe,
            animation: Animations.SLIDE_FROM_RIGHT,
            // We want pop in RHP since there are some flows that would work weird otherwise
            animationTypeForReplace: 'pop',
            web: {
                presentation: Presentation.TRANSPARENT_MODAL,
                // The wide RHP draws its own scrim (BaseOverlay), so drop react-navigation's dark card overlay behind the floating card. Narrow keeps it, as nothing else dims the background there.
                cardOverlayEnabled: shouldUseNarrowLayout,
                cardStyleInterpolator: (props: StackCardInterpolationProps) =>
                    modalCardStyleInterpolator({
                        props,
                        enter: rhpEnter,
                        applySidePanelOffset: true,
                    }),
                transitionSpec: shouldUseNarrowLayout ? getNarrowLayoutTransitionSpec() : RHP_WEB_TRANSITION_SPEC,
            },
        },
        basicModalNavigator,
        onboardingModalNavigator: {
            ...basicModalNavigator,
            // Onboarding is a centered card only where the window has room for one. Elsewhere it fills the screen.
            native: onboardingIsMediumOrLargerScreenWidth ? {...dimmedBackdropNativeOptions, animation: InternalPlatformAnimations.FADE} : undefined,
        },
        centeredModalNavigator: {
            presentation: Presentation.TRANSPARENT_MODAL,
            native: dimmedBackdropNativeOptions,
            animation: InternalPlatformAnimations.FADE,
        },
        splitNavigator: {
            ...commonScreenOptions,
            // We need to turn off animation for the full screen to avoid delay when closing screens.
            animation: Animations.NONE,
            web: {
                cardStyleInterpolator: (props: StackCardInterpolationProps) => modalCardStyleInterpolator({props, enter: fullScreenEnter, applySidePanelOffset: true}),
                cardStyle: StyleUtils.getNavigationModalCardStyle(),
            },
        },
        fullScreen: {
            ...commonScreenOptions,
            // We need to turn off animation for the full screen to avoid delay when closing screens.
            animation: Animations.NONE,
            web: {
                cardStyle: {
                    height: '100%',
                },
                cardStyleInterpolator: (props: StackCardInterpolationProps) => modalCardStyleInterpolator({props, enter: fullScreenEnter}),
            },
        },
        fullScreenTabPage: {
            ...commonScreenOptions,
            // We need to turn off animation for the full screen to avoid delay when closing screens.
            animation: Animations.NONE,
            web: {
                cardStyleInterpolator: (props: StackCardInterpolationProps) => modalCardStyleInterpolator({props, enter: {kind: 'none'}, applySidePanelOffset: true}),
                cardStyle: shouldUseNarrowLayout ? StyleUtils.getStyleWithEnvSafeAreaPadding(StyleUtils.getNavigationModalCardStyle()) : {...themeStyles.h100, width: '100%'},
            },
        },
        attachmentScreen: {
            headerShown: false,
            web: {
                presentation: Presentation.TRANSPARENT_MODAL,
                // The attachment draws its own backdrop on a wide layout. On a narrow one it fills the window, so only the slide needs the dimmed page.
                cardOverlayEnabled: shouldUseNarrowLayout,
                // Keeps the screen as high as the window. Without it a tall attachment, for example a video, pushes the Send button below the edge.
                cardStyle: StyleUtils.getNavigationModalCardStyle(),
                cardStyleInterpolator: (props: StackCardInterpolationProps) => modalCardStyleInterpolator({props, enter: attachmentEnter, isOpenedByContent: true}),
                transitionSpec: getAttachmentTransitionSpec(shouldUseNarrowLayout),
            },
        },
    } satisfies RootNavigatorScreenOptions;
};

export default useRootNavigatorScreenOptions;
