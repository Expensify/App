/** Temporary report feedback owns its lifetime independently of the next available action. */
import Button from '@components/Button';
import {usePaymentAnimationsContext} from '@components/PaymentAnimationsContext';

import useHomeTodoReview from '@hooks/useHomeTodoReview';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import type {PaymentAnimation} from '@hooks/usePaymentAnimations';
import useStyleUtils from '@hooks/useStyleUtils';

import DateUtils from '@libs/DateUtils';
import {isHomeTodoResultAnimation} from '@libs/HomeTodoReviewUtils';
import {getMostRecentActiveDEWApproveFailedAction, getMostRecentActiveDEWSubmitFailedAction} from '@libs/ReportActionsUtils';

import variables from '@styles/variables';

import {clearPendingExpenseAction} from '@userActions/IOU/ReportWorkflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import type {ReportActions, ReportMetadata} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React, {useEffect, useEffectEvent, useState} from 'react';
import Animated, {css, useReducedMotion} from 'react-native-reanimated';

type ReportHeaderActionFeedbackProps = {
    reportID: string | undefined;
    feedback: PaymentAnimation;
    /** Preserves the measured width of the action being replaced, in px. */
    minWidth: number;
    hasNextPrimaryAction: boolean;
    backTo?: Route;
};

const hideAnimation = css.keyframes({
    from: {opacity: 1, transform: [{scale: 1}]},
    to: {opacity: 0, transform: [{scale: 0}]},
});
const collapseAnimation = css.keyframes({
    from: {height: variables.componentSizeNormal},
    to: {height: 0},
});
const pendingExpenseActionSelector = (metadata: OnyxEntry<ReportMetadata>) => metadata?.pendingExpenseAction;

function ReportHeaderActionFeedback({reportID, feedback, minWidth, hasNextPrimaryAction, backTo}: ReportHeaderActionFeedbackProps) {
    const {translate} = useLocalize();
    const StyleUtils = useStyleUtils();
    const icons = useMemoizedLazyExpensifyIcons(['ThumbsUp', 'Checkmark', 'Send']);
    const {stopFeedback} = usePaymentAnimationsContext();
    const isReducedMotionEnabled = useReducedMotion();
    const {attempt} = feedback;
    const {homeTodoReview, isInHomeTodoReview: isReviewingHomeTodo} = useHomeTodoReview(reportID, backTo);
    const isInHomeTodoReview =
        isReviewingHomeTodo &&
        isHomeTodoResultAnimation(homeTodoReview?.searchKey, {
            isApprovedAnimationRunning: feedback.type === 'approved',
            isPaidAnimationRunning: feedback.type === 'paid',
            isSubmittingAnimationRunning: feedback.type === 'submitted',
        });
    const isSubmitting = feedback.type === 'submitted';
    const previousFailureActionIDs = new Set(attempt?.previousFailureActionIDs);
    // The measured clock skew can overshoot by the latency of the request that set it, so a failure created by this attempt may predate startedAt.
    const failureCutoff = attempt?.startedAt ? DateUtils.subtractMillisecondsFromDateTime(attempt.startedAt, CONST.REPORT_ACTION_ATTEMPT_SKEW_TOLERANCE) : undefined;
    const [initialReportID] = useState(reportID);
    const [isShowingSubmitLoading, setIsShowingSubmitLoading] = useState(isSubmitting && !isInHomeTodoReview);
    const [outcome] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`, {
        selector: (metadata: OnyxEntry<ReportMetadata>) => (attempt ? metadata?.actionFeedback?.[attempt.reportActionID] : undefined),
    });
    const [pendingExpenseAction] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`, {selector: pendingExpenseActionSelector});
    const [hasNewWorkflowFailure] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
        selector: (actions: OnyxEntry<ReportActions>) => {
            if (!attempt) {
                return false;
            }
            const failure = isSubmitting ? getMostRecentActiveDEWSubmitFailedAction(actions) : getMostRecentActiveDEWApproveFailedAction(actions);
            return !!failure && !previousFailureActionIDs.has(failure.reportActionID) && (!failureCutoff || failure.created >= failureCutoff);
        },
    });
    const isWrongReport = initialReportID !== reportID || (!!attempt && attempt.reportID !== reportID) || (!!feedback.reportID && feedback.reportID !== reportID);
    const didSubmissionFail = isSubmitting && pendingExpenseAction === CONST.EXPENSE_PENDING_ACTION.SUBMIT_FAILED;
    const hasFailed = (outcome?.isSettled && !outcome.isSuccessful) || hasNewWorkflowFailure || didSubmissionFail;
    const isLoading = attempt?.requiresServerValidation ? !outcome?.isSettled : isShowingSubmitLoading;
    const finishFeedback = useEffectEvent(() => stopFeedback(feedback));

    useEffect(() => {
        if (!isWrongReport && !hasFailed) {
            return;
        }
        // Clear the submit failure marker without allowing a render of Submitted in between.
        if (didSubmissionFail && !isWrongReport) {
            clearPendingExpenseAction(reportID);
        }
        finishFeedback();
    }, [isWrongReport, hasFailed, didSubmissionFail, reportID]);

    useEffect(() => {
        if (!isShowingSubmitLoading || attempt?.requiresServerValidation) {
            return;
        }
        const timer = setTimeout(() => setIsShowingSubmitLoading(false), CONST.ANIMATION_SUBMIT_LOADING_STATE_DURATION);
        return () => clearTimeout(timer);
    }, [isShowingSubmitLoading, attempt?.requiresServerValidation]);

    // Settlement previously waited once before removing the button, then again in its delayed exit animation.
    let visibleDuration = isSubmitting ? CONST.ANIMATION_SUBMIT_SUBMITTED_STATE_VISIBLE_DURATION : CONST.ANIMATION_PAID_BUTTON_HIDE_DELAY * 2;
    let exitDuration: number = CONST.ANIMATION_THUMBS_UP_DURATION;
    if (isSubmitting) {
        exitDuration = CONST.ANIMATION_SUBMIT_DURATION;
    } else if (feedback.type === 'paid') {
        exitDuration = CONST.ANIMATION_PAID_DURATION;
    }
    if (isInHomeTodoReview) {
        visibleDuration = CONST.HOME_TODO_REVIEW_ANIMATION.RESULT_FALLBACK_DURATION;
    }
    if (isReducedMotionEnabled || isInHomeTodoReview) {
        exitDuration = 0;
    }
    const collapseDuration = hasNextPrimaryAction ? 0 : exitDuration;

    useEffect(() => {
        if (isLoading || hasFailed || isWrongReport) {
            return;
        }
        // The timer also dismisses feedback on platforms where animation completion events aren't delivered.
        const timer = setTimeout(() => finishFeedback(), visibleDuration + exitDuration + collapseDuration);
        return () => clearTimeout(timer);
    }, [isLoading, hasFailed, isWrongReport, visibleDuration, exitDuration, collapseDuration]);

    if (isWrongReport || hasFailed) {
        return null;
    }

    let icon = icons.Send;
    let text = translate(attempt?.shouldShowMarkAsDoneCopy ? 'common.markedAsDoneStatus' : 'common.submitted');
    if (feedback.type === 'approved') {
        icon = icons.ThumbsUp;
        text = translate('iou.approved');
    } else if (feedback.type === 'paid') {
        icon = icons.Checkmark;
        text = translate('iou.paymentComplete');
    }
    if (isLoading) {
        text = translate('iou.approve');
        if (isSubmitting) {
            text = translate(attempt?.shouldShowMarkAsDoneCopy ? 'common.markAsDone' : 'common.submit');
        }
    }
    const shouldAnimateExit = !isLoading && !isInHomeTodoReview;

    return (
        <Animated.View
            style={[
                StyleUtils.getMinimumWidth(minWidth),
                {
                    animationName: shouldAnimateExit && !hasNextPrimaryAction ? collapseAnimation : 'none',
                    animationDelay: visibleDuration + exitDuration,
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
                <Button
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    isLoading={isLoading}
                    isDisabled
                    stayNormalOnDisable
                >
                    {!isLoading && <Button.Icon src={icon} />}
                    <Button.Text>{text}</Button.Text>
                </Button>
            </Animated.View>
        </Animated.View>
    );
}

export default ReportHeaderActionFeedback;
