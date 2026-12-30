import cropOrRotateImage from '@libs/cropOrRotateImage';
import cropOrRotateImageWithMaxSize from '@libs/cropOrRotateImage/cropOrRotateImageWithMaxSize';
import discardImage from '@libs/cropOrRotateImage/discardImage';
import type {Action, CustomRNImageManipulatorResult} from '@libs/cropOrRotateImage/types';
import getImageResolution from '@libs/fileDownload/getImageResolution';

import CONST from '@src/CONST';

jest.mock('@libs/cropOrRotateImage', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@libs/cropOrRotateImage/discardImage', () => ({__esModule: true, default: jest.fn(() => Promise.resolve())}));
jest.mock('@libs/fileDownload/getImageResolution', () => ({__esModule: true, default: jest.fn()}));

const maxSize = CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE;
const inputUri = 'file:///original.jpg';
const options = {compress: 1, name: 'receipt.jpg', type: 'image/jpeg'};
const rotate: Action[] = [{rotate: -90}];
const crop: Action[] = [{crop: {originX: 10, originY: 20, width: 4000, height: 3000}}];

function createImage(size: number, uri = 'blob:edited'): CustomRNImageManipulatorResult {
    return {uri, size, width: 4000, height: 3000, name: options.name, type: options.type};
}

describe('cropOrRotateImageWithMaxSize', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(cropOrRotateImage).mockReset();
        jest.mocked(getImageResolution).mockResolvedValue({width: 4000, height: 3000});
    });

    it.each([maxSize - 1, maxSize])('preserves the first encoding when it is %i bytes', async (size) => {
        // Given a generated receipt that already fits, including the exact limit
        const image = createImage(size);
        jest.mocked(cropOrRotateImage).mockResolvedValueOnce(image);

        // When the user edits the receipt
        const result = await cropOrRotateImageWithMaxSize(inputUri, rotate, options, maxSize);

        // Then no extra encoding or quality loss is introduced
        expect(result).toBe(image);
        expect(cropOrRotateImage).toHaveBeenCalledTimes(1);
        expect(cropOrRotateImage).toHaveBeenCalledWith(inputUri, rotate, options);
        expect(getImageResolution).not.toHaveBeenCalled();
        expect(discardImage).not.toHaveBeenCalled();
    });

    it.each([
        {type: 'image/jpeg', name: 'receipt.jpg', actions: rotate},
        {type: 'image/png', name: 'receipt.png', actions: crop},
    ])('reduces oversized $type without changing format or retrying from the rejected output', async ({type, name, actions}) => {
        // Given an encoding one byte over the limit and another still too large after resizing
        jest.mocked(cropOrRotateImage)
            .mockResolvedValueOnce(createImage(maxSize + 1, 'blob:first'))
            .mockResolvedValueOnce(createImage(maxSize + 1, 'blob:second'))
            .mockResolvedValueOnce(createImage(maxSize, 'blob:accepted'));
        jest.mocked(getImageResolution).mockResolvedValueOnce({width: 4000, height: 3000}).mockResolvedValueOnce({width: 3200, height: 2400});
        const editOptions = {...options, type, name};

        // When the edit needs multiple encodings to fit
        const result = await cropOrRotateImageWithMaxSize(inputUri, actions, editOptions, maxSize);

        // Then each attempt uses the same input, intended edit, format and quality, with decreasing dimensions
        expect(result.uri).toBe('blob:accepted');
        expect(cropOrRotateImage).toHaveBeenNthCalledWith(2, inputUri, [...actions, {resize: {width: 3200}}], editOptions);
        expect(cropOrRotateImage).toHaveBeenNthCalledWith(3, inputUri, [...actions, {resize: {width: 2560}}], editOptions);
        expect(discardImage).toHaveBeenNthCalledWith(1, 'blob:first');
        expect(discardImage).toHaveBeenNthCalledWith(2, 'blob:second');
        expect(discardImage).toHaveBeenCalledTimes(2);
    });

    it.each([NaN, Infinity, 0, -1, undefined])('rejects unreadable size %s and releases the output', async (size) => {
        // Given an output whose encoded size cannot be trusted
        const image = Object.assign(createImage(1), {size});
        jest.mocked(cropOrRotateImage).mockResolvedValueOnce(image);

        // When it would otherwise be accepted for upload
        const result = cropOrRotateImageWithMaxSize(inputUri, rotate, options, maxSize);

        // Then it fails before adoption rather than treating an unknown size as zero
        await expect(result).rejects.toMatchObject({message: 'Cannot determine edited receipt size', reason: 'missingSize'});
        expect(discardImage).toHaveBeenCalledWith(image.uri);
        expect(cropOrRotateImage).toHaveBeenCalledTimes(1);
    });

    it('bounds retries and releases all oversized outputs', async () => {
        // Given resizing never brings the output within the limit
        jest.mocked(cropOrRotateImage).mockResolvedValue(createImage(maxSize + 1));

        // When the retry budget is exhausted
        const result = cropOrRotateImageWithMaxSize(inputUri, crop, options, maxSize);

        // Then the caller cannot adopt an oversized file and each temporary output is released
        await expect(result).rejects.toMatchObject({message: 'Edited receipt exceeds upload limit', reason: 'exceedsMaxSize'});
        expect(cropOrRotateImage).toHaveBeenCalledTimes(5);
        expect(discardImage).toHaveBeenCalledTimes(5);
    });

    it('preserves the input when native manipulation falls back to the original', async () => {
        // Given native manipulation returns an oversized original instead of an edited file
        jest.mocked(cropOrRotateImage).mockResolvedValue({...createImage(maxSize + 1, inputUri), isOriginalFallback: true});

        // When the edit cannot be completed
        const result = cropOrRotateImageWithMaxSize(inputUri, rotate, options, maxSize);

        // Then it rejects without deleting the previous receipt or retrying an impossible edit
        await expect(result).rejects.toMatchObject({message: 'Edited receipt exceeds upload limit', reason: 'exceedsMaxSize'});
        expect(discardImage).not.toHaveBeenCalled();
        expect(cropOrRotateImage).toHaveBeenCalledTimes(1);
    });

    it('rejects a native fallback to the original after a resize, without deleting the input', async () => {
        // Given the first edit is oversized and native manipulation falls back to the smaller original on the resize attempt
        jest.mocked(cropOrRotateImage)
            .mockResolvedValueOnce(createImage(maxSize + 1, 'blob:first'))
            .mockResolvedValueOnce({...createImage(maxSize - 1, inputUri), isOriginalFallback: true});

        // When the resized edit cannot be produced
        const result = cropOrRotateImageWithMaxSize(inputUri, rotate, options, maxSize);

        // Then the unedited original is not returned as the edit, the rejected output is released and the input is kept
        await expect(result).rejects.toMatchObject({message: 'Edited receipt could not be resized', reason: 'resizeFailed'});
        expect(cropOrRotateImage).toHaveBeenCalledTimes(2);
        expect(discardImage).toHaveBeenCalledTimes(1);
        expect(discardImage).toHaveBeenCalledWith('blob:first');
    });

    it('keeps accepting a native fallback on the first attempt when it fits', async () => {
        // Given native manipulation falls back to an original that already fits, before any resize was requested
        const fallback = {...createImage(maxSize - 1, inputUri), isOriginalFallback: true};
        jest.mocked(cropOrRotateImage).mockResolvedValueOnce(fallback);

        // When the user edits the receipt
        const result = await cropOrRotateImageWithMaxSize(inputUri, rotate, options, maxSize);

        // Then the existing fallback behavior is unchanged, so callers can still log it as before
        expect(result).toBe(fallback);
        expect(discardImage).not.toHaveBeenCalled();
    });

    it.each([
        {width: 1, height: 3000},
        {width: 0, height: 3000},
        {width: NaN, height: 3000},
        {width: 4000, height: 0},
    ])('rejects an oversized output with unusable dimensions $width x $height and releases it', async (dimensions) => {
        // Given an oversized output whose dimensions cannot drive a smaller resize, as when a native result has no width
        jest.mocked(cropOrRotateImage).mockResolvedValueOnce(createImage(maxSize + 1));
        jest.mocked(getImageResolution).mockResolvedValueOnce(dimensions);

        // When the guard tries to compute the next size
        const result = cropOrRotateImageWithMaxSize(inputUri, rotate, options, maxSize);

        // Then it stops instead of retrying with an invalid width, and the rejected candidate is released
        await expect(result).rejects.toMatchObject({message: 'Cannot determine edited receipt dimensions', reason: 'missingSize'});
        expect(cropOrRotateImage).toHaveBeenCalledTimes(1);
        expect(discardImage).toHaveBeenCalledWith('blob:edited');
    });

    it('releases the candidate when its dimensions cannot be read', async () => {
        // Given an oversized output whose dimensions cannot be loaded
        jest.mocked(cropOrRotateImage).mockResolvedValue(createImage(maxSize + 1));
        jest.mocked(getImageResolution).mockRejectedValueOnce(new Error('Cannot read dimensions'));

        // When reduction cannot safely compute the next size
        const result = cropOrRotateImageWithMaxSize(inputUri, rotate, options, maxSize);

        // Then the failure still cleans up the candidate
        await expect(result).rejects.toThrow('Cannot read dimensions');
        expect(discardImage).toHaveBeenCalledWith('blob:edited');
    });

    it('propagates manipulation failures after releasing earlier rejected candidates', async () => {
        // Given the first output is oversized and the next manipulation fails
        jest.mocked(cropOrRotateImage)
            .mockResolvedValueOnce(createImage(maxSize + 1))
            .mockRejectedValueOnce(new Error('Manipulation failed'));

        // When the retry cannot produce a candidate
        const result = cropOrRotateImageWithMaxSize(inputUri, rotate, options, maxSize);

        // Then no rejected output survives and the caller can preserve its current receipt
        await expect(result).rejects.toThrow('Manipulation failed');
        expect(discardImage).toHaveBeenCalledTimes(1);
    });
});
