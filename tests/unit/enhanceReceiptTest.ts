import enhanceReceipt, {CLEAN_UP_RETURN_MARGIN_MS, ENHANCE_TIMEOUT_MS} from '@pages/iou/request/step/IOURequestStepScan/documentDetection/enhanceReceipt';

import CONST from '@src/CONST';

import type {CleanedReceipt, DetectedDocument, DocumentCorner} from '@expensify/nitro-utils';
import type {Image} from 'react-native-nitro-image';

const mockDetectInImage = jest.fn<Promise<DetectedDocument | undefined>, [Image, DocumentCorner[] | undefined]>();
const mockWarpImage = jest.fn<Promise<Image>, [Image, DocumentCorner[], number]>();
const mockEvenLighting = jest.fn<Promise<Image>, [Image]>();
const mockEnhanceTones = jest.fn<Promise<Image>, [Image]>();
const mockCleanUpReceipt = jest.fn<Promise<CleanedReceipt>, [Image, number]>();
let mockIsDetectorAvailable = true;
let mockIsEnhanceAndSaveSupported = true;

jest.mock('@expensify/nitro-utils', () => ({
    getDocumentDetectorNitroModule: () =>
        mockIsDetectorAvailable
            ? {
                  detectInImage: mockDetectInImage,
                  warpImage: mockWarpImage,
                  evenLighting: mockEvenLighting,
                  enhanceTones: mockEnhanceTones,
                  cleanUpReceipt: mockCleanUpReceipt,
                  isEnhanceAndSaveSupported: mockIsEnhanceAndSaveSupported,
              }
            : null,
}));

const MIN_CONFIDENCE = 0.5;

const disposeMocks = new WeakMap<Image, jest.Mock>();

function createImage(width: number, height: number): Image {
    const dispose = jest.fn();
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The mock only implements the members enhanceReceipt uses
    const image = {width, height, dispose} as unknown as Image;
    disposeMocks.set(image, dispose);
    return image;
}

function getDisposeMock(image: Image): jest.Mock | undefined {
    return disposeMocks.get(image);
}

function createCleanedReceipt(image: Image, overrides: Partial<CleanedReceipt> = {}): CleanedReceipt {
    return {
        image,
        lightingDurationMs: 120,
        tonesDurationMs: 90,
        textDurationMs: 150,
        textLines: 34,
        dewarpOutcome: 'glyph',
        smudgeOutcome: 'skippedNoMap',
        fingerMarks: 0,
        ...overrides,
    };
}

const CENTERED_RECEIPT: DetectedDocument = {
    corners: [
        {x: 0.2, y: 0.1},
        {x: 0.8, y: 0.1},
        {x: 0.8, y: 0.9},
        {x: 0.2, y: 0.9},
    ],
    confidence: 0.9,
};

describe('enhanceReceipt', () => {
    beforeEach(() => {
        mockIsDetectorAvailable = true;
        mockIsEnhanceAndSaveSupported = true;
        mockCleanUpReceipt.mockReset();
        mockDetectInImage.mockReset();
        mockWarpImage.mockReset();
        mockEvenLighting.mockReset();
        mockEvenLighting.mockImplementation((image) => Promise.resolve(createImage(image.width, image.height)));
        mockEnhanceTones.mockReset();
        mockEnhanceTones.mockImplementation((image) => Promise.resolve(createImage(image.width, image.height)));
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('passes the outline the user saw to the detector', async () => {
        // Given a capture taken while the live outline showed a receipt
        const capture = createImage(1000, 1000);
        const outline = CENTERED_RECEIPT.corners;
        mockDetectInImage.mockResolvedValue(undefined);

        // When the capture is enhanced with that outline
        await enhanceReceipt(capture, MIN_CONFIDENCE, ENHANCE_TIMEOUT_MS, outline);

        // Then the detector gets the outline, so it looks where the user saw the receipt instead of picking another paper
        expect(mockDetectInImage).toHaveBeenCalledWith(capture, outline);
    });

    it('returns the straightened receipt with even lighting and enhanced tones when a receipt is found', async () => {
        // Given a capture with a receipt in the middle, and a warp, a lighting step and a tone step that each hand back a new image
        const capture = createImage(1000, 1000);
        const warped = createImage(640, 850);
        const evened = createImage(640, 850);
        const toned = createImage(640, 850);
        mockDetectInImage.mockResolvedValue(CENTERED_RECEIPT);
        mockWarpImage.mockResolvedValue(warped);
        mockEvenLighting.mockResolvedValue(evened);
        mockEnhanceTones.mockResolvedValue(toned);

        // When the capture is enhanced
        const result = await enhanceReceipt(capture, MIN_CONFIDENCE);

        // Then the toned crop is the one to save, warped from pixel corners within the upload size, since that is the
        // receipt SmartScan reads and the expense shows, and the images in between are freed because nothing else will save them
        expect(result.image).toBe(toned);
        expect(result.outcome).toBe(CONST.TELEMETRY.ENHANCE_OUTCOME.CROPPED);
        expect(result.lightingOutcome).toBe(CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.APPLIED);
        expect(result.tonesOutcome).toBe(CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.APPLIED);
        expect(mockEvenLighting).toHaveBeenCalledWith(warped);
        expect(mockEnhanceTones).toHaveBeenCalledWith(evened);
        expect(getDisposeMock(warped)).toHaveBeenCalled();
        expect(getDisposeMock(evened)).toHaveBeenCalled();
        const [, quad, maxLongSide] = mockWarpImage.mock.calls.at(0) ?? [];
        expect(quad?.at(0)?.x).toBeLessThan(200);
        expect(maxLongSide).toBe(CONST.RECEIPT_CAMERA.PHOTO_WIDTH);
    });

    it('keeps the crop when evening the lighting fails', async () => {
        // Given a receipt that is cropped, and a lighting step that throws, as an out-of-memory bitmap would
        const capture = createImage(1000, 1000);
        const warped = createImage(640, 850);
        mockDetectInImage.mockResolvedValue(CENTERED_RECEIPT);
        mockWarpImage.mockResolvedValue(warped);
        mockEvenLighting.mockRejectedValue(new Error('out of memory'));

        // When the capture is enhanced
        const result = await enhanceReceipt(capture, MIN_CONFIDENCE);

        // Then the crop is still saved, since the spec keeps the best result so far when a later step fails, and the tones
        // are not enhanced, because one mapping for the whole receipt is wrong while a shadow is still on it
        expect(result.image).toBe(warped);
        expect(result.outcome).toBe(CONST.TELEMETRY.ENHANCE_OUTCOME.CROPPED);
        expect(result.lightingOutcome).toBe(CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.FAILED);
        expect(result.tonesOutcome).toBe(CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.SKIPPED);
        expect(mockEnhanceTones).not.toHaveBeenCalled();
        expect(getDisposeMock(warped)).not.toHaveBeenCalled();
    });

    it('keeps the evened crop when enhancing the tones fails', async () => {
        // Given a receipt that is cropped and evened, and a tone step that throws, as an out-of-memory bitmap would
        const capture = createImage(1000, 1000);
        const evened = createImage(640, 850);
        mockDetectInImage.mockResolvedValue(CENTERED_RECEIPT);
        mockWarpImage.mockResolvedValue(createImage(640, 850));
        mockEvenLighting.mockResolvedValue(evened);
        mockEnhanceTones.mockRejectedValue(new Error('out of memory'));

        // When the capture is enhanced
        const result = await enhanceReceipt(capture, MIN_CONFIDENCE);

        // Then the evened crop is saved, since a failed step keeps the best result so far
        expect(result.image).toBe(evened);
        expect(result.lightingOutcome).toBe(CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.APPLIED);
        expect(result.tonesOutcome).toBe(CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.FAILED);
        expect(getDisposeMock(evened)).not.toHaveBeenCalled();
    });

    it('keeps the evened crop, and releases the late result, when enhancing the tones takes too long', async () => {
        // Given a receipt that is cropped and evened in time, and a tone step that finishes only after the time limit
        jest.useFakeTimers();
        const capture = createImage(1000, 1000);
        const evened = createImage(640, 850);
        const lateToned = createImage(640, 850);
        let finishTones: (image: Image) => void = () => {};
        mockDetectInImage.mockResolvedValue(CENTERED_RECEIPT);
        mockWarpImage.mockResolvedValue(createImage(640, 850));
        mockEvenLighting.mockResolvedValue(evened);
        mockEnhanceTones.mockReturnValue(
            new Promise<Image>((resolve) => {
                finishTones = resolve;
            }),
        );

        // When the time limit passes before the tone step finishes, and the step then lands
        const pending = enhanceReceipt(capture, MIN_CONFIDENCE);
        await jest.advanceTimersByTimeAsync(ENHANCE_TIMEOUT_MS);
        const result = await pending;
        let isImageReleased = false;
        result.imageReleased.then(() => {
            isImageReleased = true;
        });
        await Promise.resolve();
        const wasReleasedBeforeTones = isImageReleased;
        finishTones(lateToned);
        await jest.runAllTimersAsync();

        // Then the evened crop is saved without waiting, it counts as released only once the tone step stops reading it,
        // and the toned image nobody will save is freed
        expect(result.image).toBe(evened);
        expect(result.lightingOutcome).toBe(CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.APPLIED);
        expect(result.tonesOutcome).toBe(CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.TIMED_OUT);
        expect(getDisposeMock(evened)).not.toHaveBeenCalled();
        expect(wasReleasedBeforeTones).toBe(false);
        expect(isImageReleased).toBe(true);
        expect(getDisposeMock(lateToned)).toHaveBeenCalled();
    });

    it('keeps the crop, and releases the late result, when evening the lighting takes too long', async () => {
        // Given a receipt that is cropped in time, and a lighting step that finishes only after the time limit
        jest.useFakeTimers();
        const capture = createImage(1000, 1000);
        const warped = createImage(640, 850);
        const lateEvened = createImage(640, 850);
        let finishLighting: (image: Image) => void = () => {};
        mockDetectInImage.mockResolvedValue(CENTERED_RECEIPT);
        mockWarpImage.mockResolvedValue(warped);
        mockEvenLighting.mockReturnValue(
            new Promise<Image>((resolve) => {
                finishLighting = resolve;
            }),
        );

        // When the time limit passes before the lighting step finishes, and the step then lands
        const pending = enhanceReceipt(capture, MIN_CONFIDENCE);
        await jest.advanceTimersByTimeAsync(ENHANCE_TIMEOUT_MS);
        const result = await pending;
        let isImageReleased = false;
        result.imageReleased.then(() => {
            isImageReleased = true;
        });
        await Promise.resolve();
        const wasReleasedBeforeLighting = isImageReleased;
        finishLighting(lateEvened);
        await jest.runAllTimersAsync();

        // Then the crop is saved without waiting, the tones count as skipped since they never start, the crop counts as
        // released only once the step stops reading it, and the evened image nobody will save is freed
        expect(result.image).toBe(warped);
        expect(result.outcome).toBe(CONST.TELEMETRY.ENHANCE_OUTCOME.CROPPED);
        expect(result.lightingOutcome).toBe(CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.TIMED_OUT);
        expect(result.tonesOutcome).toBe(CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.SKIPPED);
        expect(mockEnhanceTones).not.toHaveBeenCalled();
        expect(getDisposeMock(warped)).not.toHaveBeenCalled();
        expect(wasReleasedBeforeLighting).toBe(false);
        expect(isImageReleased).toBe(true);
        expect(getDisposeMock(lateEvened)).toHaveBeenCalled();
    });

    it('does not even the lighting or enhance the tones of a capture that was not cropped', async () => {
        // Given a capture the detector finds no receipt in
        const capture = createImage(1000, 1000);
        mockDetectInImage.mockResolvedValue(undefined);

        // When the capture is enhanced
        await enhanceReceipt(capture, MIN_CONFIDENCE);

        // Then neither the lighting nor the tone step runs, because without the crop the table around the receipt would be read as paper
        expect(mockEvenLighting).not.toHaveBeenCalled();
        expect(mockEnhanceTones).not.toHaveBeenCalled();
    });

    it('keeps the full frame when no receipt is found', async () => {
        // Given a capture the detector finds no receipt in, like a photo of a screen
        const capture = createImage(1000, 1000);
        mockDetectInImage.mockResolvedValue(undefined);

        // When the capture is enhanced
        const result = await enhanceReceipt(capture, MIN_CONFIDENCE);

        // Then the capture is saved as taken, with no error, as the spec asks for a failed detection
        expect(result.image).toBe(capture);
        expect(result.outcome).toBe(CONST.TELEMETRY.ENHANCE_OUTCOME.NO_DOCUMENT);
        expect(mockWarpImage).not.toHaveBeenCalled();
    });

    it('keeps the full frame when the detection is too unsure to crop to', async () => {
        // Given a receipt found with less confidence than the platform shows the outline for
        const capture = createImage(1000, 1000);
        mockDetectInImage.mockResolvedValue({...CENTERED_RECEIPT, confidence: MIN_CONFIDENCE - 0.1});

        // When the capture is enhanced
        const result = await enhanceReceipt(capture, MIN_CONFIDENCE);

        // Then nothing is cut, because a crop to a wrong edge would lose part of the receipt for good
        expect(result.image).toBe(capture);
        expect(result.outcome).toBe(CONST.TELEMETRY.ENHANCE_OUTCOME.SKIPPED);
        expect(mockWarpImage).not.toHaveBeenCalled();
    });

    it('keeps the full frame when the native module fails', async () => {
        // Given a warp that throws, as an out-of-memory bitmap would
        const capture = createImage(1000, 1000);
        mockDetectInImage.mockResolvedValue(CENTERED_RECEIPT);
        mockWarpImage.mockRejectedValue(new Error('out of memory'));

        // When the capture is enhanced
        const result = await enhanceReceipt(capture, MIN_CONFIDENCE);

        // Then the capture is still saved, so a failed crop never fails the scan
        expect(result.image).toBe(capture);
        expect(result.outcome).toBe(CONST.TELEMETRY.ENHANCE_OUTCOME.FAILED);
    });

    it('keeps the full frame when the detector is not built into the app', async () => {
        // Given an app build whose native code has no detector
        mockIsDetectorAvailable = false;
        const capture = createImage(1000, 1000);

        // When the capture is enhanced
        const result = await enhanceReceipt(capture, MIN_CONFIDENCE);

        // Then the capture is saved as taken
        expect(result.image).toBe(capture);
        expect(result.outcome).toBe(CONST.TELEMETRY.ENHANCE_OUTCOME.SKIPPED);
    });

    it('keeps the full frame and releases the late result when the crop takes too long', async () => {
        // Given a warp that finishes only after the time limit
        jest.useFakeTimers();
        const capture = createImage(1000, 1000);
        const lateWarpDispose = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The mock only implements the members enhanceReceipt uses
        const lateWarp = {width: 640, height: 850, dispose: lateWarpDispose} as unknown as Image;
        let finishWarp: (image: Image) => void = () => {};
        mockDetectInImage.mockResolvedValue(CENTERED_RECEIPT);
        mockWarpImage.mockReturnValue(
            new Promise<Image>((resolve) => {
                finishWarp = resolve;
            }),
        );

        // When the time limit passes before the warp finishes, and the warp then lands
        const pending = enhanceReceipt(capture, MIN_CONFIDENCE);
        await jest.advanceTimersByTimeAsync(ENHANCE_TIMEOUT_MS);
        const result = await pending;
        finishWarp(lateWarp);
        await jest.runAllTimersAsync();

        // Then the user is not kept waiting, and the warped image nobody will save is freed
        expect(result.image).toBe(capture);
        expect(result.outcome).toBe(CONST.TELEMETRY.ENHANCE_OUTCOME.TIMED_OUT);
        expect(lateWarpDispose).toHaveBeenCalled();
    });

    it('does not start the warp after the time limit, and reports when the detector lets go of the capture', async () => {
        // Given a detector that only answers after the time limit
        jest.useFakeTimers();
        const capture = createImage(1000, 1000);
        let finishDetect: (document: DetectedDocument) => void = () => {};
        mockDetectInImage.mockReturnValue(
            new Promise<DetectedDocument | undefined>((resolve) => {
                finishDetect = resolve;
            }),
        );

        // When the time limit passes, and the detector then finds the receipt
        const pending = enhanceReceipt(capture, MIN_CONFIDENCE);
        await jest.advanceTimersByTimeAsync(ENHANCE_TIMEOUT_MS);
        const result = await pending;
        let isReleased = false;
        result.sourceReleased.then(() => {
            isReleased = true;
        });
        await Promise.resolve();
        const wasReleasedBeforeDetect = isReleased;
        finishDetect(CENTERED_RECEIPT);
        await jest.runAllTimersAsync();

        // Then nobody waits for a crop that will not be saved, and the capture counts as released only once the detector is done
        expect(result.outcome).toBe(CONST.TELEMETRY.ENHANCE_OUTCOME.TIMED_OUT);
        expect(mockWarpImage).not.toHaveBeenCalled();
        expect(wasReleasedBeforeDetect).toBe(false);
        expect(isReleased).toBe(true);
    });
    describe('on platforms without enhanceAndSaveReceipt', () => {
        beforeEach(() => {
            mockIsEnhanceAndSaveSupported = false;
        });

        it('uses cleanUpReceipt after the crop on platforms without enhanceAndSaveReceipt', async () => {
            // Given an iOS-like detector, where everything after the crop runs in one native call so the text map never
            // crosses into JS, and a receipt that is cropped
            const capture = createImage(1000, 1000);
            const warped = createImage(640, 850);
            const cleaned = createImage(640, 850);
            mockDetectInImage.mockResolvedValue(CENTERED_RECEIPT);
            mockWarpImage.mockResolvedValue(warped);
            mockCleanUpReceipt.mockResolvedValue(createCleanedReceipt(cleaned));

            // When the capture is enhanced
            const result = await enhanceReceipt(capture, MIN_CONFIDENCE);

            // Then the crop goes to cleanUpReceipt once, with what is left of the capture's time limit so the native steps
            // can skip themselves before lighting and tones run out of time, the JS lighting and tone steps do not run, and
            // the native result is saved with both shipped steps reported as applied
            expect(mockCleanUpReceipt).toHaveBeenCalledTimes(1);
            const [cleanUpInput, timeBudgetMs] = mockCleanUpReceipt.mock.calls.at(0) ?? [];
            expect(cleanUpInput).toBe(warped);
            expect(timeBudgetMs).toBeGreaterThan(0);
            expect(timeBudgetMs).toBeLessThanOrEqual(ENHANCE_TIMEOUT_MS - CLEAN_UP_RETURN_MARGIN_MS);
            expect(mockEvenLighting).not.toHaveBeenCalled();
            expect(mockEnhanceTones).not.toHaveBeenCalled();
            expect(result.image).toBe(cleaned);
            expect(result.outcome).toBe(CONST.TELEMETRY.ENHANCE_OUTCOME.CROPPED);
            expect(result.lightingOutcome).toBe(CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.APPLIED);
            expect(result.tonesOutcome).toBe(CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.APPLIED);
            expect(result.lightingDurationMs).toBe(120);
            expect(result.tonesDurationMs).toBe(90);
            expect(getDisposeMock(warped)).toHaveBeenCalled();
        });

        it('gives cleanUpReceipt what is left of the time limit less the return-trip margin', async () => {
            // Given a clock that does not move, so the whole capture limit is left when the crop is ready, and a receipt
            // that is cropped
            const now = jest.spyOn(performance, 'now').mockReturnValue(1000);
            const warped = createImage(640, 850);
            mockDetectInImage.mockResolvedValue(CENTERED_RECEIPT);
            mockWarpImage.mockResolvedValue(warped);
            mockCleanUpReceipt.mockResolvedValue(createCleanedReceipt(createImage(640, 850)));

            // When the capture is enhanced
            await enhanceReceipt(createImage(1000, 1000), MIN_CONFIDENCE);
            now.mockRestore();

            // Then the native budget ends the margin before JS's limit, so the result has time to cross back to JS before
            // the limit throws it away with its lighting and tones
            const [, timeBudgetMs] = mockCleanUpReceipt.mock.calls.at(0) ?? [];
            expect(timeBudgetMs).toBe(ENHANCE_TIMEOUT_MS - CLEAN_UP_RETURN_MARGIN_MS);
        });

        it('gives cleanUpReceipt a budget of 0, not below, when less than the margin is left', async () => {
            // Given a clock that has nearly reached the end of the capture limit when the crop is ready (the limit starts at
            // the first reading), so less than the return-trip margin is left
            let readings = 0;
            const now = jest.spyOn(performance, 'now').mockImplementation(() => {
                readings += 1;
                return readings === 1 ? 0 : ENHANCE_TIMEOUT_MS - CLEAN_UP_RETURN_MARGIN_MS / 2;
            });
            mockDetectInImage.mockResolvedValue(CENTERED_RECEIPT);
            mockWarpImage.mockResolvedValue(createImage(640, 850));
            mockCleanUpReceipt.mockResolvedValue(createCleanedReceipt(createImage(640, 850)));

            // When the capture is enhanced
            await enhanceReceipt(createImage(1000, 1000), MIN_CONFIDENCE);
            now.mockRestore();

            // Then the native call gets 0, so every step that can skip itself does, instead of a negative deadline
            const [, timeBudgetMs] = mockCleanUpReceipt.mock.calls.at(0) ?? [];
            expect(timeBudgetMs).toBe(0);
        });

        it('marks lighting failed when cleanUpReceipt reports lightingDurationMs -1', async () => {
            // Given a native clean-up whose lighting failed, which reports -1 as the lighting duration
            const capture = createImage(1000, 1000);
            const warped = createImage(640, 850);
            const unlit = createImage(640, 850);
            mockDetectInImage.mockResolvedValue(CENTERED_RECEIPT);
            mockWarpImage.mockResolvedValue(warped);
            mockCleanUpReceipt.mockResolvedValue(createCleanedReceipt(unlit, {lightingDurationMs: -1, tonesDurationMs: -1}));

            // When the capture is enhanced
            const result = await enhanceReceipt(capture, MIN_CONFIDENCE);

            // Then the native image is saved, as the full-resolution clean-up keeps it, since it is the dewarped crop; the
            // tones count as skipped because they need evened paper, and the crop it replaces is freed
            expect(result.image).toBe(unlit);
            expect(result.outcome).toBe(CONST.TELEMETRY.ENHANCE_OUTCOME.CROPPED);
            expect(result.lightingOutcome).toBe(CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.FAILED);
            expect(result.tonesOutcome).toBe(CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.SKIPPED);
            expect(getDisposeMock(warped)).toHaveBeenCalled();
            expect(getDisposeMock(unlit)).not.toHaveBeenCalled();
            // and the failed lighting reports no duration, so -1 never reaches the span's duration stats
            expect(result.lightingDurationMs).toBeUndefined();
        });

        it('reports no tones duration when cleanUpReceipt reports tonesDurationMs -1', async () => {
            // Given a native clean-up whose lighting worked but whose tones failed, which reports -1 as the tones duration
            const capture = createImage(1000, 1000);
            const warped = createImage(640, 850);
            const lit = createImage(640, 850);
            mockDetectInImage.mockResolvedValue(CENTERED_RECEIPT);
            mockWarpImage.mockResolvedValue(warped);
            mockCleanUpReceipt.mockResolvedValue(createCleanedReceipt(lit, {tonesDurationMs: -1}));

            // When the capture is enhanced
            const result = await enhanceReceipt(capture, MIN_CONFIDENCE);

            // Then the lit image is kept with its lighting duration, and the failed tones report no duration, so -1 never
            // reaches the span's duration stats
            expect(result.image).toBe(lit);
            expect(result.tonesOutcome).toBe(CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.FAILED);
            expect(result.tonesDurationMs).toBeUndefined();
            expect(result.lightingDurationMs).toBe(120);
        });

        it('keeps the crop when cleanUpReceipt rejects', async () => {
            // Given a receipt that is cropped, and a native clean-up that throws, as an out-of-memory bitmap would
            const capture = createImage(1000, 1000);
            const warped = createImage(640, 850);
            mockDetectInImage.mockResolvedValue(CENTERED_RECEIPT);
            mockWarpImage.mockResolvedValue(warped);
            mockCleanUpReceipt.mockRejectedValue(new Error('out of memory'));

            // When the capture is enhanced
            const result = await enhanceReceipt(capture, MIN_CONFIDENCE);

            // Then the crop is still saved, since a failed step keeps the best result so far, and it counts as a failed lighting
            expect(result.image).toBe(warped);
            expect(result.outcome).toBe(CONST.TELEMETRY.ENHANCE_OUTCOME.CROPPED);
            expect(result.lightingOutcome).toBe(CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.FAILED);
            expect(result.tonesOutcome).toBe(CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.SKIPPED);
            expect(getDisposeMock(warped)).not.toHaveBeenCalled();
            // and the failed call reports no lighting duration, since its time covers every native step
            expect(result.lightingDurationMs).toBeUndefined();
        });

        it('keeps the crop when cleanUpReceipt passes the time limit', async () => {
            // Given a receipt that is cropped in time, and a native clean-up that finishes only after the time limit
            jest.useFakeTimers();
            const capture = createImage(1000, 1000);
            const warped = createImage(640, 850);
            const lateCleaned = createImage(640, 850);
            let finishCleanUp: (cleaned: CleanedReceipt) => void = () => {};
            mockDetectInImage.mockResolvedValue(CENTERED_RECEIPT);
            mockWarpImage.mockResolvedValue(warped);
            mockCleanUpReceipt.mockReturnValue(
                new Promise<CleanedReceipt>((resolve) => {
                    finishCleanUp = resolve;
                }),
            );

            // When the time limit passes before the native clean-up finishes, and it then lands
            const pending = enhanceReceipt(capture, MIN_CONFIDENCE);
            await jest.advanceTimersByTimeAsync(ENHANCE_TIMEOUT_MS);
            const result = await pending;
            let isImageReleased = false;
            result.imageReleased.then(() => {
                isImageReleased = true;
            });
            await Promise.resolve();
            const wasReleasedBeforeCleanUp = isImageReleased;
            finishCleanUp(createCleanedReceipt(lateCleaned));
            await jest.runAllTimersAsync();

            // Then the crop is saved without waiting, the lighting counts as timed out and the tones as skipped, the crop counts
            // as released only once the native call stops reading it, and the late image nobody will save is freed
            expect(result.image).toBe(warped);
            expect(result.outcome).toBe(CONST.TELEMETRY.ENHANCE_OUTCOME.CROPPED);
            expect(result.lightingOutcome).toBe(CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.TIMED_OUT);
            expect(result.tonesOutcome).toBe(CONST.TELEMETRY.ENHANCE_STEP_OUTCOME.SKIPPED);
            expect(getDisposeMock(warped)).not.toHaveBeenCalled();
            expect(wasReleasedBeforeCleanUp).toBe(false);
            expect(isImageReleased).toBe(true);
            expect(getDisposeMock(lateCleaned)).toHaveBeenCalled();
            // and no lighting duration is reported, since the time spent covers every native step
            expect(result.lightingDurationMs).toBeUndefined();
        });
    });
});
