import ActivityIndicator from '@components/ActivityIndicator';
import Button from '@components/Button';
import ConfirmationPageIllustration from '@components/ConfirmationPage/primitives/ConfirmationPageIllustration';
import Icon from '@components/Icon';
import * as Pressables from '@components/Pressable';
import Text from '@components/Text';

import useAccessibilityAnnouncement from '@hooks/useAccessibilityAnnouncement';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import type {GrowlAction, GrowlPosition, GrowlType} from '@libs/Growl';

import CONST from '@src/CONST';
import type IconAsset from '@src/types/utils/IconAsset';

import type {SvgProps} from 'react-native-svg';

import React, {useEffect, useRef} from 'react';
import {View} from 'react-native';
import {Directions, GestureDetector, useFlingGesture} from 'react-native-gesture-handler';
import {useSharedValue, withSpring} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import GrowlNotificationContainer from './GrowlNotificationContainer';
import GrowlNotificationPortal from './GrowlNotificationPortal';
import shouldUseExplicitBottomPosition from './shouldUseExplicitBottomPosition';

/** Skips most of the first rocket's climb in the fireworks, so the first burst (frame 17 at 24 fps) comes right after the growl appears */
const CELEBRATION_FIREWORKS_START_FRAME = 12;

const PressableWithoutFeedback = Pressables.PressableWithoutFeedback;

type GrowlNotificationContentProps = {
    bodyText: string;
    type: GrowlType;
    duration: number;
    action?: GrowlAction;

    /** Position where the growl is anchored */
    position?: GrowlPosition;

    /** Overrides the default icon of the growl type */
    icon?: IconAsset;

    /** Heading shown above the body text, used by the celebration growl */
    title?: string;

    /** Identifies this growl instance; passed back through onDismissed so the parent can ignore stale dismissals. */
    nonce: number;

    /** Slides the growl out. Set when `Growl.hide` is called for this growl. */
    shouldDismiss?: boolean;

    /** Shows a loading spinner instead of the icon of the growl type */
    shouldShowSpinner?: boolean;
    onDismissed: (dismissedNonce: number) => void;
};

// Every growl variant must have an icon mapping; keeping this map exhaustive over GrowlType.
type GrowlIconTypes = Record<
    Exclude<GrowlType, typeof CONST.GROWL.CELEBRATION>,
    {
        icon: React.FC<SvgProps> | IconAsset;
        iconColor: string;
    }
>;

function GrowlNotificationContent({bodyText, type, duration, action, position, icon, title, nonce, shouldDismiss, shouldShowSpinner, onDismissed}: GrowlNotificationContentProps) {
    // Normalized: 0 = fully offscreen for the current anchor, 1 = fully visible. The container
    // multiplies this against the live `inactiveY`, so the offscreen position stays correct
    // even when the responsive layout flips after the growl is dismissed.
    const progress = useSharedValue(0);
    // Guards against double-firing the action's onPress while the slide-out animation
    // is still on screen. Fresh per growl — the parent remounts this component for every show().
    const isActionPressedRef = useRef(false);

    const theme = useTheme();
    const styles = useThemeStyles();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const icons = useMemoizedLazyExpensifyIcons(['Exclamation', 'Checkmark']);

    // The growl shows away from focus and hides itself, so it is announced; the parent remounts it per growl, so each is read once
    useAccessibilityAnnouncement(bodyText, true, {
        shouldAnnounceOnNative: true,
        shouldAnnounceOnWeb: true,
        politeness: type === CONST.GROWL.SUCCESS ? 'polite' : 'assertive',
    });

    // Derived live so that resizing the window flips position + slide direction during display.
    const useBottomPosition = shouldUseExplicitBottomPosition(position) || (!!action && !shouldUseNarrowLayout);
    const inactiveOffset = type === CONST.GROWL.CELEBRATION ? CONST.GROWL.CELEBRATION_OFFSCREEN_OFFSET : CONST.GROWL.OFFSCREEN_OFFSET;
    const inactiveY = useBottomPosition ? inactiveOffset : -inactiveOffset;

    const types: GrowlIconTypes = {
        [CONST.GROWL.SUCCESS]: {
            icon: icons.Checkmark,
            iconColor: theme.success,
        },
        [CONST.GROWL.ERROR]: {
            icon: icons.Exclamation,
            iconColor: theme.danger,
        },
        [CONST.GROWL.WARNING]: {
            icon: icons.Exclamation,
            iconColor: theme.warning,
        },
    };

    /**
     * Animate growl notification. `targetProgress` is 0 for offscreen, 1 for visible.
     */
    const fling = (targetProgress = 0, onSettled?: () => void) => {
        'worklet';

        progress.set(
            withSpring(targetProgress, {overshootClamping: false}, (finished) => {
                // Reanimated calls this with finished=false if the spring is interrupted
                // (e.g. a new withSpring on this shared value before the slide-out completes).
                // A replacement growl remounts with its own shared value though, so this guard
                // alone can't stop a stale slide-out from settling; the parent additionally
                // ignores dismissals whose nonce no longer matches the current growl.
                if (!finished || !onSettled) {
                    return;
                }
                scheduleOnRN(onSettled);
            }),
        );
    };

    /**
     * Slide the growl off-screen; the spring's completion callback reports this growl's
     * nonce through onDismissed so the parent can ignore it if a newer growl took over.
     */
    const triggerDismiss = () => {
        fling(0, () => onDismissed(nonce));
    };

    // The parent remounts this component for every new growl (key=nonce), so the slide-in runs once per growl
    useEffect(() => {
        fling(1);
    }, [fling]);

    // No timer for an infinite duration (setTimeout would fire right away): the growl stays until the user or shouldDismiss dismisses it
    useEffect(() => {
        if (!Number.isFinite(duration)) {
            return;
        }
        const autoDismissTimeoutId = setTimeout(triggerDismiss, duration);
        return () => clearTimeout(autoDismissTimeoutId);
    }, [duration, triggerDismiss]);

    useEffect(() => {
        if (!shouldDismiss) {
            return;
        }
        triggerDismiss();
    }, [shouldDismiss, triggerDismiss]);

    // GestureDetector by default runs callbacks on UI thread using Reanimated. In this
    // case we want to trigger an RN's Animated animation, which needs to be done on JS thread.
    const flingGesture = useFlingGesture({
        direction: useBottomPosition ? Directions.DOWN : Directions.UP,
        runOnJS: true,
        onActivate: triggerDismiss,
    });

    return (
        <GrowlNotificationPortal>
            <View
                style={[styles.growlNotificationWrapper, useBottomPosition && styles.fullScreen]}
                pointerEvents={useBottomPosition ? 'box-none' : undefined}
            >
                <GrowlNotificationContainer
                    progress={progress}
                    inactiveY={inactiveY}
                    useBottomPosition={useBottomPosition}
                >
                    <GestureDetector gesture={flingGesture}>
                        {type === CONST.GROWL.CELEBRATION ? (
                            <PressableWithoutFeedback
                                accessibilityLabel={title ? `${title} ${bodyText}` : bodyText}
                                sentryLabel={CONST.SENTRY_LABEL.GROWL_NOTIFICATION.DISMISS}
                                onPress={triggerDismiss}
                                style={[
                                    styles.growlNotificationBox,
                                    styles.growlNotificationCelebrationBox,
                                    useBottomPosition && !shouldUseNarrowLayout ? styles.alignSelfEnd : styles.alignSelfCenter,
                                ]}
                            >
                                {/* Falls back to a still image with reduce motion on */}
                                <ConfirmationPageIllustration
                                    illustrationStyle={styles.growlNotificationCelebrationAnimation}
                                    initialFrame={CELEBRATION_FIREWORKS_START_FRAME}
                                />
                                {!!title && <Text style={[styles.growlNotificationText, styles.textStrong, styles.textAlignCenter, styles.flex0]}>{title}</Text>}
                                <Text style={[styles.growlNotificationText, styles.growlNotificationSupportingText, styles.textAlignCenter, styles.flex0]}>{bodyText}</Text>
                            </PressableWithoutFeedback>
                        ) : (
                            <View style={[styles.growlNotificationBox, action ? styles.growlNotificationBoxWithAction : styles.growlNotificationBoxWithoutAction]}>
                                {/* The dismiss target covers only the icon + text; the action Button is a sibling
                                (not nested inside a pressable) so it stays independently focusable for screen
                                readers and its press can't bubble into a dismiss. */}
                                <PressableWithoutFeedback
                                    accessibilityLabel={bodyText}
                                    sentryLabel={CONST.SENTRY_LABEL.GROWL_NOTIFICATION.DISMISS}
                                    onPress={triggerDismiss}
                                    style={[styles.flex1, styles.flexRow, styles.alignItemsCenter, styles.gap3]}
                                >
                                    {shouldShowSpinner ? (
                                        <ActivityIndicator
                                            size="small"
                                            color={types[type].iconColor}
                                        />
                                    ) : (
                                        <Icon
                                            src={icon ?? types[type].icon}
                                            fill={types[type].iconColor}
                                        />
                                    )}
                                    <Text style={styles.growlNotificationText}>{bodyText}</Text>
                                </PressableWithoutFeedback>
                                {!!action && (
                                    <Button
                                        accessibilityLabel={action.label}
                                        sentryLabel={CONST.SENTRY_LABEL.GROWL_NOTIFICATION.ACTION}
                                        onPress={() => {
                                            if (isActionPressedRef.current) {
                                                return;
                                            }
                                            isActionPressedRef.current = true;
                                            triggerDismiss();
                                            action.onPress();
                                        }}
                                        innerStyles={styles.bgTransparent}
                                        hoverStyles={styles.growlNotificationActionHovered}
                                    >
                                        <Button.Text style={styles.growlNotificationActionText}>{action.label}</Button.Text>
                                    </Button>
                                )}
                            </View>
                        )}
                    </GestureDetector>
                </GrowlNotificationContainer>
            </View>
        </GrowlNotificationPortal>
    );
}

export default GrowlNotificationContent;
