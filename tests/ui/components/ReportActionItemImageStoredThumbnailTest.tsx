import {render, screen, waitFor} from '@testing-library/react-native';

import type {ReceiptImageProps} from '@components/ReceiptImage';
import ReportActionItemImage from '@components/ReportActionItem/ReportActionItemImage';

import {getThumbnailAndImageURIs} from '@libs/ReceiptUtils';

import CONST from '@src/CONST';
import type {Transaction} from '@src/types/onyx';

import type {ComponentType} from 'react';
import type {ImageProps} from 'react-native';

import React from 'react';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useCachedAuthImage', () => jest.requireActual<{default: unknown}>('@hooks/useCachedAuthImage/index.web'));
jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: false})));
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => ({})));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: jest.fn(() => ({}))}));
jest.mock('@components/ShowContextMenuContext', () => ({useShowContextMenuState: jest.fn(() => ({}))}));
jest.mock('@components/ReportActionItem/ReceiptPDFOverlay', () => () => null);
jest.mock('@components/ReceiptImage', () => {
    const {Image: MockImage} = jest.requireActual<{Image: ComponentType<ImageProps>}>('react-native');
    return ({source, previewUri}: ReceiptImageProps) => (
        <MockImage
            testID="receipt-image"
            source={typeof source === 'string' ? {uri: source} : source}
            defaultSource={previewUri ? {uri: previewUri} : undefined}
        />
    );
});

const RECEIPT_URL = 'https://www.expensify.com/receipts/w_invoice.jpg';
const NEXT_RECEIPT_URL = 'https://www.expensify.com/receipts/w_till.jpg';
const LOCAL_RECEIPT_URL = 'blob:local-receipt';
const PDF_RECEIPT_URL = 'https://www.expensify.com/receipts/w_invoice.pdf';
const PDF_THUMBNAIL_URL = 'https://www.expensify.com/receipts/w_invoice.jpg.1024.jpg';

let storedUrls: Set<string>;
let mockCacheOpen: jest.Mock;
let mockCreateObjectURL: jest.Mock;
let mockRevokeObjectURL: jest.Mock;

function buildTransaction(source: string, transactionID = '1'): Transaction {
    const filename = source.split('/').at(-1) ?? '';
    return {
        transactionID,
        reportID: '2',
        amount: 1000,
        currency: CONST.CURRENCY.USD,
        created: '2026-12-24',
        merchant: 'Office supplies',
        receipt: {source, filename, state: CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE},
    };
}

function renderPanelImage(transaction: Transaction, shouldUseThumbnailImage = false) {
    return (
        <ReportActionItemImage
            {...getThumbnailAndImageURIs(transaction)}
            transaction={transaction}
            shouldUseThumbnailImage={shouldUseThumbnailImage}
            shouldUseFullHeight
        />
    );
}

beforeEach(() => {
    storedUrls = new Set();
    const match = jest.fn((url: string) => Promise.resolve(storedUrls.has(url) ? {blob: () => Promise.resolve(new Blob(['image-data'], {type: 'image/jpeg'}))} : undefined));
    mockCacheOpen = jest.fn().mockResolvedValue({match});
    Object.defineProperty(window, 'caches', {value: {open: mockCacheOpen}, writable: true, configurable: true});
    let count = 0;
    mockCreateObjectURL = jest.fn(() => {
        count += 1;
        return `blob:${count}`;
    });
    mockRevokeObjectURL = jest.fn();
    global.URL.createObjectURL = mockCreateObjectURL;
    global.URL.revokeObjectURL = mockRevokeObjectURL;
});

describe('ReportActionItemImage in the wide receipt panel', () => {
    it('shows the stored larger thumbnail while the photo loads, and releases its copy when the panel closes', async () => {
        // Given a chat preview that already stored the larger thumbnail of this receipt
        storedUrls.add(`${RECEIPT_URL}.1024.jpg`);

        // When the wide panel opens the receipt, which asks for the full photo
        const {unmount} = render(renderPanelImage(buildTransaction(RECEIPT_URL)));

        // Then the sharp stored copy stands in for the photo instead of the small one, and the photo is still asked for
        await waitFor(() => expect(screen.getByTestId('receipt-image')).toHaveProp('defaultSource', {uri: 'blob:1'}));
        expect(screen.getByTestId('receipt-image')).toHaveProp('source', {uri: RECEIPT_URL});

        // When the panel closes
        unmount();

        // Then the local copy made for the lookup is released, so nothing stays in memory
        expect(mockRevokeObjectURL).toHaveBeenCalledWith('blob:1');
    });

    it('keeps the small thumbnail when the larger one was never stored', async () => {
        // Given a receipt whose larger thumbnail was never loaded, for example one opened from Spend
        // When the wide panel opens it
        render(renderPanelImage(buildTransaction(RECEIPT_URL)));
        await waitForBatchedUpdatesWithAct();

        // Then the lookup finds nothing and the small thumbnail stays the stand-in, so the panel asks for nothing it did not ask for before
        expect(mockCacheOpen).toHaveBeenCalled();
        expect(screen.getByTestId('receipt-image')).toHaveProp('defaultSource', {uri: `${RECEIPT_URL}.320.jpg`});
        expect(mockCreateObjectURL).not.toHaveBeenCalled();
    });

    it('releases the copy of the previous receipt when the panel moves to the next expense', async () => {
        // Given a panel that shows the stored larger thumbnail of one receipt
        storedUrls.add(`${RECEIPT_URL}.1024.jpg`);
        const {rerender} = render(renderPanelImage(buildTransaction(RECEIPT_URL)));
        await waitFor(() => expect(screen.getByTestId('receipt-image')).toHaveProp('defaultSource', {uri: 'blob:1'}));

        // When the panel moves to the next expense, whose larger thumbnail was never stored
        rerender(renderPanelImage(buildTransaction(NEXT_RECEIPT_URL, '3')));

        // Then the copy of the first receipt is released and the next one gets its small thumbnail, never the first receipt's copy
        expect(mockRevokeObjectURL).toHaveBeenCalledWith('blob:1');
        expect(screen.getByTestId('receipt-image')).toHaveProp('defaultSource', {uri: `${NEXT_RECEIPT_URL}.320.jpg`});
    });

    it('does not look for a stored copy when the photo is still on the device', async () => {
        // Given a receipt added on this device, whose local file is kept, and a larger thumbnail that is already stored
        storedUrls.add(`${RECEIPT_URL}.1024.jpg`);
        const transaction = buildTransaction(RECEIPT_URL);

        // When the wide panel opens it
        render(renderPanelImage({...transaction, receipt: {...transaction.receipt, localSource: LOCAL_RECEIPT_URL}}));
        await waitForBatchedUpdatesWithAct();

        // Then the local photo is shown directly, so the store is never read
        expect(mockCacheOpen).not.toHaveBeenCalled();
        expect(screen.getByTestId('receipt-image')).toHaveProp('source', {uri: LOCAL_RECEIPT_URL});
    });

    it.each([
        {label: 'a PDF in the panel, which keeps its own overlay', source: PDF_RECEIPT_URL, shouldUseThumbnailImage: false, largerThumbnail: PDF_THUMBNAIL_URL},
        {label: 'a photo in a chat preview, which loads the larger thumbnail itself', source: RECEIPT_URL, shouldUseThumbnailImage: true, largerThumbnail: `${RECEIPT_URL}.1024.jpg`},
    ])('does not look for a stored copy for $label', async ({source, shouldUseThumbnailImage, largerThumbnail}) => {
        // Given a larger thumbnail that is already stored
        storedUrls.add(largerThumbnail);

        // When the receipt renders where today's behavior has to stay
        render(renderPanelImage(buildTransaction(source), shouldUseThumbnailImage));
        await waitForBatchedUpdatesWithAct();

        // Then the store is never read and the small thumbnail stays the stand-in
        expect(mockCacheOpen).not.toHaveBeenCalled();
        expect(screen.getByTestId('receipt-image')).toHaveProp('defaultSource', {uri: largerThumbnail.replace('.1024.jpg', '.320.jpg')});
    });
});
