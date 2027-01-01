import {act, fireEvent, render, screen} from '@testing-library/react-native';

import {SearchQueryContext} from '@components/Search/SearchContextDefinitions';
import {SearchScopeProvider} from '@components/Search/SearchScopeProvider';
import ReceiptCell from '@components/TransactionItemRow/DataCells/ReceiptCell';

import useCachedAuthImageWeb from '@hooks/useCachedAuthImage/index.web';
import type UseCachedAuthImage from '@hooks/useCachedAuthImage/types';
import useLocalReceiptThumbnail from '@hooks/useLocalReceiptThumbnail';

import ReceiptStorage from '@libs/ReceiptStorage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import type * as ReactDOMModule from 'react-dom';
import type ReactNative from 'react-native';

import React, {use, useMemo} from 'react';
import {PixelRatio} from 'react-native';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const RECEIPT_URL = 'https://www.expensify.com/receipts/w_receipt';
const OTHER_RECEIPT_URL = 'https://www.expensify.com/receipts/w_other';
const LOCAL_RECEIPT_URI = 'blob:https://new.expensify.com/receipt';
const OTHER_LOCAL_RECEIPT_URI = 'blob:https://new.expensify.com/other-receipt';
const mockLocalThumbnailURI = 'blob:https://new.expensify.com/thumbnail';
const TRANSACTION_KEY = `${ONYXKEYS.COLLECTION.TRANSACTION}1` as const;
const SEARCH_HASH = 42;

// Jest resolves the native preview, which renders nothing, so the web one is loaded by its file name.
jest.mock('@components/TransactionItemRow/ReceiptPreview', () => jest.requireActual<Record<string, unknown>>('@components/TransactionItemRow/ReceiptPreview/index.web.tsx'));

// The preview portals into document.body, which the native test renderer can't host, so it renders in place instead.
jest.mock('react-dom', () => ({
    ...jest.requireActual<typeof ReactDOMModule>('react-dom'),
    createPortal: (children: React.ReactNode) => children,
}));

// By default nothing is in the browser cache. The tests of a cached photo run the real web hook on a fake cache.
const mockUseCachedAuthImage = jest.fn<ReturnType<UseCachedAuthImage>, Parameters<UseCachedAuthImage>>();
jest.mock(
    '@hooks/useCachedAuthImage',
    () =>
        (...args: Parameters<UseCachedAuthImage>) =>
            mockUseCachedAuthImage(...args),
);

jest.mock('@hooks/useHover', () => {
    const {useState} = jest.requireActual<typeof React>('react');
    return () => {
        const [hovered, setHovered] = useState(false);
        return {hovered, bind: {onMouseEnter: () => setHovered(true), onMouseLeave: () => setHovered(false)}};
    };
});
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/useLocalReceiptThumbnail', () => jest.fn(() => ({thumbnailUri: mockLocalThumbnailURI, isGenerating: false})));
jest.mock('@hooks/useResponsiveLayout', () => () => ({isSmallScreenWidth: false}));
jest.mock('@hooks/useStyleUtils', () => () => new Proxy({}, {get: () => () => ({})}));
jest.mock('@hooks/useThemeStyles', () => () => new Proxy({}, {get: () => ({})}));
jest.mock('@hooks/useWindowDimensions', () => () => ({windowWidth: 1440, windowHeight: 900}));
jest.mock('@libs/getReceiptsUploadFolderPath', () => () => '/receipts');

function mockViewWithTestID(testID: string) {
    const MockReact = jest.requireActual<typeof React>('react');
    const {View} = jest.requireActual<typeof ReactNative>('react-native');
    return {__esModule: true, default: (props: Record<string, unknown>) => MockReact.createElement(View, {testID, ...props})};
}
jest.mock('@components/ActivityIndicator', () => mockViewWithTestID('preview-spinner'));
jest.mock('@components/DistanceEReceipt', () => mockViewWithTestID('distance-ereceipt'));
jest.mock('@components/EReceiptWithSizeCalculation', () => mockViewWithTestID('ereceipt'));
// Like the real Image, it only re-renders when its source changes, so it keeps the handlers it was mounted with.
jest.mock('@components/Image', () => {
    const MockReact = jest.requireActual<typeof React>('react');
    const {View} = jest.requireActual<typeof ReactNative>('react-native');
    return {
        __esModule: true,
        default: MockReact.memo(
            (props: Record<string, unknown>) => MockReact.createElement(View, {testID: 'preview-image', ...props}),
            (previousProps, nextProps) => previousProps.source === nextProps.source,
        ),
    };
});
jest.mock('@components/ReceiptImage', () => mockViewWithTestID('row-image'));

function buildTransaction(overrides: Partial<Transaction>): Transaction {
    return {transactionID: '1', reportID: '2', amount: 1000, currency: CONST.CURRENCY.USD, created: '2026-12-22', merchant: 'Shop', ...overrides};
}

function buildReceipt(source: string, filename: string): Transaction['receipt'] {
    return {source, filename, state: CONST.IOU.RECEIPT_STATE.OPEN};
}

/** A receipt still being scanned, when the row may use the photo on this device. */
function buildScanningReceipt(source: string, filename: string): Transaction['receipt'] {
    return {source, filename, state: CONST.IOU.RECEIPT_STATE.SCANNING};
}

function SearchScreen({children}: ChildrenProps) {
    const queryContext = use(SearchQueryContext);
    const value = useMemo(() => ({...queryContext, currentSearchHash: SEARCH_HASH}), [queryContext]);
    return (
        <SearchScopeProvider>
            <SearchQueryContext.Provider value={value}>{children}</SearchQueryContext.Provider>
        </SearchScopeProvider>
    );
}

/** Renders the cell and keeps the pointer on it until the preview opens. */
function hoverReceipt(overrides: Partial<Transaction>) {
    const renderResult = render(
        <ReceiptCell
            transactionItem={buildTransaction(overrides)}
            isSelected={false}
        />,
    );
    fireEvent(screen.getByTestId('row-image'), 'mouseEnter');
    act(() => {
        jest.advanceTimersByTime(CONST.TIMING.SHOW_HOVER_PREVIEW_DELAY);
    });
    return renderResult;
}

/** Checks which images the preview holds, from back to front. */
function expectPreviewImages(uris: string[]) {
    const images = screen.queryAllByTestId('preview-image');
    expect(images).toHaveLength(uris.length);
    for (const [index, uri] of uris.entries()) {
        expect(images.at(index)).toHaveProp('source', {uri});
    }
}

/** Fires an event on the image at the back, which is the small one from the row. */
function fireSmallImageEvent(eventName: string, data?: unknown) {
    const smallImage = screen.getAllByTestId('preview-image').at(0);
    if (!smallImage) {
        throw new Error('The preview has no image');
    }
    fireEvent(smallImage, eventName, data);
}

/** Loads the small image with the size of an ordinary receipt photo, so the preview can choose the large image. */
function loadOrdinarySmallImage() {
    fireSmallImageEvent('load', {nativeEvent: {width: 320, height: 240}});
}

/** Fires an event on the image in front, which is the large one. */
function fireLargeImageEvent(eventName: string, data?: unknown) {
    const largeImage = screen.getAllByTestId('preview-image').at(-1);
    if (!largeImage) {
        throw new Error('The preview has no image');
    }
    fireEvent(largeImage, eventName, data);
}

describe('ReceiptCell hover preview', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
        jest.useFakeTimers();
        // A 2x screen, like most laptop screens, so the preview needs 760px of image across.
        jest.spyOn(PixelRatio, 'get').mockReturnValue(2);
        mockUseCachedAuthImage.mockReturnValue({cachedUri: undefined, isChecking: false});
        jest.mocked(useLocalReceiptThumbnail).mockReturnValue({thumbnailUri: mockLocalThumbnailURI, isGenerating: false});
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    it.each(['jpg', 'png'])('asks for the 1024px thumbnail of an uploaded %s receipt instead of the full photo', (extension) => {
        // Given an expense whose receipt photo is on the server
        // When the user points at the receipt
        hoverReceipt({receipt: buildReceipt(`${RECEIPT_URL}.${extension}`, `w_receipt.${extension}`)});
        loadOrdinarySmallImage();

        // Then the preview loads the 1024px thumbnail over the 320px one that the row already shows
        expectPreviewImages([`${RECEIPT_URL}.${extension}.320.jpg`, `${RECEIPT_URL}.${extension}.1024.jpg`]);
    });

    it('waits for the small image before it loads the large one', () => {
        // Given an expense whose receipt photo is on the server
        // When the user points at the receipt and the row's small image hasn't loaded in the preview yet
        hoverReceipt({receipt: buildReceipt(`${RECEIPT_URL}.jpg`, 'w_receipt.jpg')});

        // Then the preview only shows the small image and a spinner, because it needs the receipt's shape to choose the large image
        expectPreviewImages([`${RECEIPT_URL}.jpg.320.jpg`]);
        expect(screen.getByTestId('preview-spinner')).toBeOnTheScreen();
    });

    it.each([
        ['3 times', 107],
        ['twice', 160],
    ])('loads the full photo instead of the 1024px thumbnail for a receipt %s as tall as it is wide', (_, smallImageWidth) => {
        // Given an open preview of a long receipt, whose 1024px thumbnail is narrower than the preview needs
        hoverReceipt({receipt: buildReceipt(`${RECEIPT_URL}.jpg`, 'w_receipt.jpg')});

        // When the row's small image loads and shows the receipt's shape
        fireSmallImageEvent('load', {nativeEvent: {width: smallImageWidth, height: 320}});

        // Then the preview loads the full photo, so the receipt isn't stretched and blurry
        expectPreviewImages([`${RECEIPT_URL}.jpg.320.jpg`, `${RECEIPT_URL}.jpg`]);
    });

    it('keeps the 1024px thumbnail for a phone photo taken upright', () => {
        // Given an open preview of a 3:4 phone photo, whose 768px wide thumbnail is just enough for the preview on a 2x screen
        hoverReceipt({receipt: buildReceipt(`${RECEIPT_URL}.jpg`, 'w_receipt.jpg')});

        // When the row's small image loads and shows the receipt's shape
        fireSmallImageEvent('load', {nativeEvent: {width: 240, height: 320}});

        // Then the preview loads the 1024px thumbnail, not the full photo
        expectPreviewImages([`${RECEIPT_URL}.jpg.320.jpg`, `${RECEIPT_URL}.jpg.1024.jpg`]);
    });

    it('goes straight to the full photo when a long receipt is hovered again', () => {
        // Given a long receipt whose full photo the preview has shown
        hoverReceipt({receipt: buildReceipt(`${RECEIPT_URL}.jpg`, 'w_receipt.jpg')});
        fireSmallImageEvent('load', {nativeEvent: {width: 107, height: 320}});
        fireLargeImageEvent('load', {nativeEvent: {width: 2880, height: 8640}});

        // When the user moves the pointer away and points at the receipt again
        fireEvent(screen.getByTestId('row-image'), 'mouseLeave');
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.SHOW_HOVER_PREVIEW_DELAY);
        });
        fireEvent(screen.getByTestId('row-image'), 'mouseEnter');
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.SHOW_HOVER_PREVIEW_DELAY);
        });

        // Then the preview remembers the receipt's shape and loads the full photo without waiting for the small image
        expectPreviewImages([`${RECEIPT_URL}.jpg`]);
    });

    it('keeps a long receipt on the full photo when the small image fails on a later hover', () => {
        // Given a long receipt whose full photo the preview has shown
        hoverReceipt({receipt: buildReceipt(`${RECEIPT_URL}.jpg`, 'w_receipt.jpg')});
        fireSmallImageEvent('load', {nativeEvent: {width: 107, height: 320}});
        fireLargeImageEvent('load', {nativeEvent: {width: 2880, height: 8640}});

        // When the user points at the receipt again, the full photo starts loading again and the small image fails this time, e.g. offline
        fireEvent(screen.getByTestId('row-image'), 'mouseLeave');
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.SHOW_HOVER_PREVIEW_DELAY);
        });
        fireEvent(screen.getByTestId('row-image'), 'mouseEnter');
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.SHOW_HOVER_PREVIEW_DELAY);
        });
        fireLargeImageEvent('loadStart');
        fireSmallImageEvent('error');

        // Then the preview keeps the shape it already knew and stays on the full photo instead of the blurry 1024px thumbnail
        expectPreviewImages([`${RECEIPT_URL}.jpg.320.jpg`, `${RECEIPT_URL}.jpg`]);
    });

    it('waits for the new small image when the receipt changes while the preview is open', () => {
        // Given an open preview of a long receipt
        const {rerender} = hoverReceipt({receipt: buildReceipt(`${RECEIPT_URL}.jpg`, 'w_receipt.jpg')});
        fireSmallImageEvent('load', {nativeEvent: {width: 107, height: 320}});

        // When the expense gets another receipt, e.g. the user replaced it
        rerender(
            <ReceiptCell
                transactionItem={buildTransaction({receipt: buildReceipt(`${OTHER_RECEIPT_URL}.jpg`, 'w_other.jpg')})}
                isSelected={false}
            />,
        );

        // Then the preview doesn't reuse the old receipt's shape, and waits for the new small image
        expectPreviewImages([`${OTHER_RECEIPT_URL}.jpg.320.jpg`]);

        // When the new small image loads with the shape of an ordinary photo
        loadOrdinarySmallImage();

        // Then the preview loads the new receipt's 1024px thumbnail
        expectPreviewImages([`${OTHER_RECEIPT_URL}.jpg.320.jpg`, `${OTHER_RECEIPT_URL}.jpg.1024.jpg`]);
    });

    it('keeps the 1024px thumbnail for a long receipt on a 1x screen', () => {
        // Given a 1x screen, where the preview needs 380px of image across
        jest.spyOn(PixelRatio, 'get').mockReturnValue(1);
        hoverReceipt({receipt: buildReceipt(`${RECEIPT_URL}.jpg`, 'w_receipt.jpg')});

        // When the small image of a receipt twice as tall as it is wide loads
        fireSmallImageEvent('load', {nativeEvent: {width: 160, height: 320}});

        // Then the 512px wide thumbnail is enough, so the preview loads it
        expectPreviewImages([`${RECEIPT_URL}.jpg.320.jpg`, `${RECEIPT_URL}.jpg.1024.jpg`]);
    });

    it('loads the 1024px thumbnail when the small image fails to load', () => {
        // Given an open preview whose small image can't be loaded, so the receipt's shape is unknown
        hoverReceipt({receipt: buildReceipt(`${RECEIPT_URL}.jpg`, 'w_receipt.jpg')});

        // When the small image fails to load
        fireSmallImageEvent('error');

        // Then the preview loads the 1024px thumbnail, and still has the full photo to fall back on
        expectPreviewImages([`${RECEIPT_URL}.jpg.320.jpg`, `${RECEIPT_URL}.jpg.1024.jpg`]);
    });

    it('keeps the local photo for a receipt that has not been uploaded yet', () => {
        // Given an expense created a moment ago, whose photo only exists on this device
        // When the user points at the receipt
        hoverReceipt({receipt: buildReceipt(LOCAL_RECEIPT_URI, 'receipt.jpg')});

        // Then the preview loads the local photo, because the server has no thumbnail of it
        expectPreviewImages([mockLocalThumbnailURI, LOCAL_RECEIPT_URI]);
    });

    it('keeps the live local thumbnail when Search refreshes without localSource', async () => {
        // Given a Search snapshot without the device-local source, while the live transaction preserves it
        const transaction = buildTransaction({receipt: buildScanningReceipt(`${RECEIPT_URL}.jpg`, 'receipt.jpg')});
        ReceiptStorage.retain(LOCAL_RECEIPT_URI);
        await act(async () => {
            await Onyx.set(TRANSACTION_KEY, {...transaction, receipt: {...transaction.receipt, localSource: LOCAL_RECEIPT_URI}});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${SEARCH_HASH}`, {data: {[TRANSACTION_KEY]: transaction}});
        });

        // When the row renders and Search replaces its snapshot with a server result
        const {rerender} = render(
            <ReceiptCell
                transactionItem={transaction}
                isSelected={false}
            />,
            {wrapper: SearchScreen},
        );
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${SEARCH_HASH}`, {data: {[TRANSACTION_KEY]: {...transaction, merchant: 'Scanned merchant'}}});
        });
        rerender(
            <ReceiptCell
                transactionItem={{...transaction, merchant: 'Scanned merchant'}}
                isSelected={false}
            />,
        );

        // Then the row keeps the generated thumbnail, not the potentially unavailable server thumbnail
        expect(screen.getByTestId('row-image')).toHaveProp('source', mockLocalThumbnailURI);
        expect(useLocalReceiptThumbnail).toHaveBeenLastCalledWith(LOCAL_RECEIPT_URI, true);
    });

    it('follows live-only localSource updates and respects a cleared source instead of the stale snapshot', async () => {
        // Given a snapshot with a stale localSource that must not be restored after live data clears it
        const transaction = buildTransaction({receipt: {...buildScanningReceipt(`${RECEIPT_URL}.jpg`, 'receipt.jpg'), localSource: LOCAL_RECEIPT_URI}});
        ReceiptStorage.retain(LOCAL_RECEIPT_URI);
        render(
            <ReceiptCell
                transactionItem={transaction}
                isSelected={false}
            />,
            {wrapper: SearchScreen},
        );
        expect(screen.getByTestId('row-image')).toHaveProp('source', `${RECEIPT_URL}.jpg.320.jpg`);

        // When only the live local source arrives, without any snapshot or prop update
        await act(async () => {
            await Onyx.set(TRANSACTION_KEY, transaction);
        });

        // Then the row shows the local thumbnail, because only the live transaction keeps the device photo
        expect(screen.getByTestId('row-image')).toHaveProp('source', mockLocalThumbnailURI);

        // When the live local source is cleared, as replacing the receipt does
        await act(async () => {
            await Onyx.merge(TRANSACTION_KEY, {receipt: {localSource: null}});
        });

        // Then the stale localSource in the row is ignored
        expect(screen.getByTestId('row-image')).toHaveProp('source', `${RECEIPT_URL}.jpg.320.jpg`);
    });

    it.each([
        {isScanning: true, expectedSource: ''},
        {isScanning: false, expectedSource: `${RECEIPT_URL}.jpg.320.jpg`},
    ])('only leaves the row empty while generating the local thumbnail during a scan (scanning: $isScanning)', async ({isScanning, expectedSource}) => {
        // Given a remote receipt with a preserved local source whose local thumbnail is still being generated
        const transaction = buildTransaction({
            ...(isScanning ? {amount: 0, merchant: ''} : {}),
            receipt: {...buildReceipt(`${RECEIPT_URL}.jpg`, 'receipt.jpg'), state: isScanning ? CONST.IOU.RECEIPT_STATE.SCANNING : CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE},
        });
        ReceiptStorage.retain(LOCAL_RECEIPT_URI);
        await act(async () => {
            await Onyx.set(TRANSACTION_KEY, {...transaction, receipt: {...transaction.receipt, localSource: LOCAL_RECEIPT_URI}});
        });
        jest.mocked(useLocalReceiptThumbnail).mockReturnValue({thumbnailUri: undefined, isGenerating: true});

        // When the row renders
        render(
            <ReceiptCell
                transactionItem={transaction}
                isSelected={false}
            />,
        );

        // Then it only waits for the device photo during a scan, because a scanned receipt already has a server thumbnail to show
        expect(screen.getByTestId('row-image')).toHaveProp('source', expectedSource);
    });

    it('falls back to the server when the local thumbnail cannot be generated', async () => {
        // Given a scanning receipt whose local thumbnail is still being generated
        const transaction = buildTransaction({amount: 0, merchant: '', receipt: {...buildReceipt(`${RECEIPT_URL}.jpg`, 'receipt.jpg'), state: CONST.IOU.RECEIPT_STATE.SCANNING}});
        ReceiptStorage.retain(LOCAL_RECEIPT_URI);
        await act(async () => {
            await Onyx.set(TRANSACTION_KEY, {...transaction, receipt: {...transaction.receipt, localSource: LOCAL_RECEIPT_URI}});
        });
        jest.mocked(useLocalReceiptThumbnail).mockReturnValue({thumbnailUri: undefined, isGenerating: true});
        const {rerender} = render(
            <ReceiptCell
                transactionItem={transaction}
                isSelected={false}
            />,
        );
        expect(screen.getByTestId('row-image')).toHaveProp('source', '');

        // When generation finishes without an image
        jest.mocked(useLocalReceiptThumbnail).mockReturnValue({thumbnailUri: undefined, isGenerating: false});
        rerender(
            <ReceiptCell
                transactionItem={transaction}
                isSelected={false}
            />,
        );

        // Then the server thumbnail is used, so the row does not stay empty forever
        expect(screen.getByTestId('row-image')).toHaveProp('source', `${RECEIPT_URL}.jpg.320.jpg`);
    });

    it('falls back to the server when the local thumbnail cannot load, and tries again for a new local source', async () => {
        // Given a row showing the local thumbnail of a remote receipt
        const transaction = buildTransaction({receipt: buildScanningReceipt(`${RECEIPT_URL}.jpg`, 'receipt.jpg')});
        ReceiptStorage.retain(LOCAL_RECEIPT_URI);
        ReceiptStorage.retain(OTHER_LOCAL_RECEIPT_URI);
        await act(async () => {
            await Onyx.set(TRANSACTION_KEY, {...transaction, receipt: {...transaction.receipt, localSource: LOCAL_RECEIPT_URI}});
        });
        render(
            <ReceiptCell
                transactionItem={transaction}
                isSelected={false}
            />,
        );
        expect(screen.getByTestId('row-image')).toHaveProp('source', mockLocalThumbnailURI);

        // When the local thumbnail fails to load
        fireEvent(screen.getByTestId('row-image'), 'loadFailure');

        // Then the server thumbnail is used instead of a broken local image
        expect(screen.getByTestId('row-image')).toHaveProp('source', `${RECEIPT_URL}.jpg.320.jpg`);

        // When the transaction gets a different local source
        await act(async () => {
            await Onyx.merge(TRANSACTION_KEY, {receipt: {localSource: OTHER_LOCAL_RECEIPT_URI}});
        });

        // Then the row uses a local thumbnail again, because the earlier failure was for another file
        expect(screen.getByTestId('row-image')).toHaveProp('source', mockLocalThumbnailURI);
    });

    it('does not use a preserved photo over a receipt error or a PDF', async () => {
        // Given a live local photo from a previous receipt
        ReceiptStorage.retain(LOCAL_RECEIPT_URI);
        await act(async () => {
            await Onyx.set(TRANSACTION_KEY, buildTransaction({receipt: {...buildScanningReceipt(`${RECEIPT_URL}.jpg`, 'receipt.jpg'), localSource: LOCAL_RECEIPT_URI}}));
        });

        // When the row shows a failed replacement receipt
        const {rerender} = render(
            <ReceiptCell
                transactionItem={buildTransaction({
                    receipt: buildScanningReceipt(`${RECEIPT_URL}.jpg`, 'receipt.jpg'),
                    errors: {receiptUpload: {error: CONST.IOU.RECEIPT_ERROR, source: `${OTHER_RECEIPT_URL}.jpg`, filename: 'other.jpg'}},
                })}
                isSelected={false}
            />,
        );

        // Then the error source wins over the preserved photo
        expect(screen.getByTestId('row-image')).toHaveProp('source', `${OTHER_RECEIPT_URL}.jpg.320.jpg`);

        // When a PDF replaces the receipt
        rerender(
            <ReceiptCell
                transactionItem={buildTransaction({receipt: buildScanningReceipt(`${RECEIPT_URL}.pdf`, 'receipt.pdf')})}
                isSelected={false}
            />,
        );

        // Then PDF preview behavior is unchanged
        expect(screen.getByTestId('row-image')).toHaveProp('source', `${RECEIPT_URL}.jpg.320.jpg`);
    });

    it('shows the server thumbnail after the scan, because the device photo may be of a replaced receipt', async () => {
        // Given a device photo of a receipt that another device has since replaced
        const transaction = buildTransaction({receipt: {...buildReceipt(`${OTHER_RECEIPT_URL}.jpg`, 'other.jpg'), state: CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE}});
        ReceiptStorage.retain(LOCAL_RECEIPT_URI);
        await act(async () => {
            await Onyx.set(TRANSACTION_KEY, {...transaction, receipt: {...transaction.receipt, localSource: LOCAL_RECEIPT_URI}});
        });

        // When the row renders
        render(
            <ReceiptCell
                transactionItem={transaction}
                isSelected={false}
            />,
        );

        // Then it shows the new receipt and does not make a thumbnail of the old photo
        expect(screen.getByTestId('row-image')).toHaveProp('source', `${OTHER_RECEIPT_URL}.jpg.320.jpg`);
        expect(useLocalReceiptThumbnail).toHaveBeenLastCalledWith(undefined, false);
    });

    it('shows the small image until the large one has loaded', () => {
        // Given an open preview whose large image is still loading
        hoverReceipt({receipt: buildReceipt(`${RECEIPT_URL}.jpg`, 'w_receipt.jpg')});
        loadOrdinarySmallImage();
        expectPreviewImages([`${RECEIPT_URL}.jpg.320.jpg`, `${RECEIPT_URL}.jpg.1024.jpg`]);
        expect(screen.getByTestId('preview-spinner')).toBeOnTheScreen();

        // When the large image loads
        fireLargeImageEvent('load', {nativeEvent: {width: 768, height: 1024}});

        // Then only the large image is left
        expectPreviewImages([`${RECEIPT_URL}.jpg.1024.jpg`]);
        expect(screen.queryByTestId('preview-spinner')).not.toBeOnTheScreen();
    });

    it('loads the full photo when the 1024px thumbnail fails to load', () => {
        // Given an open preview of a receipt that has no 1024px thumbnail on the server
        hoverReceipt({receipt: buildReceipt(`${RECEIPT_URL}.jpg`, 'w_receipt.jpg')});
        loadOrdinarySmallImage();

        // When the thumbnail fails to load
        fireLargeImageEvent('error');

        // Then the preview loads the full photo over the small image, and the spinner stays until it has loaded
        expectPreviewImages([`${RECEIPT_URL}.jpg.320.jpg`, `${RECEIPT_URL}.jpg`]);
        expect(screen.getByTestId('preview-spinner')).toBeOnTheScreen();
    });

    it('shows only the full photo once it has loaded after the 1024px thumbnail failed', () => {
        // Given an open preview whose thumbnail has failed to load, so it is loading the full photo
        hoverReceipt({receipt: buildReceipt(`${RECEIPT_URL}.jpg`, 'w_receipt.jpg')});
        loadOrdinarySmallImage();
        fireLargeImageEvent('error');

        // When the full photo loads
        fireLargeImageEvent('load', {nativeEvent: {width: 768, height: 1024}});

        // Then only the full photo is left, so the small image can't show through a transparent receipt
        expectPreviewImages([`${RECEIPT_URL}.jpg`]);
        expect(screen.queryByTestId('preview-spinner')).not.toBeOnTheScreen();
    });

    it('keeps the small image when the full photo fails to load too', () => {
        // Given an open preview whose thumbnail has failed to load
        hoverReceipt({receipt: buildReceipt(`${RECEIPT_URL}.jpg`, 'w_receipt.jpg')});
        loadOrdinarySmallImage();
        fireLargeImageEvent('error');

        // When the full photo fails to load too
        fireLargeImageEvent('error');

        // Then the user still sees the receipt, without a spinner
        expectPreviewImages([`${RECEIPT_URL}.jpg.320.jpg`, `${RECEIPT_URL}.jpg`]);
        expect(screen.queryByTestId('preview-spinner')).not.toBeOnTheScreen();
    });

    it('removes the small image when the full photo loads after failing, e.g. back online', () => {
        // Given an open preview whose thumbnail and full photo have both failed to load
        hoverReceipt({receipt: buildReceipt(`${RECEIPT_URL}.jpg`, 'w_receipt.jpg')});
        loadOrdinarySmallImage();
        fireLargeImageEvent('error');
        fireLargeImageEvent('error');

        // When the full photo loads after all
        fireLargeImageEvent('load', {nativeEvent: {width: 768, height: 1024}});

        // Then only the full photo is left, and the preview doesn't go back to the missing thumbnail
        expectPreviewImages([`${RECEIPT_URL}.jpg`]);
        expect(screen.queryByTestId('preview-spinner')).not.toBeOnTheScreen();
    });

    it.each([
        ['a receipt that has not been uploaded yet', LOCAL_RECEIPT_URI, 'receipt.jpg', [mockLocalThumbnailURI, LOCAL_RECEIPT_URI]],
        ['a PDF receipt', `${RECEIPT_URL}.pdf`, 'w_receipt.pdf', [`${RECEIPT_URL}.jpg.320.jpg`, `${RECEIPT_URL}.jpg.1024.jpg`]],
    ])('keeps the small image without a spinner when the image of %s fails to load', (_, source, filename, expectedImages) => {
        // Given an open preview of a receipt that has no other image to try
        hoverReceipt({receipt: buildReceipt(source, filename)});

        // When its image fails to load
        fireLargeImageEvent('error');

        // Then the small image stays, and the spinner doesn't wait for an image that will never load
        expectPreviewImages(expectedImages);
        expect(screen.queryByTestId('preview-spinner')).not.toBeOnTheScreen();
    });

    it.each([
        ['a receipt that has not been uploaded yet', LOCAL_RECEIPT_URI, 'receipt.jpg', LOCAL_RECEIPT_URI],
        ['a PDF receipt', `${RECEIPT_URL}.pdf`, 'w_receipt.pdf', `${RECEIPT_URL}.jpg.1024.jpg`],
    ])('removes the small image when the image of %s loads after failing', (_, source, filename, expectedImage) => {
        // Given an open preview of a receipt with no other image to try, whose image has failed to load
        hoverReceipt({receipt: buildReceipt(source, filename)});
        fireLargeImageEvent('error');

        // When its image loads after all, e.g. back online
        fireLargeImageEvent('load', {nativeEvent: {width: 768, height: 1024}});

        // Then only that image is left
        expectPreviewImages([expectedImage]);
    });

    it('goes straight to the full photo when the receipt is hovered again after the thumbnail failed', () => {
        // Given a receipt whose thumbnail failed, so the preview showed the full photo
        hoverReceipt({receipt: buildReceipt(`${RECEIPT_URL}.jpg`, 'w_receipt.jpg')});
        loadOrdinarySmallImage();
        fireLargeImageEvent('error');
        fireLargeImageEvent('load', {nativeEvent: {width: 768, height: 1024}});

        // When the user moves the pointer away and points at the receipt again
        fireEvent(screen.getByTestId('row-image'), 'mouseLeave');
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.SHOW_HOVER_PREVIEW_DELAY);
        });
        expectPreviewImages([]);
        fireEvent(screen.getByTestId('row-image'), 'mouseEnter');
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.SHOW_HOVER_PREVIEW_DELAY);
        });

        // Then the preview loads the full photo again and doesn't ask for the missing thumbnail
        expectPreviewImages([`${RECEIPT_URL}.jpg`]);
    });

    it('still shows the server image of a PDF receipt', () => {
        // Given an expense with a PDF receipt
        // When the user points at the receipt
        hoverReceipt({receipt: buildReceipt(`${RECEIPT_URL}.pdf`, 'w_receipt.pdf')});

        // Then the preview loads the server's image of the PDF
        expectPreviewImages([`${RECEIPT_URL}.jpg.320.jpg`, `${RECEIPT_URL}.jpg.1024.jpg`]);
    });

    it('still draws an eReceipt', () => {
        // Given a card expense with an eReceipt and no photo
        // When the user points at the receipt
        hoverReceipt({hasEReceipt: true});

        // Then the eReceipt is drawn and no image is loaded
        expect(screen.getByTestId('ereceipt')).toBeOnTheScreen();
        expectPreviewImages([]);
    });

    it('still draws the receipt of a distance expense', () => {
        // Given a distance expense whose map image is on the server
        // When the user points at the receipt
        hoverReceipt({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE, receipt: buildReceipt(`${RECEIPT_URL}.png`, 'w_receipt.png')});

        // Then the distance receipt is drawn and no image is loaded in the preview
        expect(screen.getByTestId('distance-ereceipt')).toBeOnTheScreen();
        expectPreviewImages([]);
    });

    describe('with the browser cache', () => {
        const FULL_PHOTO_URL = `${RECEIPT_URL}.jpg`;
        const CACHED_PHOTO_URI = 'blob:https://new.expensify.com/cached-full-photo';

        let cachedURLs: Set<string>;
        let mockCacheMatch: jest.Mock;
        let mockFetch: jest.SpyInstance;

        beforeEach(() => {
            cachedURLs = new Set();
            mockCacheMatch = jest.fn((url: string) => Promise.resolve(cachedURLs.has(url) ? {blob: () => Promise.resolve(new Blob(['photo']))} : undefined));
            Object.defineProperty(window, 'caches', {value: {open: () => Promise.resolve({match: mockCacheMatch})}, writable: true, configurable: true});
            global.URL.createObjectURL = jest.fn(() => CACHED_PHOTO_URI);
            global.URL.revokeObjectURL = jest.fn();
            mockFetch = jest.spyOn(global, 'fetch');
            mockUseCachedAuthImage.mockImplementation(useCachedAuthImageWeb);
        });

        /** Lets the cache lookup finish. */
        async function finishCacheLookup() {
            await act(async () => {
                await jest.advanceTimersByTimeAsync(0);
            });
        }

        it('shows the cached full photo without the thumbnails', async () => {
            // Given a receipt whose full photo is in the browser cache, e.g. because the user opened it before
            cachedURLs.add(FULL_PHOTO_URL);

            // When the user points at the receipt
            hoverReceipt({receipt: buildReceipt(FULL_PHOTO_URL, 'w_receipt.jpg')});

            // Then the preview requests no thumbnail while it looks in the cache
            expectPreviewImages([]);
            expect(screen.getByTestId('preview-spinner')).toBeOnTheScreen();

            // And it shows only the cached photo, because both thumbnails would be a downgrade
            await finishCacheLookup();
            expect(mockCacheMatch).toHaveBeenCalledWith(FULL_PHOTO_URL);
            expectPreviewImages([CACHED_PHOTO_URI]);

            fireLargeImageEvent('load', {nativeEvent: {width: 2880, height: 2160}});
            expectPreviewImages([CACHED_PHOTO_URI]);
            expect(screen.queryByTestId('preview-spinner')).not.toBeOnTheScreen();
            expect(mockFetch).not.toHaveBeenCalled();
        });

        it('loads the thumbnails when the full photo is not cached', async () => {
            // Given a receipt that the user has never opened
            hoverReceipt({receipt: buildReceipt(FULL_PHOTO_URL, 'w_receipt.jpg')});

            // When the lookup finds nothing
            await finishCacheLookup();

            // Then the preview shows the small image and then loads the 1024px thumbnail, and the lookup itself downloads nothing
            expectPreviewImages([`${FULL_PHOTO_URL}.320.jpg`]);
            loadOrdinarySmallImage();
            expectPreviewImages([`${FULL_PHOTO_URL}.320.jpg`, `${FULL_PHOTO_URL}.1024.jpg`]);
            expect(mockFetch).not.toHaveBeenCalled();
        });

        it('switches to the full photo when the user opened the receipt between two hovers', async () => {
            // Given a receipt whose preview has shown the 1024px thumbnail
            hoverReceipt({receipt: buildReceipt(FULL_PHOTO_URL, 'w_receipt.jpg')});
            await finishCacheLookup();
            loadOrdinarySmallImage();
            fireLargeImageEvent('load', {nativeEvent: {width: 1024, height: 768}});
            fireEvent(screen.getByTestId('row-image'), 'mouseLeave');
            act(() => {
                jest.advanceTimersByTime(CONST.TIMING.SHOW_HOVER_PREVIEW_DELAY);
            });

            // When the user opens the receipt, which caches its full photo, and points at the same row again
            cachedURLs.add(FULL_PHOTO_URL);
            fireEvent(screen.getByTestId('row-image'), 'mouseEnter');
            await finishCacheLookup();
            act(() => {
                jest.advanceTimersByTime(CONST.TIMING.SHOW_HOVER_PREVIEW_DELAY);
            });

            // Then the preview shows the cached photo instead of the thumbnail it showed before
            expectPreviewImages([CACHED_PHOTO_URI]);
            fireLargeImageEvent('loadStart');
            expectPreviewImages([CACHED_PHOTO_URI]);
        });

        it('drops the cached photo when the receipt changes while the preview is open', async () => {
            // Given an open preview that shows the cached photo of a receipt
            cachedURLs.add(FULL_PHOTO_URL);
            const {rerender} = hoverReceipt({receipt: buildReceipt(FULL_PHOTO_URL, 'w_receipt.jpg')});
            await finishCacheLookup();
            fireLargeImageEvent('load', {nativeEvent: {width: 2880, height: 2160}});

            // When the expense gets another receipt that isn't cached
            rerender(
                <ReceiptCell
                    transactionItem={buildTransaction({receipt: buildReceipt(`${OTHER_RECEIPT_URL}.jpg`, 'w_other.jpg')})}
                    isSelected={false}
                />,
            );

            // Then the old photo is gone at once, and the new receipt loads from its own thumbnails
            expectPreviewImages([]);
            expect(screen.getByTestId('preview-spinner')).toBeOnTheScreen();
            await finishCacheLookup();
            expectPreviewImages([`${OTHER_RECEIPT_URL}.jpg.320.jpg`]);
        });

        it('loads the thumbnails when the cached photo cannot be shown', async () => {
            // Given an open preview whose cached photo is damaged
            cachedURLs.add(FULL_PHOTO_URL);
            hoverReceipt({receipt: buildReceipt(FULL_PHOTO_URL, 'w_receipt.jpg')});
            await finishCacheLookup();

            // When it fails to load
            fireLargeImageEvent('error');

            // Then the preview loads the receipt the same way as without a cached photo
            expectPreviewImages([`${FULL_PHOTO_URL}.320.jpg`]);
            expect(screen.getByTestId('preview-spinner')).toBeOnTheScreen();
            loadOrdinarySmallImage();
            expectPreviewImages([`${FULL_PHOTO_URL}.320.jpg`, `${FULL_PHOTO_URL}.1024.jpg`]);
        });

        it.each([
            ['a receipt that has not been uploaded yet', LOCAL_RECEIPT_URI, 'receipt.jpg', [mockLocalThumbnailURI, LOCAL_RECEIPT_URI]],
            ['a PDF receipt', `${RECEIPT_URL}.pdf`, 'w_receipt.pdf', [`${RECEIPT_URL}.jpg.320.jpg`, `${RECEIPT_URL}.jpg.1024.jpg`]],
        ])('does not look in the cache for %s', (_, source, filename, expectedImages) => {
            // Given a receipt without a separate full photo on the server
            // When the user points at the receipt
            hoverReceipt({receipt: buildReceipt(source, filename)});

            // Then its images load right away
            expect(mockCacheMatch).not.toHaveBeenCalled();
            expectPreviewImages(expectedImages);
        });
    });
});
