import getOutlineImageShares from '@pages/iou/request/step/IOURequestStepScan/documentDetection/getOutlineImageShares';

describe('getOutlineImageShares', () => {
    it('turns the outline into shares of the image', () => {
        // Given an outline in a 400 by 800 point preview
        const edge = [
            {x: 100, y: 200},
            {x: 300, y: 200},
            {x: 300, y: 600},
            {x: 100, y: 600},
        ];

        // When it is turned into shares of the image
        const shares = getOutlineImageShares(edge, {width: 400, height: 800});

        // Then each point is the same share of the image as of the preview, because the preview shows the whole frame
        expect(shares).toEqual([
            {x: 0.25, y: 0.25},
            {x: 0.75, y: 0.25},
            {x: 0.75, y: 0.75},
            {x: 0.25, y: 0.75},
        ]);
    });

    it('gives no outline when none was showing', () => {
        // Given no outline at the shutter
        // When it is turned into shares of the image
        const shares = getOutlineImageShares(null, {width: 400, height: 800});

        // Then there is none, so the still detector searches the whole image as before
        expect(shares).toBeUndefined();
    });

    it('gives no outline while it is hidden because the phone is moving', () => {
        // Given an outline the camera hid because the phone or receipt was moving
        const edge = [
            {x: 100, y: 200},
            {x: 300, y: 600},
        ];

        // When it is turned into shares of the image
        const shares = getOutlineImageShares(edge, {width: 400, height: 800}, true);

        // Then there is none, because the user didn't see it, so the still detector searches the whole image as before
        expect(shares).toBeUndefined();
    });

    it('gives no outline before the preview has a size', () => {
        // Given an outline that arrives before the preview's first layout
        const edge = [{x: 100, y: 200}];

        // When it is turned into shares of the image
        const shares = getOutlineImageShares(edge, {width: 0, height: 0});

        // Then there is none, because the outline can't be placed in the image without the preview's size
        expect(shares).toBeUndefined();
    });
});
