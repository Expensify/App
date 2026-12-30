import {CROPPED_SNAPSHOT_CONFIDENCE_SHARE, enhanceUpgradePhoto} from '@pages/iou/request/step/IOURequestStepScan/documentDetection/enhanceCapture';
import {UPGRADE_ENHANCE_TIMEOUT_MS} from '@pages/iou/request/step/IOURequestStepScan/documentDetection/enhanceReceipt';
import documentReader from '@pages/iou/request/step/IOURequestStepScan/documentDetection/readDocument';

import CONST from '@src/CONST';

import type {CleanedReceipt, DetectedDocument, DocumentCorner, SavedReceipt} from '@expensify/nitro-utils';
import type {Image} from 'react-native-nitro-image';

const mockDetectInImage = jest.fn<Promise<DetectedDocument | undefined>, [Image, DocumentCorner[] | undefined]>();
const mockWarpImage = jest.fn<Promise<Image>, [Image, DocumentCorner[], number]>();
const mockEvenLighting = jest.fn<Promise<Image>, [Image]>();
const mockEnhanceTones = jest.fn<Promise<Image>, [Image]>();
const mockCleanUpReceipt = jest.fn<Promise<CleanedReceipt>, [Image, number]>();
const mockEnhanceAndSaveReceipt = jest.fn<Promise<SavedReceipt | undefined>, [Image, number, number, string, number, DocumentCorner[] | undefined, number]>();
const mockDiscard = jest.fn<Promise<void>, [string]>();
const mockLogInfo = jest.fn<void, [string, boolean?, Record<string, unknown>?]>();
let mockIsEnhanceAndSaveSupported = true;

jest.mock('@expensify/nitro-utils', () => ({
    getDocumentDetectorNitroModule: () => ({
        get isEnhanceAndSaveSupported() {
            return mockIsEnhanceAndSaveSupported;
        },
        detectInImage: mockDetectInImage,
        warpImage: mockWarpImage,
        evenLighting: mockEvenLighting,
        enhanceTones: mockEnhanceTones,
        cleanUpReceipt: mockCleanUpReceipt,
        enhanceAndSaveReceipt: mockEnhanceAndSaveReceipt,
    }),
}));

jest.mock('@libs/Log', () => ({
    __esModule: true,
    default: {info: (message: string, sendNow?: boolean, parameters?: Record<string, unknown>) => mockLogInfo(message, sendNow, parameters), warn: jest.fn(), alert: jest.fn()},
}));

jest.mock('@libs/ReceiptStorage', () => ({
    __esModule: true,
    default: {discard: (path: string) => mockDiscard(path)},
}));

jest.mock('@pages/iou/request/step/IOURequestStepScan/documentDetection/readDocument', () => ({
    __esModule: true,
    default: {minConfidence: 0.6},
}));

function createImage(width: number, height: number): Image {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The mock only implements the members enhanceReceipt uses
    return {width, height, dispose: jest.fn()} as unknown as Image;
}

const PHOTO_PATH = '/receipts/receipt_1.jpg';

const ENHANCED_PATH = '/receipts/receipt_1-enhanced.jpg';

const SAVED_RECEIPT: SavedReceipt = {
    width: 1900,
    height: 2500,
    detectDurationMs: 120,
    warpDurationMs: 170,
    lightingDurationMs: 2000,
    tonesDurationMs: 1200,
    textDurationMs: 300,
    textLines: 34,
    dewarpOutcome: 'glyph',
    smudgeOutcome: 'skippedNoMap',
    fingerMarks: 0,
};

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

beforeEach(() => {
    mockDetectInImage.mockReset();
    mockWarpImage.mockReset();
    mockEvenLighting.mockReset();
    mockEnhanceTones.mockReset();
    mockCleanUpReceipt.mockReset();
    mockEnhanceAndSaveReceipt.mockReset();
    mockDiscard.mockReset();
    mockLogInfo.mockClear();
    mockIsEnhanceAndSaveSupported = true;
    mockDetectInImage.mockResolvedValue(RECEIPT_WITH_DIPPED_CONFIDENCE);
    mockWarpImage.mockResolvedValue(createImage(640, 850));
    mockEvenLighting.mockResolvedValue(createImage(640, 850));
    mockEnhanceTones.mockResolvedValue(createImage(640, 850));
    mockCleanUpReceipt.mockImplementation((image) =>
        Promise.resolve({
            image: createImage(image.width, image.height),
            lightingDurationMs: 300,
            tonesDurationMs: 200,
            textDurationMs: 150,
            textLines: 34,
            dewarpOutcome: 'declined',
            smudgeOutcome: 'skippedNoMap',
            fingerMarks: 0,
        }),
    );
    mockDiscard.mockResolvedValue();
});

describe('enhanceUpgradePhoto, where the one-call native clean-up is not built (iOS)', () => {
    beforeEach(() => {
        mockIsEnhanceAndSaveSupported = false;
    });

    it('crops the full-resolution photo on a small confidence dip when the snapshot was cropped', async () => {
        // Given a full-resolution photo whose receipt is found with a little less confidence than the usual bar
        const photo = createImage(3000, 4000);

        // When it is enhanced after its snapshot was cropped
        const result = await enhanceUpgradePhoto(photo, true, PHOTO_PATH);

        // Then it is cropped from JS and cleaned up by cleanUpReceipt, so the receipt gets the full-resolution crop instead of keeping the
        // low-resolution snapshot crop
        expect(result.image).toBeDefined();
        expect(mockEnhanceAndSaveReceipt).not.toHaveBeenCalled();
    });

    it('keeps the cropped snapshot when the lighting fails on the full-resolution crop', async () => {
        // Given a full-resolution photo whose native clean-up fails, for example running out of memory
        mockCleanUpReceipt.mockRejectedValue(new Error('cleanUpReceipt ran out of memory'));

        // When it is enhanced after its snapshot was cropped, lit and toned
        const result = await enhanceUpgradePhoto(createImage(3000, 4000), true, PHOTO_PATH);

        // Then nothing replaces the snapshot, so the receipt doesn't swap a clean crop for a raw one
        expect(result.image).toBeUndefined();
    });

    it('keeps the usual bar when the snapshot was not cropped', async () => {
        // Given the same photo and confidence
        const photo = createImage(3000, 4000);

        // When it is enhanced after its snapshot was saved uncropped
        const result = await enhanceUpgradePhoto(photo, false, PHOTO_PATH);

        // Then it is not cropped, so the saved receipt doesn't turn into a crop the user never saw
        expect(result.image).toBeUndefined();
    });
});

describe('enhanceUpgradePhoto with the one-call native clean-up', () => {
    afterEach(() => {
        jest.useRealTimers();
    });

    it('adopts the file the native call saved, next to the photo path', async () => {
        // Given a native clean-up that crops and saves the receipt
        mockEnhanceAndSaveReceipt.mockResolvedValue(SAVED_RECEIPT);

        // When the full-resolution photo is enhanced
        const result = await enhanceUpgradePhoto(createImage(3000, 4000), true, PHOTO_PATH);

        // Then the native file of its own becomes the receipt, and the steps are not run again from JS
        expect(mockEnhanceAndSaveReceipt.mock.calls.at(0)?.[3]).toBe(ENHANCED_PATH);
        expect(result.saved).toEqual({width: SAVED_RECEIPT.width, height: SAVED_RECEIPT.height, path: ENHANCED_PATH});
        expect(mockDetectInImage).not.toHaveBeenCalled();
    });

    it('passes the outline the user saw to the native call', async () => {
        // Given a native clean-up that crops and saves the receipt, and the live outline shown at the shutter
        mockEnhanceAndSaveReceipt.mockResolvedValue(SAVED_RECEIPT);
        const outline = [
            {x: 0.1, y: 0.1},
            {x: 0.9, y: 0.1},
            {x: 0.9, y: 0.9},
            {x: 0.1, y: 0.9},
        ];

        // When the full-resolution photo is enhanced with that outline
        await enhanceUpgradePhoto(createImage(3000, 4000), true, PHOTO_PATH, outline);

        // Then the native call gets it, so the full-resolution crop is the receipt the outline showed, as on the iOS path
        expect(mockEnhanceAndSaveReceipt.mock.calls.at(0)?.[5]).toEqual(outline);
    });

    it('passes the JS time limit to the native call', async () => {
        // Given a native clean-up that crops and saves the receipt
        mockEnhanceAndSaveReceipt.mockResolvedValue(SAVED_RECEIPT);

        // When the full-resolution photo is enhanced
        await enhanceUpgradePhoto(createImage(3000, 4000), true, PHOTO_PATH);

        // Then the native budget comes from the same limit JS waits for, so the two cannot drift apart
        expect(mockEnhanceAndSaveReceipt.mock.calls.at(0)?.[6]).toBe(UPGRADE_ENHANCE_TIMEOUT_MS);
    });

    it('logs the text map and smudge fields from the native result', async () => {
        // Given a native clean-up that reports a text map, a smudge outcome and finger marks
        mockEnhanceAndSaveReceipt.mockResolvedValue({...SAVED_RECEIPT, textLines: 34, smudgeOutcome: 'applied', fingerMarks: 2});

        // When the full-resolution photo is enhanced
        await enhanceUpgradePhoto(createImage(3000, 4000), true, PHOTO_PATH);

        // Then the finished log carries the same field names as the iOS path, so one query reads both platforms, and only numbers
        // and outcome strings, because recognized text is never logged
        const finishedCall = mockLogInfo.mock.calls.find(([message]) => message === '[ReceiptEnhance] finished');
        const logged = finishedCall?.[2];
        expect(logged).toEqual(expect.objectContaining({textDurationMs: 300, textLines: 34, dewarpOutcome: 'glyph', smudgeOutcome: 'applied', fingerMarks: 2}));
        const reportFields = [logged?.textDurationMs, logged?.textLines, logged?.dewarpOutcome, logged?.smudgeOutcome, logged?.fingerMarks];
        expect(reportFields.every((value) => typeof value === 'number' || ['glyph', 'applied'].includes(String(value)))).toBe(true);
    });

    it('keeps the cropped snapshot and deletes the native file when the lighting failed natively', async () => {
        // Given a native clean-up that saved the crop but could not even its lighting
        mockEnhanceAndSaveReceipt.mockResolvedValue({...SAVED_RECEIPT, lightingDurationMs: -1, tonesDurationMs: -1});

        // When the full-resolution photo is enhanced after its snapshot was cropped, lit and toned
        const result = await enhanceUpgradePhoto(createImage(3000, 4000), true, PHOTO_PATH);

        // Then the raw full-resolution crop is not adopted, and its file is deleted so nothing is left in the receipts folder
        expect(result.saved).toBeUndefined();
        expect(mockDiscard).toHaveBeenCalledWith(ENHANCED_PATH);
    });

    it('logs the discarded native crop as skipped, not cropped', async () => {
        // Given a native clean-up that saved the crop but could not even its lighting
        mockEnhanceAndSaveReceipt.mockResolvedValue({...SAVED_RECEIPT, lightingDurationMs: -1, tonesDurationMs: -1});

        // When the full-resolution photo is enhanced after its snapshot was cropped, so the native crop is thrown away
        await enhanceUpgradePhoto(createImage(3000, 4000), true, PHOTO_PATH);

        // Then the finished log reports what the receipt got, the snapshot, so log queries do not count it as a cropped photo
        const finishedCall = mockLogInfo.mock.calls.find(([message]) => message === '[ReceiptEnhance] finished');
        const logged = finishedCall?.[2];
        expect(logged?.outcome).toBe(CONST.TELEMETRY.ENHANCE_OUTCOME.SKIPPED);
        expect(logged?.isUnlitOverCroppedSnapshot).toBe(true);
    });

    it('adopts an unlit native crop when the snapshot was not cropped', async () => {
        // Given a native clean-up that saved the crop but could not even its lighting
        mockEnhanceAndSaveReceipt.mockResolvedValue({...SAVED_RECEIPT, lightingDurationMs: -1, tonesDurationMs: -1});

        // When the full-resolution photo is enhanced after its snapshot was saved uncropped
        const result = await enhanceUpgradePhoto(createImage(3000, 4000), false, PHOTO_PATH);

        // Then the crop is still adopted, since an unlit crop beats the uncropped snapshot
        expect(result.saved).toEqual({width: SAVED_RECEIPT.width, height: SAVED_RECEIPT.height, path: ENHANCED_PATH});
    });

    it('keeps the photo as taken when the native clean-up fails, without a second run from JS', async () => {
        // Given a native clean-up that fails, for example running out of memory while saving
        mockEnhanceAndSaveReceipt.mockRejectedValue(new Error('ran out of memory saving the receipt'));

        // When the full-resolution photo is enhanced
        const result = await enhanceUpgradePhoto(createImage(3000, 4000), true, PHOTO_PATH);

        // Then nothing is adopted, the JS chain does not start a second full time limit, and a partly written file is deleted
        expect(result.saved).toBeUndefined();
        expect(result.image).toBeUndefined();
        expect(mockDetectInImage).not.toHaveBeenCalled();
        expect(mockDiscard).toHaveBeenCalledWith(ENHANCED_PATH);
    });

    it('deletes a native file that lands after the time limit', async () => {
        // Given a native clean-up that is still running when the time limit passes
        jest.useFakeTimers();
        let finishNative: (saved: SavedReceipt) => void = () => {};
        mockEnhanceAndSaveReceipt.mockReturnValue(
            new Promise<SavedReceipt>((resolve) => {
                finishNative = resolve;
            }),
        );
        const pending = enhanceUpgradePhoto(createImage(3000, 4000), true, PHOTO_PATH);
        await jest.advanceTimersByTimeAsync(UPGRADE_ENHANCE_TIMEOUT_MS);
        const result = await pending;

        // When the native save lands afterwards
        finishNative(SAVED_RECEIPT);
        await jest.runAllTimersAsync();

        // Then the photo is kept as taken and the late file is deleted, so it can't replace or orphan the receipt
        expect(result.saved).toBeUndefined();
        expect(mockDiscard).toHaveBeenCalledWith(ENHANCED_PATH);
    });
});
