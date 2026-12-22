// Lets a swipe that starts at the left or right edge of an Inbox row act on its chat: from the left edge it pins or unpins,
// from the right edge it marks the chat as read or unread. Every other swipe on the row is left to the swipe between the Inbox tabs.
import Icon from '@components/Icon';
import TabSwipeGestureContext from '@components/TabSwipeArea/TabSwipeGestureContext';
import Text from '@components/Text';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {markCommentAsUnread, readNewestAction, togglePinnedState} from '@libs/actions/Report';
import HapticFeedback from '@libs/HapticFeedback';
import {getLastComputedReportAttributes} from '@libs/ReportAttributesCache';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import React, {useContext} from 'react';
import {View} from 'react-native';
import {GestureDetector, useCompetingGestures, usePanGesture} from 'react-native-gesture-handler';
import Onyx from 'react-native-onyx';
import Animated, {clamp, useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import type EdgeSwipeProps from './types';

function EdgeSwipe({reportID, isPinned, isUnread, children}: EdgeSwipeProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();
    const tabSwipeGesture = useContext(TabSwipeGestureContext);
    const {accountID} = useCurrentUserPersonalDetails();
    const icons = useMemoizedLazyExpensifyIcons(['Pin', 'ChatBubbleUnread', 'Mail']);

    // Positive while the row is pulled right from its left edge, negative while it is pulled left from its right edge.
    const translateX = useSharedValue(0);
    const isArmed = useSharedValue(false);

    const togglePin = () => togglePinnedState(reportID, isPinned);

    const toggleRead = async () => {
        if (!reportID) {
            return;
        }
        if (isUnread) {
            readNewestAction(reportID, true, true);
            return;
        }
        const oneTransactionThreadReportID = getLastComputedReportAttributes().reports[reportID]?.oneTransactionThreadReportID;
        const [report, oneTransactionThreadReport] = await Promise.all([
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- an Inbox row is never inside a Search scope, so there is no snapshot to read
            Onyx.get(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`),
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- an Inbox row is never inside a Search scope, so there is no snapshot to read
            oneTransactionThreadReportID ? Onyx.get(`${ONYXKEYS.COLLECTION.REPORT}${oneTransactionThreadReportID}`) : undefined,
        ]);
        markCommentAsUnread({
            reportID,
            report,
            oneTransactionThreadReport,
            // A row does not hold the messages of its chat, and with none passed the chat is marked unread from its last visible message.
            reportActions: undefined,
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            reportAction: {} as ReportAction,
            currentUserAccountID: accountID,
        });
    };

    const vibrate = () => HapticFeedback.press();

    const leftEdgeSwipe = usePanGesture({
        block: tabSwipeGesture,
        hitSlop: {left: 0, width: CONST.LHN_EDGE_SWIPE.EDGE_WIDTH},
        activeOffsetX: CONST.LHN_EDGE_SWIPE.ACTIVATION_DISTANCE,
        failOffsetX: -CONST.LHN_EDGE_SWIPE.ACTIVATION_DISTANCE,
        failOffsetY: [-CONST.LHN_EDGE_SWIPE.VERTICAL_TOLERANCE, CONST.LHN_EDGE_SWIPE.VERTICAL_TOLERANCE],
        onUpdate: (event) => {
            'worklet';

            const distance = clamp(event.translationX, 0, CONST.LHN_EDGE_SWIPE.MAX_DISTANCE);
            translateX.set(distance);
            const shouldArm = distance >= CONST.LHN_EDGE_SWIPE.TRIGGER_DISTANCE;
            if (shouldArm && !isArmed.get()) {
                scheduleOnRN(vibrate);
            }
            isArmed.set(shouldArm);
        },
        onDeactivate: (event) => {
            'worklet';

            if (isArmed.get() && !event.canceled) {
                scheduleOnRN(togglePin);
            }
            isArmed.set(false);
            translateX.set(withTiming(0, {duration: CONST.LHN_EDGE_SWIPE.SETTLE_DURATION}));
        },
    });

    const rightEdgeSwipe = usePanGesture({
        block: tabSwipeGesture,
        hitSlop: {right: 0, width: CONST.LHN_EDGE_SWIPE.EDGE_WIDTH},
        activeOffsetX: -CONST.LHN_EDGE_SWIPE.ACTIVATION_DISTANCE,
        failOffsetX: CONST.LHN_EDGE_SWIPE.ACTIVATION_DISTANCE,
        failOffsetY: [-CONST.LHN_EDGE_SWIPE.VERTICAL_TOLERANCE, CONST.LHN_EDGE_SWIPE.VERTICAL_TOLERANCE],
        onUpdate: (event) => {
            'worklet';

            const distance = clamp(-event.translationX, 0, CONST.LHN_EDGE_SWIPE.MAX_DISTANCE);
            translateX.set(-distance);
            const shouldArm = distance >= CONST.LHN_EDGE_SWIPE.TRIGGER_DISTANCE;
            if (shouldArm && !isArmed.get()) {
                scheduleOnRN(vibrate);
            }
            isArmed.set(shouldArm);
        },
        onDeactivate: (event) => {
            'worklet';

            if (isArmed.get() && !event.canceled) {
                scheduleOnRN(toggleRead);
            }
            isArmed.set(false);
            translateX.set(withTiming(0, {duration: CONST.LHN_EDGE_SWIPE.SETTLE_DURATION}));
        },
    });

    const edgeSwipes = useCompetingGestures(leftEdgeSwipe, rightEdgeSwipe);

    const rowStyle = useAnimatedStyle(() => ({transform: [{translateX: translateX.get()}]}));
    const pinPanelStyle = useAnimatedStyle(() => ({opacity: translateX.get() > 0 ? 1 : 0}));
    const readPanelStyle = useAnimatedStyle(() => ({opacity: translateX.get() < 0 ? 1 : 0}));
    // The action is dimmed until the swipe is far enough to run it on release.
    const actionStyle = useAnimatedStyle(() => ({opacity: isArmed.get() ? 1 : variables.swipeActionIdleOpacity}));

    return (
        <View>
            <Animated.View style={[styles.lhnEdgeSwipePanel, styles.lhnEdgeSwipePinPanel, pinPanelStyle]}>
                <Animated.View style={[styles.lhnEdgeSwipeAction, actionStyle]}>
                    <Icon
                        src={icons.Pin}
                        fill={theme.textLight}
                    />
                    <Text
                        style={[styles.textMicroBold, styles.textWhite, styles.textAlignCenter]}
                        numberOfLines={1}
                    >
                        {translate(isPinned ? 'common.unPin' : 'common.pin')}
                    </Text>
                </Animated.View>
            </Animated.View>
            <Animated.View style={[styles.lhnEdgeSwipePanel, styles.lhnEdgeSwipeReadPanel, readPanelStyle]}>
                <Animated.View style={[styles.lhnEdgeSwipeAction, actionStyle]}>
                    <Icon
                        src={isUnread ? icons.Mail : icons.ChatBubbleUnread}
                        fill={theme.textLight}
                    />
                    <Text
                        style={[styles.textMicroBold, styles.textWhite, styles.textAlignCenter]}
                        numberOfLines={1}
                    >
                        {translate(isUnread ? 'reportActionContextMenu.markAsRead' : 'reportActionContextMenu.markAsUnread')}
                    </Text>
                </Animated.View>
            </Animated.View>
            <GestureDetector gesture={edgeSwipes}>
                {/* The row dims while it is pressed, and its own background keeps the action from showing through it. */}
                <Animated.View style={[styles.lhnEdgeSwipeRow, rowStyle]}>{children}</Animated.View>
            </GestureDetector>
        </View>
    );
}

export default EdgeSwipe;
