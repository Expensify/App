import {fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import type {ButtonProps} from '@components/Button';
import ReceiptCropView from '@components/ReceiptCropView';

import useAllTransactions from '@hooks/useAllTransactions';
import type useOnyx from '@hooks/useOnyx';

import {replaceReceipt, setMoneyRequestReceipt} from '@libs/actions/IOU/Receipt';
import cropOrRotateImage from '@libs/cropOrRotateImage';
import discardImage from '@libs/cropOrRotateImage/discardImage';
import type {CustomRNImageManipulatorResult} from '@libs/cropOrRotateImage/types';
import fetchImage from '@libs/fetchImage';
import getPlatform from '@libs/getPlatform';
import Log from '@libs/Log';
import ReceiptStorage from '@libs/ReceiptStorage';
import type * as ReportActionsUtils from '@libs/ReportActionsUtils';

import type AttachmentModalContainerProps from '@pages/media/AttachmentModalScreen/AttachmentModalContainer/types';
import TransactionReceiptModalContent from '@pages/media/AttachmentModalScreen/routes/TransactionReceiptModalContent';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Report, Transaction} from '@src/types/onyx';
import type {ReceiptCameraMode} from '@src/types/onyx/Transaction';

import type {ComponentProps} from 'react';
import type ReactNative from 'react-native';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/cropOrRotateImage', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@libs/cropOrRotateImage/discardImage', () => ({__esModule: true, default: jest.fn(() => Promise.resolve())}));
jest.mock('@libs/fileDownload/getImageResolution', () => ({__esModule: true, default: jest.fn(() => Promise.resolve({width: 4000, height: 3000}))}));
jest.mock('@libs/fetchImage', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@libs/getPlatform', () => ({__esModule: true, default: jest.fn(() => 'ios')}));
jest.mock('@libs/actions/IOU/Receipt', () => ({
    detachReceipt: jest.fn(),
    navigateToStartStepIfScanFileCannotBeRead: jest.fn(),
    replaceReceipt: jest.fn(),
    setMoneyRequestReceipt: jest.fn(),
}));
jest.mock('@libs/actions/OdometerTransactionUtils', () => ({removeMoneyRequestOdometerImage: jest.fn(), setMoneyRequestOdometerImage: jest.fn()}));
jest.mock('@libs/actions/Report', () => ({openReport: jest.fn()}));
jest.mock('@libs/ReceiptStorage', () => ({__esModule: true, default: {adopt: jest.fn(), toLocalUri: jest.fn(), resolve: jest.fn(), retain: jest.fn()}}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {goBack: jest.fn(), navigate: jest.fn(), dismissModal: jest.fn()}}));
jest.mock('@libs/ReportActionsUtils', () => ({
    getIOUActionForTransactionID: jest.requireActual<typeof ReportActionsUtils>('@libs/ReportActionsUtils').getIOUActionForTransactionID,
    getReportAction: jest.fn(),
    isTrackExpenseAction: () => false,
    resolveTransactionThreadReport: jest.requireActual<typeof ReportActionsUtils>('@libs/ReportActionsUtils').resolveTransactionThreadReport,
}));
// Permissions are fixed here so the test reaches the modal's rotate handler.
jest.mock('@libs/ReportUtils', () => ({
    canEditFieldOfMoneyRequest: () => true,
    isMoneyRequestReport: () => true,
    isOpenExpenseReport: () => false,
    isReportManager: () => false,
    isTrackExpenseReport: () => false,
}));
jest.mock('@hooks/useAllTransactions', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@hooks/useOnyx', () => ({__esModule: true, default: jest.requireActual<{useOnyx: typeof useOnyx}>('react-native-onyx').useOnyx}));
jest.mock('@hooks/usePolicy', () => ({__esModule: true, default: () => undefined}));
jest.mock('@hooks/useRestartOnOdometerImagesFailure', () => ({__esModule: true, default: jest.fn()}));
const mockShowConfirmModal = jest.fn();
jest.mock('@hooks/useConfirmModal', () => ({__esModule: true, default: () => ({showConfirmModal: (options: unknown): unknown => mockShowConfirmModal(options)})}));
jest.mock('@hooks/useNetwork', () => ({__esModule: true, default: () => ({isOffline: false})}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/useThemeStyles', () => ({__esModule: true, default: () => ({})}));
jest.mock('@pages/media/AttachmentModalScreen/routes/hooks/useDownloadAttachment', () => ({__esModule: true, default: () => ({downloadAttachment: jest.fn(), downloadingSources: []})}));

jest.mock('@components/Button', () => {
    const {Pressable, Text} = jest.requireActual<typeof ReactNative>('react-native');
    function ReceiptButton({onPress, children, isDisabled}: ButtonProps) {
        return (
            <Pressable
                accessibilityRole="button"
                disabled={isDisabled}
                onPress={(event) => {
                    onPress?.(event);
                }}
            >
                {children}
            </Pressable>
        );
    }
    return {__esModule: true, default: Object.assign(ReceiptButton, {Icon: () => null, Text})};
});

jest.mock('@components/ReceiptCropView', () => {
    const {Pressable, Text} = jest.requireActual<typeof ReactNative>('react-native');
    function MockReceiptCropView({onCropChange}: {onCropChange: (crop: {x: number; y: number; width: number; height: number}) => void}) {
        return (
            <Pressable
                accessibilityRole="button"
                onPress={() => onCropChange({x: 10, y: 20, width: 4000, height: 3000})}
            >
                <Text>Select crop</Text>
            </Pressable>
        );
    }
    return {__esModule: true, default: MockReceiptCropView};
});

// Isolate the receipt controls so the test does not require the carousel or navigation stack.
jest.mock('@pages/media/AttachmentModalScreen/AttachmentModalContainer', () => {
    const {Pressable, Text, View} = jest.requireActual<typeof ReactNative>('react-native');
    const {Children} = jest.requireActual<typeof React>('react');
    function ReceiptContainer({contentProps}: AttachmentModalContainerProps<typeof SCREENS.TRANSACTION_RECEIPT>) {
        const menuItems = contentProps.getThreeDotsMenuItems?.({source: contentProps.source ?? '', file: undefined, isLocalSource: false}) ?? [];
        return (
            <View>
                {Children.toArray([contentProps.customAttachmentContent, contentProps.footerActionButtons])}
                {menuItems.map(({text, disabled}) => (
                    <Pressable
                        key={text}
                        accessibilityRole="button"
                        disabled={disabled}
                    >
                        <Text>{text}</Text>
                    </Pressable>
                ))}
            </View>
        );
    }
    return {__esModule: true, default: ReceiptContainer};
});

type ReceiptScreenProps = ComponentProps<typeof TransactionReceiptModalContent>;
const transactionID = '123';
const reportID = '456';
const receiptName = 'receipt.jpeg';
const originalUri = 'file:///receipts/original.jpeg';
const manipulatedUri = 'file:///cache/manipulated.jpeg';
const durableUri = 'file:///receipts/durable.jpeg';

const receiptTransaction = createMock<Transaction>({
    transactionID,
    reportID,
    receipt: {source: originalUri, filename: receiptName, type: CONST.IMAGE_FILE_FORMAT.JPEG, state: CONST.IOU.RECEIPT_STATE.SCAN_READY},
});

describe('TransactionReceiptModalContent', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        jest.mocked(useAllTransactions).mockReturnValue({[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: receiptTransaction});
        jest.mocked(ReceiptStorage.adopt).mockResolvedValue('durable.jpeg');
        jest.mocked(ReceiptStorage.toLocalUri).mockReturnValue(durableUri);
        jest.mocked(ReceiptStorage.resolve).mockImplementation((source) => (typeof source === 'string' ? source : undefined));
    });

    async function renderReceipt() {
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, createMock<Report>({reportID, type: CONST.REPORT.TYPE.EXPENSE}));
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1});
        render(
            <TransactionReceiptModalContent
                navigation={createMock<ReceiptScreenProps['navigation']>({goBack: jest.fn()})}
                route={{key: 'receipt', name: SCREENS.TRANSACTION_RECEIPT, params: {reportID, transactionID}}}
            />,
        );
        await waitForBatchedUpdatesWithAct();
    }

    it('keeps all four consecutive rotation uploads within the size limit', async () => {
        // Given every rotation initially generates an oversized image
        const maxSize = CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE;
        const image = {uri: manipulatedUri, width: 4000, height: 3000, size: maxSize, name: receiptName, type: CONST.IMAGE_FILE_FORMAT.JPEG};
        let encodingCount = 0;
        jest.mocked(cropOrRotateImage).mockImplementation(() => {
            encodingCount++;
            return Promise.resolve({...image, size: encodingCount % 2 ? maxSize + 1 : maxSize});
        });
        await renderReceipt();

        // When the user rotates four times, waiting for each edit to finish
        for (let rotation = 1; rotation <= 4; rotation++) {
            fireEvent.press(screen.getByText('common.rotate'));
            await waitFor(() => expect(replaceReceipt).toHaveBeenCalledTimes(rotation));
            await waitFor(() => expect(screen.getByRole('button', {name: 'common.rotate'})).not.toBeDisabled());
        }

        // Then only validated outputs are adopted and uploaded, with no quality reduction
        expect(ReceiptStorage.adopt).toHaveBeenCalledTimes(4);
        expect(cropOrRotateImage).toHaveBeenCalledTimes(8);
        for (const [replacement] of jest.mocked(replaceReceipt).mock.calls) {
            expect(replacement.file?.size).toBeLessThanOrEqual(maxSize);
        }
        for (const [, , editOptions] of jest.mocked(cropOrRotateImage).mock.calls) {
            expect(editOptions.compress).toBe(1);
        }
    });

    it('reduces an oversized crop before adoption and closes crop mode after saving', async () => {
        // Given cropping produces an oversized PNG that fits after resizing
        const maxSize = CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE;
        jest.mocked(useAllTransactions).mockReturnValue({
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: {
                ...receiptTransaction,
                receipt: {...receiptTransaction.receipt, source: 'file:///receipts/original.png', filename: 'receipt.png', type: CONST.IMAGE_FILE_FORMAT.PNG},
            },
        });
        jest.mocked(cropOrRotateImage)
            .mockResolvedValueOnce({uri: manipulatedUri, width: 4000, height: 3000, size: maxSize + 1, name: 'receipt.png', type: CONST.IMAGE_FILE_FORMAT.PNG})
            .mockResolvedValueOnce({uri: 'file:///cache/resized.png', width: 3200, height: 2400, size: maxSize, name: 'receipt.png', type: CONST.IMAGE_FILE_FORMAT.PNG});
        await renderReceipt();

        // When the user selects and saves a crop
        fireEvent.press(screen.getByText('receipt.crop'));
        fireEvent.press(screen.getByText('Select crop'));
        fireEvent.press(screen.getByText('common.save'));

        // Then only the resized result is adopted and the editor is usable again
        await waitFor(() => expect(replaceReceipt).toHaveBeenCalledTimes(1));
        expect(ReceiptStorage.adopt).toHaveBeenCalledWith('file:///cache/resized.png', 'receipt.png');
        expect(jest.mocked(replaceReceipt).mock.calls.at(0)?.[0].file?.size).toBe(maxSize);
        await waitFor(() => expect(screen.queryByText('common.save')).toBeNull());
        expect(screen.getByText('receipt.crop')).toBeOnTheScreen();
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
    });

    it.each([
        {edit: 'rotate', size: 0, reason: 'missingSize'},
        {edit: 'crop', size: 0, reason: 'missingSize'},
        {edit: 'rotate', size: CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE + 1, reason: 'exceedsMaxSize'},
        {edit: 'crop', size: CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE + 1, reason: 'exceedsMaxSize'},
    ])('preserves the previous receipt and resets $edit state for rejected size $size', async ({edit, size, reason}) => {
        // Given an edit cannot prove that its output fits, even after bounded retries
        const logAlertSpy = jest.spyOn(Log, 'alert');
        jest.mocked(cropOrRotateImage).mockResolvedValue({uri: manipulatedUri, width: 4000, height: 3000, size, name: receiptName, type: CONST.IMAGE_FILE_FORMAT.JPEG});
        await renderReceipt();

        // When the user attempts either edit path
        if (edit === 'crop') {
            fireEvent.press(screen.getByText('receipt.crop'));
            fireEvent.press(screen.getByText('Select crop'));
            fireEvent.press(screen.getByText('common.save'));
        } else {
            fireEvent.press(screen.getByText('common.rotate'));
        }

        // Then no adoption or replacement occurs and the log says why, so size failures can be told apart from native ones
        await waitFor(() => expect(logAlertSpy).toHaveBeenCalledWith(`[Receipt] ${edit}Failed`, expect.objectContaining({reason})));
        // Then the user is told once that the edit failed, since the receipt looks the same as before
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        expect(mockShowConfirmModal).toHaveBeenCalledWith(expect.objectContaining({prompt: 'attachmentPicker.errorWhileConvertingImage', shouldShowCancelButton: false}));
        expect(ReceiptStorage.adopt).not.toHaveBeenCalled();
        expect(replaceReceipt).not.toHaveBeenCalled();
        expect(receiptTransaction.receipt?.source).toBe(originalUri);
        if (edit === 'crop') {
            // Then the editor stays open and usable, so the failed crop doesn't look saved and can be tried again
            await waitFor(() => expect(screen.getByRole('button', {name: 'common.save'})).not.toBeDisabled());
            expect(screen.getByText('common.cancel')).not.toBeDisabled();
        } else {
            expect(screen.getByRole('button', {name: 'common.rotate'})).not.toBeDisabled();
        }
        expect(discardImage).toHaveBeenCalled();
        logAlertSpy.mockRestore();
    });

    it('preserves native receipt data and blocks cancellation while saving a crop', async () => {
        // Given native image manipulation returns a plain result object instead of a web File
        jest.mocked(cropOrRotateImage).mockResolvedValue({uri: manipulatedUri, width: 640, height: 480, size: 12, name: receiptName, type: CONST.IMAGE_FILE_FORMAT.JPEG});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, createMock<Report>({reportID, type: CONST.REPORT.TYPE.EXPENSE}));
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1});
        render(
            <TransactionReceiptModalContent
                navigation={createMock<ReceiptScreenProps['navigation']>({goBack: jest.fn()})}
                route={{key: 'receipt', name: SCREENS.TRANSACTION_RECEIPT, params: {reportID, transactionID}}}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // When the user rotates the receipt
        fireEvent.press(screen.getByText('common.rotate'));

        // Then the replacement keeps the native result's fields and points at the durable copy, because `new File` cannot read a native file URI
        await waitFor(() => expect(replaceReceipt).toHaveBeenCalledTimes(1));
        const replacementFile = jest.mocked(replaceReceipt).mock.calls.at(0)?.[0].file;
        expect(replacementFile).not.toBeInstanceOf(File);
        expect(replacementFile).toEqual({uri: durableUri, source: durableUri, width: 640, height: 480, size: 12, name: receiptName, type: CONST.IMAGE_FILE_FORMAT.JPEG});
        await waitFor(() => expect(screen.getByRole('button', {name: 'receipt.crop'})).not.toBeDisabled());
        jest.mocked(cropOrRotateImage).mockReturnValue(new Promise(() => {}));
        fireEvent.press(screen.getByText('receipt.crop'));
        fireEvent(screen.UNSAFE_getByType(ReceiptCropView), 'cropChange', {x: 0, y: 0, width: 320, height: 240});
        fireEvent.press(screen.getByText('common.save'));
        // Then Cancel cannot exit the editor before that save finishes
        expect(screen.getByText('common.cancel')).toBeDisabled();
    });

    describe('a draft receipt on Confirm details', () => {
        const draftKey = `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}` as const;

        async function rotateDraftReceipt(cameraMode?: ReceiptCameraMode) {
            jest.mocked(cropOrRotateImage).mockResolvedValue({uri: manipulatedUri, width: 640, height: 480, size: 12, name: receiptName, type: CONST.IMAGE_FILE_FORMAT.JPEG});
            await Onyx.set(
                draftKey,
                createMock<Transaction>({transactionID, reportID, receipt: {source: originalUri, filename: receiptName, type: CONST.IMAGE_FILE_FORMAT.JPEG, cameraMode}}),
            );
            render(
                <TransactionReceiptModalContent
                    navigation={createMock<ReceiptScreenProps['navigation']>({goBack: jest.fn()})}
                    route={{key: 'receipt', name: SCREENS.TRANSACTION_RECEIPT, params: {reportID, transactionID, action: CONST.IOU.ACTION.CREATE, iouType: CONST.IOU.TYPE.SUBMIT}}}
                />,
            );
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText('common.rotate'));
            await waitFor(() => expect(ReceiptStorage.adopt).toHaveBeenCalledTimes(1));
            await waitForBatchedUpdatesWithAct();
        }

        it('keeps a one-photo camera receipt able to take more pages after it is rotated', async () => {
            // Given a draft receipt of one photo taken in the in-app camera
            // When the user rotates it
            await rotateDraftReceipt(CONST.RECEIPT.CAMERA_MODE.MANUAL);

            // Then the rotated photo replaces the old one and the camera mode stays, so Add page is still offered
            const draft = await getOnyxValue(draftKey);
            expect(draft?.receipt?.source).toBe(durableUri);
            expect(draft?.receipt?.cameraMode).toBe(CONST.RECEIPT.CAMERA_MODE.MANUAL);
            expect(setMoneyRequestReceipt).not.toHaveBeenCalled();
        });

        it('saves a rotated photo from the gallery as a plain receipt', async () => {
            // Given a draft receipt picked from the gallery, which has no camera mode
            // When the user rotates it
            await rotateDraftReceipt();

            // Then it is saved the way any receipt is, since it can't take more pages
            expect(setMoneyRequestReceipt).toHaveBeenCalledWith(transactionID, durableUri, receiptName, true, CONST.IMAGE_FILE_FORMAT.JPEG);
        });
    });

    it('logs rotateFailed when iOS returns the original image', async () => {
        // Given iOS could not rotate the image and returned the original
        const logAlertSpy = jest.spyOn(Log, 'alert');
        jest.mocked(cropOrRotateImage).mockResolvedValueOnce({
            uri: originalUri,
            width: 480,
            height: 640,
            size: 12,
            name: receiptName,
            type: CONST.IMAGE_FILE_FORMAT.JPEG,
            isOriginalFallback: true,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, createMock<Report>({reportID, type: CONST.REPORT.TYPE.EXPENSE}));
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1});
        render(
            <TransactionReceiptModalContent
                navigation={createMock<ReceiptScreenProps['navigation']>({goBack: jest.fn()})}
                route={{key: 'receipt', name: SCREENS.TRANSACTION_RECEIPT, params: {reportID, transactionID}}}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // When the user rotates the receipt
        fireEvent.press(screen.getByText('common.rotate'));

        // Then the receipt is still saved, and the rotate is logged as failed because the image did not change
        await waitFor(() => expect(replaceReceipt).toHaveBeenCalledTimes(1));
        expect(logAlertSpy).toHaveBeenCalledWith('[Receipt] rotateFailed', expect.objectContaining({reason: 'originalFallback'}));
        logAlertSpy.mockRestore();
    });

    describe('fetchImage blob URL lifecycle', () => {
        const remoteSourceA = 'https://www.expensify.com/receipts/w_receipt_a.jpg';
        const remoteSourceB = 'https://www.expensify.com/receipts/w_receipt_b.jpg';
        const blobUrl1 = 'blob:https://new.expensify.com/fetched-receipt-1';
        const blobUrl2 = 'blob:https://new.expensify.com/fetched-receipt-2';
        const externalBlobUrl = 'blob:https://new.expensify.com/local-receipt';

        function receiptViewer(source: string) {
            const transaction = createMock<Transaction>({
                transactionID,
                reportID,
                merchant: 'Corner Cafe',
                receipt: {source, filename: receiptName, type: CONST.IMAGE_FILE_FORMAT.JPEG, state: CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE},
            });
            jest.mocked(useAllTransactions).mockReturnValue({[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction});
            return (
                <TransactionReceiptModalContent
                    navigation={createMock<ReceiptScreenProps['navigation']>({goBack: jest.fn()})}
                    route={{key: 'receipt', name: SCREENS.TRANSACTION_RECEIPT, params: {reportID, transactionID}}}
                />
            );
        }

        let revokeObjectURLSpy: jest.SpyInstance;

        beforeEach(async () => {
            revokeObjectURLSpy = jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, createMock<Report>({reportID, type: CONST.REPORT.TYPE.EXPENSE}));
            await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, encryptedAuthToken: 'token-1', creationDate: Date.now()});
        });

        afterEach(() => {
            revokeObjectURLSpy.mockRestore();
        });

        it('waits for a usable token and reuses the image on refresh until the receipt changes', async () => {
            // Given a synced receipt opened before the session is ready
            await Onyx.set(ONYXKEYS.SESSION, {accountID: 1});
            jest.mocked(fetchImage).mockResolvedValueOnce(blobUrl1).mockResolvedValueOnce(blobUrl2);
            const {rerender, unmount} = render(receiptViewer(remoteSourceA));
            await waitForBatchedUpdatesWithAct();
            expect(fetchImage).not.toHaveBeenCalled();

            // When the restored session is expired, the image must wait for reauthentication
            await Onyx.merge(ONYXKEYS.SESSION, {encryptedAuthToken: 'expired', creationDate: Date.now() - CONST.SESSION_EXPIRATION_TIME_MS});
            await waitForBatchedUpdatesWithAct();
            expect(fetchImage).not.toHaveBeenCalled();

            await Onyx.merge(ONYXKEYS.SESSION, {encryptedAuthToken: 'token-1', creationDate: Date.now()});
            await waitFor(() => expect(fetchImage).toHaveBeenCalledWith(remoteSourceA, 'token-1'));
            await Onyx.merge(ONYXKEYS.SESSION, {encryptedAuthToken: 'token-2', creationDate: Date.now()});
            await waitForBatchedUpdatesWithAct();

            // Then the viewer keeps the current image and uses the new token for the next receipt
            expect(fetchImage).toHaveBeenCalledTimes(1);
            expect(revokeObjectURLSpy).not.toHaveBeenCalled();
            rerender(receiptViewer(remoteSourceB));
            await waitFor(() => expect(fetchImage).toHaveBeenNthCalledWith(2, remoteSourceB, 'token-2'));
            expect(revokeObjectURLSpy).toHaveBeenCalledWith(blobUrl1);
            await waitForBatchedUpdatesWithAct();
            unmount();
            expect(revokeObjectURLSpy.mock.calls).toEqual([[blobUrl1], [blobUrl2]]);
        });

        it.each(['before', 'after'])('retries a failed download when the token changes %s the failure', async (timing) => {
            // Given a receipt downloading with the original token
            const download = Promise.withResolvers<string>();
            jest.mocked(fetchImage).mockReturnValueOnce(download.promise).mockResolvedValueOnce(blobUrl1);
            const {unmount} = render(receiptViewer(remoteSourceA));
            await waitFor(() => expect(fetchImage).toHaveBeenCalledWith(remoteSourceA, 'token-1'));

            // When the download fails and the session refreshes, in either order
            const refresh = () => Onyx.merge(ONYXKEYS.SESSION, {encryptedAuthToken: 'token-2', creationDate: Date.now()});
            const fail = () => download.reject(new Error('Offline'));
            const [first, second] = timing === 'before' ? [refresh, fail] : [fail, refresh];
            await first();
            await waitForBatchedUpdatesWithAct();
            expect(fetchImage).toHaveBeenCalledTimes(1);

            await second();
            await waitForBatchedUpdatesWithAct();

            // Then Crop can use the single retry and closing releases its URL
            expect(fetchImage).toHaveBeenCalledTimes(2);
            expect(fetchImage).toHaveBeenLastCalledWith(remoteSourceA, 'token-2');
            fireEvent.press(screen.getByText('receipt.crop'));
            expect(screen.UNSAFE_getByType(ReceiptCropView).props.imageUri).toBe(blobUrl1);
            unmount();
            expect(revokeObjectURLSpy.mock.calls).toEqual([[blobUrl1]]);
        });

        it('discards a late download without replacing or revoking a local receipt', async () => {
            // Given the viewer is still waiting for the original image
            const download = Promise.withResolvers<string>();
            jest.mocked(fetchImage).mockReturnValueOnce(download.promise);
            const {rerender, unmount} = render(receiptViewer(remoteSourceA));
            await waitFor(() => expect(fetchImage).toHaveBeenCalledTimes(1));

            // When a local receipt replaces it before the download finishes
            rerender(receiptViewer(externalBlobUrl));
            download.resolve(blobUrl1);
            await waitFor(() => expect(revokeObjectURLSpy).toHaveBeenCalledWith(blobUrl1));

            // Then Crop uses the local image and only the discarded download is released
            fireEvent.press(screen.getByText('receipt.crop'));
            expect(screen.UNSAFE_getByType(ReceiptCropView).props.imageUri).toBe(externalBlobUrl);
            unmount();
            expect(revokeObjectURLSpy.mock.calls).toEqual([[blobUrl1]]);
        });

        it('does not edit the previous receipt when the replacement fails to load', async () => {
            // Given an image ready to edit
            jest.mocked(fetchImage).mockResolvedValueOnce(blobUrl1).mockRejectedValueOnce(new Error('Offline'));
            const {rerender} = render(receiptViewer(remoteSourceA));
            await waitForBatchedUpdatesWithAct();

            // When the next receipt cannot be downloaded
            rerender(receiptViewer(remoteSourceB));
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText('common.rotate'));

            // Then Rotate cannot use the previous receipt
            expect(revokeObjectURLSpy).toHaveBeenCalledWith(blobUrl1);
            expect(cropOrRotateImage).not.toHaveBeenCalled();
        });

        it.each(['rotate', 'crop'])('keeps the image available when closing during a %s', async (edit) => {
            // Given an edit that still needs to read the downloaded image
            const pendingEdit = Promise.withResolvers<CustomRNImageManipulatorResult>();
            jest.mocked(fetchImage).mockResolvedValueOnce(blobUrl1);
            jest.mocked(cropOrRotateImage).mockReturnValueOnce(pendingEdit.promise);
            const {unmount} = render(receiptViewer(remoteSourceA));
            await waitForBatchedUpdatesWithAct();

            // When the viewer closes before the edit finishes
            if (edit === 'crop') {
                fireEvent.press(screen.getByText('receipt.crop'));
                fireEvent(screen.UNSAFE_getByType(ReceiptCropView), 'cropChange', {x: 0, y: 0, width: 320, height: 240});
                fireEvent.press(screen.getByText('common.save'));
            } else {
                fireEvent.press(screen.getByText('common.rotate'));
            }
            expect(cropOrRotateImage).toHaveBeenCalledWith(blobUrl1, expect.anything(), expect.anything());
            unmount();
            expect(revokeObjectURLSpy).not.toHaveBeenCalled();

            // Then even a failed edit releases its image exactly once
            pendingEdit.reject(new Error('Edit failed'));
            await waitFor(() => expect(revokeObjectURLSpy.mock.calls).toEqual([[blobUrl1]]));
        });

        describe('on web', () => {
            const editedPhotos = {
                rotate: {width: 480, height: 640},
                crop: {width: 4000, height: 3000},
            };

            beforeEach(() => {
                jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.WEB);
                // The browser can only edit the downloaded photo, because the address on the server needs a token
                jest.mocked(cropOrRotateImage).mockImplementation((uri, actions) => {
                    if (uri !== blobUrl1) {
                        return Promise.reject(new Error('Cannot read the photo'));
                    }
                    const size = actions.some((action) => 'rotate' in action) ? editedPhotos.rotate : editedPhotos.crop;
                    return Promise.resolve({uri: manipulatedUri, ...size, size: 12, name: receiptName, type: CONST.IMAGE_FILE_FORMAT.JPEG});
                });
            });

            afterEach(() => {
                jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.IOS);
                jest.mocked(cropOrRotateImage).mockReset();
                jest.mocked(fetchImage).mockReset();
            });

            function pressEdit(edit: string) {
                if (edit === 'rotate') {
                    fireEvent.press(screen.getByText('common.rotate'));
                    return;
                }
                fireEvent.press(screen.getByText('receipt.crop'));
                fireEvent.press(screen.getByText('Select crop'));
                fireEvent.press(screen.getByText('common.save'));
            }

            async function expectSavedReceipt(photo: {width: number; height: number}) {
                await waitFor(() => expect(replaceReceipt).toHaveBeenCalled());
                expect(jest.mocked(replaceReceipt).mock.lastCall?.[0].file).toMatchObject(photo);
                await waitFor(() => expect(screen.getByRole('button', {name: 'common.rotate'})).not.toBeDisabled());
                expect(mockShowConfirmModal).not.toHaveBeenCalled();
            }

            async function expectErrorAndKeptReceipt(button: string) {
                await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledWith(expect.objectContaining({prompt: 'attachmentPicker.errorWhileConvertingImage'})));
                await waitFor(() => expect(screen.getByRole('button', {name: button})).not.toBeDisabled());
                expect(replaceReceipt).not.toHaveBeenCalled();
            }

            it('does not download the photo again when a receipt is opened', async () => {
                // Given a receipt whose photo the viewer downloads to show it
                // When the user opens it
                render(receiptViewer(remoteSourceA));
                await waitForBatchedUpdatesWithAct();

                // Then the copy for Rotate and Crop is not downloaded until the user edits the receipt
                expect(fetchImage).not.toHaveBeenCalled();
            });

            it.each(['rotate', 'crop'] as const)('saves the receipt after a %s', async (edit) => {
                // Given an open receipt
                jest.mocked(fetchImage).mockResolvedValue(blobUrl1);
                render(receiptViewer(remoteSourceA));
                await waitForBatchedUpdatesWithAct();

                // When the user edits it
                pressEdit(edit);

                // Then the edited photo becomes the receipt
                await expectSavedReceipt(editedPhotos[edit]);
            });

            it.each([
                {edit: 'rotate', blocked: ['receipt.crop', 'common.replace', 'receipt.deleteReceipt']},
                {edit: 'crop', blocked: ['receipt.deleteReceipt']},
            ] as const)('blocks other changes to the receipt until a $edit is saved', async ({edit, blocked}) => {
                // Given an open receipt that can be cropped, replaced and deleted
                const download = Promise.withResolvers<string>();
                jest.mocked(fetchImage).mockReturnValue(download.promise);
                render(receiptViewer(remoteSourceA));
                await waitForBatchedUpdatesWithAct();
                for (const name of blocked) {
                    expect(screen.getByRole('button', {name})).not.toBeDisabled();
                }

                // When the user edits it and the photo is still downloading
                pressEdit(edit);
                await waitForBatchedUpdatesWithAct();

                // Then the other changes have to wait, because the edit saves the photo it started from and would undo them
                for (const name of blocked) {
                    expect(screen.getByRole('button', {name})).toBeDisabled();
                }

                // Then they are available again once the edit is saved
                download.resolve(blobUrl1);
                await expectSavedReceipt(editedPhotos[edit]);
                for (const name of ['receipt.crop', 'common.replace', 'receipt.deleteReceipt']) {
                    expect(screen.getByRole('button', {name})).not.toBeDisabled();
                }
            });

            it.each([
                {edit: 'rotate', button: 'common.rotate'},
                {edit: 'crop', button: 'common.save'},
            ])('tells the user when the photo for a $edit cannot be downloaded', async ({edit, button}) => {
                // Given an open receipt whose photo cannot be downloaded
                jest.mocked(fetchImage).mockRejectedValue(new Error('Offline'));
                render(receiptViewer(remoteSourceA));
                await waitForBatchedUpdatesWithAct();

                // When the user edits it
                pressEdit(edit);

                // Then the user sees an error, the receipt is kept, and the same button can be used again
                await expectErrorAndKeptReceipt(button);
            });

            describe('when the session refreshes while the photo downloads', () => {
                /** Edits a receipt on a server that refuses the token from the press, and answers a newer token with the given result. */
                async function editDuringSessionRefresh(edit: string, button: string, answerToNewToken: () => Promise<string>) {
                    const answerToOldToken = Promise.withResolvers<string>();
                    jest.mocked(fetchImage).mockImplementation((_source, authToken) => (authToken === 'token-1' ? answerToOldToken.promise : answerToNewToken()));
                    render(receiptViewer(remoteSourceA));
                    await waitForBatchedUpdatesWithAct();
                    pressEdit(edit);
                    await waitForBatchedUpdatesWithAct();

                    await Onyx.merge(ONYXKEYS.SESSION, {encryptedAuthToken: 'token-2', creationDate: Date.now()});
                    await waitForBatchedUpdatesWithAct();

                    // The edit is still waiting, so it did start with the old token
                    expect(screen.getByRole('button', {name: button})).toBeDisabled();
                    answerToOldToken.reject(new Error('Failed to download receipt image (HTTP 401)'));
                }

                it.each([
                    {edit: 'rotate', button: 'common.rotate'},
                    {edit: 'crop', button: 'common.save'},
                ] as const)('saves the receipt after a $edit', async ({edit, button}) => {
                    // Given a server that refuses the old token and accepts the new one
                    // When the user edits the receipt and the session refreshes before the server answers
                    await editDuringSessionRefresh(edit, button, () => Promise.resolve(blobUrl1));

                    // Then the edited photo becomes the receipt, and the user sees no error
                    await expectSavedReceipt(editedPhotos[edit]);
                });

                it.each([
                    {edit: 'rotate', button: 'common.rotate'},
                    {edit: 'crop', button: 'common.save'},
                ])('tells the user when the photo for a $edit still cannot be downloaded', async ({edit, button}) => {
                    // Given a server that refuses the old token and fails with the new one too
                    // When the user edits the receipt and the session refreshes before the server answers
                    await editDuringSessionRefresh(edit, button, () => Promise.reject(new Error('Offline')));

                    // Then the user sees an error, the receipt is kept, and the same button can be used again
                    await expectErrorAndKeptReceipt(button);
                });
            });
        });
    });
});
