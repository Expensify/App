import cropOrRotateImage from '@libs/cropOrRotateImage/index.native';

import {Platform} from 'react-native';

const mockManipulate = jest.fn();

jest.mock('expo-image-manipulator', () => ({
    ImageManipulator: {manipulate: (uri: string) => mockManipulate(uri) as unknown},
    SaveFormat: {JPEG: 'jpeg', PNG: 'png', WEBP: 'webp'},
}));

jest.mock('react-native-blob-util', () => ({fs: {stat: jest.fn(() => Promise.resolve({size: 1234}))}}));

jest.mock('react-native-image-size', () => ({getSize: jest.fn(() => Promise.resolve({width: 800, height: 600}))}));

describe('cropOrRotateImage (native)', () => {
    const originalOS = Platform.OS;

    afterEach(() => {
        Platform.OS = originalOS;
    });

    it('flags the original image when iOS cannot edit it', async () => {
        // Given iOS fails to render the edit, as it does on some 48MP photos
        Platform.OS = 'ios';
        mockManipulate.mockReturnValue({rotate: jest.fn(), renderAsync: () => Promise.reject(new Error('Could not allocate the CGContext'))});

        // When the image is rotated
        const result = await cropOrRotateImage('file:///receipt.jpg', [{rotate: -90}], {compress: 1, name: 'receipt.jpg', type: 'image/jpeg'});

        // Then the original image comes back with isOriginalFallback, so callers can tell the edit did not happen
        expect(result).toMatchObject({uri: 'file:///receipt.jpg', isOriginalFallback: true});
    });

    it('applies resizing after the edit and preserves PNG encoding', async () => {
        // Given a receipt edit needs a smaller output rather than reduced JPEG quality
        const saveAsync = jest.fn(() => Promise.resolve({uri: 'file:///resized.png', width: 3200, height: 2400}));
        const context = {
            rotate: jest.fn(),
            resize: jest.fn(),
            renderAsync: jest.fn(() => Promise.resolve({saveAsync})),
        };
        mockManipulate.mockReturnValue(context);

        // When the size guard retries with a single-axis resize
        const result = await cropOrRotateImage('file:///receipt.png', [{rotate: -90}, {resize: {width: 3200}}], {compress: 1, name: 'receipt.png', type: 'image/png'});

        // Then the platform manipulator receives the edit before the aspect-ratio-preserving resize
        expect(context.rotate).toHaveBeenCalledWith(-90);
        expect(context.resize).toHaveBeenCalledWith({width: 3200});
        expect(context.rotate.mock.invocationCallOrder.at(0)).toBeLessThan(context.resize.mock.invocationCallOrder.at(0) ?? 0);
        expect(saveAsync).toHaveBeenCalledWith({compress: 1, format: 'png'});
        expect(result).toMatchObject({size: 1234, type: 'image/png', name: 'receipt.png'});
    });
});
