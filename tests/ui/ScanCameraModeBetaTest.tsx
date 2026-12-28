import {render} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import ScanEditReceipt from '@pages/iou/request/step/IOURequestStepScan/components/ScanEditReceipt';
import ScanFromReport from '@pages/iou/request/step/IOURequestStepScan/components/ScanFromReport';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReceiptCameraMode} from '@src/types/onyx/Transaction';
import type {FileObject} from '@src/types/utils/Attachment';

import type {ReactNode} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

type OnCapture = (file: FileObject, source: string, cameraMode?: ReceiptCameraMode) => void;

let mockOnCapture: OnCapture | undefined;
let mockIsMultiPageReceiptsEnabled = false;
const mockBuildReceiptFiles = jest.fn<unknown[], [{cameraMode?: ReceiptCameraMode}]>(() => []);
const mockSetDraftReceiptCameraMode = jest.fn<void, [string, ReceiptCameraMode]>();

jest.mock('@pages/iou/request/step/IOURequestStepScan/components/Camera', () => ({
    __esModule: true,
    default: ({onCapture}: {onCapture: OnCapture}) => {
        mockOnCapture = onCapture;
        return null;
    },
}));

jest.mock('@pages/iou/request/step/StepScreenDragAndDropWrapper', () => ({
    __esModule: true,
    default: ({children}: {children: ReactNode}) => children,
}));

jest.mock('@pages/iou/request/step/IOURequestStepScan/utils/buildReceiptFiles', () => ({
    __esModule: true,
    default: (params: {cameraMode?: ReceiptCameraMode}) => mockBuildReceiptFiles(params),
}));

jest.mock('@hooks/usePermissions', () => ({
    __esModule: true,
    default: () => ({
        isBetaEnabled: (beta: string) => beta === 'multiPageReceipts' && mockIsMultiPageReceiptsEnabled,
        isBetaEnabledOrUnknown: () => false,
    }),
}));

jest.mock('@userActions/IOU/ReceiptPages', () => ({
    setDraftReceiptCameraMode: (transactionID: string, cameraMode: ReceiptCameraMode) => mockSetDraftReceiptCameraMode(transactionID, cameraMode),
}));

jest.mock('@userActions/IOU/Receipt', () => ({
    setMoneyRequestReceipt: jest.fn(),
    replaceReceipt: jest.fn(),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    navigate: jest.fn(),
}));

const receiptFile: FileObject = {name: 'receipt.jpg', type: 'image/jpeg', uri: 'file:///receipt.jpg'};

function renderWithProviders(children: ReactNode) {
    return render(
        <OnyxListItemProvider>
            <LocaleContextProvider>{children}</LocaleContextProvider>
        </OnyxListItemProvider>,
    );
}

function renderScanFromReport() {
    return renderWithProviders(
        <ScanFromReport
            report={undefined}
            iouType={CONST.IOU.TYPE.SUBMIT}
            reportID="1"
            transactionID="1"
            transactionKey={`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}1`}
            backToReport={undefined}
        />,
    );
}

function renderScanEditReceipt() {
    return renderWithProviders(
        <ScanEditReceipt
            report={undefined}
            transactionID="1"
            backTo={undefined}
            isEditing={false}
        />,
    );
}

describe('the camera mode of a scanned receipt', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        mockOnCapture = undefined;
        mockBuildReceiptFiles.mockClear();
        mockSetDraftReceiptCameraMode.mockClear();
    });

    it('is not saved on a new receipt without the multi-page receipts beta', async () => {
        // Given a user without the beta, whose receipts can't take more pages
        mockIsMultiPageReceiptsEnabled = false;
        renderScanFromReport();
        await waitForBatchedUpdatesWithAct();

        // When they take a photo with the in-app camera
        mockOnCapture?.(receiptFile, 'file:///receipt.jpg', CONST.RECEIPT.CAMERA_MODE.MANUAL);

        // Then the receipt has no camera mode, so editing it on Confirm details works as before
        expect(mockBuildReceiptFiles).toHaveBeenCalledWith(expect.objectContaining({cameraMode: undefined}));
    });

    it('is saved on a new receipt with the multi-page receipts beta', async () => {
        // Given a user with the beta
        mockIsMultiPageReceiptsEnabled = true;
        renderScanFromReport();
        await waitForBatchedUpdatesWithAct();

        // When they take a photo with the in-app camera
        mockOnCapture?.(receiptFile, 'file:///receipt.jpg', CONST.RECEIPT.CAMERA_MODE.MANUAL);

        // Then the receipt keeps the camera mode, which Add page needs to take more pages the same way
        expect(mockBuildReceiptFiles).toHaveBeenCalledWith(expect.objectContaining({cameraMode: CONST.RECEIPT.CAMERA_MODE.MANUAL}));
    });

    it('is not saved on a retaken receipt without the multi-page receipts beta', async () => {
        // Given a user without the beta, retaking the receipt of an expense they are still creating
        mockIsMultiPageReceiptsEnabled = false;
        renderScanEditReceipt();
        await waitForBatchedUpdatesWithAct();

        // When they take the new photo with the in-app camera
        mockOnCapture?.(receiptFile, 'file:///receipt.jpg', CONST.RECEIPT.CAMERA_MODE.MANUAL);

        // Then the draft gets no camera mode
        expect(mockSetDraftReceiptCameraMode).not.toHaveBeenCalled();
    });

    it('is saved on a retaken receipt with the multi-page receipts beta', async () => {
        // Given a user with the beta, retaking the receipt of an expense they are still creating
        mockIsMultiPageReceiptsEnabled = true;
        renderScanEditReceipt();
        await waitForBatchedUpdatesWithAct();

        // When they take the new photo with the in-app camera
        mockOnCapture?.(receiptFile, 'file:///receipt.jpg', CONST.RECEIPT.CAMERA_MODE.MANUAL);

        // Then the draft keeps the camera mode, so more pages can be added to it
        expect(mockSetDraftReceiptCameraMode).toHaveBeenCalledWith('1', CONST.RECEIPT.CAMERA_MODE.MANUAL);
    });
});
