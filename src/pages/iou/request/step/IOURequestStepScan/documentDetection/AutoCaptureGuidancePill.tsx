/** Pill over the viewfinder that tells the user what auto-capture is waiting for, so they know how to get the photo taken. */
import useAccessibilityAnnouncement from '@hooks/useAccessibilityAnnouncement';
import useLocalize from '@hooks/useLocalize';

import type {TranslationPaths} from '@src/languages/types';

import React from 'react';

import type {AutoCaptureGuidance} from './autoCaptureGate';

import {AUTO_CAPTURE_GUIDANCE} from './autoCaptureGate';
import ReceiptStatusPill from './ReceiptStatusPill';

const GUIDANCE_MESSAGES = {
    [AUTO_CAPTURE_GUIDANCE.POINT_AT_RECEIPT]: 'receipt.autoCapturePointAtReceipt',
    [AUTO_CAPTURE_GUIDANCE.MOVE_BACK]: 'receipt.autoCaptureMoveBack',
    [AUTO_CAPTURE_GUIDANCE.MOVE_CLOSER]: 'receipt.autoCaptureMoveCloser',
    [AUTO_CAPTURE_GUIDANCE.HOLD_STEADY]: 'receipt.autoCaptureHoldSteady',
} as const satisfies Record<AutoCaptureGuidance, TranslationPaths>;

type AutoCaptureGuidancePillProps = {
    /** What the latest detections ask the user to do, null before the first hint has held */
    guidance: AutoCaptureGuidance | null;

    /** Whether auto-capture is about to take the photo */
    isPending: boolean;

    /** Whether a receipt was just taken and auto-capture waits for it to leave the frame before it takes another */
    isWaitingForNewReceipt?: boolean;
};

function AutoCaptureGuidancePill({guidance, isPending, isWaitingForNewReceipt = false}: AutoCaptureGuidancePillProps) {
    const {translate} = useLocalize();
    let hint = '';
    if (isWaitingForNewReceipt) {
        hint = translate('receipt.autoCaptureMoveAway');
    } else if (!isPending && guidance) {
        hint = translate(GUIDANCE_MESSAGES[guidance]);
    }

    // The pill's live region is Android only, so the hints are read out through the announcement API on both platforms. Each
    // one is read once, when it replaces the last, and a hint only changes after it has held for a moment, so moving the
    // phone doesn't make the screen reader talk over itself.
    useAccessibilityAnnouncement(hint, !!hint, {shouldAnnounceOnNative: true});

    if (!hint && !isPending) {
        return null;
    }

    return (
        <ReceiptStatusPill
            message={hint || translate('receipt.autoCaptureHoldStill')}
            // The announcement above reads the hints, and useAutoCapture reads the hold-still message, so the pill's own live
            // region would read each of them twice on Android.
            shouldAnnounce={false}
        />
    );
}

export default AutoCaptureGuidancePill;
