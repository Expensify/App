import {act, renderHook} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import downloadAttachmentFile from '@libs/fileDownload/downloadAttachmentFile';

import useDownloadAttachment from '@pages/media/AttachmentModalScreen/routes/hooks/useDownloadAttachment';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

jest.mock('@libs/fileDownload/downloadAttachmentFile');

const mockDownloadAttachmentFile = jest.mocked(downloadAttachmentFile);

const ENCRYPTED_TOKEN = 'testEncryptedToken123';
const FILE_URL = `${CONFIG.EXPENSIFY.EXPENSIFY_URL}chat-attachments/123/file.jpg`;
const ATTACKER_FILE_URL = 'https://attacker.example/file.pdf';
const OTHER_FILE_URL = `${CONFIG.EXPENSIFY.EXPENSIFY_URL}chat-attachments/456/other.jpg`;

describe('useDownloadAttachment', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.SESSION]: {encryptedAuthToken: ENCRYPTED_TOKEN},
            },
        });
    });

    beforeEach(() => {
        mockDownloadAttachmentFile.mockReset();
        mockDownloadAttachmentFile.mockResolvedValue();
    });

    afterEach(() => Onyx.clear());

    it('should add encryptedAuthToken to URL when isAuthTokenRequired is true', async () => {
        const {result} = renderHook(() => useDownloadAttachment({isAuthTokenRequired: true}), {wrapper: OnyxListItemProvider});

        await act(async () => result.current.downloadAttachment({source: FILE_URL, file: {name: 'file.jpg'}}));

        expect(mockDownloadAttachmentFile).toHaveBeenCalledWith(expect.anything(), `${FILE_URL}?encryptedAuthToken=${ENCRYPTED_TOKEN}`, 'file.jpg', true);
    });

    it('should NOT add encryptedAuthToken to URL when isAuthTokenRequired is false', async () => {
        const {result} = renderHook(() => useDownloadAttachment({isAuthTokenRequired: false}), {wrapper: OnyxListItemProvider});

        await act(async () => result.current.downloadAttachment({source: FILE_URL, file: {name: 'file.jpg'}}));

        expect(mockDownloadAttachmentFile).toHaveBeenCalledWith(expect.anything(), FILE_URL, 'file.jpg', true);
    });

    it('should NOT add encryptedAuthToken to a search attachment URL outside Expensify, even when isAuthTokenRequired is true', async () => {
        // Given a search attachment whose route params ask for the token but whose source is on another host
        const {result} = renderHook(
            () =>
                useDownloadAttachment({
                    isAuthTokenRequired: true,
                    type: CONST.ATTACHMENT_TYPE.SEARCH,
                }),
            {wrapper: OnyxListItemProvider},
        );

        // When downloading the attachment
        await act(async () => result.current.downloadAttachment({source: ATTACKER_FILE_URL, file: {name: 'file.pdf'}}));

        // Then the download opens the URL unchanged, so the token never reaches that host
        expect(mockDownloadAttachmentFile).toHaveBeenCalledWith(expect.anything(), ATTACKER_FILE_URL, 'file.pdf', true);
    });

    it('should show a download as in progress until it finishes and ignore repeated presses meanwhile', async () => {
        // Given a download that has not finished yet, like an iOS share sheet that is still open
        let finishDownload = () => {};
        mockDownloadAttachmentFile.mockReturnValue(
            new Promise<void>((resolve) => {
                finishDownload = resolve;
            }),
        );
        const {result} = renderHook(() => useDownloadAttachment(), {wrapper: OnyxListItemProvider});
        await act(async () => result.current.downloadAttachment({source: FILE_URL, file: {name: 'file.jpg'}}));

        // When the user presses download for the same attachment again
        await act(async () => result.current.downloadAttachment({source: FILE_URL, file: {name: 'file.jpg'}}));

        // Then only one download runs and only that attachment shows a spinner, so another attachment in the carousel stays usable
        expect(mockDownloadAttachmentFile).toHaveBeenCalledTimes(1);
        expect(result.current.downloadingSources).toEqual([FILE_URL]);

        // When the download finishes
        await act(async () => finishDownload());

        // Then the button is usable again and a new press starts a new download
        expect(result.current.downloadingSources).toEqual([]);
        await act(async () => result.current.downloadAttachment({source: FILE_URL, file: {name: 'file.jpg'}}));
        expect(mockDownloadAttachmentFile).toHaveBeenCalledTimes(2);
    });

    it('should let another attachment download while one is still in progress', async () => {
        // Given a download of one attachment that has not finished yet
        mockDownloadAttachmentFile.mockReturnValue(new Promise<void>(() => {}));
        const {result} = renderHook(() => useDownloadAttachment(), {wrapper: OnyxListItemProvider});
        await act(async () => result.current.downloadAttachment({source: FILE_URL, file: {name: 'file.jpg'}}));

        // When the user swipes to another attachment in the carousel and downloads it
        await act(async () => result.current.downloadAttachment({source: OTHER_FILE_URL, file: {name: 'other.jpg'}}));

        // Then both downloads run, each with its own spinner
        expect(mockDownloadAttachmentFile).toHaveBeenCalledTimes(2);
        expect(result.current.downloadingSources).toHaveLength(2);
        expect(result.current.downloadingSources).toEqual(expect.arrayContaining([FILE_URL, OTHER_FILE_URL]));
    });

    it('should start only one download when the same attachment is pressed twice before the next render', async () => {
        // Given a download that has not finished yet
        mockDownloadAttachmentFile.mockReturnValue(new Promise<void>(() => {}));
        const {result} = renderHook(() => useDownloadAttachment(), {wrapper: OnyxListItemProvider});

        // When two presses land in the same frame, so both run with the state of the same render
        await act(async () => {
            result.current.downloadAttachment({source: FILE_URL, file: {name: 'file.jpg'}});
            result.current.downloadAttachment({source: FILE_URL, file: {name: 'file.jpg'}});
        });

        // Then the second press is still ignored, so the file is not downloaded twice
        expect(mockDownloadAttachmentFile).toHaveBeenCalledTimes(1);
    });

    it('should not show a download in progress for a source that cannot be downloaded', async () => {
        // Given an avatar rendered from a local SVG component instead of a URL
        const {result} = renderHook(() => useDownloadAttachment(), {wrapper: OnyxListItemProvider});

        // When the user presses download
        await act(async () => result.current.downloadAttachment({source: () => null, file: undefined}));

        // Then nothing is downloaded and no spinner gets stuck on the button
        expect(mockDownloadAttachmentFile).not.toHaveBeenCalled();
        expect(result.current.downloadingSources).toEqual([]);
    });
});
