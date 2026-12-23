import getSaveFormat from '@libs/cropOrRotateImage/getSaveFormat';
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

    it.each(['jpeg', 'gif'].map((ext) => [`receipt.${ext}`, `image/${ext}`, ext === 'gif' ? 'png' : ext]))('preserves %s on iOS failure', async (name, type, format) => {
        // Given iOS fails to render the edit, as it does on some 48MP photos
        Platform.OS = 'ios';
        const release = jest.fn();
        mockManipulate.mockReturnValue({rotate: jest.fn(), release, renderAsync: () => Promise.reject(new Error('Could not allocate the CGContext'))});

        // When the image is rotated
        const result = await cropOrRotateImage(`file:///${name}`, [{rotate: -90}], {compress: 1, name, type});

        // Then the original image comes back with isOriginalFallback, so callers can tell the edit did not happen, and the failed context is still freed
        expect({result, format: getSaveFormat(type)}).toMatchObject({result: {uri: `file:///${name}`, name, type, isOriginalFallback: true}, format});
        expect(release).toHaveBeenCalledTimes(1);
    });

    it('applies resizing after the edit and preserves PNG encoding', async () => {
        // Given a receipt edit needs a smaller output rather than reduced JPEG quality
        const saveAsync = jest.fn(() => Promise.resolve({uri: 'file:///resized.png', width: 3200, height: 2400}));
        const releaseImage = jest.fn();
        const context = {
            rotate: jest.fn(),
            resize: jest.fn(),
            release: jest.fn(),
            renderAsync: jest.fn(() => Promise.resolve({saveAsync, release: releaseImage})),
        };
        mockManipulate.mockReturnValue(context);

        // When the size guard retries with a single-axis resize
        const result = await cropOrRotateImage('file:///receipt.png', [{rotate: -90}, {resize: {width: 3200}}], {compress: 1, name: 'receipt.png', type: 'image/png'});

        // Then the platform manipulator receives the edit before the aspect-ratio-preserving resize, and frees the native bitmaps once the file is saved
        expect(context.rotate).toHaveBeenCalledWith(-90);
        expect(context.resize).toHaveBeenCalledWith({width: 3200});
        expect(context.rotate.mock.invocationCallOrder.at(0)).toBeLessThan(context.resize.mock.invocationCallOrder.at(0) ?? 0);
        expect(saveAsync).toHaveBeenCalledWith({compress: 1, format: 'png'});
        expect(result).toMatchObject({size: 1234, type: 'image/png', name: 'receipt.png'});
        expect(releaseImage).toHaveBeenCalledTimes(1);
        expect(context.release).toHaveBeenCalledTimes(1);
        expect(saveAsync.mock.invocationCallOrder.at(0)).toBeLessThan(releaseImage.mock.invocationCallOrder.at(0) ?? 0);
    });
});
