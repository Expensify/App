/** Keeps feedback visible for its own lifetime while the primary action can change underneath it. */
import {usePaymentAnimationsContext} from '@components/PaymentAnimationsContext';

import type {PaymentAnimation} from '@hooks/usePaymentAnimations';
import useStyleUtils from '@hooks/useStyleUtils';

import variables from '@styles/variables';

import type {ReactNode} from 'react';

import React from 'react';
import Animated, {css} from 'react-native-reanimated';

import ReportHeaderActionFeedback from './ReportHeaderActionFeedback';

type ReportHeaderPrimaryActionSlotProps = {
    feedback: PaymentAnimation | undefined;
    /** Preserves the measured width of the action being replaced, in px. */
    minWidth: number;
    children: ReactNode;
};

const hideAnimation = css.keyframes({
    from: {opacity: 1, transform: [{scale: 1}]},
    to: {opacity: 0, transform: [{scale: 0}]},
});
const collapseAnimation = css.keyframes({
    from: {height: variables.componentSizeNormal},
    to: {height: 0},
});

function ReportHeaderPrimaryActionSlot({feedback, minWidth, children}: ReportHeaderPrimaryActionSlotProps) {
    const StyleUtils = useStyleUtils();
    const {isLoading, isExiting, isCollapsing, exitDuration, collapseDuration, onAnimationComplete} = usePaymentAnimationsContext();

    if (!feedback) {
        return children;
    }

    return (
        <Animated.View
            key={feedback.id}
            style={[
                StyleUtils.getMinimumWidth(minWidth),
                {
                    animationName: isCollapsing ? collapseAnimation : 'none',
                    animationDuration: collapseDuration,
                    animationFillMode: 'forwards',
                },
            ]}
            onCSSAnimationEnd={({animationName}) => {
                if (!isCollapsing || animationName !== collapseAnimation.name) {
                    return;
                }
                onAnimationComplete(feedback.id, 'collapsing');
            }}
        >
            <Animated.View
                style={{
                    opacity: isCollapsing ? 0 : 1,
                    animationName: isExiting ? hideAnimation : 'none',
                    animationDuration: exitDuration,
                    animationTimingFunction: 'linear',
                    animationFillMode: 'forwards',
                }}
                onCSSAnimationEnd={({animationName}) => {
                    if (!isExiting || animationName !== hideAnimation.name) {
                        return;
                    }
                    onAnimationComplete(feedback.id, 'exiting');
                }}
            >
                <ReportHeaderActionFeedback
                    feedback={feedback}
                    isLoading={isLoading}
                />
            </Animated.View>
        </Animated.View>
    );
}

export default ReportHeaderPrimaryActionSlot;
