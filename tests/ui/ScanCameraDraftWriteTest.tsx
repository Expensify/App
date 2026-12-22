import {render} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import ScanFromReport from '@pages/iou/request/step/IOURequestStepScan/components/ScanFromReport';
import ScanGlobalCreate from '@pages/iou/request/step/IOURequestStepScan/components/ScanGlobalCreate';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';
import type {ReceiptCameraMode} from '@src/types/onyx/Transaction';
import type {FileObject} from '@src/types/utils/Attachment';

import type {ReactNode} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

type OnCapture = (file: FileObject, source: string, cameraMode?: ReceiptCameraMode) => void;

let mockOnCapture: OnCapture | undefined;
let mockCameraRenderCount = 0;
const mockBuildReceiptFiles = jest.fn<unknown[], [{initialTransaction?: Partial<Transaction>; transactions?: Array<Partial<Transaction>>}]>(() => []);

jest.mock('@pages/iou/request/step/IOURequestStepScan/components/Camera', () => ({
    __esModule: true,
    default: ({onCapture}: {onCapture: OnCapture}) => {
        mockCameraRenderCount++;
        mockOnCapture = onCapture;
        return null;
    },
}));

jest.mock('@pages/iou/request/step/IOURequestStepScan/utils/buildReceiptFiles', () => ({
    __esModule: true,
    default: (params: {initialTransaction?: Partial<Transaction>}) => mockBuildReceiptFiles(params),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    navigate: jest.fn(),
}));

const TRANSACTION_ID = CONST.IOU.OPTIMISTIC_TRANSACTION_ID;
const DRAFT_KEY = `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}` as const;
const receiptFile: FileObject = {name: 'receipt.jpg', type: 'image/jpeg', uri: 'file:///receipt.jpg'};

function renderWithProviders(children: ReactNode) {
    return render(
        <OnyxListItemProvider>
            <LocaleContextProvider>{children}</LocaleContextProvider>
        </OnyxListItemProvider>,
    );
}

function renderScanGlobalCreate() {
    return renderWithProviders(
        <ScanGlobalCreate
            iouType={CONST.IOU.TYPE.CREATE}
            reportID="1"
            transactionID={TRANSACTION_ID}
            transactionKey={DRAFT_KEY}
            backToReport={undefined}
        />,
    );
}

function renderScanFromReport() {
    return renderWithProviders(
        <ScanFromReport
            report={undefined}
            iouType={CONST.IOU.TYPE.SUBMIT}
            reportID="1"
            transactionID={TRANSACTION_ID}
            transactionKey={DRAFT_KEY}
            backToReport={undefined}
        />,
    );
}

describe.each([
    ['from global create', renderScanGlobalCreate],
    ['from a report', renderScanFromReport],
])('the Scan camera %s', (_, renderScan) => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockOnCapture = undefined;
        mockCameraRenderCount = 0;
        mockBuildReceiptFiles.mockClear();
        await Onyx.clear();
        await Onyx.set(DRAFT_KEY, {transactionID: TRANSACTION_ID, reportID: '1', iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN, amount: 0});
    });

    it('does not re-render when a receipt is written to the draft', async () => {
        // Given the Scan step showing the camera for a draft
        renderScan();
        await waitForBatchedUpdatesWithAct();
        const renderCountBeforeCapture = mockCameraRenderCount;

        // When a capture writes the receipt and participants to the draft, in the same update that opens the confirmation page on top
        await Onyx.merge(DRAFT_KEY, {receipt: {source: 'file:///receipt.jpg'}, participants: [{accountID: 2, selected: true}]});
        await waitForBatchedUpdatesWithAct();

        // Then the hidden camera does not render again while the confirmation page mounts
        expect(mockCameraRenderCount).toBe(renderCountBeforeCapture);
    });

    it('builds the next receipt from the latest draft', async () => {
        // Given the Scan step, and a draft that changed after the camera rendered, as when participants are picked on the confirmation page before going back
        renderScan();
        await waitForBatchedUpdatesWithAct();
        await Onyx.merge(DRAFT_KEY, {participants: [{accountID: 3, selected: true}]});
        await waitForBatchedUpdatesWithAct();

        // When another receipt is captured
        mockOnCapture?.(receiptFile, 'file:///receipt.jpg');

        // Then the receipt is built on the draft as it is now, so the participants picked on the confirmation page are kept
        expect(mockBuildReceiptFiles).toHaveBeenCalledWith(
            expect.objectContaining({
                initialTransaction: expect.objectContaining<Partial<Transaction>>({participants: [{accountID: 3, selected: true}]}),
                transactions: [expect.objectContaining({transactionID: TRANSACTION_ID})],
            }),
        );
    });
});
