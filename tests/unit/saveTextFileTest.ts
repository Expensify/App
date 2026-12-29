import localFileCreate from '@libs/localFileCreate';
import saveTextFileNative from '@libs/saveTextFile/index.native';
import type SaveTextFile from '@libs/saveTextFile/types';

import type {ShareOptions} from 'react-native-share';

const mockUnlink = jest.fn<Promise<void>, [string]>();
const mockWriteFile = jest.fn<Promise<number>, [string, string, string]>();
const mockShareOpen = jest.fn<Promise<{success: boolean; message: string}>, [ShareOptions]>();

jest.mock('@libs/localFileCreate', () => jest.fn());
jest.mock('react-native-blob-util', () => ({
    __esModule: true,
    default: {
        fs: {
            dirs: {CacheDir: '/cache'},
            writeFile: (path: string, content: string, encoding: string) => mockWriteFile(path, content, encoding),
            unlink: (path: string) => mockUnlink(path),
        },
    },
}));
jest.mock('react-native-share', () => ({open: (options: ShareOptions) => mockShareOpen(options)}));

const saveTextFileWeb = jest.requireActual<{default: SaveTextFile}>('@libs/saveTextFile/index.web.ts').default;
const file = {
    path: 'blob:onyx-state',
    newFileName: 'onyx-state.txt',
    size: 7,
};
const options = {fileName: file.newFileName, content: 'example'};

describe('saveTextFile', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        jest.mocked(localFileCreate).mockResolvedValue(file);
    });

    afterEach(() => {
        jest.runOnlyPendingTimers();
        jest.useRealTimers();
        jest.restoreAllMocks();
        jest.clearAllMocks();
    });

    it('downloads a temporary Blob on web and releases its URL', async () => {
        const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function mockClick(this: HTMLAnchorElement) {
            expect(this.download).toBe(file.newFileName);
            expect(this.href).toBe(file.path);
            expect(document.body.contains(this)).toBe(true);
        });
        const revokeObjectURL = jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

        await saveTextFileWeb(options);

        expect(localFileCreate).toHaveBeenCalledWith(options.fileName, options.content, false);
        expect(click).toHaveBeenCalledTimes(1);
        expect(document.querySelector(`a[href="${file.path}"]`)).toBeNull();
        expect(revokeObjectURL).not.toHaveBeenCalled();

        jest.runOnlyPendingTimers();

        expect(revokeObjectURL).toHaveBeenCalledWith(file.path);
    });

    it('releases the web Blob URL if starting the download fails', async () => {
        const error = new Error('Download failed');
        jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {
            throw error;
        });
        const revokeObjectURL = jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

        await expect(saveTextFileWeb(options)).rejects.toBe(error);

        expect(document.querySelector(`a[href="${file.path}"]`)).toBeNull();
        expect(revokeObjectURL).not.toHaveBeenCalled();

        jest.runOnlyPendingTimers();

        expect(revokeObjectURL).toHaveBeenCalledWith(file.path);
    });

    it('shares a temporary file on native and removes it after sharing', async () => {
        mockWriteFile.mockResolvedValueOnce(0);
        mockShareOpen.mockResolvedValueOnce({success: true, message: ''});
        mockUnlink.mockResolvedValueOnce(undefined);

        await saveTextFileNative(options);

        expect(mockWriteFile).toHaveBeenCalledWith('/cache/onyx-state.txt', options.content, 'utf8');
        expect(mockShareOpen).toHaveBeenCalledWith({
            url: 'file:///cache/onyx-state.txt',
            failOnCancel: false,
        });
        expect(mockUnlink).toHaveBeenCalledWith('/cache/onyx-state.txt');
    });

    it('saves the native file through the Save to Files screen when sharing is off', async () => {
        // Given a file that should be saved rather than sent to another app
        mockWriteFile.mockResolvedValueOnce(0);
        mockShareOpen.mockResolvedValueOnce({success: true, message: ''});
        mockUnlink.mockResolvedValueOnce(undefined);

        // When saving it with sharing disabled
        await saveTextFileNative({...options, shouldShare: false});

        // Then iOS opens the Save to Files screen instead of the share sheet, and the temporary file is removed
        expect(mockShareOpen).toHaveBeenCalledWith({
            url: 'file:///cache/onyx-state.txt',
            saveToFiles: true,
        });
        expect(mockUnlink).toHaveBeenCalledWith('/cache/onyx-state.txt');
    });

    it('treats closing the Save to Files screen as a cancel, not a failed save', async () => {
        // Given the user closes the Save to Files screen, which react-native-share reports as a rejection
        mockWriteFile.mockResolvedValueOnce(0);
        mockShareOpen.mockRejectedValueOnce(Object.assign(new Error('PICKER_WAS_CANCELLED'), {code: 'CANCELLED'}));
        mockUnlink.mockResolvedValueOnce(undefined);

        // When saving with sharing disabled
        const save = saveTextFileNative({...options, shouldShare: false});

        // Then the save finishes without an error, so the caller doesn't tell the user something went wrong, and the temporary file is removed
        await expect(save).resolves.toBeUndefined();
        expect(mockUnlink).toHaveBeenCalledWith('/cache/onyx-state.txt');
    });

    it('removes the native temporary file and propagates a share failure', async () => {
        const error = new Error('Share failed');
        mockWriteFile.mockResolvedValueOnce(0);
        mockShareOpen.mockRejectedValueOnce(error);
        mockUnlink.mockResolvedValueOnce(undefined);

        await expect(saveTextFileNative(options)).rejects.toBe(error);

        expect(mockUnlink).toHaveBeenCalledWith('/cache/onyx-state.txt');
    });

    it('removes a partial native file and propagates a write failure', async () => {
        // Given writing the temporary file fails after it may have created one
        const error = new Error('Write failed');
        mockWriteFile.mockRejectedValueOnce(error);
        mockUnlink.mockResolvedValueOnce(undefined);

        // When saving the text file
        await expect(saveTextFileNative(options)).rejects.toBe(error);

        // Then the partial file is removed and the share sheet is not opened
        expect(mockUnlink).toHaveBeenCalledWith('/cache/onyx-state.txt');
        expect(mockShareOpen).not.toHaveBeenCalled();
    });
});
