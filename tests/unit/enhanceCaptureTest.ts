import {CROPPED_SNAPSHOT_CONFIDENCE_SHARE, enhanceUpgradePhoto} from '@pages/iou/request/step/IOURequestStepScan/documentDetection/enhanceCapture';
import documentReader from '@pages/iou/request/step/IOURequestStepScan/documentDetection/readDocument';

import type {DetectedDocument, DocumentCorner} from '@expensify/nitro-utils';
import type {Image} from 'react-native-nitro-image';

const mockDetectInImage = jest.fn<Promise<DetectedDocument | undefined>, [Image, DocumentCorner[] | undefined]>();
const mockWarpImage = jest.fn<Promise<Image>, [Image, DocumentCorner[], number]>();

jest.mock('@expensify/nitro-utils', () => ({
    getDocumentDetectorNitroModule: () => ({detectInImage: mockDetectInImage, warpImage: mockWarpImage}),
}));

jest.mock('@pages/iou/request/step/IOURequestStepScan/documentDetection/readDocument', () => ({
    __esModule: true,
    default: {minConfidence: 0.6},
}));

function createImage(width: number, height: number): Image {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The mock only implements the members enhanceReceipt uses
    return {width, height, dispose: jest.fn()} as unknown as Image;
}

const DIPPED_CONFIDENCE = documentReader.minConfidence * ((1 + CROPPED_SNAPSHOT_CONFIDENCE_SHARE) / 2);

const RECEIPT_WITH_DIPPED_CONFIDENCE: DetectedDocument = {
    corners: [
        {x: 0.2, y: 0.1},
        {x: 0.8, y: 0.1},
        {x: 0.8, y: 0.9},
        {x: 0.2, y: 0.9},
    ],
    confidence: DIPPED_CONFIDENCE,
};

describe('enhanceUpgradePhoto', () => {
    beforeEach(() => {
        mockDetectInImage.mockReset();
        mockWarpImage.mockReset();
        mockDetectInImage.mockResolvedValue(RECEIPT_WITH_DIPPED_CONFIDENCE);
        mockWarpImage.mockResolvedValue(createImage(640, 850));
    });

    it('crops the full-resolution photo on a small confidence dip when the snapshot was cropped', async () => {
        // Given a full-resolution photo whose receipt is found with a little less confidence than the usual bar
        const photo = createImage(3000, 4000);

        // When it is enhanced after its snapshot was cropped
        const result = await enhanceUpgradePhoto(photo, true);

        // Then it is cropped, so the receipt gets the full-resolution crop instead of keeping the low-resolution snapshot crop
        expect(result.image).toBeDefined();
    });

    it('keeps the usual bar when the snapshot was not cropped', async () => {
        // Given the same photo and confidence
        const photo = createImage(3000, 4000);

        // When it is enhanced after its snapshot was saved uncropped
        const result = await enhanceUpgradePhoto(photo, false);

        // Then it is not cropped, so the saved receipt doesn't turn into a crop the user never saw
        expect(result.image).toBeUndefined();
    });
});
