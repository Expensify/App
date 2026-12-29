import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSidePanelState from '@hooks/useSidePanelState';
import useSingleRHPWidth from '@hooks/useSingleRHPWidth';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {isMobileChrome, isMobileSafari} from '@libs/Browser';
import {getSidePanelInsetStyleValue} from '@libs/Navigation/helpers/sidePanelWidth';

import type {StackCardInterpolatedStyle, StackCardInterpolationProps} from '@react-navigation/stack';
import type {ViewStyle} from 'react-native';
import type {Writable} from 'type-fest';

// Import Animated directly from 'react-native' as animations are used with navigation.
// eslint-disable-next-line no-restricted-imports
import {Animated} from 'react-native';

type EnterAnimation = {kind: 'slide-and-fade'; distancePx: number} | {kind: 'slide-from-width'} | {kind: 'fade'} | {kind: 'none'};

type ModalCardStyleInterpolatorProps = {
    props: StackCardInterpolationProps;
    enter: EnterAnimation;
    applySidePanelOffset?: boolean;

    /**
     * Whether the card is pinned to the viewport with position: fixed and the measured screen width, which works around Safari not updating heights (see getNavigationModalCardStyles).
     * Pass false for cards whose container eases its width, such as the panes next to the flat navigation bar, because the measured width lags the transition and the content jumps.
     */
    shouldPinCardToViewport?: boolean;

    /**
     * Whether the content of the card plays its own opening animation (see useAttachmentEnterStyle).
     * The card then stays in its final place until it closes, and has no background that would cover the page while the content moves in.
     */
    isOpenedByContent?: boolean;
};

type ModalCardStyleInterpolator = (props: ModalCardStyleInterpolatorProps) => StackCardInterpolatedStyle;

const useModalCardStyleInterpolator = (): ModalCardStyleInterpolator => {
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const StyleUtils = useStyleUtils();
    const styles = useThemeStyles();
    const {sidePanelNVP, isSidePanelTransitionEnded, sidePanelWidth} = useSidePanelState();
    const {width: singleRHPWidth} = useSingleRHPWidth();

    // Narrow mobile browsers compositing the stacked, transparent modal cards can flicker mid-slide on low-end devices.
    // Hardening the animated card (opaque background + dedicated compositor layer) avoids that glitch while keeping the animation.
    const shouldHardenAnimatedCardForMobileBrowser = (isMobileChrome() || isMobileSafari()) && shouldUseNarrowLayout;

    const modalCardStyleInterpolator: ModalCardStyleInterpolator = ({
        props: {
            current: {progress: stackProgress},
            closing,
            inverted,
            layouts: {screen},
        },
        enter,
        applySidePanelOffset = false,
        shouldPinCardToViewport = true,
        isOpenedByContent = false,
    }) => {
        // Stays 1 while the card opens and follows the stack once it closes
        const progress = isOpenedByContent ? Animated.subtract(1, Animated.multiply(closing, Animated.subtract(1, stackProgress))) : stackProgress;
        const cardStyle: Writable<Animated.WithAnimatedValue<ViewStyle>> = shouldPinCardToViewport ? StyleUtils.getCardStyles(screen.width) : {};

        if (applySidePanelOffset) {
            // The inset is left to CSS, so dragging the panel's edge moves the page without rendering the cards.
            cardStyle.paddingRight = getSidePanelInsetStyleValue(sidePanelWidth);
        }

        // Suppress card entry animation while the side panel is mid-transition on narrow layout — keeps the
        // existing behavior that prevents a janky double-animation when the side panel slides in/out.
        const sidePanelGateAllowsEntry = isSidePanelTransitionEnded || !!sidePanelNVP?.openNarrowScreen || !shouldUseNarrowLayout;

        // Wide cards draw their own frame and shadow so the container must not clip them. Narrow still needs the clip to mask the slide.
        const containerOverflow: 'hidden' | 'visible' = shouldUseNarrowLayout ? 'hidden' : 'visible';

        if (enter.kind === 'none' || !sidePanelGateAllowsEntry) {
            return {containerStyle: {overflow: containerOverflow}, cardStyle};
        }

        if (enter.kind === 'fade') {
            return {cardStyle: {...cardStyle, opacity: progress}};
        }

        const widthFallback = shouldUseNarrowLayout ? screen.width : singleRHPWidth;
        const distancePx = enter.kind === 'slide-and-fade' ? enter.distancePx : widthFallback;

        const translateX = Animated.multiply(
            progress.interpolate({
                inputRange: [0, 1],
                outputRange: [distancePx, 0],
                extrapolate: 'clamp',
            }),
            inverted,
        );

        if (shouldHardenAnimatedCardForMobileBrowser) {
            Object.assign(cardStyle, !isOpenedByContent && styles.appBG, styles.willChangeTransform);
        }

        cardStyle.transform = [{translateX}];

        if (enter.kind === 'slide-and-fade') {
            cardStyle.opacity = progress;
        }

        return {
            containerStyle: {overflow: containerOverflow},
            cardStyle,
        };
    };

    return modalCardStyleInterpolator;
};

export type {EnterAnimation};
export default useModalCardStyleInterpolator;
