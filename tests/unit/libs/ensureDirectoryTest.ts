import ensureDirectory from '@libs/ensureDirectory';

const mockIsDir = jest.fn<Promise<boolean>, [string]>();
const mockMkdir = jest.fn<Promise<void>, [string]>();

jest.mock('react-native-blob-util', () => ({
    fs: {
        isDir: (path: string) => mockIsDir(path),
        mkdir: (path: string) => mockMkdir(path),
    },
}));

const DIRECTORY = '/var/mobile/Library/Caches/attachments';

describe('ensureDirectory', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockMkdir.mockResolvedValue(undefined);
    });

    it('creates a directory that is not there yet', async () => {
        // Given no directory at the path
        mockIsDir.mockResolvedValue(false);

        // When it is ensured
        await ensureDirectory(DIRECTORY);

        // Then it is created
        expect(mockMkdir).toHaveBeenCalledWith(DIRECTORY);
    });

    it('resolves without creating anything when the directory is already there', async () => {
        // Given an existing directory, which mkdir would reject with EEXIST
        mockIsDir.mockResolvedValue(true);

        // When it is ensured again, as callers do before every write
        await ensureDirectory(DIRECTORY);

        // Then nothing is created and the call succeeds
        expect(mockMkdir).not.toHaveBeenCalled();
    });

    it('resolves when another caller creates the directory first', async () => {
        // Given a directory that appears between the check and mkdir, so mkdir rejects with EEXIST
        mockIsDir.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
        mockMkdir.mockRejectedValue(Object.assign(new Error('Directory already exists'), {code: 'EEXIST'}));

        // When it is ensured
        // Then the call still succeeds, because the directory is there
        await expect(ensureDirectory(DIRECTORY)).resolves.toBeUndefined();
    });

    it('rejects when a file sits at the path', async () => {
        // Given a file where the directory should be, so mkdir rejects and the path is still not a directory
        mockIsDir.mockResolvedValue(false);
        mockMkdir.mockRejectedValue(Object.assign(new Error('File already exists'), {code: 'EEXIST'}));

        // When it is ensured
        // Then the error reaches the caller, since nothing can be written inside a file
        await expect(ensureDirectory(DIRECTORY)).rejects.toThrow('File already exists');
    });
});
