/** Keeps feedback timing and request outcomes independent of the header's responsive layout. */
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {isHomeTodoResultAnimation} from '@libs/HomeTodoReviewUtils';
import {getOriginalMessage, isActionOfType} from '@libs/ReportActionsUtils';

import {clearPendingExpenseAction} from '@userActions/IOU/ReportWorkflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';

import {useEffect, useEffectEvent, useState} from 'react';
import {useReducedMotion} from 'react-native-reanimated';

import useHomeTodoReview from './useHomeTodoReview';
import useOnyxState from './useOnyxState';
import usePaymentAnimations from './usePaymentAnimations';

type FeedbackPhase = 'loading' | 'visible' | 'exiting' | 'collapsing';
type AnimationPhase = Extract<FeedbackPhase, 'exiting' | 'collapsing'>;
type FeedbackProgress = {id: number; phase: FeedbackPhase};

// Allow completion events to arrive before falling back to the timer.
const ANIMATION_END_GRACE_PERIOD = 100;

function useReportHeaderFeedback(reportID: string | undefined, backTo: Route | undefined, hasPrimaryAction: boolean) {
    const animations = usePaymentAnimations();
    const {feedback, stopFeedback} = animations;
    const attempt = feedback?.attempt;
    const isSubmitting = feedback?.type === 'submitted';
    const isReducedMotionEnabled = useReducedMotion();
    const {homeTodoReview, isInHomeTodoReview} = useHomeTodoReview(reportID, backTo);
    const isHomeTodoResult = isInHomeTodoReview && isHomeTodoResultAnimation(homeTodoReview?.searchKey, animations);
    const [progress, setProgress] = useState<FeedbackProgress>();

    const onyxReportID = getNonEmptyStringOnyxID(reportID);
    const {hasSubmitFailureMarker, hasFailed, isAwaitingValidation} = useOnyxState((state) => {
        if (!isSubmitting && !attempt) {
            return {hasSubmitFailureMarker: false, hasFailed: false, isAwaitingValidation: false};
        }

        const metadata = state[`${ONYXKEYS.COLLECTION.REPORT_METADATA}${onyxReportID}`];
        const hasFailureMarker = isSubmitting && metadata?.pendingExpenseAction === CONST.EXPENSE_PENDING_ACTION.SUBMIT_FAILED;
        if (!attempt) {
            return {hasSubmitFailureMarker: hasFailureMarker, hasFailed: hasFailureMarker, isAwaitingValidation: false};
        }

        const outcome = metadata?.actionFeedback?.[attempt.reportActionID];
        const actions = state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${onyxReportID}`];
        const failureActionName = isSubmitting ? CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED : CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED;
        const hasWorkflowFailure = Object.values(actions ?? {}).some(
            (action) => isActionOfType(action, failureActionName) && getOriginalMessage(action)?.attemptReportActionID === attempt.reportActionID,
        );
        return {
            hasSubmitFailureMarker: hasFailureMarker,
            // The report-wide marker can belong to an earlier submission.
            hasFailed: hasWorkflowFailure || !!(outcome?.isSettled && !outcome.isSuccessful),
            isAwaitingValidation: !!attempt.requiresServerValidation && !outcome?.isSettled,
        };
    });

    useEffect(() => {
        if (!feedback || !hasFailed) {
            return;
        }
        if (hasSubmitFailureMarker) {
            clearPendingExpenseAction(reportID);
        }
        stopFeedback(feedback);
    }, [feedback, hasFailed, hasSubmitFailureMarker, reportID, stopFeedback]);

    const needsTimedLoading = isSubmitting && !isHomeTodoResult && !attempt?.requiresServerValidation;
    const initialPhase = needsTimedLoading ? 'loading' : 'visible';
    const phase = progress && progress.id === feedback?.id ? progress.phase : initialPhase;
    const visibleDuration = isSubmitting ? CONST.ANIMATION_SUBMIT_SUBMITTED_STATE_VISIBLE_DURATION : CONST.ANIMATION_PAID_BUTTON_HIDE_DELAY * 2;
    const exitDurations = {
        submitted: CONST.ANIMATION_SUBMIT_DURATION,
        paid: CONST.ANIMATION_PAID_DURATION,
        approved: CONST.ANIMATION_THUMBS_UP_DURATION,
    };
    const exitDuration = feedback && !isReducedMotionEnabled && !isHomeTodoResult ? exitDurations[feedback.type] : 0;
    // A slot with a replacement action keeps its height so the other header controls do not shift.
    const collapseDuration = hasPrimaryAction ? 0 : exitDuration;
    const phaseDurations = {
        loading: CONST.ANIMATION_SUBMIT_LOADING_STATE_DURATION,
        visible: isHomeTodoResult ? CONST.HOME_TODO_REVIEW_ANIMATION.RESULT_FALLBACK_DURATION : visibleDuration,
        exiting: exitDuration && exitDuration + ANIMATION_END_GRACE_PERIOD,
        collapsing: collapseDuration && collapseDuration + ANIMATION_END_GRACE_PERIOD,
    };

    function advanceFeedback(feedbackID: number, finishedPhase: FeedbackPhase) {
        if (feedback?.id !== feedbackID || hasFailed || isAwaitingValidation || finishedPhase !== phase) {
            return;
        }

        if (phase === 'loading') {
            setProgress({id: feedbackID, phase: 'visible'});
        } else if (phase === 'visible' && exitDuration) {
            setProgress({id: feedbackID, phase: 'exiting'});
        } else if (phase === 'exiting' && collapseDuration) {
            setProgress({id: feedbackID, phase: 'collapsing'});
        } else {
            stopFeedback(feedback);
        }
    }

    const finishTimedPhase = useEffectEvent(advanceFeedback);
    const feedbackID = feedback?.id;
    const phaseDuration = phaseDurations[phase];
    useEffect(() => {
        if (feedbackID === undefined || hasFailed || isAwaitingValidation) {
            return;
        }

        const timer = setTimeout(() => finishTimedPhase(feedbackID, phase), phaseDuration);
        return () => clearTimeout(timer);
    }, [feedbackID, hasFailed, isAwaitingValidation, phase, phaseDuration]);

    const isCollapsing = phase === 'collapsing' && !!collapseDuration;
    const isLoading = isAwaitingValidation || phase === 'loading';
    const onAnimationComplete = (id: number, finishedPhase: AnimationPhase) => advanceFeedback(id, finishedPhase);

    return {
        ...animations,
        feedback: hasFailed || (phase === 'collapsing' && !isCollapsing) ? undefined : feedback,
        isLoading,
        isExiting: phase === 'exiting' && !isLoading,
        isCollapsing,
        exitDuration,
        collapseDuration,
        onAnimationComplete,
    };
}

export default useReportHeaderFeedback;
