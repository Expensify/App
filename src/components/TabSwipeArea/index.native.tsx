// Lets a horizontal swipe over the content below a tab row drag the next or previous tab in with the finger.
// The neighbor mounts when the swipe starts and stays mounted when it lands, so nothing is swapped at the end of the slide.
// The tab opens only after the slide, through the same handler as a tab press, so no navigation runs during the animation.
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import CONST from '@src/CONST';

import type {PanGestureConfig} from 'react-native-gesture-handler';

import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';
import {GestureDetector, usePanGesture} from 'react-native-gesture-handler';
import {cancelAnimation, clamp, Easing, useAnimatedReaction, useDerivedValue, useSharedValue, withTiming} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import type {TabSwipeAreaProps, TabSwipeDirection} from './types';

import TabPane from './TabPane';
import TabSwipeGestureContext from './TabSwipeGestureContext';

type Pane<TTab> = {
    /** Place of the pane in the row. It is also its key, so a tab press reuses the pane and a swipe moves on to the next one. */
    slot: number;
    tab: TTab;
};

type Panes<TTab> = {
    current: Pane<TTab>;

    /** The neighbors the running swipe has shown so far */
    peeked: Array<Pane<TTab>>;

    /** `activeTab` of the last render, to tell a change made outside the swipe */
    lastActiveTab: TTab;
};

function TabSwipeArea<TTab extends string | undefined>({activeTab, previousTab, nextTab, isEnabled, topInset, renderTab, openTab, onSwipeStart, swipeProgress}: TabSwipeAreaProps<TTab>) {
    const styles = useThemeStyles();
    const {windowWidth} = useWindowDimensions();

    const [panes, setPanes] = useState<Panes<TTab>>({current: {slot: 0, tab: activeTab}, peeked: [], lastActiveTab: activeTab});

    // Rows must not take a tap while the content slides to the other tab.
    const [isLanding, setIsLanding] = useState(false);

    if (panes.lastActiveTab !== activeTab) {
        const hasSwipeOpenedTab = panes.current.tab === activeTab;
        setPanes(hasSwipeOpenedTab ? {...panes, lastActiveTab: activeTab} : {current: {slot: panes.current.slot, tab: activeTab}, peeked: [], lastActiveTab: activeTab});
    }

    const position = useSharedValue(0);
    const currentSlot = useSharedValue(0);
    const hasPreviousTab = useSharedValue(previousTab !== undefined);
    const hasNextTab = useSharedValue(nextTab !== undefined);
    const isDragging = useSharedValue(false);

    // Holds back a new swipe until the pane the last one landed on is the current one.
    const isLandingOnUI = useSharedValue(false);
    // A swipe that started too early, and takes over as soon as the landing is done.
    const isHeldBack = useSharedValue(false);
    const dragStartPosition = useSharedValue(0);
    const dragStartTranslation = useSharedValue(0);
    const peekedDirection = useSharedValue<TabSwipeDirection | 0>(0);

    // The slide ends after the render its gesture callback was created in, so it reads the latest props from here.
    const latestProps = useRef({previousTab, nextTab, openTab});
    useEffect(() => {
        latestProps.current = {previousTab, nextTab, openTab};
        hasPreviousTab.set(previousTab !== undefined);
        hasNextTab.set(nextTab !== undefined);
    }, [previousTab, nextTab, openTab, hasPreviousTab, hasNextTab]);

    const {current, peeked} = panes;

    // The slot and the tabs around it change together, so the tab row never sees the new tab with the old slot.
    const swipeTabs = useSharedValue<{slot: number; tab: string | undefined; previousTab: string | undefined; nextTab: string | undefined}>({
        slot: current.slot,
        tab: current.tab,
        previousTab,
        nextTab,
    });
    useEffect(() => {
        swipeTabs.set({slot: current.slot, tab: current.tab, previousTab, nextTab});
    }, [current.slot, current.tab, previousTab, nextTab, swipeTabs]);

    useAnimatedReaction(
        () => {
            const tabs = swipeTabs.get();
            const offset = position.get() - tabs.slot;
            if (offset === 0) {
                return {from: tabs.tab, to: undefined, ratio: 0};
            }
            const to = offset > 0 ? tabs.nextTab : tabs.previousTab;
            return {from: tabs.tab, to, ratio: to === undefined ? 0 : Math.min(Math.abs(offset), 1)};
        },
        (progress) => swipeProgress?.set(progress),
    );

    // Without the area nothing updates the progress, and the tab row has to go by its active tab again.
    useEffect(() => () => swipeProgress?.set(null), [swipeProgress]);

    useEffect(() => {
        currentSlot.set(current.slot);
        position.set(current.slot);
        isDragging.set(false);
        isLandingOnUI.set(false);
        // eslint-disable-next-line rulesdir/prefer-narrow-hook-dependencies -- a new object with the same slot has to move the content back
    }, [current, currentSlot, position, isDragging, isLandingOnUI]);

    // Opening a tab can end up on another one or do nothing, and the area must not stay on a tab that never opened.
    const isWaitingForTab = current.tab !== activeTab;
    useEffect(() => {
        if (!isWaitingForTab) {
            return;
        }
        const timeoutID = setTimeout(
            () => setPanes((previous) => ({current: {slot: previous.current.slot, tab: previous.lastActiveTab}, peeked: [], lastActiveTab: previous.lastActiveTab})),
            CONST.TAB_SWIPE.MAX_TAB_OPEN_WAIT,
        );
        return () => clearTimeout(timeoutID);
    }, [isWaitingForTab]);

    const getNeighbor = (direction: TabSwipeDirection) => (direction === 1 ? latestProps.current.nextTab : latestProps.current.previousTab);

    const peekTab = (direction: TabSwipeDirection) => {
        const tab = getNeighbor(direction);
        if (tab === undefined) {
            return;
        }
        setPanes((previous) => {
            const slot = previous.current.slot + direction;
            return previous.peeked.some((pane) => pane.slot === slot) ? previous : {...previous, peeked: [...previous.peeked, {slot, tab}]};
        });
    };

    const removePeekedTabs = () => {
        setPanes((previous) => (previous.peeked.length > 0 ? {...previous, peeked: []} : previous));
    };

    const finishSwipe = (direction: TabSwipeDirection) => {
        setIsLanding(false);
        const tab = getNeighbor(direction);
        if (tab === undefined) {
            // The tab went away during the slide. A new object makes the effect above move the content back.
            setPanes((previous) => ({...previous, current: {...previous.current}, peeked: []}));
            return;
        }
        setPanes((previous) => ({...previous, current: {slot: previous.current.slot + direction, tab}, peeked: []}));
        latestProps.current.openTab(tab);
    };

    const hitSlop = useDerivedValue(() => ({top: -(topInset?.get() ?? 0)}));
    const settleConfig = {duration: CONST.TAB_SWIPE.SETTLE_DURATION, easing: Easing.out(Easing.cubic)};

    const startDrag = (translationX: number) => {
        'worklet';

        // Stops a slide back that is still running, so the finger picks the content up where it is.
        cancelAnimation(position);
        isDragging.set(true);
        dragStartPosition.set(position.get());
        dragStartTranslation.set(translationX);
        const direction = translationX < 0 ? 1 : -1;
        peekedDirection.set(direction);
        scheduleOnRN(peekTab, direction);
        if (onSwipeStart) {
            scheduleOnRN(onSwipeStart);
        }
    };

    const swipeGesture = usePanGesture({
        enabled: isEnabled,
        // A scroll that drifts sideways has to stay a scroll, so the swipe gives up on a small vertical move.
        activeOffsetX: [-CONST.TAB_SWIPE.ACTIVATION_DISTANCE, CONST.TAB_SWIPE.ACTIVATION_DISTANCE],
        failOffsetY: [-CONST.TAB_SWIPE.VERTICAL_TOLERANCE, CONST.TAB_SWIPE.VERTICAL_TOLERANCE],
        // The types only take a shared value per edge, but the gesture follows a shared value only when it is the whole hitSlop.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- see above
        hitSlop: hitSlop as unknown as PanGestureConfig['hitSlop'],
        onActivate: (event) => {
            isHeldBack.set(isLandingOnUI.get());
            if (isHeldBack.get()) {
                return;
            }
            startDrag(event.translationX);
        },
        onUpdate: (event) => {
            if (isHeldBack.get() && !isLandingOnUI.get()) {
                isHeldBack.set(false);
                startDrag(event.translationX);
            }
            if (!isDragging.get()) {
                return;
            }
            const dragged = (dragStartTranslation.get() - event.translationX) / windowWidth;
            const offset = clamp(dragStartPosition.get() + dragged - currentSlot.get(), -1, 1);
            const direction = offset > 0 ? 1 : -1;
            const hasTab = direction === 1 ? hasNextTab.get() : hasPreviousTab.get();
            position.set(currentSlot.get() + (hasTab ? offset : offset * CONST.TAB_SWIPE.EDGE_RESISTANCE));

            // The finger can turn around and pull in the tab on the other side.
            if (offset !== 0 && peekedDirection.get() !== direction) {
                peekedDirection.set(direction);
                scheduleOnRN(peekTab, direction);
            }
        },
        onDeactivate: (event) => {
            isHeldBack.set(false);
            if (!isDragging.get()) {
                return;
            }
            isDragging.set(false);
            const offset = position.get() - currentSlot.get();
            const direction = offset > 0 ? 1 : -1;
            const hasTab = direction === 1 ? hasNextTab.get() : hasPreviousTab.get();

            // Positive when the finger moves toward the peeked tab. A flick back keeps the current tab however far it was dragged.
            const velocity = -event.velocityX * direction;
            const isFlick = Math.abs(velocity) >= CONST.TAB_SWIPE.MIN_VELOCITY;
            const shouldOpenTab = isFlick ? velocity > 0 : Math.abs(offset) >= CONST.TAB_SWIPE.MIN_DISTANCE_RATIO;
            if (event.canceled || !hasTab || offset === 0 || !shouldOpenTab) {
                position.set(
                    withTiming(currentSlot.get(), settleConfig, (isFinished) => {
                        if (!isFinished) {
                            return;
                        }
                        scheduleOnRN(removePeekedTabs);
                    }),
                );
                return;
            }
            isLandingOnUI.set(true);
            scheduleOnRN(setIsLanding, true);
            position.set(
                withTiming(currentSlot.get() + direction, settleConfig, (isFinished) => {
                    if (!isFinished) {
                        scheduleOnRN(setIsLanding, false);
                        return;
                    }
                    scheduleOnRN(finishSwipe, direction);
                }),
            );
        },
    });

    // The gesture is a new object after some renders, but a row only needs its tag, which never changes. Keeping the first one
    // saves every row a render.
    const [gestureForContent] = useState(swipeGesture);

    return (
        <TabSwipeGestureContext value={gestureForContent}>
            <GestureDetector gesture={swipeGesture}>
                <View
                    style={styles.flex1}
                    collapsable={false}
                >
                    {[current, ...peeked].map((pane) => (
                        <TabPane
                            key={pane.slot}
                            slot={pane.slot}
                            position={position}
                            isCurrent={pane === current}
                            isTouchable={pane === current && !isLanding}
                        >
                            {renderTab(pane.tab, pane === current && !isWaitingForTab)}
                        </TabPane>
                    ))}
                </View>
            </GestureDetector>
        </TabSwipeGestureContext>
    );
}

export default TabSwipeArea;
