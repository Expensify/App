import {fireEvent, render, screen} from '@testing-library/react-native';

import type {ReceiptImageProps} from '@components/ReceiptImage';
import ReportActionItemImage from '@components/ReportActionItem/ReportActionItemImage';

import {getThumbnailAndImageURIs} from '@libs/ReceiptUtils';

import CONST from '@src/CONST';
import type {Transaction} from '@src/types/onyx';

import type {ComponentType, ReactNode} from 'react';
import type {ImageProps} from 'react-native';

import React from 'react';

const mockNetwork = {isOffline: false};

jest.mock('@hooks/useNetwork', () => jest.fn(() => mockNetwork));
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => ({})));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: jest.fn(() => ({}))}));
jest.mock('@components/ShowContextMenuContext', () => ({useShowContextMenuState: jest.fn(() => ({}))}));
jest.mock('@components/ReportActionItem/ReceiptPDFOverlay', () => () => null);
const mockDeferReceiptNavigation = jest.fn<void, [() => void]>();
jest.mock('@components/ReportActionItem/deferReceiptNavigation', () => ({__esModule: true, default: (callback: () => void) => mockDeferReceiptNavigation(callback)}));

jest.mock('@components/ConfirmedRoute', () => {
    const {Text: MockText} = jest.requireActual<{Text: ComponentType<{children: ReactNode}>}>('react-native');
    return () => <MockText>confirmed-route</MockText>;
});

jest.mock('@components/ReceiptImage', () => {
    const {Image: MockImage} = jest.requireActual<{Image: ComponentType<ImageProps>}>('react-native');
    return ({source, onLoadFailure, previewUri}: ReceiptImageProps) => (
        <MockImage
            testID="receipt-image"
            source={typeof source === 'string' ? {uri: source} : source}
            defaultSource={previewUri ? {uri: previewUri} : undefined}
            onError={onLoadFailure}
        />
    );
});

const STORED_MAP_URL = 'https://www.expensify.com/receipts/w_map.jpg';
const RATE_EDIT_PENDING_FIELDS = {customUnitRateID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, merchant: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE};

function buildTransaction(overrides: Partial<Transaction> = {}): Transaction {
    return {
        transactionID: '1',
        reportID: '2',
        amount: 1000,
        currency: CONST.CURRENCY.USD,
        created: '2026-11-04',
        merchant: '10 mi @ $1.00 / mi',
        iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
        comment: {customUnit: {quantity: 10}},
        receipt: {source: STORED_MAP_URL, filename: 'w_map.jpg', state: CONST.IOU.RECEIPT_STATE.OPEN},
        pendingFields: RATE_EDIT_PENDING_FIELDS,
        ...overrides,
    };
}

function renderImage(transaction: Transaction, shouldUseCachedMapWhenOffline = true, onLoadFailure?: () => void, enablePreviewModal = false) {
    const receiptURIs = getThumbnailAndImageURIs(transaction);
    return render(
        <ReportActionItemImage
            {...receiptURIs}
            transaction={transaction}
            shouldUseThumbnailImage
            shouldUseCachedMapWhenOffline={shouldUseCachedMapWhenOffline}
            onLoadFailure={onLoadFailure}
            enablePreviewModal={enablePreviewModal}
        />,
    );
}

describe('ReportActionItemImage', () => {
    beforeEach(() => {
        mockDeferReceiptNavigation.mockClear();
        mockNetwork.isOffline = true;
    });

    it.each(['jpg', 'pdf'])('retains the resolved map thumbnail offline for a rate edit on a %s receipt', (extension) => {
        // Given a receipt with a queued rate edit, which does not change the map geometry so the stored preview remains valid
        const transaction = buildTransaction({
            receipt: {source: `https://www.expensify.com/receipts/w_map.${extension}`, filename: `w_map.${extension}`, state: CONST.IOU.RECEIPT_STATE.OPEN},
        });

        // When the offline preview renders
        renderImage(transaction);

        // Then the stored map thumbnail and its low-resolution preview are used instead of the live route, which cannot draw offline
        expect(screen.getByTestId('receipt-image')).toHaveProp('source', {uri: `${STORED_MAP_URL}.1024.jpg`});
        expect(screen.getByTestId('receipt-image')).toHaveProp('defaultSource', {uri: `${STORED_MAP_URL}.320.jpg`});
        expect(screen.queryByText('confirmed-route')).not.toBeOnTheScreen();
    });

    it('uses the live route on reconnect, then the replacement receipt after synchronization', () => {
        // Given an offline preview that is retaining the stored image during a rate edit
        const transaction = buildTransaction();
        const view = renderImage(transaction);
        expect(screen.getByTestId('receipt-image')).toBeOnTheScreen();

        // When the network reconnects before the receipt has been regenerated
        mockNetwork.isOffline = false;
        view.rerender(
            <ReportActionItemImage
                {...getThumbnailAndImageURIs(transaction)}
                transaction={transaction}
                shouldUseCachedMapWhenOffline
                shouldUseThumbnailImage
            />,
        );

        // Then the live route replaces the stored image, whose URL is about to be invalidated
        expect(screen.getByText('confirmed-route')).toBeOnTheScreen();
        expect(screen.queryByTestId('receipt-image')).not.toBeOnTheScreen();

        // When synchronization delivers the regenerated receipt and clears the pending edit
        const updatedTransaction = buildTransaction({pendingFields: {}, receipt: {...transaction.receipt, source: 'https://www.expensify.com/receipts/w_updated.jpg'}});
        view.rerender(
            <ReportActionItemImage
                {...getThumbnailAndImageURIs(updatedTransaction)}
                transaction={updatedTransaction}
                shouldUseCachedMapWhenOffline
                shouldUseThumbnailImage
            />,
        );

        // Then the replacement thumbnail is loaded
        expect(screen.getByTestId('receipt-image')).toHaveProp('source', {uri: 'https://www.expensify.com/receipts/w_updated.jpg.1024.jpg'});
    });

    it.each(['waypoints', 'routes', 'selectedRouteKey', 'distance'] as const)('does not retain the map when %s also changes', (field) => {
        // Given a rate edit that is pending together with an edit that changes the route or distance
        const transaction = buildTransaction({pendingFields: {...RATE_EDIT_PENDING_FIELDS, [field]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}});

        // When the offline preview renders
        renderImage(transaction);

        // Then the stored map is stale, so it must not be shown as the updated route
        expect(screen.getByText('confirmed-route')).toBeOnTheScreen();
        expect(screen.queryByTestId('receipt-image')).not.toBeOnTheScreen();
    });

    it.each([
        ['merchant-only regeneration', {pendingFields: {merchant: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}],
        ['unknown distance', {comment: {customUnit: {quantity: null}}}],
        ['no receipt', {receipt: undefined}],
        ['a bundled receipt placeholder', {receipt: {source: 123, state: CONST.IOU.RECEIPT_STATE.OPEN}}],
        ['an odometer photo', {iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER}],
        ['transaction errors', {errors: {error: 'Failed'}}],
        ['route errors', {errorFields: {route: {error: 'Failed'}}}],
        ['waypoint errors', {errorFields: {waypoints: {error: 'Failed'}}}],
    ] satisfies Array<[string, Partial<Transaction>]>)('keeps the existing fallback for %s', (_, overrides) => {
        // Given a transaction that is not eligible for retaining a rate-only map preview
        const transaction = buildTransaction(overrides);

        // When the offline preview renders
        renderImage(transaction);

        // Then the existing route or error fallback still applies
        expect(screen.getByText('confirmed-route')).toBeOnTheScreen();
        expect(screen.queryByTestId('receipt-image')).not.toBeOnTheScreen();
    });

    it('leaves non-opted-in surfaces on the existing route fallback', () => {
        // Given an offline rate edit on a surface that has not opted in, such as merge
        const transaction = buildTransaction();
        const receiptURIs = getThumbnailAndImageURIs(transaction);

        // When it renders without shouldUseCachedMapWhenOffline
        render(
            <ReportActionItemImage
                {...receiptURIs}
                transaction={transaction}
            />,
        );

        // Then the existing behavior is unchanged
        expect(screen.getByText('confirmed-route')).toBeOnTheScreen();
    });

    it('supports a receipt whose source is derived from its filename', () => {
        // Given a real receipt filename but no separately stored source
        const transaction = buildTransaction({receipt: {filename: 'w_map.jpg', state: CONST.IOU.RECEIPT_STATE.OPEN}});

        // When the offline preview renders using production URI resolution
        renderImage(transaction);

        // Then the URL derived from the filename is eligible too
        expect(screen.getByTestId('receipt-image')).toHaveProp('source', {uri: getThumbnailAndImageURIs(transaction).thumbnail});
        expect(screen.queryByText('confirmed-route')).not.toBeOnTheScreen();
    });

    it('preserves image-load failure reporting when the offline image is unavailable', () => {
        // Given an eligible preview whose image may have been evicted from the device cache
        const onLoadFailure = jest.fn();
        renderImage(buildTransaction(), true, onLoadFailure);

        // When the image loader reports a failure
        fireEvent(screen.getByTestId('receipt-image'), 'error');

        // Then existing failure handling still receives it, since a stored URI does not guarantee a cache hit
        expect(onLoadFailure).toHaveBeenCalledTimes(1);
    });

    it('does not open the receipt screen while the retained map is regenerating', () => {
        // Given an offline rate edit on a surface with the receipt preview modal enabled, as in the details RHP
        const transaction = buildTransaction();

        // When the retained map is pressed
        renderImage(transaction, true, undefined, true);
        fireEvent.press(screen.getByTestId('receipt-image'));

        // Then navigation stays disabled, because the receipt screen replaces the map with a placeholder while regenerating
        expect(screen.getByTestId('receipt-image')).toBeOnTheScreen();
        expect(mockDeferReceiptNavigation).not.toHaveBeenCalled();
    });

    it('opens the receipt screen for a synced map when the preview modal is enabled', () => {
        // Given a map distance expense with nothing pending
        const transaction = buildTransaction({pendingFields: {}});

        // When the preview is pressed
        renderImage(transaction, true, undefined, true);
        fireEvent.press(screen.getByTestId('receipt-image'));

        // Then navigation works as before
        expect(mockDeferReceiptNavigation).toHaveBeenCalledTimes(1);
    });
});
