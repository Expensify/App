import getCaptureZoomBox from '@pages/iou/request/step/IOURequestStepScan/documentDetection/getCaptureZoomBox';
import type {DocumentEdge} from '@pages/iou/request/step/IOURequestStepScan/documentDetection/types';

const VIEW_SIZE = {width: 300, height: 400};
const PREVIEW_SIZE = {width: 400, height: 400};

function getRectangleEdge(left: number, top: number, right: number, bottom: number): DocumentEdge {
    return [
        {x: left, y: top},
        {x: right, y: top},
        {x: right, y: bottom},
        {x: left, y: bottom},
    ];
}

describe('getCaptureZoomBox', () => {
    it('centres the zoom on the receipt when the preview spills past the view', () => {
        // Given a receipt in the middle of a preview that is wider than the view clipping it
        const edge = getRectangleEdge(150, 100, 250, 300);

        // When the zoom box is worked out
        const box = getCaptureZoomBox(edge, PREVIEW_SIZE, VIEW_SIZE);

        // Then it is in the view's points, on the view's centre, because the preview is centred in the view. Using the
        // preview's points as they are put the zoom 50 points right of the receipt and cut off its left side
        expect(box).toEqual({centerX: 150, centerY: 200, width: 100, height: 200});
    });

    it('does not zoom onto a receipt too small to be cropped', () => {
        // Given a receipt that covers 2.5% of the preview, below the share getReceiptCropQuad needs to crop
        const edge = getRectangleEdge(180, 150, 220, 250);

        // When the zoom box is worked out
        const box = getCaptureZoomBox(edge, PREVIEW_SIZE, VIEW_SIZE);

        // Then there is none, so the view doesn't zoom onto a receipt whose photo is saved uncropped
        expect(box).toBeNull();
    });

    it('does not zoom before the preview has a size', () => {
        // Given an outline that arrives before the preview's first layout
        const edge = getRectangleEdge(150, 100, 250, 300);

        // When the zoom box is worked out
        const box = getCaptureZoomBox(edge, {width: 0, height: 0}, VIEW_SIZE);

        // Then there is none, because the outline can't be placed in the view without the preview's size
        expect(box).toBeNull();
    });
});
