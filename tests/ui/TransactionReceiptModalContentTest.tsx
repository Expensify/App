import {fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import type {ButtonProps} from '@components/Button';

import useAllTransactions from '@hooks/useAllTransactions';
import type useOnyx from '@hooks/useOnyx';

import {replaceReceipt} from '@libs/actions/IOU/Receipt';
import cropOrRotateImage from '@libs/cropOrRotateImage';
import discardImage from '@libs/cropOrRotateImage/discardImage';
import Log from '@libs/Log';
import ReceiptStorage from '@libs/ReceiptStorage';
import type * as ReportActionsUtils from '@libs/ReportActionsUtils';

import type AttachmentModalContainerProps from '@pages/media/AttachmentModalScreen/AttachmentModalContainer/types';
import TransactionReceiptModalContent from '@pages/media/AttachmentModalScreen/routes/TransactionReceiptModalContent';
import type {AttachmentModalScreenProps} from '@pages/media/AttachmentModalScreen/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Report, Transaction} from '@src/types/onyx';

import type ReactNative from 'react-native';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/cropOrRotateImage', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@libs/cropOrRotateImage/discardImage', () => ({__esModule: true, default: jest.fn(() => Promise.resolve())}));
jest.mock('@libs/fileDownload/getImageResolution', () => ({__esModule: true, default: jest.fn(() => Promise.resolve({width: 4000, height: 3000}))}));
jest.mock('@libs/actions/IOU/Receipt', () => ({
    detachReceipt: jest.fn(),
    navigateToStartStepIfScanFileCannotBeRead: jest.fn(),
    replaceReceipt: jest.fn(),
    setMoneyRequestReceipt: jest.fn(),
}));
jest.mock('@libs/actions/OdometerTransactionUtils', () => ({removeMoneyRequestOdometerImage: jest.fn(), setMoneyRequestOdometerImage: jest.fn()}));
jest.mock('@libs/actions/Report', () => ({openReport: jest.fn()}));
jest.mock('@libs/ReceiptStorage', () => ({__esModule: true, default: {adopt: jest.fn(), toLocalUri: jest.fn(), resolve: jest.fn()}}));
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

jest.mock('@components/ReceiptCropView', () => {
    const {Pressable, Text} = jest.requireActual<typeof ReactNative>('react-native');
    function ReceiptCropView({onCropChange}: {onCropChange: (crop: {x: number; y: number; width: number; height: number}) => void}) {
        return (
            <Pressable
                accessibilityRole="button"
                onPress={() => onCropChange({x: 10, y: 20, width: 4000, height: 3000})}
            >
                <Text>Select crop</Text>
            </Pressable>
        );
    }
    return {__esModule: true, default: ReceiptCropView};
});

// The container omits the carousel and navigation UI, while retaining the crop controls.
jest.mock('@pages/media/AttachmentModalScreen/AttachmentModalContainer', () => {
    const {View} = jest.requireActual<typeof ReactNative>('react-native');
    function ReceiptContainer({contentProps}: AttachmentModalContainerProps<typeof SCREENS.TRANSACTION_RECEIPT>) {
        return (
            <View>
                {contentProps.customAttachmentContent}
                {contentProps.footerActionButtons}
            </View>
        );
    }
    return {__esModule: true, default: ReceiptContainer};
});

type ReceiptScreenProps = AttachmentModalScreenProps<typeof SCREENS.TRANSACTION_RECEIPT>;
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
    });

    it.each([
        {edit: 'rotate', size: 0},
        {edit: 'crop', size: 0},
        {edit: 'rotate', size: CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE + 1},
        {edit: 'crop', size: CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE + 1},
    ])('preserves the previous receipt and resets $edit state for rejected size $size', async ({edit, size}) => {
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

        // Then no adoption or replacement occurs and the busy/editor state is cleared
        await waitFor(() => expect(logAlertSpy).toHaveBeenCalledWith(`[Receipt] ${edit}Failed`, expect.anything()));
        expect(ReceiptStorage.adopt).not.toHaveBeenCalled();
        expect(replaceReceipt).not.toHaveBeenCalled();
        expect(receiptTransaction.receipt?.source).toBe(originalUri);
        expect(screen.queryByText('common.save')).toBeNull();
        expect(screen.getByRole('button', {name: 'common.rotate'})).not.toBeDisabled();
        expect(discardImage).toHaveBeenCalled();
        logAlertSpy.mockRestore();
    });

    it('saves a rotated native receipt as the image manipulator result with the durable URI', async () => {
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
});
