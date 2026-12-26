import discardNativeImage from '@libs/cropOrRotateImage/discardImage.native';
import Log from '@libs/Log';

const mockUnlink = jest.fn<Promise<void>, [string]>(() => Promise.resolve());
const mockRevokeObjectURL = jest.fn();

jest.mock('react-native-blob-util', () => ({fs: {unlink: (path: string) => mockUnlink(path)}}));

// Use the explicit extension so Jest does not select the native implementation for the web case.
const discardImage = jest.requireActual<{default: typeof discardNativeImage}>('../../src/libs/cropOrRotateImage/discardImage.ts').default;

describe('discardImage', () => {
    const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');

    beforeEach(() => {
        jest.clearAllMocks();
        Object.defineProperty(URL, 'revokeObjectURL', {value: mockRevokeObjectURL, writable: true, configurable: true});
    });

    afterEach(() => {
        if (originalRevokeObjectURL) {
            Object.defineProperty(URL, 'revokeObjectURL', originalRevokeObjectURL);
        } else {
            Reflect.deleteProperty(URL, 'revokeObjectURL');
        }
    });

    it('revokes discarded browser blob URLs without touching other sources', async () => {
        // Given the guard may encounter both generated blobs and non-blob input URIs
        const blobUri = 'blob:discarded';

        // When it releases outputs on web
        await discardImage(blobUri);
        await discardImage('https://example.com/receipt.jpg');

        // Then only the temporary blob is revoked
        expect(mockRevokeObjectURL).toHaveBeenCalledTimes(1);
        expect(mockRevokeObjectURL).toHaveBeenCalledWith(blobUri);
    });

    it('removes generated native files using a filesystem path', async () => {
        // Given a rejected native result lives in the manipulator cache
        const uri = 'file:///cache/discarded.jpg';

        // When it is released
        await discardNativeImage(uri);

        // Then the filesystem receives a path rather than a file URI
        expect(mockUnlink).toHaveBeenCalledWith('/cache/discarded.jpg');
    });

    it('logs native cleanup failures without hiding the edit failure', async () => {
        // Given the cache file can no longer be deleted
        const warn = jest.spyOn(Log, 'warn');
        mockUnlink.mockRejectedValueOnce(new Error('Cannot delete file'));

        // When cleanup runs while rejecting an edit
        await discardNativeImage('file:///cache/discarded.jpg');

        // Then cleanup is reported but cannot replace the original edit error
        expect(warn).toHaveBeenCalledWith('Could not remove discarded receipt image', {error: 'Cannot delete file'});
        warn.mockRestore();
    });
});
