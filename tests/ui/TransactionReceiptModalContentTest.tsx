import {fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import type {ButtonProps} from '@components/Button';
import ReceiptCropView from '@components/ReceiptCropView';

import useAllTransactions from '@hooks/useAllTransactions';
import type useOnyx from '@hooks/useOnyx';

import {replaceReceipt, setMoneyRequestReceipt} from '@libs/actions/IOU/Receipt';
import cropOrRotateImage from '@libs/cropOrRotateImage';
import type {CustomRNImageManipulatorResult} from '@libs/cropOrRotateImage/types';
import fetchImage from '@libs/fetchImage';
import getPlatform from '@libs/getPlatform';
import Log from '@libs/Log';
import openPDFInNewTab from '@libs/openPDFInNewTab';
import ReceiptStorage from '@libs/ReceiptStorage';
import type * as ReportActionsUtils from '@libs/ReportActionsUtils';

import AttachmentModalContainer from '@pages/media/AttachmentModalScreen/AttachmentModalContainer';
import type AttachmentModalContainerProps from '@pages/media/AttachmentModalScreen/AttachmentModalContainer/types';
import TransactionReceiptModalContent from '@pages/media/AttachmentModalScreen/routes/TransactionReceiptModalContent';

import CONFIG from '@src/CONFIG';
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
jest.mock('@libs/fetchImage', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@libs/getPlatform', () => ({__esModule: true, default: jest.fn(() => 'ios')}));
jest.mock('@libs/openPDFInNewTab', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@components/ReceiptCropView', () => ({__esModule: true, default: () => null}));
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
jest.mock('@hooks/useConfirmModal', () => ({__esModule: true, default: () => ({showConfirmModal: jest.fn()})}));
jest.mock('@hooks/useNetwork', () => ({__esModule: true, default: () => ({isOffline: false})}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/useThemeStyles', () => ({__esModule: true, default: () => ({})}));
jest.mock('@pages/media/AttachmentModalScreen/routes/hooks/useDownloadAttachment', () => ({__esModule: true, default: () => jest.fn()}));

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

// Isolate the receipt controls so the test does not require the carousel or navigation stack.
jest.mock('@pages/media/AttachmentModalScreen/AttachmentModalContainer', () => {
    const {View} = jest.requireActual<typeof ReactNative>('react-native');
    const {Children} = jest.requireActual<typeof React>('react');
    function ReceiptContainer({contentProps}: AttachmentModalContainerProps<typeof SCREENS.TRANSACTION_RECEIPT>) {
        return <View>{Children.toArray([contentProps.customAttachmentContent, contentProps.footerActionButtons])}</View>;
    }
    return {__esModule: true, default: jest.fn(ReceiptContainer)};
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
        jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.IOS);
        await Onyx.clear();
        jest.mocked(useAllTransactions).mockReturnValue({[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: receiptTransaction});
        jest.mocked(ReceiptStorage.adopt).mockResolvedValue('durable.jpeg');
        jest.mocked(ReceiptStorage.toLocalUri).mockReturnValue(durableUri);
        jest.mocked(ReceiptStorage.resolve).mockImplementation((source) => (typeof source === 'string' ? source : undefined));
    });

    describe('opening a PDF in a new tab', () => {
        const pdfURL = `${CONFIG.EXPENSIFY.EXPENSIFY_URL}receipts/original.pdf`;

        function getOpenPDFItem(source: string, filename: string) {
            const factory = jest.mocked(AttachmentModalContainer).mock.calls.at(-1)?.[0].contentProps.threeDotsMenuItems;
            if (typeof factory !== 'function') {
                throw new Error('Receipt menu factory was not rendered');
            }
            return factory({source, file: {name: filename}, isLocalSource: source.startsWith('blob:')}).find(
                (item) => item.sentryLabel === CONST.SENTRY_LABEL.RECEIPT_MODAL.OPEN_PDF_IN_NEW_TAB,
            );
        }

        async function renderPDFReceipt(platform: ReturnType<typeof getPlatform> = CONST.PLATFORM.WEB) {
            jest.mocked(getPlatform).mockReturnValue(platform);
            jest.mocked(useAllTransactions).mockReturnValue({
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: {
                    ...receiptTransaction,
                    receipt: {source: pdfURL, filename: 'original.pdf', state: CONST.IOU.RECEIPT_STATE.SCAN_READY},
                },
            });
            await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, encryptedAuthToken: 'a+b/c='});
            render(
                <TransactionReceiptModalContent
                    navigation={createMock<ReceiptScreenProps['navigation']>({goBack: jest.fn()})}
                    route={{key: 'receipt', name: SCREENS.TRANSACTION_RECEIPT, params: {reportID, transactionID, readonly: 'true'}}}
                />,
            );
            await waitForBatchedUpdatesWithAct();
        }

        it('opens the authenticated original PDF for a readonly reviewer without waiting for the menu to hide', async () => {
            // Given a reviewer viewing a PDF receipt on web
            await renderPDFReceipt();

            // When they choose the action from the receipt menu
            const item = getOpenPDFItem(pdfURL, 'original.pdf');
            expect(item).toBeDefined();
            expect(item?.shouldCallAfterModalHide).toBe(false);
            expect(item?.disabled).toBe(false);
            item?.onSelected?.();

            // Then the complete original is authenticated, not a JPEG thumbnail, and opening is synchronous
            expect(openPDFInNewTab).toHaveBeenCalledWith(`${pdfURL}?encryptedAuthToken=a%2Bb%2Fc%3D`);
        });

        it('does not offer a PDF action for an image selected by the modal', async () => {
            // Given a receipt modal on web
            await renderPDFReceipt();

            // When its selected file is an image
            const item = getOpenPDFItem('blob:image', 'receipt.jpeg');

            // Then existing image actions are left alone
            expect(item).toBeUndefined();
            expect(openPDFInNewTab).not.toHaveBeenCalled();
        });

        it('does not offer the browser action on native', async () => {
            // Given a PDF receipt in the native viewer
            await renderPDFReceipt(CONST.PLATFORM.IOS);

            // When the receipt menu is built
            const item = getOpenPDFItem(pdfURL, 'original.pdf');

            // Then native PDF behavior is unchanged
            expect(item).toBeUndefined();
        });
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
    });
});
