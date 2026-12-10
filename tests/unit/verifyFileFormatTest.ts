import {matchesFileSignature, readFileHeaderHex} from '@libs/fileDownload/FileUtils';

import CONST from '@src/CONST';

import {Platform} from 'react-native';

const mockRead = jest.fn<Promise<string>, [string, {position: number; length: number; encoding: string}]>();

jest.mock('react-native-blob-util', () => ({
    __esModule: true,
    default: {
        fs: {
            read: (...args: [string, {position: number; length: number; encoding: string}]) => mockRead(...args),
        },
    },
}));

/** Reads the header of `uri` and checks it against `signatures` at `offset`, the way the upload flow does. */
const hasFileSignature = (uri: string, signatures: readonly string[], offset: number) => readFileHeaderHex(uri).then((headerHex) => matchesFileSignature(headerHex, signatures, offset));

/** The range `readFileHeaderHex` asks for: enough bytes for every signature, and no more. */
const HEADER_RANGE = {position: 0, length: 16, encoding: 'base64'};

/** First 16 bytes of a file as a base64 string, the way the header read returns them. */
const headerBase64 = (bytes: number[]) => Buffer.from(bytes).toString('base64');

// 4-byte box size followed by 'ftypheic', the way a HEIC file starts.
const HEIC_HEADER = [0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63, 0x00, 0x00, 0x00, 0x00];
// 'II*\0' little-endian TIFF header, which is what an iPhone ProRAW DNG starts with.
const DNG_HEADER = [0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00];
// JFIF JPEG header.
const JPEG_HEADER = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01];

describe('readFileHeaderHex and matchesFileSignature', () => {
    let platformReplaceProperty: jest.ReplaceProperty<string>;

    beforeEach(() => {
        platformReplaceProperty = jest.replaceProperty(Platform, 'OS', 'ios');
        mockRead.mockReset().mockResolvedValue(headerBase64(JPEG_HEADER));
    });

    afterEach(() => {
        platformReplaceProperty.restore();
    });

    describe.each(['ios', 'android'])('reading the header on %s', (platform) => {
        beforeEach(() => {
            platformReplaceProperty.replaceValue(platform);
        });

        it('reads the header range from the decoded POSIX path for an encoded file:// URI', async () => {
            // Given a percent-encoded file:// URI, as the share extension produces
            // When the format is verified
            await hasFileSignature('file:///var/mobile/Containers/Receipt%20%2342.jpg', CONST.HEIC_SIGNATURES, CONST.HEIC_SIGNATURE_OFFSET);

            // Then the filesystem call gets the decoded path, so a name with escapes still resolves to the picked file
            expect(mockRead).toHaveBeenCalledWith('/var/mobile/Containers/Receipt #42.jpg', HEADER_RANGE);
        });

        it('reads a raw path with only the scheme stripped when the URI is not percent-encoded', async () => {
            // Given a plain file:// URI, as the image picker returns for a gallery photo it copied to the cache
            // When the format is verified
            await hasFileSignature('file:///data/user/0/cache/rn_image_picker_lib_temp_1.jpg', CONST.HEIC_SIGNATURES, CONST.HEIC_SIGNATURE_OFFSET);

            // Then only the scheme is stripped
            expect(mockRead).toHaveBeenCalledWith('/data/user/0/cache/rn_image_picker_lib_temp_1.jpg', HEADER_RANGE);
        });

        it('reads only the header of a large photo, once', async () => {
            // Given a 25-75 MB ProRAW DNG, which the picker relabels `.jpg`
            mockRead.mockResolvedValue(headerBase64(DNG_HEADER));

            // When the format is verified
            const matches = await hasFileSignature('file:///var/mobile/Containers/IMG_0001.jpg', CONST.TIFF_SIGNATURES, CONST.TIFF_SIGNATURE_OFFSET);

            // Then a single 16-byte range is read, so the rest of the photo is neither streamed nor held in memory as a string
            expect(matches).toBe(true);
            expect(mockRead).toHaveBeenCalledTimes(1);
            expect(mockRead).toHaveBeenCalledWith('/var/mobile/Containers/IMG_0001.jpg', HEADER_RANGE);
        });

        it('passes a URI that is not a file:// URI through unchanged', async () => {
            // Given a content URI from an Android provider, which has no file path to convert to
            mockRead.mockResolvedValue(headerBase64(HEIC_HEADER));

            // When the format is verified
            const matches = await hasFileSignature('content://media/external/images/media/42', CONST.HEIC_SIGNATURES, CONST.HEIC_SIGNATURE_OFFSET);

            // Then the URI reaches the range read as it is, so the provider stream can be opened, and the HEIC is still recognized
            expect(matches).toBe(true);
            expect(mockRead).toHaveBeenCalledWith('content://media/external/images/media/42', HEADER_RANGE);
        });

        it('resolves an empty header for an empty file', async () => {
            // Given a file with no bytes
            mockRead.mockResolvedValue('');

            // When the header is read
            // Then the empty header matches no format instead of failing the pick
            await expect(readFileHeaderHex('file:///empty.jpg')).resolves.toBe('');
            await expect(hasFileSignature('file:///empty.jpg', CONST.HEIC_SIGNATURES, CONST.HEIC_SIGNATURE_OFFSET)).resolves.toBe(false);
        });

        it('rejects when the file is missing', async () => {
            // Given a file that no longer exists
            mockRead.mockRejectedValue(new Error('ENOENT'));

            // When the format is verified
            // Then the error propagates instead of being treated as "not this format", so the caller applies its read-error handling
            await expect(hasFileSignature('file:///gone.jpg', CONST.HEIC_SIGNATURES, CONST.HEIC_SIGNATURE_OFFSET)).rejects.toThrow('ENOENT');
        });

        it('rejects when the file cannot be read', async () => {
            // Given a file or provider the app is not allowed to read
            mockRead.mockRejectedValue(new Error('EACCES'));

            // When the format is verified
            // Then the error propagates to the caller
            await expect(hasFileSignature('content://media/external/images/media/42', CONST.TIFF_SIGNATURES, CONST.TIFF_SIGNATURE_OFFSET)).rejects.toThrow('EACCES');
        });
    });

    describe('matching signatures', () => {
        it('recognizes HEIC from the ftyp box at offset 4 by default', async () => {
            // Given a HEIC header
            mockRead.mockResolvedValue(headerBase64(HEIC_HEADER));

            // When checked against the HEIC signatures without an explicit offset
            // Then it matches, preserving the behaviour existing callers rely on
            await expect(hasFileSignature('file:///photo.heic', CONST.HEIC_SIGNATURES, CONST.HEIC_SIGNATURE_OFFSET)).resolves.toBe(true);
        });

        it('recognizes a DNG from the TIFF header at offset 0', async () => {
            // Given a ProRAW DNG header, which react-native-image-picker would have labelled `.jpg`
            mockRead.mockResolvedValue(headerBase64(DNG_HEADER));

            // When checked against the TIFF signatures at their real offset
            // Then it matches
            await expect(hasFileSignature('file:///photo.jpg', CONST.TIFF_SIGNATURES, CONST.TIFF_SIGNATURE_OFFSET)).resolves.toBe(true);
        });

        it('does not mistake a DNG for HEIC or a HEIC for TIFF', async () => {
            // Given a DNG header checked at the HEIC offset, and a HEIC header checked at the TIFF offset
            mockRead.mockResolvedValueOnce(headerBase64(DNG_HEADER)).mockResolvedValueOnce(headerBase64(HEIC_HEADER));

            // When each is verified against the other format
            // Then neither matches, so each format takes its own transcoding path
            await expect(hasFileSignature('file:///a.jpg', CONST.HEIC_SIGNATURES, CONST.HEIC_SIGNATURE_OFFSET)).resolves.toBe(false);
            await expect(hasFileSignature('file:///b.jpg', CONST.TIFF_SIGNATURES, CONST.TIFF_SIGNATURE_OFFSET)).resolves.toBe(false);
        });

        it('rejects a real JPEG for both formats', async () => {
            // Given a JFIF header
            // When verified against either signature set
            // Then it matches nothing and is passed through untouched by callers
            await expect(hasFileSignature('file:///a.jpg', CONST.HEIC_SIGNATURES, CONST.HEIC_SIGNATURE_OFFSET)).resolves.toBe(false);
            await expect(hasFileSignature('file:///a.jpg', CONST.TIFF_SIGNATURES, CONST.TIFF_SIGNATURE_OFFSET)).resolves.toBe(false);
        });

        it('resolves false for a file shorter than the signature', async () => {
            // Given a 2-byte file
            mockRead.mockResolvedValue(headerBase64([0x49, 0x49]));

            // When verified
            // Then it doesn't match, rather than throwing
            await expect(hasFileSignature('file:///tiny', CONST.TIFF_SIGNATURES, CONST.TIFF_SIGNATURE_OFFSET)).resolves.toBe(false);
        });

        it('resolves false when the header cannot be decoded', async () => {
            // Given garbage that is not valid base64
            mockRead.mockResolvedValue('!!not base64!!');

            // When verified
            // Then it doesn't match
            await expect(hasFileSignature('file:///broken', CONST.HEIC_SIGNATURES, CONST.HEIC_SIGNATURE_OFFSET)).resolves.toBe(false);
        });
    });

    describe('reading the header once for several formats', () => {
        it('returns the header as hex so each format can be matched without another read', async () => {
            // Given a DNG on disk
            mockRead.mockResolvedValue(headerBase64(DNG_HEADER));

            // When the header is read and matched against both HEIC and TIFF
            const headerHex = await readFileHeaderHex('file:///IMG_0001.DNG');
            const isHeic = matchesFileSignature(headerHex, CONST.HEIC_SIGNATURES, CONST.HEIC_SIGNATURE_OFFSET);
            const isTiff = matchesFileSignature(headerHex, CONST.TIFF_SIGNATURES, CONST.TIFF_SIGNATURE_OFFSET);

            // Then only one read happens for both checks, and only the TIFF signature matches
            expect(mockRead).toHaveBeenCalledTimes(1);
            expect(isHeic).toBe(false);
            expect(isTiff).toBe(true);
        });

        it('resolves an empty header without touching the filesystem for an empty uri', async () => {
            // Given no uri
            // When the header is read
            // Then nothing is read and the empty header matches no format
            await expect(readFileHeaderHex('')).resolves.toBe('');
            expect(mockRead).not.toHaveBeenCalled();
            expect(matchesFileSignature('', CONST.TIFF_SIGNATURES, CONST.TIFF_SIGNATURE_OFFSET)).toBe(false);
        });
    });
});
