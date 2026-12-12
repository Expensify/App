/** Regression coverage for retaining distance map previews during offline rate edits. */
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
jest.mock('@components/ReportActionItem/deferReceiptNavigation', () => jest.fn());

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

function renderImage(transaction: Transaction, shouldUseCachedMapWhenOffline = true, onLoadFailure?: () => void) {
    const receiptURIs = getThumbnailAndImageURIs(transaction);
    return render(
        <ReportActionItemImage
            {...receiptURIs}
            transaction={transaction}
            shouldUseThumbnailImage
            shouldUseCachedMapWhenOffline={shouldUseCachedMapWhenOffline}
            onLoadFailure={onLoadFailure}
        />,
    );
}

describe('ReportActionItemImage', () => {
    beforeEach(() => {
        mockNetwork.isOffline = true;
    });

    it.each(['jpg', 'pdf'])('retains the resolved map thumbnail offline for a rate edit on a %s receipt', (extension) => {
        // Given a receipt with a queued rate edit, whose map geometry has not changed
        const transaction = buildTransaction({
            receipt: {source: `https://www.expensify.com/receipts/w_map.${extension}`, filename: `w_map.${extension}`, state: CONST.IOU.RECEIPT_STATE.OPEN},
        });

        // When the preview resolves its image through the same URI builder as chat
        renderImage(transaction);

        // Then the image loader receives the stored map thumbnail and its low-resolution preview, not the live route
        expect(screen.getByTestId('receipt-image')).toHaveProp('source', {uri: `${STORED_MAP_URL}.1024.jpg`});
        expect(screen.getByTestId('receipt-image')).toHaveProp('defaultSource', {uri: `${STORED_MAP_URL}.320.jpg`});
        expect(screen.queryByText('confirmed-route')).not.toBeOnTheScreen();
    });

    it('uses the live route on reconnect, then the replacement receipt after synchronization', () => {
        // Given an offline preview retaining the stored image during a rate edit
        const transaction = buildTransaction();
        const view = renderImage(transaction);
        expect(screen.getByTestId('receipt-image')).toBeOnTheScreen();

        // When the network reconnects before regeneration finishes
        mockNetwork.isOffline = false;
        view.rerender(
            <ReportActionItemImage
                {...getThumbnailAndImageURIs(transaction)}
                transaction={transaction}
                shouldUseCachedMapWhenOffline
                shouldUseThumbnailImage
            />,
        );

        // Then the live route replaces the stored image during online regeneration
        expect(screen.getByText('confirmed-route')).toBeOnTheScreen();
        expect(screen.queryByTestId('receipt-image')).not.toBeOnTheScreen();

        // When synchronization supplies the regenerated receipt and clears the pending edit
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
        // Given a rate edit following a route or distance edit
        const transaction = buildTransaction({pendingFields: {...RATE_EDIT_PENDING_FIELDS, [field]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}});

        // When the offline preview renders
        renderImage(transaction);

        // Then it must not show the old map as the updated route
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

        // Then the existing route/error fallback takes precedence
        expect(screen.getByText('confirmed-route')).toBeOnTheScreen();
        expect(screen.queryByTestId('receipt-image')).not.toBeOnTheScreen();
    });

    it('leaves non-opted-in surfaces on the existing route fallback', () => {
        // Given an offline rate edit on a surface such as details or merge that has not opted in
        const transaction = buildTransaction();

        // When it renders without the preview exception
        const receiptURIs = getThumbnailAndImageURIs(transaction);
        render(
            <ReportActionItemImage
                {...receiptURIs}
                transaction={transaction}
            />,
        );

        // Then the pending route is still shown
        expect(screen.getByText('confirmed-route')).toBeOnTheScreen();
    });

    it('supports a receipt whose source is derived from its filename', () => {
        // Given a real receipt filename but no separately stored source
        const transaction = buildTransaction({receipt: {filename: 'w_map.jpg', state: CONST.IOU.RECEIPT_STATE.OPEN}});

        // When the offline preview renders using production URI resolution
        renderImage(transaction);

        // Then the derived image URL is eligible too
        expect(screen.getByTestId('receipt-image')).toHaveProp('source', {uri: getThumbnailAndImageURIs(transaction).thumbnail});
        expect(screen.queryByText('confirmed-route')).not.toBeOnTheScreen();
    });

    it('preserves image-load failure reporting when the offline image is unavailable', () => {
        // Given an eligible preview whose image may have been evicted from the cache
        const onLoadFailure = jest.fn();
        renderImage(buildTransaction(), true, onLoadFailure);

        // When the image loader reports an offline failure
        fireEvent(screen.getByTestId('receipt-image'), 'error');

        // Then existing failure handling still receives it; a stored URI is not treated as proof of a cache hit
        expect(onLoadFailure).toHaveBeenCalledTimes(1);
    });
});
