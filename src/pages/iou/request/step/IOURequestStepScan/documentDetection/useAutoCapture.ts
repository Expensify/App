/**
 * Takes the receipt photo by itself once the receipt has held still, in focus, for long enough: waits a moment after the
 * camera becomes ready, focuses on the receipt, and fires once per steady stretch, so a failed or abandoned capture is not
 * retaken until the receipt moves.
 */
import useAccessibilityAnnouncement from '@hooks/useAccessibilityAnnouncement';
import useLocalize from '@hooks/useLocalize';
import {isFocusCancelledError} from '@hooks/useNativeCamera';

import {getErrorMessage} from '@libs/ErrorUtils';
import Log from '@libs/Log';
import {endSpan} from '@libs/telemetry/activeSpans';

import CONST from '@src/CONST';

import type {RefObject} from 'react';
import type {CameraRef} from 'react-native-vision-camera';

import {useEffect, useRef, useState} from 'react';

import type {AutoCapturePhase} from './autoCaptureGate';

import {AUTO_CAPTURE_PHASE} from './autoCaptureGate';
import useAutoCapturePendingSpan from './useAutoCapturePendingSpan';

// Without the wait, a user switching modes with the phone already on a receipt would get a photo they didn't ask for.
const ARM_DELAY_MS = 500;

// A focus tap this recent is still settling on what the user chose, so auto-capture doesn't move the focus elsewhere.
const FOCUS_TAP_GRACE_MS = 2000;

// The camera returns to continuous focus after this many seconds, so a receipt that moves away doesn't stay blurred.
const FOCUS_AUTO_RESET_SECONDS = 3;

type AutoCaptureGateUpdate = {
    phase: AutoCapturePhase;

    /** Counts the steady stretches, so each one focuses and fires at most once */
    episode: number;

    /** The receipt's centre in preview view points, where the camera focuses */
    centre: {x: number; y: number};
};

type AutoCaptureState = {
    /** Whether auto-capture is about to fire, for the pending treatment of the outline and shutter */
    isPending: boolean;

    /** Whether the receipt is still held in a stretch that already fired or that began while auto-capture was off, so it
     * can't fire again until the receipt moves */
    isStretchUsed: boolean;
};

type UseAutoCaptureParams = {
    /** The receipt's readiness, from useAutoCaptureGate */
    gate: AutoCaptureGateUpdate;

    /** The camera whose preview the outline is drawn over */
    cameraRef: RefObject<CameraRef | null>;

    /** Whether the camera is showing a live preview that auto-capture may take a photo of */
    canAutoCapture: boolean;

    /** Whether the camera can focus on a point. Without it, the fixed focus counts as settled */
    canFocus: boolean;

    /** Milliseconds since the user last tapped to focus, very large when they never did */
    getMsSinceFocusTap: () => number;

    /** Settles once the lens has finished focusing where the user last tapped */
    waitForFocusTap: () => Promise<void>;

    /** Takes the photo, as the shutter button does */
    onAutoCapture: () => void;
};

/** Holds what the frame detector last reported about the receipt's readiness, counting each new steady stretch. */
function useAutoCaptureGate() {
    const [gate, setGate] = useState<AutoCaptureGateUpdate>({phase: AUTO_CAPTURE_PHASE.IDLE, episode: 0, centre: {x: 0, y: 0}});

    const updateGate = (phase: AutoCapturePhase, centreX: number, centreY: number) => {
        setGate((previous) => {
            // The frame thread sends PENDING only when a receipt has settled in a new place, so each stretch focuses on where
            // the receipt is now. Leaving idle also starts one, in case that PENDING was lost to a reset on screen focus.
            const isNewEpisode = phase === AUTO_CAPTURE_PHASE.PENDING || (phase !== AUTO_CAPTURE_PHASE.IDLE && previous.phase === AUTO_CAPTURE_PHASE.IDLE);

            // Keeping the same object skips the render. The screen-focus reset sends IDLE each time it runs, and a new object
            // would render, run that reset again and loop.
            if (!isNewEpisode && phase === previous.phase) {
                return previous;
            }
            return {
                phase,
                episode: isNewEpisode ? previous.episode + 1 : previous.episode,
                centre: isNewEpisode ? {x: centreX, y: centreY} : previous.centre,
            };
        });
    };

    return {gate, updateGate};
}

/** Takes the photo once a receipt has been held still, and reports whether that is about to happen. */
function useAutoCapture({gate, cameraRef, canAutoCapture, canFocus, getMsSinceFocusTap, waitForFocusTap, onAutoCapture}: UseAutoCaptureParams): AutoCaptureState {
    const {translate} = useLocalize();
    const [hasArmDelayPassed, setHasArmDelayPassed] = useState(false);
    const [focusedEpisode, setFocusedEpisode] = useState(-1);
    const [capturedEpisode, setCapturedEpisode] = useState(-1);

    // A stretch reported while auto-capture is off may be of a place the camera no longer shows: frames stop in the
    // background, and a receipt seen during processing may be gone by the time the user is back. Every stretch from that time
    // counts as used, so only one reported after auto-capture comes back can fire.
    if (!canAutoCapture && capturedEpisode !== gate.episode) {
        setCapturedEpisode(gate.episode);
    }

    // One focus request per steady stretch, so re-renders inside a stretch don't cancel it and restart the lens.
    const focusRequestedEpisode = useRef(-1);

    // The focus request outlives a re-run of its effect on purpose (a new centre in the same stretch must not refocus), so
    // only leaving the screen may drop its late answer.
    const isMountedRef = useRef(true);
    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    useEffect(() => {
        if (!canAutoCapture) {
            return;
        }
        const armTimer = setTimeout(() => setHasArmDelayPassed(true), ARM_DELAY_MS);
        return () => {
            clearTimeout(armTimer);
            setHasArmDelayPassed(false);
        };
    }, [canAutoCapture]);

    const isPending = canAutoCapture && hasArmDelayPassed && gate.phase !== AUTO_CAPTURE_PHASE.IDLE && gate.episode !== capturedEpisode;
    const shouldCapture = isPending && gate.phase === AUTO_CAPTURE_PHASE.READY && focusedEpisode === gate.episode;

    // Once each time the pending state starts, not on every refocus inside it.
    useAccessibilityAnnouncement(translate('receipt.autoCaptureHoldStill'), isPending, {shouldAnnounceOnNative: true});

    // Focusing runs alongside the hold-still time, so a quick focus adds nothing to the wait. The result is stored against
    // its own stretch and only ever moves forward, so a late answer for an earlier stretch can neither mark the current one as
    // focused nor undo the current one's answer when focus requests finish out of order.
    const markEpisodeFocused = (episode: number) => setFocusedEpisode((previous) => Math.max(previous, episode));

    useEffect(() => {
        if (!isPending || focusRequestedEpisode.current === gate.episode) {
            return;
        }
        const episode = gate.episode;
        focusRequestedEpisode.current = episode;
        const camera = cameraRef.current;
        if (!canFocus || !camera || getMsSinceFocusTap() < FOCUS_TAP_GRACE_MS) {
            markEpisodeFocused(episode);
            return;
        }
        camera
            .focusTo(gate.centre, {modes: ['AF'], responsiveness: 'snappy', autoResetAfter: FOCUS_AUTO_RESET_SECONDS})
            .then(() => {
                if (!isMountedRef.current) {
                    return;
                }
                markEpisodeFocused(episode);
            })
            .catch((error: unknown) => {
                if (!isMountedRef.current) {
                    return;
                }
                const message = getErrorMessage(error);
                // A newer request, such as a focus tap, replaced this one, and the capture waits for that tap to settle. A
                // camera that can't focus here, or took too long, keeps its current focus. Neither may block the capture.
                if (!isFocusCancelledError(message)) {
                    Log.info('[AutoCapture] focusing on the receipt failed', false, {error: message});
                }
                markEpisodeFocused(episode);
            });
    }, [isPending, gate.episode, gate.centre, cameraRef, canFocus, getMsSinceFocusTap]);

    useAutoCapturePendingSpan(isPending);

    useEffect(() => {
        if (!shouldCapture) {
            return;
        }
        let isStale = false;
        const fire = () => {
            if (isStale) {
                return;
            }
            endSpan(CONST.TELEMETRY.SPAN_RECEIPT_AUTO_CAPTURE_PENDING);
            setCapturedEpisode(gate.episode);
            onAutoCapture();
        };
        // A focus tap moves the lens to the user's point, so a photo taken before it lands would be blurred. The wait does not
        // depend on how long ago the tap was: a slow focus can still be running after the grace period ends.
        waitForFocusTap().then(fire, fire);
        return () => {
            isStale = true;
        };
    }, [shouldCapture, gate.episode, onAutoCapture, waitForFocusTap]);

    return {isPending, isStretchUsed: gate.phase !== AUTO_CAPTURE_PHASE.IDLE && gate.episode === capturedEpisode};
}

export default useAutoCapture;
export {useAutoCaptureGate};
export type {UseAutoCaptureParams};
