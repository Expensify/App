import fetchFileToPath from '@libs/fileDownload/fetchFileToPath';

import CONST from '@src/CONST';

type ProgressCallback = () => void;

const mockCancel = jest.fn(() => Promise.resolve());
let mockProgressCallback: ProgressCallback | undefined;
let mockResolveFetch: ((response: unknown) => void) | undefined;

jest.mock('react-native-blob-util', () => ({
    fs: {stat: () => Promise.resolve({size: '1000'})},
    config: () => ({
        fetch: () =>
            Object.assign(
                new Promise((resolve) => {
                    mockResolveFetch = resolve;
                }),
                {
                    progress: (_config: unknown, callback: ProgressCallback) => {
                        mockProgressCallback = callback;
                    },
                    cancel: mockCancel,
                },
            ),
    }),
}));

const VALID_RESPONSE = {info: () => ({status: 200, headers: {}})};

describe('fetchFileToPath', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        jest.clearAllMocks();
        mockProgressCallback = undefined;
        mockResolveFetch = undefined;
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('cancels a download that receives no data for the stall timeout', () => {
        // Given a download whose server never sends any data
        fetchFileToPath('https://example.com/video.mp4', '/cache/video.mp4', 'video.mp4').catch(() => {});

        // When the stall timeout passes without progress
        jest.advanceTimersByTime(CONST.TIMING.FILE_DOWNLOAD_STALL_TIMEOUT);

        // Then the download is cancelled, so it fails instead of staying pending forever
        expect(mockCancel).toHaveBeenCalledTimes(1);
    });

    it('keeps a slow download that still receives data', () => {
        // Given a download that receives data before the stall timeout each time
        fetchFileToPath('https://example.com/video.mp4', '/cache/video.mp4', 'video.mp4').catch(() => {});

        // When data keeps arriving for longer than the stall timeout in total
        jest.advanceTimersByTime(CONST.TIMING.FILE_DOWNLOAD_STALL_TIMEOUT - 1);
        mockProgressCallback?.();
        jest.advanceTimersByTime(CONST.TIMING.FILE_DOWNLOAD_STALL_TIMEOUT - 1);

        // Then it is not cancelled
        expect(mockCancel).not.toHaveBeenCalled();
    });

    it('stops watching for a stall once the download is done', async () => {
        // Given a download that finishes
        const download = fetchFileToPath('https://example.com/video.mp4', '/cache/video.mp4', 'video.mp4');
        mockResolveFetch?.(VALID_RESPONSE);
        await download;

        // When the stall timeout passes afterwards
        jest.advanceTimersByTime(CONST.TIMING.FILE_DOWNLOAD_STALL_TIMEOUT);

        // Then the finished download is not cancelled
        expect(mockCancel).not.toHaveBeenCalled();
    });
});
