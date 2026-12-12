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
        mockManipulate.mockReturnValue({rotate: jest.fn(), renderAsync: () => Promise.reject(new Error('Could not allocate the CGContext'))});

        // When the image is rotated
        const result = await cropOrRotateImage(`file:///${name}`, [{rotate: -90}], {compress: 1, name, type});

        // Then the original image comes back with isOriginalFallback, so callers can tell the edit did not happen
        expect({result, format: getSaveFormat(type)}).toMatchObject({result: {uri: `file:///${name}`, name, type, isOriginalFallback: true}, format});
    });
});
