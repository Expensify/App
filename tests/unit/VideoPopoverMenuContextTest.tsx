import {act, renderHook} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {useVideoPopoverMenuActions, useVideoPopoverMenuState, VideoPopoverMenuContextProvider} from '@components/VideoPlayerContexts/VideoPopoverMenuContext';

import downloadAttachmentFile from '@libs/fileDownload/downloadAttachmentFile';

import CONFIG from '@src/CONFIG';
import ONYXKEYS from '@src/ONYXKEYS';
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/fileDownload/downloadAttachmentFile');
jest.mock('@components/VideoPlayerContexts/PlaybackContext', () => ({
    usePlaybackStateContext: () => ({currentVideoPlayerRef: {current: null}, originalParent: undefined}),
}));

const mockDownloadAttachmentFile = jest.mocked(downloadAttachmentFile);

const VIDEO_URL = `${CONFIG.EXPENSIFY.EXPENSIFY_URL}chat-attachments/123/w_abc.mp4`;
const DOWNLOAD_KEY = `${ONYXKEYS.COLLECTION.DOWNLOAD}123_w_abc.mp4` as const;

function Wrapper({children}: ChildrenProps) {
    return (
        <OnyxListItemProvider>
            <VideoPopoverMenuContextProvider>{children}</VideoPopoverMenuContextProvider>
        </OnyxListItemProvider>
    );
}

function useVideoPopoverMenu() {
    return {state: useVideoPopoverMenuState(), actions: useVideoPopoverMenuActions()};
}

describe('VideoPopoverMenuContext', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        mockDownloadAttachmentFile.mockReset();
        mockDownloadAttachmentFile.mockResolvedValue();
    });

    afterEach(() => Onyx.clear());

    it('should show a download started on the attachment screen as in progress', async () => {
        // Given a video whose download was started from the attachment screen header
        await Onyx.set(DOWNLOAD_KEY, {isDownloading: true});
        const {result} = renderHook(() => useVideoPopoverMenu(), {wrapper: Wrapper});

        // When the user opens the menu of that video
        await act(async () => result.current.actions.updateSource(VIDEO_URL, 'video.mp4'));
        await waitForBatchedUpdates();

        // Then the menu knows it is downloading, so the Download row shows a spinner and can't be selected
        expect(result.current.state.isDownloading).toBe(true);
    });

    it('should let another attachment of the same message download while one is in progress', async () => {
        // Given a message with two videos, where the first one is downloading
        await Onyx.set(DOWNLOAD_KEY, {isDownloading: true});
        const {result} = renderHook(() => useVideoPopoverMenu(), {wrapper: Wrapper});

        // When the user opens the menu of the second video of that message
        await act(async () => result.current.actions.updateSource(`${CONFIG.EXPENSIFY.EXPENSIFY_URL}chat-attachments/123/w_def.mp4`, 'second.mp4'));
        await waitForBatchedUpdates();

        // Then its Download row is available, because the download state is kept per file, not per message
        expect(result.current.state.isDownloading).toBe(false);
    });

    it('should ignore download state that is not tied to a chat attachment', async () => {
        // Given a download elsewhere in the app that has no attachment ID and so is stored under download_undefined
        await Onyx.set(`${ONYXKEYS.COLLECTION.DOWNLOAD}undefined`, {isDownloading: true});
        const {result} = renderHook(() => useVideoPopoverMenu(), {wrapper: Wrapper});

        // When the user opens the menu of a local video, which has no attachment ID either
        await act(async () => result.current.actions.updateSource('blob:https://dev.new.expensify.com:8082/1b2c', 'local.mp4'));
        await waitForBatchedUpdates();

        // Then the menu does not show that unrelated download as its own
        expect(result.current.state.isDownloading).toBe(false);
    });

    it('should share its download state and ignore repeated presses until the download finishes', async () => {
        // Given a video download that has not finished yet
        let finishDownload = () => {};
        mockDownloadAttachmentFile.mockReturnValue(
            new Promise<void>((resolve) => {
                finishDownload = resolve;
            }),
        );
        const {result} = renderHook(() => useVideoPopoverMenu(), {wrapper: Wrapper});
        await act(async () => result.current.actions.updateSource(VIDEO_URL, 'video.mp4'));

        // When the user presses Download twice before the screen updates
        await act(async () => {
            result.current.actions.downloadAttachment();
            result.current.actions.downloadAttachment();
        });
        await waitForBatchedUpdates();

        // Then only one download runs, and the attachment screen header can see it in Onyx
        expect(mockDownloadAttachmentFile).toHaveBeenCalledTimes(1);
        expect(mockDownloadAttachmentFile).toHaveBeenCalledWith(expect.anything(), expect.stringContaining(VIDEO_URL), 'video.mp4', undefined, undefined);
        expect(result.current.state.isDownloading).toBe(true);
        expect(await Onyx.get(DOWNLOAD_KEY)).toEqual({isDownloading: true});

        // When the download finishes
        await act(async () => finishDownload());
        await waitForBatchedUpdates();

        // Then the shared state is cleared and a new press starts a new download
        expect(result.current.state.isDownloading).toBe(false);
        await act(async () => result.current.actions.downloadAttachment());
        expect(mockDownloadAttachmentFile).toHaveBeenCalledTimes(2);
    });
});
