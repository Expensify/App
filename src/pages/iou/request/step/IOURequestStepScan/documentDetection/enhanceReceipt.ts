/**
 * Crops a captured image to the detected receipt and straightens it, then evens the lighting on the crop and gives it the
 * look of a photocopy, within a time limit. Where the detector has no enhanceAndSaveReceipt (iOS), everything after the
 * crop runs in one native call, cleanUpReceipt, so its text map never crosses into JS. Every way the crop can go wrong
 * keeps the capture as taken, and every way a later step can go wrong keeps the best result so far: a scan must never
 * fail, or wait long, because of the clean-up.
 */
import {getErrorMessage} from '@libs/ErrorUtils';
import Log from '@libs/Log';

import CONST from '@src/CONST';

import type {CleanedReceipt} from '@expensify/nitro-utils';
import type {Image} from 'react-native-nitro-image';
import type {ValueOf} from 'type-fest';

import {getDocumentDetectorNitroModule} from '@expensify/nitro-utils';

import type {QuadPoint} from './types';

import createTimeLimit from './createTimeLimit';
import getReceiptCropQuad from './getReceiptCropQuad';

const ENHANCE_TIMEOUT_MS = 1500;

const UPGRADE_ENHANCE_TIMEOUT_MS = 20000;

const CLEAN_UP_RETURN_MARGIN_MS = 100;

type EnhanceOutcome = ValueOf<typeof CONST.TELEMETRY.ENHANCE_OUTCOME>;

type StepOutcome = ValueOf<typeof CONST.TELEMETRY.ENHANCE_STEP_OUTCOME>;

type StepName = 'lighting' | 'tones' | 'cleanUp';

const FAILED_STEP_DURATION_MS = -1;

type EnhancedReceipt = {
    /** The image to save: the straightened receipt, or the capture itself when it was not cropped */
    image: Image;

    outcome: EnhanceOutcome;

    detectDurationMs?: number;

    warpDurationMs?: number;

    /** Set once the receipt was cropped, since the lighting is only evened on the crop */
    lightingOutcome?: StepOutcome;

    /** How long evening the lighting took, or ran before it failed or the time limit passed */
    lightingDurationMs?: number;

    /** Set once the receipt was cropped. Skipped when the lighting was not evened, since the tones rely on even paper */
    tonesOutcome?: StepOutcome;

    /** How long enhancing the tones took, or ran before it failed or the time limit passed */
    tonesDurationMs?: number;

    textDurationMs?: number;

    textLines?: number;

    dewarpOutcome?: string;

    smudgeOutcome?: string;

    fingerMarks?: number;

    /** Resolves once the detector and the warp have stopped reading the capture, which after a time limit is later than the result */
    sourceReleased: Promise<unknown>;

    /** Resolves once the last step that ran has stopped reading the returned image, which after a time limit is later than the result */
    imageReleased: Promise<unknown>;
};

type CropResult = Omit<EnhancedReceipt, 'sourceReleased' | 'imageReleased'>;

type NativeCleanUpReport = Pick<EnhancedReceipt, 'textDurationMs' | 'textLines' | 'dewarpOutcome' | 'smudgeOutcome' | 'fingerMarks'>;

function getNativeCleanUpReport(source: NativeCleanUpReport | undefined): NativeCleanUpReport {
    return {
        textDurationMs: source?.textDurationMs,
        textLines: source?.textLines,
        dewarpOutcome: source?.dewarpOutcome,
        smudgeOutcome: source?.smudgeOutcome,
        fingerMarks: source?.fingerMarks,
    };
}

const STEP_LABELS: Record<StepName, string> = {
    lighting: 'evening the lighting',
    tones: 'enhancing the tones',
    cleanUp: 'cleaning up the receipt natively',
};

/**
 * A native clean-up that did not finish counts as lighting that did not, and its tones as skipped, as in the JS chain.
 * Its duration covers every native step, not the lighting alone, so it is not reported as the lighting's.
 */
function setStepOutcome(result: CropResult, step: StepName, outcome: StepOutcome, durationMs?: number): CropResult {
    if (step === 'lighting') {
        return {...result, lightingOutcome: outcome, lightingDurationMs: durationMs};
    }
    if (step === 'cleanUp') {
        return {...result, lightingOutcome: outcome, tonesOutcome: CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.SKIPPED};
    }
    return {...result, tonesOutcome: outcome, tonesDurationMs: durationMs};
}

function applyImage(step: StepName) {
    return (input: CropResult, output: Image, durationMs: number): CropResult => {
        input.image.dispose();
        return setStepOutcome({...input, image: output}, step, CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.APPLIED, durationMs);
    };
}

function applyCleanedReceipt(input: CropResult, cleaned: CleanedReceipt): CropResult {
    const report = getNativeCleanUpReport(cleaned);
    input.image.dispose();
    const isLit = cleaned.lightingDurationMs !== FAILED_STEP_DURATION_MS;
    if (!isLit) {
        return {
            ...input,
            ...report,
            image: cleaned.image,
            lightingOutcome: CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.FAILED,
            tonesOutcome: CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.SKIPPED,
        };
    }
    const isToned = cleaned.tonesDurationMs !== FAILED_STEP_DURATION_MS;
    return {
        ...input,
        ...report,
        image: cleaned.image,
        lightingOutcome: CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.APPLIED,
        lightingDurationMs: cleaned.lightingDurationMs,
        tonesOutcome: isToned ? CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.APPLIED : CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.FAILED,
        tonesDurationMs: isToned ? cleaned.tonesDurationMs : undefined,
    };
}

async function enhanceReceipt(image: Image, minConfidence: number, timeoutMs = ENHANCE_TIMEOUT_MS, outline?: QuadPoint[]): Promise<EnhancedReceipt> {
    const detector = getDocumentDetectorNitroModule();
    if (!detector) {
        return {image, outcome: CONST.TELEMETRY.ENHANCE_OUTCOME.SKIPPED, sourceReleased: Promise.resolve(), imageReleased: Promise.resolve()};
    }

    const timeLimit = createTimeLimit(timeoutMs);
    let bestSoFar: CropResult | undefined;
    let runningStep: {name: StepName; startedAt: number} | undefined;
    let imageReleased: Promise<unknown> = Promise.resolve();
    const startedAt = performance.now();
    // Started inside a promise, so a detector that throws before it begins still falls back to the capture as taken.
    const crop: Promise<CropResult> = Promise.resolve()
        .then(() => detector.detectInImage(image, outline))
        .then((detection): Promise<CropResult> | CropResult => {
            const detectDurationMs = Math.round(performance.now() - startedAt);
            if (!detection) {
                return {image, outcome: CONST.TELEMETRY.ENHANCE_OUTCOME.NO_DOCUMENT, detectDurationMs};
            }
            const quad = getReceiptCropQuad(detection, {width: image.width, height: image.height}, minConfidence);
            if (!quad) {
                return {image, outcome: CONST.TELEMETRY.ENHANCE_OUTCOME.SKIPPED, detectDurationMs};
            }
            if (timeLimit.hasExpired()) {
                return {image, outcome: CONST.TELEMETRY.ENHANCE_OUTCOME.TIMED_OUT, detectDurationMs};
            }
            const warpStartedAt = performance.now();
            return detector.warpImage(image, quad, CONST.RECEIPT_CAMERA.PHOTO_WIDTH).then((warped): CropResult => {
                // The capture was already saved as taken, so nothing will save the late crop: it is freed and never returned.
                if (timeLimit.hasExpired()) {
                    warped.dispose();
                    return {image, outcome: CONST.TELEMETRY.ENHANCE_OUTCOME.TIMED_OUT, detectDurationMs};
                }
                return {image: warped, outcome: CONST.TELEMETRY.ENHANCE_OUTCOME.CROPPED, detectDurationMs, warpDurationMs: Math.round(performance.now() - warpStartedAt)};
            });
        })
        .catch((error: unknown) => {
            Log.warn('[ReceiptEnhance] cropping the receipt failed, keeping the capture as taken', {error: getErrorMessage(error)});
            return {image, outcome: CONST.TELEMETRY.ENHANCE_OUTCOME.FAILED};
        });

    const runStep = <Output>(
        input: CropResult,
        step: StepName,
        run: (stepInput: Image) => Promise<Output>,
        getImage: (output: Output) => Image,
        apply: (stepInput: CropResult, output: Output, durationMs: number) => CropResult,
    ): Promise<CropResult> => {
        bestSoFar = input;
        const stepStartedAt = performance.now();
        runningStep = {name: step, startedAt: stepStartedAt};
        // Started inside a promise, so a step that throws before it begins counts as a failed step.
        const pending = Promise.resolve().then(() => run(input.image));
        // Only marks when the step stops reading its input; a failure is logged below.
        imageReleased = pending.catch(() => {});
        return pending.then(
            (output): CropResult => {
                if (timeLimit.hasExpired()) {
                    getImage(output).dispose();
                    return setStepOutcome(input, step, CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.TIMED_OUT);
                }
                return apply(input, output, Math.round(performance.now() - stepStartedAt));
            },
            (error: unknown): CropResult => {
                const message = timeLimit.hasExpired()
                    ? `[ReceiptEnhance] ${STEP_LABELS[step]} failed after the time limit`
                    : `[ReceiptEnhance] ${STEP_LABELS[step]} failed, keeping the result so far`;
                Log.warn(message, {error: getErrorMessage(error)});
                return setStepOutcome(input, step, CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.FAILED, Math.round(performance.now() - stepStartedAt));
            },
        );
    };
    const steps = crop
        .then((result) => {
            if (result.outcome !== CONST.TELEMETRY.ENHANCE_OUTCOME.CROPPED) {
                return result;
            }
            // The crop finished after the time limit but before any step started: the capture was already returned as taken,
            // so nothing will save the crop.
            if (timeLimit.hasExpired()) {
                result.image.dispose();
                return {image, outcome: CONST.TELEMETRY.ENHANCE_OUTCOME.TIMED_OUT};
            }
            if (!detector.isEnhanceAndSaveSupported) {
                return runStep(
                    result,
                    'cleanUp',
                    (cropped) => detector.cleanUpReceipt(cropped, Math.max(0, timeLimit.remainingMs() - CLEAN_UP_RETURN_MARGIN_MS)),
                    (cleaned) => cleaned.image,
                    applyCleanedReceipt,
                );
            }
            return runStep(
                result,
                'lighting',
                (cropped) => detector.evenLighting(cropped),
                (evened) => evened,
                applyImage('lighting'),
            );
        })
        .then((result) => {
            // After the lighting ran out of time the result is already returned, so the tones do not start. The native
            // clean-up already set both outcomes.
            if (
                result.outcome !== CONST.TELEMETRY.ENHANCE_OUTCOME.CROPPED ||
                result.lightingOutcome === CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.TIMED_OUT ||
                result.tonesOutcome !== undefined
            ) {
                return result;
            }
            if (result.lightingOutcome !== CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.APPLIED) {
                return {...result, tonesOutcome: CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.SKIPPED};
            }
            return runStep(
                result,
                'tones',
                (evened) => detector.enhanceTones(evened),
                (toned) => toned,
                applyImage('tones'),
            );
        });

    const getTimedOutResult = (): CropResult => {
        if (!bestSoFar || !runningStep) {
            return {image, outcome: CONST.TELEMETRY.ENHANCE_OUTCOME.TIMED_OUT};
        }
        const timedOut = setStepOutcome(bestSoFar, runningStep.name, CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.TIMED_OUT, Math.round(performance.now() - runningStep.startedAt));
        return runningStep.name === 'lighting' ? {...timedOut, tonesOutcome: CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.SKIPPED} : timedOut;
    };

    const result = await timeLimit.race(steps, getTimedOutResult);
    Log.info('[ReceiptEnhance] finished', false, {
        outcome: result.outcome,
        source: `${image.width}x${image.height}`,
        output: `${result.image.width}x${result.image.height}`,
        detectDurationMs: result.detectDurationMs,
        warpDurationMs: result.warpDurationMs,
        lightingOutcome: result.lightingOutcome,
        lightingDurationMs: result.lightingDurationMs,
        tonesOutcome: result.tonesOutcome,
        tonesDurationMs: result.tonesDurationMs,
        ...getNativeCleanUpReport(result),
    });
    return {...result, sourceReleased: crop, imageReleased};
}

export default enhanceReceipt;
export {CLEAN_UP_RETURN_MARGIN_MS, ENHANCE_TIMEOUT_MS, FAILED_STEP_DURATION_MS, UPGRADE_ENHANCE_TIMEOUT_MS, getNativeCleanUpReport};
export type {EnhancedReceipt};
