import useIsCompactLeftNavigationTabBar from '@hooks/useIsCompactLeftNavigationTabBar';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {canUseTouchScreen} from '@libs/DeviceCapabilities';

import variables from '@styles/variables';

import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import type {ComponentRef, ForwardedRef} from 'react';
// eslint-disable-next-line no-restricted-imports
import type {GestureResponderEvent, Role, StyleProp, Text as TextType, View as ViewType, ViewStyle} from 'react-native';

import React, {useEffect, useRef} from 'react';
import Animated, {Easing, interpolateColor, useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';
import Svg, {Path} from 'react-native-svg';

import FloatingButtonGlass, {isFloatingButtonGlassAvailable} from './FloatingButtonGlass';
import {PressableWithoutFeedback} from './Pressable';
import Tooltip from './Tooltip';

const FAB_PATH = 'M12,3c0-1.1-0.9-2-2-2C8.9,1,8,1.9,8,3v5H3c-1.1,0-2,0.9-2,2c0,1.1,0.9,2,2,2h5v5c0,1.1,0.9,2,2,2c1.1,0,2-0.9,2-2v-5h5c1.1,0,2-0.9,2-2c0-1.1-0.9-2-2-2h-5V3z';
const SMALL_FAB_PATH =
    'M9.6 13.6002C9.6 14.4839 8.88366 15.2002 8 15.2002C7.11635 15.2002 6.4 14.4839 6.4 13.6002V9.6002H2.4C1.51635 9.6002 0.800003 8.88385 0.800003 8.0002C0.800003 7.11654 1.51635 6.4002 2.4 6.4002H6.4V2.4002C6.4 1.51654 7.11635 0.800196 8 0.800196C8.88366 0.800196 9.6 1.51654 9.6 2.4002V6.4002H13.6C14.4837 6.4002 15.2 7.11654 15.2 8.0002C15.2 8.88385 14.4837 9.6002 13.6 9.6002H9.6V13.6002Z';

const AnimatedPath = Animated.createAnimatedComponent(Path);

type FloatingActionButtonProps = WithRequiredSentryLabel & {
    /** Callback to fire on request to toggle the FloatingActionButton */
    onPress: (event: GestureResponderEvent | KeyboardEvent | undefined) => void;

    /** Callback to fire on a long press of the FloatingActionButton */
    onLongPress?: (event: GestureResponderEvent | KeyboardEvent | undefined) => Promise<void>;
    isActive: boolean;
    accessibilityLabel: string;
    role: Role;

    /** Styles for the round button itself, for a place that draws it at another size */
    buttonStyle?: StyleProp<ViewStyle>;
    ref?: ForwardedRef<HTMLDivElement | ComponentRef<typeof ViewType> | ComponentRef<typeof TextType>>;
};

function FloatingActionButton({onPress, onLongPress, isActive, accessibilityLabel, role, buttonStyle, ref, sentryLabel}: FloatingActionButtonProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const borderRadius = styles.floatingActionButton.borderRadius;
    const fabPressable = useRef<HTMLDivElement | ComponentRef<typeof ViewType> | ComponentRef<typeof TextType> | null>(null);
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const isLHBVisible = !shouldUseNarrowLayout;
    const isCompactLHB = useIsCompactLeftNavigationTabBar();
    // The plus button becomes the primary action when the separate scan button is hidden.
    const buttonDefaultBG = isCompactLHB ? theme.success : theme.buttonDefaultBG;
    const buttonHoveredBG = isCompactLHB ? theme.successHover : theme.buttonHoveredBG;
    const icon = isCompactLHB ? theme.textLight : theme.icon;
    // Only the FAB over the floating tab bar is glass. The LHB uses a solid fill, with primary colors when compact mode hides the receipt button.
    const shouldUseGlass = isFloatingButtonGlassAvailable && !isLHBVisible;
    const {translate} = useLocalize();

    const fabSize = isLHBVisible ? variables.iconSizeSmall : variables.iconSizeNormal;

    const sharedValue = useSharedValue(isActive ? 1 : 0);
    const isHovered = useSharedValue(false);
    const buttonRef = ref;

    useEffect(() => {
        sharedValue.set(
            withTiming(isActive ? 1 : 0, {
                duration: 340,
                easing: Easing.inOut(Easing.ease),
            }),
        );
    }, [isActive, sharedValue]);

    const animatedStyle = useAnimatedStyle(() => {
        const backgroundColor = isHovered.get() && !sharedValue.get() ? buttonHoveredBG : interpolateColor(sharedValue.get(), [0, 1], [buttonDefaultBG, buttonHoveredBG]);

        return {
            transform: [{rotate: `${sharedValue.get() * 135}deg`}],
            backgroundColor: shouldUseGlass ? 'transparent' : backgroundColor,
        };
    });

    const toggleFabAction = (event: GestureResponderEvent | KeyboardEvent | undefined) => {
        // Drop focus to avoid blue focus ring.
        fabPressable.current?.blur();
        onPress(event);
    };

    const longPressFabAction = (event: GestureResponderEvent | KeyboardEvent | undefined) => {
        // Only execute on narrow layout - prevent event from firing on wide screens
        if (isLHBVisible) {
            return;
        }
        // Drop focus to avoid blue focus ring.
        fabPressable.current?.blur();
        onLongPress?.(event);
    };

    return (
        <Tooltip text={translate('common.create')}>
            <PressableWithoutFeedback
                ref={(el) => {
                    fabPressable.current = el ?? null;
                    if (buttonRef && 'current' in buttonRef) {
                        buttonRef.current = el ?? null;
                    }
                }}
                style={[
                    styles.navigationTabBarFABItem,
                    styles.ph0,
                    // Prevent text selection on touch devices (e.g. on long press)
                    canUseTouchScreen() && styles.userSelectNone,
                    styles.flex1,
                ]}
                accessibilityLabel={accessibilityLabel}
                onPress={toggleFabAction}
                onLongPress={longPressFabAction}
                role={role}
                shouldUseHapticsOnLongPress
                testID="floating-action-button"
                sentryLabel={sentryLabel}
            >
                {({hovered}) => {
                    isHovered.set(hovered);

                    return (
                        <Animated.View
                            style={[
                                styles.floatingActionButton,
                                {borderRadius},
                                isLHBVisible && styles.floatingActionButtonSmall,
                                shouldUseGlass && styles.floatingActionButtonGlass,
                                buttonStyle,
                                animatedStyle,
                            ]}
                            testID="fab-animated-container"
                        >
                            {shouldUseGlass && <FloatingButtonGlass tintColor={isActive ? buttonHoveredBG : buttonDefaultBG} />}
                            <Svg
                                width={fabSize}
                                height={fabSize}
                                pointerEvents="none"
                            >
                                <AnimatedPath
                                    d={isLHBVisible ? SMALL_FAB_PATH : FAB_PATH}
                                    fill={icon}
                                />
                            </Svg>
                        </Animated.View>
                    );
                }}
            </PressableWithoutFeedback>
        </Tooltip>
    );
}

export default FloatingActionButton;
