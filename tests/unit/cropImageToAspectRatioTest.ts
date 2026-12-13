import {logReceiptAutoCropFailed} from '@libs/telemetry/ReceiptObservability';

import {cropImageToAspectRatio} from '@pages/iou/request/step/IOURequestStepScan/cropImageToAspectRatio';

import type {FileObject} from '@src/types/utils/Attachment';

import ImageSize from 'react-native-image-size';

jest.mock('@libs/cropOrRotateImage', () => jest.fn());

jest.mock('@libs/telemetry/ReceiptObservability', () => ({logReceiptAutoCropFailed: jest.fn()}));

jest.mock('react-native-image-size', () => ({getSize: jest.fn()}));

describe('cropImageToAspectRatio', () => {
    it('logs a failed crop and returns the original photo', async () => {
        // Given the photo size can't be read
        jest.mocked(ImageSize.getSize).mockRejectedValueOnce(new TypeError('Could not read file:///odometer.jpg'));
        const photo = {file: {name: 'odometer.jpg', uri: 'file:///odometer.jpg'} as FileObject, filename: 'odometer.jpg', source: 'file:///odometer.jpg'};

        // When the photo is cropped to the viewfinder
        const result = await cropImageToAspectRatio(photo, 300, 400);

        // Then the original photo is returned and the error is logged
        expect(result).toBe(photo);
        expect(logReceiptAutoCropFailed).toHaveBeenCalledWith({captureSource: 'odometer', reason: 'error', error: expect.any(TypeError) as unknown});
    });
});
