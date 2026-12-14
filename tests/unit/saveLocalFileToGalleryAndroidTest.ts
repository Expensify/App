import saveLocalFileToGallery from '@libs/fileDownload/saveLocalFileToGallery.android';

const mockCopyToMediaStore = jest.fn<Promise<string>, unknown[]>(() => Promise.resolve('content://media/external/downloads/1'));

jest.mock('react-native-blob-util', () => ({
    __esModule: true,
    default: {
        media: {copyToMediaStore: (...args: unknown[]) => mockCopyToMediaStore(...args)},
    },
}));

describe('saveLocalFileToGallery (Android)', () => {
    beforeEach(() => {
        mockCopyToMediaStore.mockClear();
    });

    it('passes the given MIME type to the Media Store', async () => {
        // Given a local receipt whose MIME type is known
        // When saving it to the gallery
        await saveLocalFileToGallery('file:///data/cache/receipt.jpg', 'receipt.jpg', 'image/jpeg');

        // Then the Media Store gets that MIME type, so the file is recorded with the type the caller knows
        expect(mockCopyToMediaStore).toHaveBeenCalledWith({name: 'receipt.jpg', parentFolder: 'Expensify', mime: 'image/jpeg'}, 'Download', '/data/cache/receipt.jpg');
    });

    it('sends a null MIME type when none is given', async () => {
        // Given a downloaded attachment whose MIME type is unknown
        // When saving it to the gallery
        await saveLocalFileToGallery('file:///data/cache/photo.png', 'photo.png');

        // Then the MIME type is null, not missing: the native side rejects a descriptor without it,
        // and takes null as "work the type out from the file name"
        expect(mockCopyToMediaStore).toHaveBeenCalledWith({name: 'photo.png', parentFolder: 'Expensify', mime: null}, 'Download', '/data/cache/photo.png');
    });
});
