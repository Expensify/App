/** The capture transforms for receipt enhancement: the shutter capture, with its telemetry span, and the full-resolution upgrade photo. */
import {SNAPSHOT_JPEG_QUALITY} from '@libs/cameraCapture';
import type {TransformedImage} from '@libs/cameraCapture/types';
import {getErrorMessage} from '@libs/ErrorUtils';
import Log from '@libs/Log';
import ReceiptStorage from '@libs/ReceiptStorage';
import {endSpanWithAttributes, getSpan, startSpan} from '@libs/telemetry/activeSpans';

import CONST from '@src/CONST';

import type {DocumentDetectorModule, SavedReceipt} from '@expensify/nitro-utils';
import type {Image} from 'react-native-nitro-image';

import {getDocumentDetectorNitroModule} from '@expensify/nitro-utils';

import type {EnhancedReceipt} from './enhanceReceipt';
import type {QuadPoint} from './types';

import createTimeLimit from './createTimeLimit';
import enhanceReceipt, {FAILED_STEP_DURATION_MS, getNativeCleanUpReport, UPGRADE_ENHANCE_TIMEOUT_MS} from './enhanceReceipt';
import documentReader from './readDocument';

function toTransformedImage(result: EnhancedReceipt): TransformedImage {
    return {image: result.outcome === CONST.TELEMETRY.ENHANCE_OUTCOME.CROPPED ? result.image : undefined, sourceReleased: result.sourceReleased, imageReleased: result.imageReleased};
}

function enhanceCapture(image: Image, outline?: QuadPoint[]): Promise<TransformedImage> {
    const parentSpan = getSpan(CONST.TELEMETRY.SPAN_SHUTTER_TO_CONFIRMATION);
    startSpan(CONST.TELEMETRY.SPAN_RECEIPT_ENHANCE, {
        name: CONST.TELEMETRY.SPAN_RECEIPT_ENHANCE,
        op: CONST.TELEMETRY.SPAN_RECEIPT_ENHANCE,
        parentSpan,
        attributes: {[CONST.TELEMETRY.ATTRIBUTE_PLATFORM]: CONST.TELEMETRY.SPAN_PLATFORM.NATIVE},
    });
    return enhanceReceipt(image, documentReader.minConfidence, undefined, outline).then((result) => {
        endSpanWithAttributes(CONST.TELEMETRY.SPAN_RECEIPT_ENHANCE, {
            [CONST.TELEMETRY.ATTRIBUTE_ENHANCE_OUTCOME]: result.outcome,
            [CONST.TELEMETRY.ATTRIBUTE_DETECT_DURATION_MS]: result.detectDurationMs,
            [CONST.TELEMETRY.ATTRIBUTE_WARP_DURATION_MS]: result.warpDurationMs,
            [CONST.TELEMETRY.ATTRIBUTE_LIGHTING_OUTCOME]: result.lightingOutcome,
            [CONST.TELEMETRY.ATTRIBUTE_LIGHTING_DURATION_MS]: result.lightingDurationMs,
            [CONST.TELEMETRY.ATTRIBUTE_TONES_OUTCOME]: result.tonesOutcome,
            [CONST.TELEMETRY.ATTRIBUTE_TONES_DURATION_MS]: result.tonesDurationMs,
        });
        parentSpan?.setAttributes({[CONST.TELEMETRY.ATTRIBUTE_RECEIPT_ENHANCED]: result.outcome === CONST.TELEMETRY.ENHANCE_OUTCOME.CROPPED});
        return toTransformedImage(result);
    });
}

// Once the snapshot was cropped, a small confidence dip on the full-resolution photo must not leave the receipt with the
// low-resolution snapshot crop.
const CROPPED_SNAPSHOT_CONFIDENCE_SHARE = 0.8;

function getEnhancedPath(path: string): string {
    const extensionStart = path.lastIndexOf('.');
    return extensionStart > path.lastIndexOf('/') ? `${path.slice(0, extensionStart)}-enhanced${path.slice(extensionStart)}` : `${path}-enhanced`;
}

async function enhanceAndSaveNatively(
    detector: DocumentDetectorModule,
    image: Image,
    minConfidence: number,
    path: string,
    isSnapshotCropped: boolean,
    outline: QuadPoint[] | undefined,
): Promise<TransformedImage> {
    const startedAt = performance.now();
    const enhancedPath = getEnhancedPath(path);
    const timeLimit = createTimeLimit(UPGRADE_ENHANCE_TIMEOUT_MS);
    const discardEnhancedFile = () => {
        ReceiptStorage.discard(enhancedPath).catch((error: unknown) => {
            Log.warn('[ReceiptEnhance] could not delete the native file', {error: getErrorMessage(error)});
        });
    };
    // Started inside a promise, so a native call that throws before it begins becomes a failed run and keeps the photo as taken.
    const native = Promise.resolve().then(() =>
        detector.enhanceAndSaveReceipt(image, minConfidence, CONST.RECEIPT_CAMERA.PHOTO_WIDTH, enhancedPath, SNAPSHOT_JPEG_QUALITY, outline, UPGRADE_ENHANCE_TIMEOUT_MS),
    );
    native.then(
        (saved) => {
            if (!timeLimit.hasExpired() || !saved) {
                return;
            }
            discardEnhancedFile();
        },
        (error: unknown) => {
            discardEnhancedFile();
            if (timeLimit.hasExpired()) {
                Log.warn('[ReceiptEnhance] native clean-up failed after the time limit', {error: getErrorMessage(error)});
            }
        },
    );
    // Only marks when the native call stops reading the photo; its failure is handled above and below.
    const sourceReleased = native.catch(() => {});
    let saved: SavedReceipt | undefined;
    try {
        saved = await timeLimit.race<SavedReceipt | undefined>(native, () => undefined);
    } catch (error: unknown) {
        Log.warn('[ReceiptEnhance] native clean-up failed, keeping the photo as taken', {error: getErrorMessage(error)});
        return {sourceReleased};
    }
    const isUnlitOverCroppedSnapshot = !!saved && isSnapshotCropped && saved.lightingDurationMs === FAILED_STEP_DURATION_MS;
    const isUsed = !!saved && !isUnlitOverCroppedSnapshot;
    Log.info('[ReceiptEnhance] finished', false, {
        outcome: isUsed ? CONST.TELEMETRY.ENHANCE_OUTCOME.CROPPED : CONST.TELEMETRY.ENHANCE_OUTCOME.SKIPPED,
        hasTimedOut: timeLimit.hasExpired(),
        isUnlitOverCroppedSnapshot,
        source: `${image.width}x${image.height}`,
        output: saved ? `${saved.width}x${saved.height}` : undefined,
        native: true,
        detectDurationMs: saved?.detectDurationMs,
        warpDurationMs: saved?.warpDurationMs,
        lightingDurationMs: saved?.lightingDurationMs,
        tonesDurationMs: saved?.tonesDurationMs,
        ...getNativeCleanUpReport(saved),
        totalDurationMs: Math.round(performance.now() - startedAt),
    });
    if (isUnlitOverCroppedSnapshot) {
        discardEnhancedFile();
    }
    if (!saved || !isUsed) {
        return {sourceReleased};
    }
    return {sourceReleased, saved: {width: saved.width, height: saved.height, path: enhancedPath}};
}

async function enhanceUpgradePhoto(image: Image, isSnapshotCropped: boolean, path: string, outline?: QuadPoint[]): Promise<TransformedImage> {
    const minConfidence = isSnapshotCropped ? documentReader.minConfidence * CROPPED_SNAPSHOT_CONFIDENCE_SHARE : documentReader.minConfidence;
    const detector = getDocumentDetectorNitroModule();
    if (detector?.isEnhanceAndSaveSupported) {
        return enhanceAndSaveNatively(detector, image, minConfidence, path, isSnapshotCropped, outline);
    }
    const result = await enhanceReceipt(image, minConfidence, UPGRADE_ENHANCE_TIMEOUT_MS, outline);
    if (isSnapshotCropped && result.outcome === CONST.TELEMETRY.ENHANCE_OUTCOME.CROPPED && result.lightingOutcome !== CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.APPLIED) {
        Log.info('[ReceiptEnhance] lighting not applied on the full-resolution photo, keeping the cropped snapshot', false, {lightingOutcome: result.lightingOutcome});
        result.imageReleased.finally(() => {
            result.image.dispose();
        });
        return {sourceReleased: result.sourceReleased};
    }
    return toTransformedImage(result);
}

export default enhanceCapture;
export {CROPPED_SNAPSHOT_CONFIDENCE_SHARE, enhanceUpgradePhoto};
