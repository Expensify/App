import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import getDistanceTransactionForPolicyChange from '@libs/getDistanceTransactionForPolicyChange';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Rule, Transaction} from '@src/types/onyx';
import type {Unit} from '@src/types/onyx/Policy';

import type {OnyxCollection} from 'react-native-onyx';

import createRandomPolicy, {createCategoryTaxRulesCollection} from '../utils/collections/policies';
import {getCurrencyDecimalsLocal, getCurrencySymbolLocal, translateLocal} from '../utils/TestHelper';

function createPolicy(id: string, rate: number, currency = 'USD', unit: Unit = CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES) {
    return {
        ...createRandomPolicy(1),
        id,
        type: CONST.POLICY.TYPE.TEAM,
        outputCurrency: currency,
        // Category tax rules only apply while Rules is on.
        areRulesEnabled: true,
        tax: {trackingEnabled: true},
        taxRates: {
            name: 'Tax',
            defaultExternalID: 'defaultTax',
            defaultValue: '10%',
            foreignTaxDefault: 'defaultTax',
            taxes: {
                rateTax: {name: 'Rate VAT', value: '20%', isDisabled: false},
                defaultTax: {name: 'Default VAT', value: '10%', isDisabled: false},
                categoryTax: {name: 'Category VAT', value: '5%'},
            },
        },
        customUnits: {
            distance: {
                customUnitID: 'distance',
                name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                enabled: true,
                attributes: {unit, taxEnabled: true},
                rates: {
                    [`${id}Rate`]: {
                        customUnitRateID: `${id}Rate`,
                        name: 'Distance rate',
                        enabled: true,
                        rate,
                        currency,
                        attributes: {taxRateExternalID: 'rateTax', taxClaimablePercentage: 1},
                    },
                },
            },
        },
    };
}

function createParams(rate = 80, currency = 'USD', unit: Unit = CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, rules: OnyxCollection<Rule> = undefined) {
    const sourcePolicy = createPolicy('source', 50);
    const transaction: Transaction = {
        transactionID: 'distance',
        reportID: 'report',
        created: '2026-03-15',
        amount: -500,
        currency: 'USD',
        merchant: '10.00 mi @ $0.50 / mi',
        category: 'Mileage',
        taxCode: 'sourceTax',
        taxValue: '9%',
        taxAmount: -41,
        iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
        comment: {
            type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            customUnit: {
                name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                customUnitRateID: 'sourceRate',
                quantity: 10,
                distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
            },
        },
    };
    return {
        transaction,
        translate: translateLocal,
        policy: createPolicy('destination', rate, currency, unit),
        sourcePolicy,
        policies: {[`${ONYXKEYS.COLLECTION.POLICY}${sourcePolicy.id}`]: sourcePolicy},
        rules,
        getCurrencyDecimals: getCurrencyDecimalsLocal,
        getCurrencySymbol: getCurrencySymbolLocal,
        isExpenseReport: true,
    };
}

describe('getDistanceTransactionForPolicyChange', () => {
    it('uses the supplied translator when rebuilding the distance merchant', () => {
        // Given a repriced expense and a caller-owned translator
        const translate = jest.fn(() => 'Translated distance merchant');
        const getMerchantSpy = jest.spyOn(DistanceRequestUtils, 'getDistanceMerchant').mockImplementation((...args) => args[5]('iou.expense'));

        // When the policy change rebuilds its merchant
        const result = getDistanceTransactionForPolicyChange({...createParams(), translate});

        // Then the exact caller translator controls the optimistic merchant
        expect(getMerchantSpy.mock.calls[0]?.[5]).toBe(translate);
        expect(result.updatedTransaction.modifiedMerchant).toBe('Translated distance merchant');
        getMerchantSpy.mockRestore();
    });

    it.each(['matching', 'fallback', 'samePrice', 'currency'])('selects and prices a %s rate without mutating the source', (scenario) => {
        // Given an expense whose destination has an equivalent or fallback rate
        const params = createParams(scenario === 'matching' ? 50 : 80, scenario === 'currency' ? 'EUR' : 'USD');
        if (scenario === 'matching') {
            params.transaction.modifiedAmount = -900;
            params.transaction.modifiedMerchant = 'Edited merchant';
        }
        if (scenario === 'samePrice' && params.transaction.comment?.customUnit) {
            params.transaction.comment.customUnit.customUnitRateID = 'deletedRate';
            params.transaction.amount = -800;
            params.transaction.merchant = '10.00 mi @ $0.80 / mi';
        }
        const original = JSON.stringify(params.transaction);

        // When selecting the destination rate directly, without an Onyx update or request
        const result = getDistanceTransactionForPolicyChange(params);

        // Then matching edits survive, while eligible fallback prices update
        expect(JSON.stringify(params.transaction)).toBe(original);
        expect(result.updatedTransaction.comment?.customUnit?.customUnitRateID).toBe('destinationRate');
        expect(result.isFallback).toBe(scenario !== 'matching');
        if (scenario === 'matching') {
            expect(result.updatedTransaction).toMatchObject({amount: -500, modifiedAmount: -900, modifiedMerchant: 'Edited merchant', taxCode: 'sourceTax', taxAmount: -41});
        } else {
            expect(result.updatedTransaction).toMatchObject({amount: -800, modifiedAmount: -800, modifiedCurrency: scenario === 'currency' ? 'EUR' : 'USD'});
            expect(result.updatedTransaction.modifiedMerchant).toBe(scenario === 'currency' ? '10.00 mi @ €0.80 / mi' : '10.00 mi @ $0.80 / mi');
        }
        expect(!!result.repricedTransaction).toBe(scenario === 'fallback' || scenario === 'currency');
    });

    it.each(['sameRateID', 'ordinary', 'noRates', 'loadingWaypoints'])('leaves an ineligible %s transaction untouched', (scenario) => {
        // Given a no-op rate selection, a non-distance expense, or a fallback price that needs waypoints still loading
        const params = createParams();
        if (scenario === 'sameRateID' && params.transaction.comment?.customUnit) {
            params.transaction.comment.customUnit.customUnitRateID = 'destinationRate';
        } else if (scenario === 'ordinary') {
            params.transaction.iouRequestType = undefined;
            params.transaction.comment = {comment: 'Lunch'};
        } else if (scenario === 'noRates') {
            params.policy.customUnits.distance.rates = {};
        } else if (scenario === 'loadingWaypoints') {
            params.transaction.pendingFields = {waypoints: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE};
        }

        // When checking whether the expense needs repricing
        const result = getDistanceTransactionForPolicyChange(params);

        // Then no rate change, price change or replacement transaction is created, so the rate is picked once the price is known
        expect(result.updatedTransaction).toBe(params.transaction);
        expect(result.isFallback).toBe(false);
        expect(result.repricedTransaction).toBeUndefined();
    });

    it.each(['sourceRate', 'deletedRate', 'knownUnit', 'odometer'])('handles unit conversion for %s', (scenario) => {
        // Given a kilometer destination and either a legacy missing unit or a known source unit
        const params = createParams(80, 'EUR', CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS);
        if ((scenario === 'sourceRate' || scenario === 'deletedRate') && params.transaction.comment?.customUnit) {
            delete params.transaction.comment.customUnit.distanceUnit;
            params.transaction.comment.customUnit.customUnitRateID = scenario;
        }
        if (scenario === 'odometer') {
            params.transaction.iouRequestType = CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER;
        }

        // When moving the expense to the kilometer rate
        const result = getDistanceTransactionForPolicyChange(params);

        // Then only a known non-odometer source unit changes the quantity
        expect(result.updatedTransaction.comment?.customUnit).toMatchObject({quantity: scenario === 'knownUnit' ? 16.09 : 10, distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS});
        expect(result.updatedTransaction.modifiedAmount).toBe(scenario === 'knownUnit' ? -1287 : -800);
    });

    it.each([
        {scenario: 'rate', code: 'rateTax', value: '20%', amount: -133},
        {scenario: 'partialClaim', code: 'rateTax', value: '20%', amount: -67},
        {scenario: 'default', code: 'defaultTax', value: '10%', amount: -73},
        {scenario: 'category', code: 'categoryTax', value: '5%', amount: -38},
        {scenario: 'noTax', code: '', value: undefined, amount: 0},
        {scenario: 'absentSourceTax', code: 'rateTax', value: '20%', amount: -133},
        {scenario: 'kilometersCurrency', code: 'rateTax', value: '20%', amount: -215},
        {scenario: 'zeroDecimals', code: 'rateTax', value: '20%', amount: -200},
    ])('calculates destination taxes for $scenario', ({scenario, code, value, amount}) => {
        // Given destination tax defaults, rate tax and category rules that can disagree
        let currency = 'USD';
        if (scenario === 'zeroDecimals') {
            currency = 'JPY';
        } else if (scenario === 'kilometersCurrency') {
            currency = 'EUR';
        }
        const params = createParams(
            80,
            currency,
            scenario === 'kilometersCurrency' || scenario === 'zeroDecimals' ? CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS : CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
            scenario === 'rate' || scenario === 'category' ? createCategoryTaxRulesCollection('destination', 'Mileage', 'categoryTax') : undefined,
        );
        if (scenario === 'partialClaim') {
            params.policy.customUnits.distance.rates.destinationRate.attributes.taxClaimablePercentage = 0.5;
        }
        if (scenario === 'default' || scenario === 'category' || scenario === 'noTax') {
            params.policy.taxRates.taxes.rateTax.isDisabled = true;
        }
        if (scenario === 'noTax') {
            params.policy.taxRates.taxes.defaultTax.isDisabled = true;
        }
        if (scenario === 'absentSourceTax') {
            delete params.transaction.taxCode;
            delete params.transaction.taxValue;
            delete params.transaction.taxAmount;
        }
        const original = JSON.stringify(params.transaction);

        // When applying the selected fallback rate
        const result = getDistanceTransactionForPolicyChange(params);

        // Then destination rules, claimable fractions, units and currency precision determine tax
        expect(result.updatedTransaction.taxCode).toBe(code);
        expect(result.updatedTransaction.taxValue).toBe(value);
        expect(result.updatedTransaction.taxAmount).toBeCloseTo(amount);
        expect(JSON.stringify(params.transaction)).toBe(original);
    });

    it.each(['matching', 'loadingWaypoints', 'policyDisabled', 'distanceDisabled'])('preserves tax fields for %s', (scenario) => {
        // Given taxes outside the eligible fallback calculation
        const params = createParams(scenario === 'matching' ? 50 : 80);
        if (scenario === 'loadingWaypoints') {
            params.transaction.pendingFields = {waypoints: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE};
        }
        if (scenario === 'policyDisabled') {
            params.policy.tax.trackingEnabled = false;
        }
        if (scenario === 'distanceDisabled') {
            params.policy.customUnits.distance.attributes.taxEnabled = false;
        }

        // When selecting the destination rate
        const result = getDistanceTransactionForPolicyChange(params);

        // Then tax data is not recalculated or cleared
        expect(result.updatedTransaction).toMatchObject({taxCode: 'sourceTax', taxValue: '9%', taxAmount: -41});
    });

    it('keeps the price when the fallback rate has the same value as the current rate outside its date range', () => {
        // Given a destination whose only rate equals the source rate but ended before the expense date
        const params = createParams(50);
        Object.assign(params.policy.customUnits.distance.rates.destinationRate, {endDate: '2026-03-14'});

        // When selecting the destination rate
        const result = getDistanceTransactionForPolicyChange(params);

        // Then the expense moves to that rate without a new price
        expect(result.updatedTransaction.comment?.customUnit?.customUnitRateID).toBe('destinationRate');
        expect(result.isFallback).toBe(false);
        expect(result.repricedTransaction).toBeUndefined();
        expect(result.updatedTransaction).toMatchObject({amount: -500, merchant: '10.00 mi @ $0.50 / mi'});
        expect(result.updatedTransaction.modifiedAmount).toBeUndefined();
    });

    it('leaves the expense on its rate when the new price rounds to zero', () => {
        // Given a destination rate so small that the 10 mi trip costs less than a cent
        const params = createParams(0.04);

        // When selecting the destination rate
        const result = getDistanceTransactionForPolicyChange(params);

        // Then nothing changes, because a reprice to zero is skipped
        expect(result.updatedTransaction).toBe(params.transaction);
        expect(result.isFallback).toBe(false);
        expect(result.repricedTransaction).toBeUndefined();
    });

    it('leaves a P2P expense saved without a unit for the server to reprice', () => {
        // Given an older P2P expense that predates saving the distance unit
        const params = createParams();
        params.transaction.comment = {
            ...params.transaction.comment,
            customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE, customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID, defaultP2PRate: 50, quantity: 10},
        };

        // When selecting the destination rate
        const result = getDistanceTransactionForPolicyChange(params);

        // Then nothing changes, because the unit of its distance isn't known
        expect(result.updatedTransaction).toBe(params.transaction);
        expect(result.repricedTransaction).toBeUndefined();
    });

    it('keeps a credit a credit when repricing it on an expense report', () => {
        // Given a distance credit, which an expense report stores as a positive amount
        const params = createParams();
        params.transaction.amount = 500;

        // When applying the fallback rate
        const result = getDistanceTransactionForPolicyChange(params);

        // Then the new price and tax stay credits
        expect(result.updatedTransaction).toMatchObject({amount: 800, modifiedAmount: 800, taxAmount: 133});
    });

    it('uses positive stored amounts and taxes outside an expense report', () => {
        // Given a personal money request rather than an expense-report transaction
        const params = createParams();
        params.isExpenseReport = false;
        params.transaction.amount = 500;

        // When applying the fallback rate
        const result = getDistanceTransactionForPolicyChange(params);

        // Then the caller's storage sign is respected
        expect(result.updatedTransaction).toMatchObject({amount: 800, modifiedAmount: 800, taxAmount: 133});
    });

    describe('commuter exclusion', () => {
        function createExcludedParams(destinationCommuterExclusions?: ReturnType<typeof createPolicy>['commuterExclusions'], unit: Unit = CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES) {
            // A matching 50-cent rate keeps the price unless the exclusion changes the reimbursed distance
            const params = createParams(50, 'USD', unit);
            params.policy.commuterExclusions = destinationCommuterExclusions;
            params.transaction.iouRequestType = CONST.IOU.REQUEST_TYPE.DISTANCE_MAP;
            params.transaction.amount = -400;
            params.transaction.merchant = '8.00 mi @ $0.50 / mi';
            params.transaction.comment = {
                ...params.transaction.comment,
                customUnit: {
                    ...params.transaction.comment?.customUnit,
                    commuterExclusion: 2,
                    reimbursableDistance: 8,
                    commuterExclusionMethod: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                },
            };
            return params;
        }

        it('clears the exclusion and pays the full distance when the destination excludes nothing', () => {
            // Given a 10 mi expense with a 2 mi exclusion, moving to a policy with an equivalent rate and no exclusion
            const params = createExcludedParams();

            // When selecting the destination rate
            const result = getDistanceTransactionForPolicyChange(params);

            // Then the exclusion is removed, nulled for Onyx, and the full 10 mi is paid, as the server does
            expect(result.isFallback).toBe(false);
            expect(result.isRepriced).toBe(true);
            expect(result.commuterExclusionUpdate).toEqual({commuterExclusion: null, reimbursableDistance: null, commuterExclusionMethod: null});
            expect(result.updatedTransaction.comment?.customUnit?.commuterExclusion).toBeUndefined();
            expect(result.updatedTransaction.comment?.customUnit?.reimbursableDistance).toBeUndefined();
            expect(result.updatedTransaction).toMatchObject({amount: -500, modifiedAmount: -500, modifiedMerchant: '10.00 mi @ $0.50 / mi'});
            expect(result.repricedTransaction).toBe(result.updatedTransaction);
        });

        it("applies the destination's fixed exclusion", () => {
            // Given a 10 mi expense with a 2 mi exclusion, moving to a policy that excludes 3 mi of every trip
            const params = createExcludedParams({
                method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                fixedDistance: 3,
                fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
            });

            // When selecting the destination rate
            const result = getDistanceTransactionForPolicyChange(params);

            // Then the remaining 7 mi is priced
            expect(result.isRepriced).toBe(true);
            expect(result.updatedTransaction.comment?.customUnit).toMatchObject({commuterExclusion: 3, reimbursableDistance: 7});
            expect(result.updatedTransaction).toMatchObject({amount: -350, modifiedAmount: -350});
        });

        it('shows the zero distance when the destination excludes the whole trip', () => {
            // Given a 10 mi expense with a 2 mi exclusion, moving to a policy that excludes 15 mi of every trip
            const params = createExcludedParams({
                method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                fixedDistance: 15,
                fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
            });

            // When selecting the destination rate
            const result = getDistanceTransactionForPolicyChange(params);

            // Then the merchant shows the zero distance the expense is priced at, rather than falling back to the old 8 mi
            expect(result.updatedTransaction.modifiedMerchant).toBe('0.00 mi @ $0.50 / mi');
        });

        it('keeps the price when the destination excludes the same distance', () => {
            // Given a 10 mi expense with a 2 mi exclusion, moving to a policy that also excludes 2 mi
            const params = createExcludedParams({
                method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                fixedDistance: 2,
                fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
            });

            // When selecting the destination rate
            const result = getDistanceTransactionForPolicyChange(params);

            // Then the exclusion and price stay, as the server keeps the amount when the reimbursed distance is unchanged
            expect(result.isRepriced).toBe(false);
            expect(result.updatedTransaction.comment?.customUnit).toMatchObject({customUnitRateID: 'destinationRate', commuterExclusion: 2, reimbursableDistance: 8});
            expect(result.updatedTransaction.modifiedAmount).toBeUndefined();
        });

        it('keeps the saved exclusion for a home and office destination', () => {
            // Given a commuter-excluded expense moving to a policy that excludes commutes by home and office
            const params = createExcludedParams({method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE});

            // When selecting the destination rate
            const result = getDistanceTransactionForPolicyChange(params);

            // Then the saved exclusion stays until the server, which alone can match the trip to the home and office, responds
            expect(result.commuterExclusionUpdate).toEqual({});
            expect(result.isRepriced).toBe(false);
            expect(result.updatedTransaction.comment?.customUnit).toMatchObject({commuterExclusion: 2, reimbursableDistance: 8});
        });

        it('converts the saved exclusion to the unit of a home and office destination that measures kilometers', () => {
            // Given a 10 mi expense with a 2 mi exclusion, moving to a kilometer policy that excludes commutes by home and office
            const params = createExcludedParams({method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE}, CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS);

            // When selecting the destination rate
            const result = getDistanceTransactionForPolicyChange(params);

            // Then the saved exclusion moves to kilometers with the trip, and the same 8 mi is priced in kilometers
            expect(result.updatedTransaction.comment?.customUnit).toMatchObject({
                distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
                quantity: 16.09,
                commuterExclusion: 3.22,
                reimbursableDistance: 12.87,
            });
            expect(result.updatedTransaction.modifiedAmount).toBe(
                -DistanceRequestUtils.getDistanceRequestAmount(
                    DistanceRequestUtils.convertToDistanceInMeters(12.87, CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS),
                    CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
                    50,
                ),
            );
        });

        it('updates the exclusion of an expense already on a rate the destination has', () => {
            // Given a commuter-excluded expense whose rate the destination already has, moving to a policy without an exclusion
            const params = createExcludedParams();
            if (params.transaction.comment?.customUnit) {
                params.transaction.comment.customUnit.customUnitRateID = 'destinationRate';
            }

            // When selecting the destination rate
            const result = getDistanceTransactionForPolicyChange(params);

            // Then the exclusion still follows the destination and the full distance is paid
            expect(result.updatedTransaction).not.toBe(params.transaction);
            expect(result.updatedTransaction.comment?.customUnit?.commuterExclusion).toBeUndefined();
            expect(result.updatedTransaction.modifiedAmount).toBe(-500);
        });
    });
});
