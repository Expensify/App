import HapticFeedback from '@libs/HapticFeedback';

import type ReportActionAttempt from '@src/types/ReportActionAttempt';

import {useRef, useState} from 'react';

type PaymentAnimation = {
    id: number;
    type: 'paid' | 'approved' | 'submitted';
    attempt?: ReportActionAttempt;
    /** Payments do not have a workflow attempt, but their feedback still belongs to one report. */
    reportID?: string;
};

function usePaymentAnimations() {
    const [feedback, setFeedback] = useState<PaymentAnimation>();
    const nextFeedbackID = useRef(0);

    const stopAnimation = () => {
        setFeedback(undefined);
    };

    const stopFeedback = (animation: PaymentAnimation) => {
        setFeedback((current) => (current?.id === animation.id ? undefined : current));
    };

    const startFeedback = (result: Omit<PaymentAnimation, 'id'>) => {
        const animation = {...result, id: ++nextFeedbackID.current};
        setFeedback(animation);
        HapticFeedback.longPress();
        return () => stopFeedback(animation);
    };

    const startPaidAnimation = (reportID?: string) => startFeedback({type: 'paid', reportID});

    const startApprovedAnimation = (attempt?: ReportActionAttempt) => startFeedback({type: 'approved', attempt});

    const startSubmittedAnimation = (attempt?: ReportActionAttempt) => startFeedback({type: 'submitted', attempt});

    return {
        isPaidAnimationRunning: feedback?.type === 'paid',
        isApprovedAnimationRunning: feedback?.type === 'approved',
        isSubmittingAnimationRunning: feedback?.type === 'submitted',
        feedback,
        stopFeedback,
        stopAnimation,
        startPaidAnimation,
        startApprovedAnimation,
        startSubmittedAnimation,
    };
}

export default usePaymentAnimations;
export type {PaymentAnimation};
