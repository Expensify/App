import {act, fireEvent, render, renderHook, screen, waitFor, within} from '@testing-library/react-native';

import AttachmentCamera from '@components/AttachmentPicker/AttachmentCamera';
import AttachmentPicker from '@components/AttachmentPicker/index.native';
import Button from '@components/Button';
import Icon from '@components/Icon';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import MenuItem from '@components/MenuItem';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import Popover from '@components/Popover';

import useTheme from '@hooks/useTheme';

import processPickedAssetsSequentially from '@libs/fileDownload/processPickedAssets';
import getPlatform from '@libs/getPlatform';

import ScannerControlsBar from '@pages/iou/request/step/IOURequestStepScan/components/ScannerControlsBar';

import CONST from '@src/CONST';
import type {FileObject} from '@src/types/utils/Attachment';

import type {DocumentPickerResponse, KeepLocalCopyResponse, NonEmptyArray} from '@react-native-documents/picker';
import type {Asset} from 'react-native-image-picker';

import {keepLocalCopy, pick} from '@react-native-documents/picker';
import React from 'react';
import {Alert} from 'react-native';
import {launchImageLibrary} from 'react-native-image-picker';
import Onyx from 'react-native-onyx';
import {RESULTS} from 'react-native-permissions';

import {translateLocal} from '../../utils/TestHelper';

jest.mock('@components/AttachmentPicker', () => jest.requireActual<{default: typeof AttachmentPicker}>('@components/AttachmentPicker/index.native'));
jest.mock(
    '@components/Popover',
    () =>
        ({isVisible, children}: React.PropsWithChildren<{isVisible: boolean}>) =>
            isVisible ? children : null,
);
jest.mock('@libs/getPlatform', () => jest.fn(() => 'web'));
jest.mock('react-native-image-picker', () => ({launchImageLibrary: jest.fn()}));
jest.mock('@components/AttachmentPicker/AttachmentCamera', () => () => null);

let mockFocusedIndex = -1;
jest.mock('@hooks/useArrowKeyFocusManager', () => () => [mockFocusedIndex, jest.fn()]);

// Jest resolves the bare specifier to the web no-op, so mock the shape and let each test opt into the native move.
jest.mock('@libs/ReceiptStorage', () => ({
    __esModule: true,
    default: {
        adopt: jest.fn((uriOrPath: string) => Promise.resolve(uriOrPath.split('/').pop())),
        toLocalUri: jest.fn((durableName: string) => `file:///receipts/${durableName}`),
        resolve: jest.fn((source: string) => source),
    },
}));

// The transcode itself is covered by AttachmentPickerAssetProcessingTest. Here it is stubbed so each test can dictate
// whether the DNG converts, fails, or comes back without a URI.
jest.mock('@libs/fileDownload/processPickedAssets', () => jest.fn());

jest.mock('react-native-image-size', () => ({
    __esModule: true,
    default: {getSize: jest.fn(() => Promise.resolve({width: 4032, height: 3024}))},
}));

// A converted JPEG has no size in the picker result, so `getDataForUpload` stats it on disk.
const CONVERTED_FILE_SIZE = 2_048;
jest.mock('react-native-blob-util', () => ({
    __esModule: true,
    default: {fs: {stat: jest.fn(() => Promise.resolve({size: CONVERTED_FILE_SIZE}))}},
}));

jest.mock('@react-native-documents/picker', () =>
    jest.requireActual<{
        keepLocalCopy: jest.Mock<Promise<KeepLocalCopyResponse>, Parameters<typeof keepLocalCopy>>;
        pick: jest.Mock<Promise<DocumentPickerResponse[]>>;
        types: Record<string, string>;
    }>('../../../__mocks__/@react-native-documents/picker'),
);

const mockPick = jest.mocked(pick);
const mockKeepLocalCopy = jest.mocked(keepLocalCopy);
const mockProcessPickedAssetsSequentially = jest.mocked(processPickedAssetsSequentially);

type PickedDocument = {uri: string; name: string | null; size: number | null; type: string | null};

const PDF_DOCUMENT: PickedDocument = {uri: 'content://docs/invoice.pdf', name: 'invoice.pdf', size: 512, type: 'application/pdf'};
const TIFF_DOCUMENT: PickedDocument = {uri: 'content://docs/scan.tiff', name: 'scan.tiff', size: 4_096, type: 'image/tiff'};
const DNG_DOCUMENT: PickedDocument = {uri: 'content://docs/IMG_0001.DNG', name: 'IMG_0001.DNG', size: 40_000_000, type: 'image/x-adobe-dng'};
// Android's MIME map doesn't know DNG on every device, so the picker may hand over a `.dng` with no type at all.
const UNTYPED_DNG_DOCUMENT: PickedDocument = {uri: 'content://docs/IMG_0002.dng', name: 'IMG_0002.dng', size: 41_000_000, type: null};

const localUriFor = (document: PickedDocument) => `file:///caches/${document.name}`;

const CONVERTED_ASSET: Asset = {uri: 'file:///caches/IMG_0001.jpg', fileName: 'IMG_0001.jpg', type: 'image/jpeg', width: 4032, height: 3024};

const toPickerResponse = (document: PickedDocument): DocumentPickerResponse => ({
    ...document,
    nativeType: null,
    isVirtual: null,
    convertibleToMimeTypes: null,
    hasRequestedType: true,
    error: null,
});

const toSuccessfulLocalCopy = (document: PickedDocument): KeepLocalCopyResponse[number] => ({status: 'success', sourceUri: document.uri, localUri: localUriFor(document)});

/** Makes the document picker return the given files with a successful local copy of each. The picker never resolves with an empty selection. */
function pickDocuments(documents: NonEmptyArray<PickedDocument>) {
    const [first, ...rest] = documents;
    mockPick.mockResolvedValue([toPickerResponse(first), ...rest.map(toPickerResponse)]);
    mockKeepLocalCopy.mockResolvedValue([toSuccessfulLocalCopy(first), ...rest.map(toSuccessfulLocalCopy)]);
}

function renderPicker(shouldSkipAttachmentTypeModal = true) {
    const onOpenPicker = jest.fn();
    const onPicked = jest.fn<void, [FileObject[]]>();
    const onCanceled = jest.fn();
    const onClosed = jest.fn();

    render(
        <OnyxListItemProvider>
            <LocaleContextProvider>
                <AttachmentPicker
                    shouldSkipAttachmentTypeModal={shouldSkipAttachmentTypeModal}
                    onOpenPicker={onOpenPicker}
                >
                    {({openPicker}) => (
                        <Button
                            onPress={() => openPicker({onPicked, onCanceled, onClosed})}
                            sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                        >
                            <Button.Text>Open picker</Button.Text>
                        </Button>
                    )}
                </AttachmentPicker>
            </LocaleContextProvider>
        </OnyxListItemProvider>,
    );

    return {onPicked, onCanceled, onClosed, onOpenPicker};
}

async function openDocumentPicker() {
    const result = renderPicker();
    fireEvent.press(screen.getByRole('button'));
    await waitFor(() => expect(result.onClosed).toHaveBeenCalled());
    return result;
}

describe('AttachmentPicker document picker DNG transcoding', () => {
    let alertSpy: jest.SpyInstance;

    beforeAll(() => {
        Onyx.init({keys: {}});
    });

    beforeEach(() => {
        jest.clearAllMocks();
        mockFocusedIndex = -1;
        alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
        mockProcessPickedAssetsSequentially.mockResolvedValue([CONVERTED_ASSET]);
    });

    afterEach(() => {
        jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.WEB);
        alertSpy.mockRestore();
        jest.useRealTimers();
    });

    it.each([CONST.PLATFORM.ANDROID, CONST.PLATFORM.IOS])('opens Choose file after menu dismissal on %s', async (platform) => {
        // Given a native picker whose document action must wait for the menu to close.
        jest.mocked(getPlatform).mockReturnValue(platform);
        jest.useFakeTimers();
        pickDocuments([PDF_DOCUMENT]);
        const {onPicked, onClosed, onOpenPicker} = renderPicker(false);
        fireEvent.press(screen.getByRole('button', {name: 'Open picker'}), {nativeEvent: {}});

        // When Choose file is activated and the popover finishes its hide animation.
        fireEvent.press(screen.getByRole('button', {name: translateLocal('attachmentPicker.chooseDocument')}), {nativeEvent: {}});
        const popover = screen.UNSAFE_getByType(Popover);
        expect(popover.props.isVisible).toBe(false);
        expect(popover.props.animationOutTiming).toBeUndefined();
        expect(onOpenPicker).not.toHaveBeenCalled();
        jest.advanceTimersByTime(200);
        expect(mockPick).not.toHaveBeenCalled();
        fireEvent(popover, 'modalHide');

        // Then both platforms can launch on the next turn without waiting another 200 ms.
        await act(async () => {
            jest.advanceTimersByTime(0);
        });
        expect(onOpenPicker).toHaveBeenCalledTimes(1);
        expect(mockPick).toHaveBeenCalledTimes(1);
        await waitFor(() => expect(onClosed).toHaveBeenCalledTimes(1));
        expect(onPicked).toHaveBeenCalledWith([expect.objectContaining({name: PDF_DOCUMENT.name})]);
    });

    it.each([
        [CONST.PLATFORM.ANDROID, 'attachmentPicker.chooseFromGallery'],
        [CONST.PLATFORM.ANDROID, 'attachmentPicker.takePhoto'],
        [CONST.PLATFORM.IOS, 'attachmentPicker.chooseFromGallery'],
        [CONST.PLATFORM.IOS, 'attachmentPicker.takePhoto'],
    ] as const)('waits for dismissal on %s before opening %s', async (platform, option) => {
        // Given the other two sources still need the normal menu transition.
        jest.mocked(getPlatform).mockReturnValue(platform);
        jest.useFakeTimers();
        const {onCanceled, onClosed, onOpenPicker} = renderPicker(false);
        if (option === 'attachmentPicker.chooseFromGallery') {
            jest.mocked(launchImageLibrary).mockImplementationOnce((options, callback) => {
                callback?.({didCancel: true});
                return Promise.resolve({didCancel: true});
            });
        }
        fireEvent.press(screen.getByRole('button', {name: 'Open picker'}), {nativeEvent: {}});

        // When the menu is still dismissing, elapsed time alone must never launch the picker.
        fireEvent.press(screen.getByRole('button', {name: translateLocal(option)}), {nativeEvent: {}});
        const popover = screen.UNSAFE_getByType(Popover);
        expect(popover.props.animationOutTiming).toBeUndefined();
        jest.advanceTimersByTime(200);
        expect(onOpenPicker).not.toHaveBeenCalled();
        expect(launchImageLibrary).not.toHaveBeenCalled();
        expect(screen.UNSAFE_queryByType(AttachmentCamera)).toBeNull();

        // Then only the requested source opens on the next turn, even if dismissal is reported twice.
        fireEvent(popover, 'modalHide');
        fireEvent(popover, 'modalHide');
        await act(async () => {
            jest.advanceTimersByTime(0);
        });
        expect(mockPick).not.toHaveBeenCalled();
        if (option === 'attachmentPicker.takePhoto') {
            const camera = screen.UNSAFE_getByType(AttachmentCamera);
            expect(camera.props.isVisible).toBe(true);
            expect(launchImageLibrary).not.toHaveBeenCalled();
            fireEvent(camera, 'close');
            fireEvent(camera, 'modalHide');
        } else {
            expect(launchImageLibrary).toHaveBeenCalledTimes(1);
            expect(screen.UNSAFE_queryByType(AttachmentCamera)).toBeNull();
        }

        // Cancellation must release the request so the next attachment can be selected.
        expect(onCanceled).toHaveBeenCalledTimes(1);
        expect(onClosed).toHaveBeenCalledTimes(1);
        fireEvent.press(screen.getByRole('button', {name: 'Open picker'}), {nativeEvent: {}});
        expect(screen.getByRole('button', {name: translateLocal(option)})).toBeTruthy();
    });

    it.each(['attachmentPicker.chooseDocument', 'attachmentPicker.chooseFromGallery'] as const)('blocks scanner auto-capture during dismissal for %s', (option) => {
        // Given a scanner that can resume auto-capture as soon as the menu starts closing.
        jest.useFakeTimers();
        const setPickerActive = jest.fn();
        const setLoaderVisible = jest.fn();
        render(
            <OnyxListItemProvider>
                <LocaleContextProvider>
                    <ScannerControlsBar
                        isInLandscapeMode={false}
                        cameraPermissionStatus={RESULTS.GRANTED}
                        setIsAttachmentPickerActive={setPickerActive}
                        onAttachmentPickerStatusChange={setLoaderVisible}
                        onPicked={jest.fn()}
                        capturePhoto={jest.fn()}
                    />
                </LocaleContextProvider>
            </OnyxListItemProvider>,
        );

        // When dismissal takes longer than a steady receipt needs to trigger capture.
        fireEvent.press(screen.getByLabelText(translateLocal('receipt.gallery')), {nativeEvent: {}});
        fireEvent.press(screen.getByRole('button', {name: translateLocal(option)}), {nativeEvent: {}});
        expect(setPickerActive).toHaveBeenLastCalledWith(true);
        jest.advanceTimersByTime(900);
        expect(setPickerActive).toHaveBeenLastCalledWith(true);
        expect(setLoaderVisible).not.toHaveBeenCalled();

        // Then cancelling before launch must let the scanner resume without opening a picker.
        const popover = screen.UNSAFE_getByType(Popover);
        fireEvent(popover, 'close');
        fireEvent(popover, 'modalHide');
        jest.advanceTimersByTime(0);
        expect(setPickerActive).toHaveBeenLastCalledWith(false);
        expect(mockPick).not.toHaveBeenCalled();
        expect(launchImageLibrary).not.toHaveBeenCalled();
    });

    it.each([false, true])('cancels Android Choose file on Back with dismissal complete: %s', (hasHidden) => {
        // Given a document request waiting for dismissal or the next timer turn.
        jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.ANDROID);
        jest.useFakeTimers();
        const {onCanceled, onOpenPicker} = renderPicker(false);
        fireEvent.press(screen.getByRole('button', {name: 'Open picker'}), {nativeEvent: {}});
        fireEvent.press(screen.getByRole('button', {name: translateLocal('attachmentPicker.chooseDocument')}), {nativeEvent: {}});
        const popover = screen.UNSAFE_getByType(Popover);
        if (hasHidden) {
            fireEvent(popover, 'modalHide');
        }

        // When Back cancels the queued action, a late hide callback must be harmless.
        fireEvent(popover, 'close');
        fireEvent(popover, 'modalHide');
        jest.runOnlyPendingTimers();

        // Then cancellation leaves the loader hidden and the menu can reopen.
        expect(onOpenPicker).not.toHaveBeenCalled();
        expect(mockPick).not.toHaveBeenCalled();
        expect(onCanceled).toHaveBeenCalledTimes(1);
        fireEvent.press(screen.getByRole('button', {name: 'Open picker'}), {nativeEvent: {}});
        expect(screen.getByRole('button', {name: translateLocal('attachmentPicker.chooseDocument')})).toBeTruthy();
    });

    it('launches Android documents once and allows reopening after system cancellation', async () => {
        // Given Android will cancel the first native request.
        jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.ANDROID);
        jest.useFakeTimers();
        pickDocuments([PDF_DOCUMENT]);
        mockPick.mockRejectedValueOnce({code: 'OPERATION_CANCELED'});
        const {onCanceled, onPicked, onClosed, onOpenPicker} = renderPicker(false);
        fireEvent.press(screen.getByRole('button', {name: 'Open picker'}), {nativeEvent: {}});
        const row = screen.UNSAFE_getAllByType(MenuItem.Root).find((item) => item.props.sentryLabel === CONST.SENTRY_LABEL.ATTACHMENT_PICKER.CHOOSE_DOCUMENT);
        const pressChooseFile: unknown = row?.props.onPress;
        const isPressHandler = (value: unknown): value is () => void => typeof value === 'function';
        if (!isPressHandler(pressChooseFile)) {
            throw new Error('Choose file must have a press handler');
        }

        // When two presses and repeated dismissal callbacks arrive before the first request settles.
        act(() => {
            pressChooseFile();
            pressChooseFile();
        });
        const popover = screen.UNSAFE_getByType(Popover);
        fireEvent(popover, 'modalHide');
        fireEvent(popover, 'modalHide');
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        // Then cancel exactly once and allow a later selection to reach the original handler.
        expect(onOpenPicker).toHaveBeenCalledTimes(1);
        expect(mockPick).toHaveBeenCalledTimes(1);
        expect(onCanceled).toHaveBeenCalledTimes(1);
        expect(onClosed).toHaveBeenCalledTimes(1);
        expect(onPicked).not.toHaveBeenCalled();
        fireEvent.press(screen.getByRole('button', {name: 'Open picker'}), {nativeEvent: {}});
        fireEvent.press(screen.getByRole('button', {name: translateLocal('attachmentPicker.chooseDocument')}), {nativeEvent: {}});
        fireEvent(screen.UNSAFE_getByType(Popover), 'modalHide');
        await act(async () => {
            jest.advanceTimersByTime(0);
        });
        expect(mockPick).toHaveBeenCalledTimes(2);
        expect(onPicked).toHaveBeenCalledTimes(1);
        expect(onClosed).toHaveBeenCalledTimes(2);
    });

    it('keeps the menu closed if reopened while a document launch is queued', async () => {
        // Given the menu has finished dismissing and the document picker is about to launch.
        jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.ANDROID);
        jest.useFakeTimers();
        mockPick.mockRejectedValueOnce({code: 'OPERATION_CANCELED'});
        const {onClosed} = renderPicker(false);
        const openButton = screen.getByRole('button', {name: 'Open picker'});
        fireEvent.press(openButton, {nativeEvent: {}});
        fireEvent.press(screen.getByRole('button', {name: translateLocal('attachmentPicker.chooseDocument')}), {nativeEvent: {}});
        fireEvent(screen.UNSAFE_getByType(Popover), 'modalHide');

        // When another open arrives before the queued launch and the user cancels the system picker.
        fireEvent.press(openButton, {nativeEvent: {}});
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        // Then the user returns to the original screen without a second attachment menu.
        expect(onClosed).toHaveBeenCalledTimes(1);
        expect(screen.UNSAFE_getByType(Popover).props.isVisible).toBe(false);
    });

    it('cancels the pending Android document launch when the picker unmounts', () => {
        // Given Choose file has been pressed and the menu is closing.
        jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.ANDROID);
        jest.useFakeTimers();
        renderPicker(false);
        fireEvent.press(screen.getByRole('button', {name: 'Open picker'}), {nativeEvent: {}});
        fireEvent.press(screen.getByRole('button', {name: translateLocal('attachmentPicker.chooseDocument')}), {nativeEvent: {}});

        // When the user leaves the screen before the queued launch runs.
        fireEvent(screen.UNSAFE_getByType(Popover), 'modalHide');
        screen.unmount();
        jest.runOnlyPendingTimers();

        // Then the discarded screen must not open the system picker.
        expect(mockPick).not.toHaveBeenCalled();
    });

    it('highlights the keyboard-focused option and its icon', () => {
        // Given keyboard navigation has focused the first attachment option without pointer hover.
        mockFocusedIndex = 0;
        const {result} = renderHook(() => useTheme());
        renderPicker(false);

        // When the options menu opens with that focus state.
        fireEvent.press(screen.getByRole('button', {name: 'Open picker'}), {nativeEvent: {}});
        const row = screen.getByRole('button', {name: translateLocal('attachmentPicker.takePhoto')});

        // Then the focused row and its icon both show the active state, as a hovered row does, so a keyboard user can see which option Enter picks.
        expect(row).toHaveStyle({backgroundColor: result.current.hoverComponentBG});
        expect(within(row).UNSAFE_getByType(Icon).props.fill).toBe(result.current.iconMenu);
        const unfocusedRow = screen.getByRole('button', {name: translateLocal('attachmentPicker.chooseDocument')});
        expect(unfocusedRow).not.toHaveStyle({backgroundColor: result.current.hoverComponentBG});
        expect(within(unfocusedRow).UNSAFE_getByType(Icon).props.fill).toBe(result.current.icon);
    });

    it('passes a selection with no DNG through without attempting a transcode', async () => {
        // Given a PDF and a plain TIFF picked via "Choose file". TIFF is an accepted receipt format, so unlike a DNG it must be uploaded as-is.
        pickDocuments([PDF_DOCUMENT, TIFF_DOCUMENT]);

        // When the picker resolves
        const {onPicked, onCanceled} = await openDocumentPicker();

        // Then nothing is transcoded and both files reach the caller with their picked metadata
        expect(mockProcessPickedAssetsSequentially).not.toHaveBeenCalled();
        expect(onCanceled).not.toHaveBeenCalled();
        expect(alertSpy).not.toHaveBeenCalled();
        expect(onPicked).toHaveBeenCalledTimes(1);
        const [files] = onPicked.mock.calls.at(0) ?? [];
        expect(files).toHaveLength(2);
        expect(files?.at(0)).toMatchObject({name: PDF_DOCUMENT.name, type: PDF_DOCUMENT.type, size: PDF_DOCUMENT.size});
        expect(files?.at(1)).toMatchObject({name: TIFF_DOCUMENT.name, type: TIFF_DOCUMENT.type, size: TIFF_DOCUMENT.size});
    });

    it('transcodes a document-picked DNG to JPEG and reads the converted size from disk', async () => {
        // Given a ProRAW picked via "Choose file", which the backend rejects unless it is converted first
        pickDocuments([DNG_DOCUMENT]);

        // When the picker resolves and the transcode succeeds
        const {onPicked, onCanceled} = await openDocumentPicker();

        // Then the local copy is handed to the same transcoder the gallery uses, as a single-asset batch
        expect(mockProcessPickedAssetsSequentially).toHaveBeenCalledTimes(1);
        const [assets] = mockProcessPickedAssetsSequentially.mock.calls.at(0) ?? [];
        expect(assets).toEqual([{uri: localUriFor(DNG_DOCUMENT), fileName: DNG_DOCUMENT.name, type: DNG_DOCUMENT.type, fileSize: DNG_DOCUMENT.size}]);

        // Then the caller receives the JPEG, not the DNG. Its size comes from disk because the 40 MB RAW size would trip the upload limit.
        expect(alertSpy).not.toHaveBeenCalled();
        expect(onCanceled).not.toHaveBeenCalled();
        expect(onPicked).toHaveBeenCalledTimes(1);
        const [files] = onPicked.mock.calls.at(0) ?? [];
        expect(files).toHaveLength(1);
        expect(files?.at(0)).toMatchObject({name: CONVERTED_ASSET.fileName, type: 'image/jpeg', size: CONVERTED_FILE_SIZE, width: 4032, height: 3024});
        expect(files?.at(0)?.name).not.toMatch(/dng$/i);
    });

    it('recognizes a DNG by extension when the picker reports no MIME type', async () => {
        // Given a `.dng` the picker could not type
        pickDocuments([UNTYPED_DNG_DOCUMENT]);

        // When the picker resolves
        await openDocumentPicker();

        // Then it is still routed through the transcoder rather than uploaded raw
        expect(mockProcessPickedAssetsSequentially).toHaveBeenCalledTimes(1);
        const [assets] = mockProcessPickedAssetsSequentially.mock.calls.at(0) ?? [];
        expect(assets?.at(0)).toMatchObject({uri: localUriFor(UNTYPED_DNG_DOCUMENT), fileName: UNTYPED_DNG_DOCUMENT.name, type: undefined});
    });

    it('drops a DNG that fails to convert, shows the failure once and cancels when nothing is left', async () => {
        // Given a DNG the OS image loader cannot decode, so the transcoder reports a failure and returns no asset
        pickDocuments([DNG_DOCUMENT]);
        mockProcessPickedAssetsSequentially.mockImplementation((assets, showGeneralAlert, translate) => {
            showGeneralAlert(translate('attachmentPicker.errorWhileConvertingImage'));
            return Promise.resolve([]);
        });

        // When the picker resolves
        const {onPicked, onCanceled} = await openDocumentPicker();

        // Then the unconverted DNG is never handed to the caller, the failure is surfaced, and the selection counts as cancelled
        expect(onPicked).not.toHaveBeenCalled();
        expect(onCanceled).toHaveBeenCalledTimes(1);
        expect(alertSpy).toHaveBeenCalledTimes(1);
        expect(alertSpy).toHaveBeenCalledWith(translateLocal('attachmentPicker.attachmentError'), translateLocal('attachmentPicker.errorWhileConvertingImage'));
    });

    it('drops a DNG whose transcode result has no URI without alerting', async () => {
        // Given a transcode that "succeeds" but yields an asset with nothing to upload
        pickDocuments([DNG_DOCUMENT, PDF_DOCUMENT]);
        mockProcessPickedAssetsSequentially.mockResolvedValue([{fileName: 'IMG_0001.jpg', type: 'image/jpeg'}]);

        // When the picker resolves
        const {onPicked} = await openDocumentPicker();

        // Then only the PDF is delivered. There is no alert since the transcoder reported no failure
        expect(alertSpy).not.toHaveBeenCalled();
        expect(onPicked).toHaveBeenCalledTimes(1);
        const [files] = onPicked.mock.calls.at(0) ?? [];
        expect(files).toHaveLength(1);
        expect(files?.at(0)).toMatchObject({name: PDF_DOCUMENT.name});
    });

    it('alerts and delivers nothing when the local copy of a picked file cannot be made', async () => {
        // Given a DNG whose copy into the caches directory fails, so there is no local file to transcode
        pickDocuments([DNG_DOCUMENT]);
        mockKeepLocalCopy.mockResolvedValue([{status: 'error', sourceUri: DNG_DOCUMENT.uri, copyError: 'disk full'}]);
        // The picker re-throws after alerting and logs the error via `console.error`. Keep that expected log out of the test output.
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

        // When the picker resolves
        const {onPicked} = await openDocumentPicker();
        consoleErrorSpy.mockRestore();

        // Then the failure is surfaced before any transcode is attempted and nothing reaches the caller
        expect(mockProcessPickedAssetsSequentially).not.toHaveBeenCalled();
        expect(onPicked).not.toHaveBeenCalled();
        expect(alertSpy).toHaveBeenCalledTimes(1);
        expect(alertSpy).toHaveBeenCalledWith(translateLocal('attachmentPicker.attachmentError'), "Couldn't create local file copy");
    });

    it('converts DNGs one at a time, keeps the other files, and collapses repeated failures into a single alert', async () => {
        // Given a multi-selection of two DNGs and a PDF, where both DNGs fail: one with the conversion message and one with
        // the default message from a failure reported without a message
        pickDocuments([DNG_DOCUMENT, PDF_DOCUMENT, UNTYPED_DNG_DOCUMENT]);
        mockProcessPickedAssetsSequentially
            .mockImplementationOnce((assets, showGeneralAlert, translate) => {
                showGeneralAlert(translate('attachmentPicker.errorWhileConvertingImage'));
                showGeneralAlert(translate('attachmentPicker.errorWhileConvertingImage'));
                return Promise.resolve([]);
            })
            .mockImplementationOnce((assets, showGeneralAlert) => {
                showGeneralAlert();
                return Promise.resolve([]);
            });

        // When the picker resolves
        const {onPicked, onCanceled} = await openDocumentPicker();

        // Then each DNG was transcoded in its own call, in selection order, so only one decoded bitmap is ever held in memory
        expect(mockProcessPickedAssetsSequentially).toHaveBeenCalledTimes(2);
        expect(mockProcessPickedAssetsSequentially.mock.calls.at(0)?.at(0)).toEqual([expect.objectContaining({fileName: DNG_DOCUMENT.name})]);
        expect(mockProcessPickedAssetsSequentially.mock.calls.at(1)?.at(0)).toEqual([expect.objectContaining({fileName: UNTYPED_DNG_DOCUMENT.name})]);

        // Then the distinct failure messages are shown in one alert, deduplicated
        expect(alertSpy).toHaveBeenCalledTimes(1);
        expect(alertSpy).toHaveBeenCalledWith(
            translateLocal('attachmentPicker.attachmentError'),
            [translateLocal('attachmentPicker.errorWhileConvertingImage'), translateLocal('attachmentPicker.errorWhileSelectingAttachment')].join('\n'),
        );

        // Then the PDF still reaches the caller
        expect(onCanceled).not.toHaveBeenCalled();
        expect(onPicked).toHaveBeenCalledTimes(1);
        const [files] = onPicked.mock.calls.at(0) ?? [];
        expect(files).toHaveLength(1);
        expect(files?.at(0)).toMatchObject({name: PDF_DOCUMENT.name});
    });

    it('cancels without copying when the document picker resolves an empty list', async () => {
        // Given an Android document provider that returns a successful result with no file URIs
        const mockDocumentPicker = jest.requireMock<{pick: jest.Mock<Promise<DocumentPickerResponse[]>>}>('@react-native-documents/picker');
        mockDocumentPicker.pick.mockResolvedValueOnce([]);

        // When the picker resolves
        const {onPicked, onCanceled} = await openDocumentPicker();

        // Then keepLocalCopy is skipped, no files are delivered, and onCanceled fires without alerting
        expect(mockKeepLocalCopy).not.toHaveBeenCalled();
        expect(mockProcessPickedAssetsSequentially).not.toHaveBeenCalled();
        expect(onPicked).not.toHaveBeenCalled();
        expect(onCanceled).toHaveBeenCalledTimes(1);
        expect(alertSpy).not.toHaveBeenCalled();
    });
});
