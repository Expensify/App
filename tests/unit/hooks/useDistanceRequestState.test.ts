import {renderHook} from '@testing-library/react-native';

import useDistanceRequestState from '@components/MoneyRequestConfirmationList/hooks/useDistanceRequestState';

import DistanceRequestUtils from '@libs/DistanceRequestUtils';

import CONST from '@src/CONST';
import type * as OnyxTypes from '@src/types/onyx';

import createMock from '../../utils/createMock';

jest.mock('@libs/DistanceRequestUtils', () => ({
    __esModule: true,
    default: {
        getDefaultMileageRate: () => undefined,
        getRate: () => ({rate: 0.5, unit: 'mi', currency: 'USD'}),
        getDistanceRequestAmount: (distance: number, _unit: string, rate: number): number => Math.round(distance * rate * 100),
        getCommuterExclusionDisplayData: (customUnit: {commuterExclusion?: number; reimbursableDistance?: number; distanceUnit?: string} | undefined, distanceUnit: string) => {
            if (!customUnit?.commuterExclusion) {
                return null;
            }
            return {
                commuterExclusion: customUnit.commuterExclusion,
                reimbursableDistance: customUnit.reimbursableDistance ?? 0,
                distanceUnit: customUnit.distanceUnit ?? distanceUnit,
            };
        },
        convertToDistanceInMeters: (distance: number): number => distance,
        isCommuterExclusionApplicableToRequestType: (iouRequestType: string | undefined): boolean => iouRequestType !== 'distance-manual' && iouRequestType !== 'distance-odometer',
        hasCommuterExclusionPreviewForPolicy: (transaction: {commuterExclusionPreview?: {policyID: string}} | undefined, policy: {id?: string} | undefined): boolean =>
            !!policy?.id && transaction?.commuterExclusionPreview?.policyID === policy.id,
    },
}));

jest.mock('@libs/TransactionUtils', () => ({
    getDistanceInMeters: (transaction: {comment?: {customUnit?: {routeDistanceMeters?: number}}} | undefined): number => transaction?.comment?.customUnit?.routeDistanceMeters ?? 0,
    hasRoute: (transaction: {comment?: {customUnit?: {routeDistanceMeters?: number}}} | undefined): boolean => !!transaction?.comment?.customUnit?.routeDistanceMeters,
}));

type Params = Parameters<typeof useDistanceRequestState>[0];

const baseParams: Params = {
    transaction: createMock<OnyxTypes.Transaction>({transactionID: 'txn1', comment: {customUnit: {routeDistanceMeters: 10}}}),
    policy: undefined,
    policyID: 'policy1',
    policyForMovingExpenses: undefined,
    isMovingTransactionFromTrackExpense: false,
    isDistanceRequest: true,
    isPolicyExpenseChat: false,
    iouAmount: 0,
    iouCurrencyCode: 'USD',
};

describe('useDistanceRequestState', () => {
    // A home and office exclusion is decided server-side, so the confirmation screen waits for the preview rather
    // than showing an amount the commute has not been taken off yet. The cases that can never receive a
    // preview must not wait forever.
    it.each([
        ['waits while the preview for this workspace has not arrived yet', {}, true, true],
        [
            'stops waiting once the preview for this workspace arrives',
            {commuterExclusionPreview: {policyID: 'policy1', hasExclusion: false, isWholeTripExcluded: false, commuteDistanceMeters: 0}},
            true,
            false,
        ],
        ['stops waiting when the route errored, so no preview can arrive', {errorFields: {route: {error: 'oops'}}}, true, false],
        ['does not wait for a personal expense, which no workspace exclusion governs', {}, false, false],
        ['does not wait for a manually entered distance, which describes no route to recognize a commute in', {iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL}, true, false],
        ['does not wait for an odometer distance either', {iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER}, true, false],
    ])('%s', (_caseName, transactionOverrides, isPolicyExpenseChat, expected) => {
        const {result} = renderHook(() =>
            useDistanceRequestState({
                ...baseParams,
                transaction: createMock<OnyxTypes.Transaction>({transactionID: 'txn1', comment: {customUnit: {routeDistanceMeters: 10}}, ...transactionOverrides}),
                policy: createMock<OnyxTypes.Policy>({id: 'policy1', commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE}}),
                isPolicyExpenseChat,
            }),
        );

        expect(result.current.isDistanceRequestWithPendingRoute).toBe(expected);
    });

    it('shouldCalculateDistanceAmount is true on initial mount when iouAmount is 0', () => {
        const {result} = renderHook(() => useDistanceRequestState(baseParams));
        expect(result.current.shouldCalculateDistanceAmount).toBe(true);
        expect(result.current.distance).toBe(10);
        expect(result.current.distanceRequestAmount).toBe(500); // 10 * 0.5 * 100
    });

    it('does not back-calculate a rate from a quantity that is not written yet', () => {
        const getRateSpy = jest.spyOn(DistanceRequestUtils, 'getRate').mockReturnValue({unit: 'mi', currency: 'USD'});
        const {result} = renderHook(() =>
            useDistanceRequestState({
                ...baseParams,
                isMovingTransactionFromTrackExpense: true,
                iouAmount: 210917,
                transaction: createMock<OnyxTypes.Transaction>({transactionID: 'txn1', comment: {customUnit: {quantity: 0, routeDistanceMeters: 10}}}),
            }),
        );

        expect(result.current.rate).toBeUndefined();
        expect(Number.isFinite(result.current.distanceRequestAmount)).toBe(true);
        getRateSpy.mockRestore();
    });

    it('recalculates only when the reimbursable distance changes', () => {
        const transaction = baseParams.transaction;
        if (!transaction) {
            throw new Error('Expected a transaction');
        }

        let reimbursableDistance = 8;
        const {result, rerender} = renderHook(() =>
            useDistanceRequestState({
                ...baseParams,
                transaction: {
                    ...transaction,
                    transactionID: 'txn1',
                    comment: {
                        ...transaction.comment,
                        customUnit: {
                            ...transaction.comment?.customUnit,
                            routeDistanceMeters: 10,
                            quantity: 10,
                            distanceUnit: 'mi',
                            commuterExclusion: 2,
                            reimbursableDistance,
                        },
                    },
                },
                iouAmount: 500,
            }),
        );

        expect(result.current.distance).toBe(10);
        expect(result.current.distanceRequestAmount).toBe(400);
        expect(result.current.shouldCalculateDistanceAmount).toBe(false);

        reimbursableDistance = 7;
        rerender(undefined);

        expect(result.current.distanceRequestAmount).toBe(350);
        expect(result.current.shouldCalculateDistanceAmount).toBe(true);

        rerender(undefined);
        expect(result.current.shouldCalculateDistanceAmount).toBe(false);
    });

    it('does not treat a $0 rate as a pending route', () => {
        // Given a distance expense whose rate resolves to $0
        const getRateSpy = jest.spyOn(DistanceRequestUtils, 'getRate').mockReturnValue({rate: 0, unit: 'mi', currency: 'USD'});

        // When the distance request state is computed
        const {result} = renderHook(() => useDistanceRequestState(baseParams));

        // Then the route isn't pending and the amount is $0, since $0 is a real rate rather than a missing one
        expect(result.current.rate).toBe(0);
        expect(result.current.isDistanceRequestWithPendingRoute).toBe(false);
        expect(result.current.distanceRequestAmount).toBe(0);
        getRateSpy.mockRestore();
    });

    it('treats a missing rate as a pending route', () => {
        // Given a distance expense whose rate hasn't been resolved
        const getRateSpy = jest.spyOn(DistanceRequestUtils, 'getRate').mockReturnValue({unit: 'mi', currency: 'USD'});

        // When the distance request state is computed
        const {result} = renderHook(() => useDistanceRequestState(baseParams));

        // Then the route is pending until a rate is known
        expect(result.current.isDistanceRequestWithPendingRoute).toBe(true);
        getRateSpy.mockRestore();
    });

    it('uses a $0 workspace rate instead of back-calculating one when moving a tracked expense', () => {
        // Given a $5, 10 mile tracked expense moved to a workspace whose rate is $0
        const getRateSpy = jest.spyOn(DistanceRequestUtils, 'getRate').mockReturnValue({rate: 0, unit: 'mi', currency: 'USD'});

        // When the distance request state is computed
        const {result} = renderHook(() =>
            useDistanceRequestState({
                ...baseParams,
                isMovingTransactionFromTrackExpense: true,
                iouAmount: 500,
                transaction: createMock<OnyxTypes.Transaction>({transactionID: 'txn1', comment: {customUnit: {quantity: 10, routeDistanceMeters: 10}}}),
            }),
        );

        // Then the $0 workspace rate is used, so the amount is $0, rather than a rate back-calculated from the tracked amount
        expect(result.current.rate).toBe(0);
        expect(result.current.distanceRequestAmount).toBe(0);
        getRateSpy.mockRestore();
    });

    it('isDistanceRequestWithPendingRoute is true when transaction has no route', () => {
        const {result} = renderHook(() =>
            useDistanceRequestState({
                ...baseParams,
                transaction: createMock<OnyxTypes.Transaction>({transactionID: 'txn1', comment: {customUnit: {}}}),
            }),
        );
        expect(result.current.hasRoute).toBe(false);
        expect(result.current.isDistanceRequestWithPendingRoute).toBe(true);
    });

    it('returns USD currency from the mileage rate', () => {
        const {result} = renderHook(() => useDistanceRequestState(baseParams));
        expect(result.current.currency).toBe('USD');
    });

    it('falls back to USD when mileage rate has no currency and not moving from track expense', () => {
        const {result} = renderHook(() => useDistanceRequestState({...baseParams, isDistanceRequest: false}));
        expect(result.current.currency).toBe('USD');
    });
});
