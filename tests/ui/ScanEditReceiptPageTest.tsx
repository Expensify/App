import {render} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import ScanEditReceipt from '@pages/iou/request/step/IOURequestStepScan/components/ScanEditReceipt';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReceiptCameraMode, ReceiptPage} from '@src/types/onyx/Transaction';
import type {FileObject} from '@src/types/utils/Attachment';

import type {ReactNode} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

type OnCapture = (file: FileObject, source: string, cameraMode?: ReceiptCameraMode) => void;

let mockOnCapture: OnCapture | undefined;
const mockReplaceDraftReceiptPage = jest.fn<void, [string, ReceiptPage[], number, ReceiptPage]>();
const mockSetMoneyRequestReceipt = jest.fn<void, unknown[]>();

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

jest.mock('@hooks/usePermissions', () => ({
    __esModule: true,
    default: () => ({isBetaEnabled: () => true, isBetaEnabledOrUnknown: () => false}),
}));

jest.mock('@userActions/IOU/ReceiptPages', () => ({
    setDraftReceiptCameraMode: jest.fn(),
    replaceDraftReceiptPage: (...args: [string, ReceiptPage[], number, ReceiptPage]) => mockReplaceDraftReceiptPage(...args),
}));

jest.mock('@userActions/IOU/Receipt', () => ({
    setMoneyRequestReceipt: (...args: unknown[]) => mockSetMoneyRequestReceipt(...args),
    replaceReceipt: jest.fn(),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    navigate: jest.fn(),
}));

const TRANSACTION_ID = '1';
const PAGES: ReceiptPage[] = [
    {source: 'file:///page-1.jpg', filename: 'page-1.jpg', type: 'image/jpeg'},
    {source: 'file:///page-2.jpg', filename: 'page-2.jpg', type: 'image/jpeg'},
    {source: 'file:///page-3.jpg', filename: 'page-3.jpg', type: 'image/jpeg'},
];
const newPhoto: FileObject = {name: 'new-photo.jpg', type: 'image/jpeg', uri: 'file:///new-photo.jpg'};
const newPDF: FileObject = {name: 'new-receipt.pdf', type: 'application/pdf', uri: 'file:///new-receipt.pdf'};

function renderScanEditReceipt(receiptPage?: string) {
    return render(
        <OnyxListItemProvider>
            <LocaleContextProvider>
                <ScanEditReceipt
                    report={undefined}
                    transactionID={TRANSACTION_ID}
                    backTo={undefined}
                    isEditing={false}
                    receiptPage={receiptPage}
                />
            </LocaleContextProvider>
        </OnyxListItemProvider>,
    );
}

describe('replacing the receipt of a draft taken over several photos', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockOnCapture = undefined;
        mockReplaceDraftReceiptPage.mockClear();
        mockSetMoneyRequestReceipt.mockClear();
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
            transactionID: TRANSACTION_ID,
            receipt: {source: PAGES.at(0)?.source, filename: 'page-1.jpg', type: 'image/jpeg', pages: PAGES, cameraMode: CONST.RECEIPT.CAMERA_MODE.MANUAL},
        });
    });

    it('swaps only the page that was on screen for the new photo', async () => {
        // Given a 3-page draft receipt, replaced from its third page in the receipt view
        renderScanEditReceipt('3');
        await waitForBatchedUpdatesWithAct();

        // When the new photo is taken
        mockOnCapture?.(newPhoto, 'file:///new-photo.jpg', CONST.RECEIPT.CAMERA_MODE.MANUAL);

        // Then only page 3 is swapped, so pages 1 and 2 stay on the receipt
        expect(mockReplaceDraftReceiptPage).toHaveBeenCalledWith(TRANSACTION_ID, PAGES, 2, {source: 'file:///new-photo.jpg', filename: 'new-photo.jpg', type: 'image/jpeg'});
        expect(mockSetMoneyRequestReceipt).not.toHaveBeenCalled();
    });

    it('replaces the whole receipt with a PDF, since a PDF cannot be one page of it', async () => {
        // Given a 3-page draft receipt, replaced from its second page in the receipt view
        renderScanEditReceipt('2');
        await waitForBatchedUpdatesWithAct();

        // When a PDF is picked as the new receipt
        mockOnCapture?.(newPDF, 'file:///new-receipt.pdf');

        // Then the PDF becomes the whole receipt instead of one of its pages
        expect(mockReplaceDraftReceiptPage).not.toHaveBeenCalled();
        expect(mockSetMoneyRequestReceipt).toHaveBeenCalledWith(TRANSACTION_ID, 'file:///new-receipt.pdf', 'new-receipt.pdf', true, 'application/pdf');
    });

    it('replaces the whole receipt when no page was picked', async () => {
        // Given the same draft, replaced from somewhere other than a page of the receipt view
        renderScanEditReceipt();
        await waitForBatchedUpdatesWithAct();

        // When the new photo is taken
        mockOnCapture?.(newPhoto, 'file:///new-photo.jpg', CONST.RECEIPT.CAMERA_MODE.MANUAL);

        // Then the photo becomes the whole receipt, as before
        expect(mockReplaceDraftReceiptPage).not.toHaveBeenCalled();
        expect(mockSetMoneyRequestReceipt).toHaveBeenCalledWith(TRANSACTION_ID, 'file:///new-photo.jpg', 'new-photo.jpg', true, 'image/jpeg');
    });
});
