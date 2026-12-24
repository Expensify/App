/** Short dark pill at the bottom of the camera viewfinder that shows a status message after an icon or spinner. */
import Text from '@components/Text';

import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import type {ReactNode} from 'react';

import React from 'react';
import {View} from 'react-native';
import Animated, {FadeIn, FadeOut} from 'react-native-reanimated';

type ReceiptStatusPillProps = {
    /** Shown before the message, such as an icon or a spinner */
    children?: ReactNode;

    message: string;

    /** Milliseconds before the pill fades in, so a status that clears quickly never flashes on screen */
    appearDelayMs?: number;

    /** Shown after the message, such as a link the user can tap */
    action?: ReactNode;

    /** Whether screen readers read the message out when it appears or changes. Defaults to true */
    shouldAnnounce?: boolean;
};

function ReceiptStatusPill({children, message, appearDelayMs = 0, action, shouldAnnounce = true}: ReceiptStatusPillProps) {
    const styles = useThemeStyles();

    return (
        <View
            style={styles.receiptEnhancementToastContainer}
            // Taps pass through to the camera, except on the action.
            pointerEvents={action ? 'box-none' : 'none'}
        >
            <Animated.View
                entering={FadeIn.delay(appearDelayMs)}
                exiting={FadeOut}
                style={[styles.growlNotificationBox, styles.ph4, styles.pv3]}
                role={shouldAnnounce ? CONST.ROLE.STATUS : undefined}
                accessibilityLiveRegion={shouldAnnounce ? 'polite' : 'none'}
            >
                {children}
                <Text style={styles.productTrainingTooltipText}>{message}</Text>
                {action}
            </Animated.View>
        </View>
    );
}

export default ReceiptStatusPill;
