import useHorizontalSafeAreaReach from '@components/HorizontalSafeArea/useHorizontalSafeAreaReach';
import ScrollView from '@components/ScrollView';

import useScrollEventEmitter from '@hooks/useScrollEventEmitter';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import type {LayoutChangeEvent} from 'react-native';

import React, {useEffect, useRef, useState} from 'react';
import {useSharedValue} from 'react-native-reanimated';

import type {TabLayouts, TabSelectorBaseProps} from './types';

import getBackgroundColor from './getBackground';
import getOpacity from './getOpacity';
import TabBarAccessibilityContainer, {SHOULD_TAKE_CONTENT_STYLE} from './TabBarAccessibilityContainer';
import {useTabSelectorActions, useTabSelectorState} from './TabSelectorContext';
import TabSelectorItem from './TabSelectorItem';
import TabSelectorScrollFade from './TabSelectorScrollFade';
import TabSelectorSwipePill from './TabSelectorSwipePill';

/**
 * Navigation-agnostic tab selector UI that renders a row of TabSelectorItem components.
 *
 * This component owns the shared layout, width/position measurements, and animation helpers
 * (getOpacity / getBackgroundColor). It is reused by both navigation-based TabSelector and
 * inline tab selectors like SplitExpensePage.
 */
function TabSelectorBase<K extends string = string>({
    tabs,
    activeTabKey,
    onTabPress = () => {},
    onLongTabPress,
    onActiveTabPress = () => {},
    position,
    swipeProgress,
    shouldShowLabelWhenInactive = true,
    equalWidth = false,
    contentContainerStyles,
    tabButtonStyles,
    shouldShowScrollFade = false,
    itemRole,
    itemGroupAccessibilityLabel,
}: TabSelectorBaseProps<K>) {
    const theme = useTheme();
    const styles = useThemeStyles();

    const routesLength = tabs.length;

    const defaultAffectedAnimatedTabs = Array.from({length: routesLength}, (_v, i) => i);
    const [affectedAnimatedTabs, setAffectedAnimatedTabs] = useState(defaultAffectedAnimatedTabs);

    const {containerRef} = useTabSelectorState();
    const {onContainerLayout, onContainerScroll, getContainerX} = useTabSelectorActions();
    // A row that remounts under a provider which outlives it (like the Rules page's row, rendered once per tab) mounts
    // where the previous row was scrolled. Scrolling it there after layout instead shows it at the beginning for a few
    // frames on Android.
    const [initialContentOffset] = useState(() => ({x: getContainerX(), y: 0}));
    const triggerScrollEvent = useScrollEventEmitter();
    // The row's ScrollView reaches the screen edge by this much, so a tab scrolled under the horizontal safe area
    // doesn't count as visible.
    const safeAreaReach = useHorizontalSafeAreaReach();

    const activeIndex = tabs.findIndex((tab) => tab.key === activeTabKey);

    // The measurements change on every scroll frame, so they live in a ref and only the fade visibility is state
    const scrollMetricsRef = useRef({offset: 0, viewportWidth: 0, contentWidth: 0});
    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(false);

    const tabLayoutsRef = useRef<TabLayouts>({});
    const tabLayouts = useSharedValue<TabLayouts>({});
    // Tabs keep their own background until the pill has a place to show at, so the selected tab never shows without one.
    const [isSwipePillPlaced, setIsSwipePillPlaced] = useState(false);

    const saveTabLayout = (tabKey: K, event: LayoutChangeEvent) => {
        const {x, width} = event.nativeEvent.layout;
        tabLayoutsRef.current = {...tabLayoutsRef.current, [tabKey]: {x, width}};
        tabLayouts.set(tabLayoutsRef.current);
        if (tabKey === activeTabKey) {
            setIsSwipePillPlaced(true);
        }
    };

    const updateScrollFade = (metrics: Partial<typeof scrollMetricsRef.current>) => {
        if (!shouldShowScrollFade) {
            return;
        }
        const {offset, viewportWidth, contentWidth} = {...scrollMetricsRef.current, ...metrics};
        scrollMetricsRef.current = {offset, viewportWidth, contentWidth};
        setCanScrollLeft(offset > 1);
        setCanScrollRight(offset + viewportWidth < contentWidth - 1);
    };

    // After a tab change, reset affectedAnimatedTabs once the transition is done so
    // tabs settle back into the default animated state.
    useEffect(() => {
        const timerID = setTimeout(() => {
            setAffectedAnimatedTabs(defaultAffectedAnimatedTabs);
        }, CONST.ANIMATED_TRANSITION);

        return () => clearTimeout(timerID);
    }, [defaultAffectedAnimatedTabs, activeIndex]);

    const isTabList = itemRole !== CONST.ROLE.RADIO;
    const contentStyle = [styles.tabSelectorContentContainer, equalWidth && styles.w100, contentContainerStyles];
    const shouldTabBarTakeContentStyle = isTabList && SHOULD_TAKE_CONTENT_STYLE;

    return (
        <>
            <ScrollView
                scrollEventThrottle={CONST.TIMING.MIN_SMOOTH_SCROLL_EVENT_THROTTLE}
                onLayout={(e) => {
                    onContainerLayout(e, safeAreaReach);
                    updateScrollFade({viewportWidth: e.nativeEvent.layout.width});
                }}
                onContentSizeChange={(contentWidth) => updateScrollFade({contentWidth})}
                onScroll={(e) => {
                    onContainerScroll(e);
                    triggerScrollEvent();
                    updateScrollFade({offset: e.nativeEvent.contentOffset.x});
                }}
                ref={containerRef}
                // Radio items get their group from the caller
                role={isTabList ? CONST.ROLE.TABLIST : undefined}
                contentOffset={initialContentOffset}
                style={styles.scrollableTabSelector}
                // On iOS a horizontal ScrollView lays out its content along an unbounded main axis, so flex-1 tabs
                // (equalWidth) divide their intrinsic content width instead of the viewport. Giving the content
                // container a definite width lets the flex children split it evenly. Scoped to equalWidth so normal
                // overflowing/scrollable tab rows are not constrained.
                // The iOS tab bar container takes the content style. flexGrow stays here so short rows still fill the
                // viewport, and so does the definite width for equalWidth
                contentContainerStyle={shouldTabBarTakeContentStyle ? [styles.flexGrow1, equalWidth && styles.w100] : contentStyle}
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                <TabBarAccessibilityContainer
                    isTabList={isTabList}
                    style={contentStyle}
                >
                    {!!swipeProgress && (
                        <TabSelectorSwipePill
                            activeTabKey={activeTabKey}
                            swipeProgress={swipeProgress}
                            tabLayouts={tabLayouts}
                        />
                    )}
                    {tabs.map((tab, index) => {
                        const isActive = index === activeIndex;
                        const activeOpacity = getOpacity({
                            routesLength,
                            tabIndex: index,
                            active: true,
                            affectedTabs: affectedAnimatedTabs,
                            position,
                            isActive,
                        });
                        const inactiveOpacity = getOpacity({
                            routesLength,
                            tabIndex: index,
                            active: false,
                            affectedTabs: affectedAnimatedTabs,
                            position,
                            isActive,
                        });
                        const backgroundColor = getBackgroundColor({
                            routesLength,
                            tabIndex: index,
                            affectedTabs: affectedAnimatedTabs,
                            theme,
                            position,
                            isActive,
                        });

                        const handlePress = () => {
                            if (tab.isDisabled) {
                                tab.disabledAction?.();
                                return;
                            }
                            if (isActive) {
                                onActiveTabPress(tab.key);
                                return;
                            }
                            setAffectedAnimatedTabs([activeIndex, index]);
                            onTabPress(tab.key);
                        };

                        return (
                            <TabSelectorItem
                                tabKey={tab.key}
                                key={tab.key}
                                tabRef={tab.tabRef}
                                icon={tab.icon}
                                title={tab.title}
                                onPress={handlePress}
                                // Only wire the secondary interaction for tabs that opt in. Otherwise every tab would
                                // suppress the native browser right-click menu on web (see PressableWithSecondaryInteraction).
                                onLongPress={onLongTabPress && tab.shouldEnableLongPress ? () => onLongTabPress(tab.key) : undefined}
                                activeOpacity={activeOpacity}
                                inactiveOpacity={inactiveOpacity}
                                backgroundColor={swipeProgress && isSwipePillPlaced ? 'transparent' : backgroundColor}
                                swipeProgress={swipeProgress}
                                onLayout={swipeProgress ? (event) => saveTabLayout(tab.key, event) : undefined}
                                isActive={isActive}
                                testID={tab.testID}
                                sentryLabel={tab.sentryLabel}
                                shouldShowLabelWhenInactive={shouldShowLabelWhenInactive}
                                equalWidth={equalWidth}
                                tabButtonStyles={tabButtonStyles}
                                role={itemRole}
                                groupAccessibilityLabel={itemGroupAccessibilityLabel}
                                badgeText={tab.badgeText}
                                isBadgeCondensed={tab.isBadgeCondensed}
                                badgeStyles={tab.badgeStyles}
                                isBadgeError={tab.isBadgeError}
                                shouldShowRedDotIndicator={tab.shouldShowRedDotIndicator}
                                pendingAction={tab.pendingAction}
                                isDisabled={tab.isDisabled}
                                disabledAction={tab.disabledAction}
                                badgeEducationalTooltipProps={tab.badgeEducationalTooltipProps}
                            />
                        );
                    })}
                </TabBarAccessibilityContainer>
            </ScrollView>
            {shouldShowScrollFade && canScrollLeft && <TabSelectorScrollFade side="left" />}
            {shouldShowScrollFade && canScrollRight && <TabSelectorScrollFade side="right" />}
        </>
    );
}

TabSelectorBase.displayName = 'TabSelectorBase';

export default TabSelectorBase;
