import type {DocumentEdge} from './types';

/**
 * Works out where the capture zoom goes: the box around the receipt's outline, moved from the preview's points into the
 * points of the view that clips it. Returns nothing when the receipt is too small to be cropped, so the zoom never
 * promises a crop that the saved photo won't have.
 */
import {getSignedDoubledArea, MIN_RECEIPT_AREA_SHARE} from './getReceiptCropQuad';

type ViewSize = {
    width: number;
    height: number;
};

type ZoomBox = {
    centerX: number;
    centerY: number;
    width: number;
    height: number;
};

function getCaptureZoomBox(edge: DocumentEdge | null | undefined, previewSize: ViewSize, viewSize: ViewSize): ZoomBox | null {
    if (!edge?.length || !previewSize.width || !previewSize.height) {
        return null;
    }
    if (Math.abs(getSignedDoubledArea(edge)) / 2 < MIN_RECEIPT_AREA_SHARE * previewSize.width * previewSize.height) {
        return null;
    }
    const xs = edge.map((point) => point.x);
    const ys = edge.map((point) => point.y);
    const left = Math.min(...xs);
    const right = Math.max(...xs);
    const top = Math.min(...ys);
    const bottom = Math.max(...ys);
    return {
        centerX: (left + right) / 2 + (viewSize.width - previewSize.width) / 2,
        centerY: (top + bottom) / 2 + (viewSize.height - previewSize.height) / 2,
        width: right - left,
        height: bottom - top,
    };
}

export default getCaptureZoomBox;
export type {ViewSize, ZoomBox};
