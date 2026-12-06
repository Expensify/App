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

    it.each(['jpeg', 'gif'])('keeps original %s metadata when iOS cannot edit it', async (extension) => {
        // Given iOS fails to render the edit, as it does on some 48MP photos
        Platform.OS = 'ios';
        mockManipulate.mockReturnValue({rotate: jest.fn(), renderAsync: () => Promise.reject(new Error('Could not allocate the CGContext'))});

        // When the image is rotated
        const name = `receipt.${extension}`;
        const result = await cropOrRotateImage(`file:///${name}`, [{rotate: -90}], {compress: 1, name, type: `image/${extension}`});

        // Then the original image comes back with isOriginalFallback, so callers can tell the edit did not happen
        expect(result).toMatchObject({uri: `file:///${name}`, name, type: `image/${extension}`, isOriginalFallback: true});
        expect(getSaveFormat(`image/${extension}`)).toBe(extension === 'gif' ? 'png' : 'jpeg');
    });
});
