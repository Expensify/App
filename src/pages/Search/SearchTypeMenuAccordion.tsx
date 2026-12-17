import Accordion from '@components/Accordion';
import Badge from '@components/Badge';
import Icon from '@components/Icon';
import NavigationSectionHeader from '@components/Navigation/NavigationSectionHeader';
import {useSearchSidebarCollapse, useSearchSidebarCollapseFadeStyle} from '@components/Navigation/SearchSidebarCollapseStore';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';

import useAccordionAnimation from '@hooks/useAccordionAnimation';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import type {SharedValue} from 'react-native-reanimated';

import React, {useLayoutEffect} from 'react';
import {View} from 'react-native';
import Animated, {useAnimatedReaction, useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';

type SearchTypeMenuAccordionProps = ChildrenProps & {
    title: string;
    isExpanded: boolean;
    badgeText?: string;
    onSectionHeaderPress: () => void;
};

type AnimatedBadgeProps = {
    text: string;
    isExpanded: SharedValue<boolean>;
};

const ANIMATED_TRANSITION_DURATION = CONST.ANIMATED_TRANSITION;

function getBadgeOpacity(isExpanded: boolean) {
    return Number(!isExpanded);
}

function getBadgeOffsetY(isExpanded: boolean): `${number}%` | number {
    return isExpanded ? '50%' : 0;
}

function getArrowRotation(isExpanded: boolean) {
    return isExpanded ? 0 : 180;
}

function AnimatedBadge({text, isExpanded}: AnimatedBadgeProps) {
    const styles = useThemeStyles();

    const badgeOpacity = useSharedValue(getBadgeOpacity(isExpanded.get()));
    const badgeOffsetY = useSharedValue(getBadgeOffsetY(isExpanded.get()));

    useAnimatedReaction(
        () => isExpanded.get(),
        (isExpandedValue) => {
            badgeOpacity.set(withTiming(getBadgeOpacity(isExpandedValue), {duration: ANIMATED_TRANSITION_DURATION}));
            badgeOffsetY.set(withTiming(getBadgeOffsetY(isExpandedValue), {duration: ANIMATED_TRANSITION_DURATION}));
        },
    );

    const badgeAnimatedStyle = useAnimatedStyle(() => ({
        opacity: badgeOpacity.get(),
        transform: [{translateY: badgeOffsetY.get()}],
    }));

    return (
        <Animated.View style={badgeAnimatedStyle}>
            <Badge
                text={text}
                badgeStyles={[styles.searchSectionBadge, styles.ml0]}
                success
                isCondensed
            />
        </Animated.View>
    );
}

function SearchTypeMenuAccordion({title, isExpanded, badgeText, children, onSectionHeaderPress}: SearchTypeMenuAccordionProps) {
    const icons = useMemoizedLazyExpensifyIcons(['UpArrow']);
    const theme = useTheme();
    const styles = useThemeStyles();
    const {isAccordionExpanded, shouldAnimateAccordionSection} = useAccordionAnimation(isExpanded);
    const {isVisuallyCollapsed} = useSearchSidebarCollapse();
    const headerFadeAnimatedStyle = useSearchSidebarCollapseFadeStyle();

    useLayoutEffect(() => {
        isAccordionExpanded.set(isExpanded);
    }, [isAccordionExpanded, isExpanded, isVisuallyCollapsed]);

    const arrowRotation = useSharedValue(getArrowRotation(isExpanded));

    useAnimatedReaction(
        () => isAccordionExpanded.get(),
        (isExpandedValue) => {
            const rotateDegree = getArrowRotation(isExpandedValue);
            arrowRotation.set(withTiming(rotateDegree, {duration: ANIMATED_TRANSITION_DURATION}));
        },
    );

    const arrowAnimatedStyle = useAnimatedStyle(() => ({transform: [{rotate: `${arrowRotation.get()}deg`}]}));

    return (
        <View>
            {isVisuallyCollapsed ? (
                <View
                    style={[styles.flexRow, styles.searchTypeMenuAccordionPadding, styles.gap2, styles.alignItemsCenter, styles.br2]}
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                >
                    <View style={styles.searchTypeMenuAccordionCollapsedDividerContainer}>
                        <View style={styles.searchTypeMenuAccordionCollapsedDivider} />
                    </View>
                </View>
            ) : (
                <PressableWithoutFeedback
                    onPress={onSectionHeaderPress}
                    style={styles.br2}
                    role={CONST.ROLE.BUTTON}
                    accessibilityLabel={title}
                    sentryLabel={CONST.SENTRY_LABEL.ACCORDION_SECTION.TOGGLE}
                    hoverStyle={styles.hoveredComponentBG}
                >
                    <NavigationSectionHeader>
                        <Animated.View style={[styles.flex1, headerFadeAnimatedStyle]}>
                            <NavigationSectionHeader.Title>{title}</NavigationSectionHeader.Title>
                        </Animated.View>
                        <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap1]}>
                            {!!badgeText && (
                                <Animated.View style={headerFadeAnimatedStyle}>
                                    <AnimatedBadge
                                        text={badgeText}
                                        isExpanded={isAccordionExpanded}
                                    />
                                </Animated.View>
                            )}
                            <Animated.View style={headerFadeAnimatedStyle}>
                                <View style={styles.searchTypeMenuAccessoryBox}>
                                    <Animated.View style={arrowAnimatedStyle}>
                                        <Icon
                                            fill={theme.icon}
                                            src={icons.UpArrow}
                                            width={variables.iconSizeSmall}
                                            height={variables.iconSizeSmall}
                                        />
                                    </Animated.View>
                                </View>
                            </Animated.View>
                        </View>
                    </NavigationSectionHeader>
                </PressableWithoutFeedback>
            )}
            <Accordion
                isExpanded={isAccordionExpanded}
                isToggleTriggered={shouldAnimateAccordionSection}
            >
                {children}
            </Accordion>
        </View>
    );
}

export default SearchTypeMenuAccordion;
