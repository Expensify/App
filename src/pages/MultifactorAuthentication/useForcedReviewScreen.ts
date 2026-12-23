import useBeforeRemove from '@hooks/useBeforeRemove';
import useNetworkWithOfflineStatus from '@hooks/useNetworkWithOfflineStatus';

import Navigation from '@libs/Navigation/Navigation';

import type {SeverityLevel} from '@sentry/react-native';

import {useEffect, useRef, useState} from 'react';

type UseForcedReviewScreenParams = {
    transactionID: string;
    isTransactionPendingReview: boolean;

    /** Whether a review request started on this screen is still in flight */
    isSubmitting: boolean;

    isShowingOutcome: boolean;

    /** Called when the user confirms they want to leave the review without answering */
    onConfirmBackOut: () => void;

    /** Adds a Sentry breadcrumb tagged for the screen using this hook */
    addBreadcrumb: (message: string, data?: Record<string, string | number | boolean | undefined>, level?: SeverityLevel) => void;
};

/** Back-out confirmation and auto-dismiss lifecycle shared by the forced transaction review screens */
function useForcedReviewScreen({transactionID, isTransactionPendingReview, isSubmitting, isShowingOutcome, onConfirmBackOut, addBreadcrumb}: UseForcedReviewScreenParams) {
    const {isOffline} = useNetworkWithOfflineStatus();

    const [isConfirmModalVisible, setConfirmModalVisibility] = useState(false);
    const allowNavigatingAwayRef = useRef(false);

    const allowNavigatingAway = () => {
        allowNavigatingAwayRef.current = true;
    };

    const showConfirmModal = () => {
        // Offline, nothing is sent: back leaves without an answer and the review comes back once online. An answer the
        // user already tapped stays their decision.
        if (isOffline) {
            addBreadcrumb(isSubmitting ? 'Offline back-navigation (answer already sent)' : 'Offline back-navigation (no answer sent)', {transactionID}, 'warning');
            allowNavigatingAway();
            Navigation.closeRHPFlow();
            return;
        }
        setConfirmModalVisibility(true);
    };

    const hideConfirmModal = () => {
        setConfirmModalVisibility(false);
    };

    const confirmBackOut = () => {
        setConfirmModalVisibility(false);
        allowNavigatingAway();
        onConfirmBackOut();
    };

    useBeforeRemove((e) => {
        if (allowNavigatingAwayRef.current || !isTransactionPendingReview || isShowingOutcome) {
            return;
        }
        e.preventDefault();
        showConfirmModal();
    });

    // Automatically navigate away if the transaction becomes nullish and we didn't review it here.
    // User must have actioned it on a different device.
    useEffect(() => {
        if (isTransactionPendingReview || isSubmitting || isShowingOutcome) {
            return;
        }
        addBreadcrumb('Transaction disappeared (actioned on another device)', {transactionID}, 'info');
        Navigation.closeRHPFlow();
    }, [isTransactionPendingReview, isSubmitting, isShowingOutcome, transactionID, addBreadcrumb]);

    return {isConfirmModalVisible, showConfirmModal, hideConfirmModal, confirmBackOut, allowNavigatingAway};
}

export default useForcedReviewScreen;
