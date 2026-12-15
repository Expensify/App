/** Keeps feedback visible for its own lifetime while the primary action can change underneath it. */
import {usePaymentAnimationsContext} from '@components/PaymentAnimationsContext';

import useHomeTodoReview from '@hooks/useHomeTodoReview';
import useOnyxState from '@hooks/useOnyxState';
import type {PaymentAnimation} from '@hooks/usePaymentAnimations';
import useStyleUtils from '@hooks/useStyleUtils';

import DateUtils from '@libs/DateUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {isHomeTodoResultAnimation} from '@libs/HomeTodoReviewUtils';
import {getMostRecentActiveDEWApproveFailedAction, getMostRecentActiveDEWSubmitFailedAction} from '@libs/ReportActionsUtils';

import variables from '@styles/variables';

import {clearPendingExpenseAction} from '@userActions/IOU/ReportWorkflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';

import type {ReactElement} from 'react';

import React, {useEffect, useEffectEvent, useState} from 'react';
import Animated, {css, useReducedMotion} from 'react-native-reanimated';

import ReportHeaderActionFeedback from './ReportHeaderActionFeedback';

type ReportHeaderPrimaryActionSlotProps = {
    reportID: string | undefined;
    backTo?: Route;
    feedback: PaymentAnimation | undefined;
    /** Preserves the measured width of the action being replaced, in px. */
    minWidth: number;
    children: ReactElement | null;
};

type ActiveReportHeaderFeedbackSlotProps = ReportHeaderPrimaryActionSlotProps & {feedback: PaymentAnimation};

const hideAnimation = css.keyframes({
    from: {opacity: 1, transform: [{scale: 1}]},
    to: {opacity: 0, transform: [{scale: 0}]},
});
const collapseAnimation = css.keyframes({
    from: {height: variables.componentSizeNormal},
    to: {height: 0},
});

function ActiveReportHeaderFeedbackSlot({reportID, backTo, feedback, minWidth, children}: ActiveReportHeaderFeedbackSlotProps) {
    const StyleUtils = useStyleUtils();
    const isReducedMotionEnabled = useReducedMotion();
    const {stopFeedback} = usePaymentAnimationsContext();
    const attempt = feedback.attempt;
    const isSubmitting = feedback.type === 'submitted';
    const {homeTodoReview, isInHomeTodoReview: isReviewingHomeTodo} = useHomeTodoReview(reportID, backTo);
    const isHomeTodoResult =
        isReviewingHomeTodo &&
        isHomeTodoResultAnimation(homeTodoReview?.searchKey, {
            isApprovedAnimationRunning: feedback.type === 'approved',
            isPaidAnimationRunning: feedback.type === 'paid',
            isSubmittingAnimationRunning: isSubmitting,
        });

    const [initialReportID] = useState(reportID);
    const [isShowingSubmitLoading, setIsShowingSubmitLoading] = useState(isSubmitting && !isHomeTodoResult);
    const [isCollapsing, setIsCollapsing] = useState(false);

    const previousFailureActionIDs = new Set(attempt?.previousFailureActionIDs);
    // A slow request can overestimate clock skew, so a failure from this attempt can predate startedAt.
    const failureCutoff = attempt?.startedAt ? DateUtils.subtractMillisecondsFromDateTime(attempt.startedAt, CONST.REPORT_ACTION_ATTEMPT_SKEW_TOLERANCE) : undefined;
    const onyxReportID = getNonEmptyStringOnyxID(reportID);
    const {didSubmissionFail, hasFailed, isAwaitingValidation} = useOnyxState((state) => {
        if (!isSubmitting && !attempt) {
            return {didSubmissionFail: false, hasFailed: false, isAwaitingValidation: false};
        }

        const metadata = state[`${ONYXKEYS.COLLECTION.REPORT_METADATA}${onyxReportID}`];
        const didFailSubmission = isSubmitting && metadata?.pendingExpenseAction === CONST.EXPENSE_PENDING_ACTION.SUBMIT_FAILED;
        if (!attempt) {
            return {didSubmissionFail: didFailSubmission, hasFailed: didFailSubmission, isAwaitingValidation: false};
        }

        const outcome = metadata?.actionFeedback?.[attempt.reportActionID];
        const actions = state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${onyxReportID}`];
        const failure = isSubmitting ? getMostRecentActiveDEWSubmitFailedAction(actions) : getMostRecentActiveDEWApproveFailedAction(actions);
        const hasNewWorkflowFailure = !!failure && !previousFailureActionIDs.has(failure.reportActionID) && (!failureCutoff || failure.created >= failureCutoff);
        return {
            didSubmissionFail: didFailSubmission,
            hasFailed: didFailSubmission || hasNewWorkflowFailure || !!(outcome?.isSettled && !outcome.isSuccessful),
            isAwaitingValidation: !outcome?.isSettled,
        };
    });
    const isWrongReport = initialReportID !== reportID || (!!attempt && attempt.reportID !== reportID) || (!!feedback.reportID && feedback.reportID !== reportID);
    const shouldShowFeedback = !isWrongReport && !hasFailed;
    const isLoading = attempt?.requiresServerValidation ? isAwaitingValidation : isShowingSubmitLoading;

    useEffect(() => {
        if (shouldShowFeedback) {
            return;
        }
        // Clear the submit failure marker without allowing a render of Submitted in between.
        if (didSubmissionFail && !isWrongReport) {
            clearPendingExpenseAction(reportID);
        }
        stopFeedback(feedback);
    }, [feedback, shouldShowFeedback, didSubmissionFail, isWrongReport, reportID, stopFeedback]);

    useEffect(() => {
        if (!isShowingSubmitLoading || attempt?.requiresServerValidation) {
            return;
        }
        const timer = setTimeout(() => setIsShowingSubmitLoading(false), CONST.ANIMATION_SUBMIT_LOADING_STATE_DURATION);
        return () => clearTimeout(timer);
    }, [isShowingSubmitLoading, attempt?.requiresServerValidation]);

    let visibleDuration = isSubmitting ? CONST.ANIMATION_SUBMIT_SUBMITTED_STATE_VISIBLE_DURATION : CONST.ANIMATION_PAID_BUTTON_HIDE_DELAY * 2;
    let exitDuration: number = CONST.ANIMATION_THUMBS_UP_DURATION;
    if (isSubmitting) {
        exitDuration = CONST.ANIMATION_SUBMIT_DURATION;
    } else if (feedback.type === 'paid') {
        exitDuration = CONST.ANIMATION_PAID_DURATION;
    }
    if (isHomeTodoResult) {
        visibleDuration = CONST.HOME_TODO_REVIEW_ANIMATION.RESULT_FALLBACK_DURATION;
    }
    if (isReducedMotionEnabled || isHomeTodoResult) {
        exitDuration = 0;
    }
    const shouldAnimateExit = shouldShowFeedback && !isLoading && !isHomeTodoResult;
    const hasReplacementAction = !!children;
    // A slot with a replacement action keeps its height so the other header controls do not shift.
    const collapseDuration = hasReplacementAction ? 0 : exitDuration;
    const dismissFeedback = useEffectEvent(() => stopFeedback(feedback));
    const finishButtonExit = useEffectEvent(() => {
        if (collapseDuration) {
            setIsCollapsing(true);
        } else {
            dismissFeedback();
        }
    });

    useEffect(() => {
        if (!shouldShowFeedback || isLoading) {
            return;
        }
        // Some platforms don't deliver animation completion events.
        const timer = setTimeout(() => finishButtonExit(), visibleDuration + exitDuration);
        return () => clearTimeout(timer);
    }, [shouldShowFeedback, isLoading, visibleDuration, exitDuration]);

    useEffect(() => {
        if (!isCollapsing || !shouldAnimateExit) {
            return;
        }
        if (!collapseDuration) {
            dismissFeedback();
            return;
        }
        const timer = setTimeout(() => dismissFeedback(), collapseDuration);
        return () => clearTimeout(timer);
    }, [isCollapsing, shouldAnimateExit, collapseDuration]);

    if (!shouldShowFeedback) {
        return null;
    }

    return (
        <Animated.View
            style={[
                StyleUtils.getMinimumWidth(minWidth),
                {
                    animationName: shouldAnimateExit && isCollapsing && collapseDuration ? collapseAnimation : 'none',
                    animationDuration: collapseDuration,
                    animationFillMode: 'forwards',
                },
            ]}
        >
            <Animated.View
                style={{
                    animationName: shouldAnimateExit ? hideAnimation : 'none',
                    animationDelay: visibleDuration,
                    animationDuration: exitDuration,
                    animationTimingFunction: 'linear',
                    animationFillMode: 'forwards',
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

function ReportHeaderPrimaryActionSlot({feedback, children, ...props}: ReportHeaderPrimaryActionSlotProps) {
    if (!feedback) {
        return children;
    }
    return (
        <ActiveReportHeaderFeedbackSlot
            key={feedback.id}
            feedback={feedback}
            {...props}
        >
            {children}
        </ActiveReportHeaderFeedbackSlot>
    );
}

export default ReportHeaderPrimaryActionSlot;
