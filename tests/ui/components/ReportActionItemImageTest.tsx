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
        // The rate edit does not change the map geometry, so the stored preview remains valid.
        const transaction = buildTransaction({
            receipt: {source: `https://www.expensify.com/receipts/w_map.${extension}`, filename: `w_map.${extension}`, state: CONST.IOU.RECEIPT_STATE.OPEN},
        });

        renderImage(transaction);

        // Use the stored map thumbnail and low-resolution preview instead of the live route.
        expect(screen.getByTestId('receipt-image')).toHaveProp('source', {uri: `${STORED_MAP_URL}.1024.jpg`});
        expect(screen.getByTestId('receipt-image')).toHaveProp('defaultSource', {uri: `${STORED_MAP_URL}.320.jpg`});
        expect(screen.queryByText('confirmed-route')).not.toBeOnTheScreen();
    });

    it('uses the live route on reconnect, then the replacement receipt after synchronization', () => {
        const transaction = buildTransaction();
        const view = renderImage(transaction);

        expect(screen.getByTestId('receipt-image')).toBeOnTheScreen();

        // Once online, show the live route while the updated receipt is being generated.
        mockNetwork.isOffline = false;
        view.rerender(
            <ReportActionItemImage
                {...getThumbnailAndImageURIs(transaction)}
                transaction={transaction}
                shouldUseCachedMapWhenOffline
                shouldUseThumbnailImage
            />,
        );

        expect(screen.getByText('confirmed-route')).toBeOnTheScreen();
        expect(screen.queryByTestId('receipt-image')).not.toBeOnTheScreen();

        const updatedTransaction = buildTransaction({pendingFields: {}, receipt: {...transaction.receipt, source: 'https://www.expensify.com/receipts/w_updated.jpg'}});
        view.rerender(
            <ReportActionItemImage
                {...getThumbnailAndImageURIs(updatedTransaction)}
                transaction={updatedTransaction}
                shouldUseCachedMapWhenOffline
                shouldUseThumbnailImage
            />,
        );

        expect(screen.getByTestId('receipt-image')).toHaveProp('source', {uri: 'https://www.expensify.com/receipts/w_updated.jpg.1024.jpg'});
    });

    it.each(['waypoints', 'routes', 'selectedRouteKey', 'distance'] as const)('does not retain the map when %s also changes', (field) => {
        const transaction = buildTransaction({pendingFields: {...RATE_EDIT_PENDING_FIELDS, [field]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}});

        renderImage(transaction);

        // A route or distance change invalidates the stored map preview.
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
        const transaction = buildTransaction(overrides);

        renderImage(transaction);

        // Ineligible transactions must continue using the existing route or error fallback.
        expect(screen.getByText('confirmed-route')).toBeOnTheScreen();
        expect(screen.queryByTestId('receipt-image')).not.toBeOnTheScreen();
    });

    it('leaves non-opted-in surfaces on the existing route fallback', () => {
        const transaction = buildTransaction();
        const receiptURIs = getThumbnailAndImageURIs(transaction);

        render(
            <ReportActionItemImage
                {...receiptURIs}
                transaction={transaction}
            />,
        );

        // Surfaces that do not opt in must retain the existing behavior.
        expect(screen.getByText('confirmed-route')).toBeOnTheScreen();
    });

    it('supports a receipt whose source is derived from its filename', () => {
        const transaction = buildTransaction({receipt: {filename: 'w_map.jpg', state: CONST.IOU.RECEIPT_STATE.OPEN}});

        renderImage(transaction);

        expect(screen.getByTestId('receipt-image')).toHaveProp('source', {uri: getThumbnailAndImageURIs(transaction).thumbnail});
        expect(screen.queryByText('confirmed-route')).not.toBeOnTheScreen();
    });

    it('preserves image-load failure reporting when the offline image is unavailable', () => {
        const onLoadFailure = jest.fn();
        renderImage(buildTransaction(), true, onLoadFailure);

        fireEvent(screen.getByTestId('receipt-image'), 'error');

        // A stored URI does not guarantee that the image is available in the device cache.
        expect(onLoadFailure).toHaveBeenCalledTimes(1);
    });
});
