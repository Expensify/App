import type {TransformedImage} from '@libs/cameraCapture/types';
/** The capture transforms for receipt enhancement: the shutter capture, with its telemetry span, and the full-resolution upgrade photo. */
import {endSpanWithAttributes, getSpan, startSpan} from '@libs/telemetry/activeSpans';

import CONST from '@src/CONST';

import type {Image} from 'react-native-nitro-image';

import type {EnhancedReceipt} from './enhanceReceipt';
import type {QuadPoint} from './types';

import enhanceReceipt, {UPGRADE_ENHANCE_TIMEOUT_MS} from './enhanceReceipt';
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

function enhanceUpgradePhoto(image: Image, isSnapshotCropped: boolean, outline?: QuadPoint[]): Promise<TransformedImage> {
    const minConfidence = isSnapshotCropped ? documentReader.minConfidence * CROPPED_SNAPSHOT_CONFIDENCE_SHARE : documentReader.minConfidence;
    return enhanceReceipt(image, minConfidence, UPGRADE_ENHANCE_TIMEOUT_MS, outline).then(toTransformedImage);
}

export default enhanceCapture;
export {CROPPED_SNAPSHOT_CONFIDENCE_SHARE, enhanceUpgradePhoto};
