import type {LocaleContextProps} from '@components/LocaleContextProvider';

import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import getStoredDefaultP2PMileageRate from '@libs/getStoredDefaultP2PMileageRate';

import CONST from '@src/CONST';
import en from '@src/languages/en';
import type {Rate, Unit} from '@src/types/onyx/Policy';
import type Policy from '@src/types/onyx/Policy';
import type Transaction from '@src/types/onyx/Transaction';

import createRandomTransaction from '../utils/collections/transaction';
import {translateLocal} from '../utils/TestHelper';

// Auto-mocked so it returns undefined by default, which is the "default P2P rate not loaded yet" state the
// getRateForP2P tests below rely on. Individual tests override it when they need a loaded default.
jest.mock('@libs/getStoredDefaultP2PMileageRate');

const customUnitRateIDWithTaxClaimablePercentage = 'FG515011039A4';
const rateWithTaxClaimablePercentage = 100;
const totalDistance = 1000;
const taxClaimablePercentage = 0.5;
const distanceUnit: Unit = CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES;
const customUnitRateIDWithOutTaxClaimablePercentage = 'EB515052039A4';
const distanceCustomUnitBase = {
    attributes: {
        taxEnabled: true,
        unit: distanceUnit,
    },
    customUnitID: 'C9031B6F4725D',
    defaultCategory: '',
    enabled: true,
    name: 'Distance',
};
const FAKE_POLICY: Policy = {
    id: 'CEEEDB0EC660F71A',
    name: 'Test',
    role: 'admin',
    type: 'corporate',
    owner: 'work.sa1206+travel@gmail.com',
    outputCurrency: 'USD',
    customUnits: {
        C9031B6F4725D: {
            ...distanceCustomUnitBase,
            rates: {
                // eslint-disable-next-line @typescript-eslint/naming-convention
                '222AAF6B93BCB': {
                    attributes: {},
                    currency: 'USD',
                    customUnitRateID: '222AAF6B93BCB',
                    enabled: true,
                    name: 'Default Rate',
                    rate: 67,
                    subRates: [],
                },
                EE75E6DBC6FF8: {
                    attributes: {},
                    currency: 'USD',
                    customUnitRateID: 'EE75E6DBC6FF8',
                    enabled: true,
                    name: 'Default Rate 1',
                    rate: 100,
                    subRates: [],
                },
                B593F3FBBB0BD: {
                    currency: 'USD',
                    name: 'New Rate',
                    rate: 900,
                    customUnitRateID: 'B593F3FBBB0BD',
                    enabled: true,
                    attributes: {},
                    subRates: [],
                    pendingFields: {},
                },
                [customUnitRateIDWithOutTaxClaimablePercentage]: {
                    currency: 'USD',
                    customUnitRateID: `${customUnitRateIDWithOutTaxClaimablePercentage}`,
                    enabled: true,
                    name: 'Default Rate',
                    rate: 72.5,
                    subRates: [],
                    attributes: {
                        taxRateExternalID: 'id_TAX_RATE_1',
                    },
                    pendingFields: {},
                },
                [customUnitRateIDWithTaxClaimablePercentage]: {
                    currency: 'USD',
                    customUnitRateID: `${customUnitRateIDWithTaxClaimablePercentage}`,
                    enabled: true,
                    name: 'Default Rate',
                    rate: rateWithTaxClaimablePercentage,
                    subRates: [],
                    attributes: {
                        taxRateExternalID: 'id_TAX_RATE_1',
                        taxClaimablePercentage,
                    },
                    pendingFields: {},
                },
            },
        },
    },
};

const DATE_BOUND_POLICY: Policy = {
    ...FAKE_POLICY,
    customUnits: {
        C9031B6F4725D: {
            ...distanceCustomUnitBase,
            rates: {
                DEFAULT_RATE_ID: {
                    attributes: {},
                    currency: 'USD',
                    customUnitRateID: 'DEFAULT_RATE_ID',
                    enabled: true,
                    name: 'Default Rate',
                    rate: 67,
                    subRates: [],
                    index: 0,
                },
                RATE_2025_ID: {
                    attributes: {},
                    currency: 'USD',
                    customUnitRateID: 'RATE_2025_ID',
                    enabled: true,
                    name: '2025 Rate',
                    rate: 70,
                    subRates: [],
                    index: 1,
                    startDate: '2025-01-01',
                    endDate: '2025-12-31',
                },
                RATE_2026_ID: {
                    attributes: {},
                    currency: 'USD',
                    customUnitRateID: 'RATE_2026_ID',
                    enabled: true,
                    name: '2026 Rate',
                    rate: 75,
                    subRates: [],
                    index: 2,
                    startDate: '2026-01-01',
                    endDate: '2026-12-31',
                },
                RATE_2026_H1_ID: {
                    attributes: {},
                    currency: 'USD',
                    customUnitRateID: 'RATE_2026_H1_ID',
                    enabled: true,
                    name: '2026 H1 Rate',
                    rate: 80,
                    subRates: [],
                    index: 3,
                    startDate: '2026-01-01',
                    endDate: '2026-06-30',
                },
            },
        },
    },
};

describe('DistanceRequestUtils', () => {
    describe('getDistanceRequestAmount', () => {
        test.each([
            [350, 8605.146, 'mi', 65.5],
            [561, 8605.146, 'km', 65.1],
        ] as const)('Correctly calculates amount %s for %s%s at a rate of %s per unit', (expectedResult: number, distance: number, unit: Unit, rate: number) => {
            expect(DistanceRequestUtils.getDistanceRequestAmount(distance, unit, rate)).toBe(expectedResult);
        });
    });
    describe('getCustomUnitRateID', () => {
        it('returns Fake P2P custom unit rateID if reportID is undefined', () => {
            const reportID = undefined;
            const isPolicyExpenseChat = false;

            const result = DistanceRequestUtils.getCustomUnitRateID({
                reportID,
                isPolicyExpenseChat,
                policy: undefined,
                lastSelectedDistanceRates: undefined,
            });

            expect(result).toBe(CONST.CUSTOM_UNITS.FAKE_P2P_ID);
        });

        it('returns Fake P2P custom unit rateID if isPolicyExpenseChat is false', () => {
            const reportID = '1234';
            const isPolicyExpenseChat = false;

            const result = DistanceRequestUtils.getCustomUnitRateID({
                reportID,
                isPolicyExpenseChat,
                policy: undefined,
                lastSelectedDistanceRates: undefined,
            });

            expect(result).toBe(CONST.CUSTOM_UNITS.FAKE_P2P_ID);
        });

        it('returns Fake P2P custom unit rateID if policy is undefined', () => {
            const reportID = '1234';
            const isPolicyExpenseChat = true;

            const result = DistanceRequestUtils.getCustomUnitRateID({
                reportID,
                isPolicyExpenseChat,
                policy: undefined,
                lastSelectedDistanceRates: undefined,
            });

            expect(result).toBe(CONST.CUSTOM_UNITS.FAKE_P2P_ID);
        });

        it('returns policy default rateID custom unit rateID if lastSelectedDistanceRates is undefined', () => {
            const reportID = '1234';
            const isPolicyExpenseChat = true;

            const result = DistanceRequestUtils.getCustomUnitRateID({
                reportID,
                isPolicyExpenseChat,
                policy: FAKE_POLICY,
                lastSelectedDistanceRates: undefined,
            });

            expect(result).toBe('222AAF6B93BCB');
        });

        it('returns policy last selected rateID custom unit rateID if lastSelectedDistanceRates is defined', () => {
            const reportID = '1234';
            const isPolicyExpenseChat = true;

            const lastSelectedDistanceRates = {
                [FAKE_POLICY.id]: 'B593F3FBBB0BD',
            };

            const result = DistanceRequestUtils.getCustomUnitRateID({
                reportID,
                isPolicyExpenseChat,
                policy: FAKE_POLICY,
                lastSelectedDistanceRates,
            });

            expect(result).toBe('B593F3FBBB0BD');
        });

        it('returns policy default rateID custom unit for isTrackDistanceExpense', () => {
            const reportID = '1234';

            const result = DistanceRequestUtils.getCustomUnitRateID({
                reportID,
                isPolicyExpenseChat: false,
                policy: FAKE_POLICY,
                lastSelectedDistanceRates: undefined,
                isTrackDistanceExpense: true,
            });

            expect(result).toBe('222AAF6B93BCB');
        });

        it('returns last selected rate when no expense date is provided', () => {
            const result = DistanceRequestUtils.getCustomUnitRateID({
                reportID: '1234',
                isPolicyExpenseChat: true,
                policy: DATE_BOUND_POLICY,
                lastSelectedDistanceRates: {[DATE_BOUND_POLICY.id]: 'RATE_2025_ID'},
            });

            expect(result).toBe('RATE_2025_ID');
        });

        it('returns last selected rate when it is eligible for the expense date', () => {
            const result = DistanceRequestUtils.getCustomUnitRateID({
                reportID: '1234',
                isPolicyExpenseChat: true,
                policy: DATE_BOUND_POLICY,
                lastSelectedDistanceRates: {[DATE_BOUND_POLICY.id]: 'RATE_2026_ID'},
                expenseDate: '2026-03-15',
            });

            expect(result).toBe('RATE_2026_ID');
        });

        it('returns the best eligible rate when the last selected rate is not eligible for the expense date', () => {
            const result = DistanceRequestUtils.getCustomUnitRateID({
                reportID: '1234',
                isPolicyExpenseChat: true,
                policy: DATE_BOUND_POLICY,
                lastSelectedDistanceRates: {[DATE_BOUND_POLICY.id]: 'RATE_2025_ID'},
                expenseDate: '2026-03-15',
            });

            expect(result).toBe('RATE_2026_H1_ID');
        });

        it('returns the best eligible rate when no last selected rate is provided', () => {
            const result = DistanceRequestUtils.getCustomUnitRateID({
                reportID: '1234',
                isPolicyExpenseChat: true,
                policy: DATE_BOUND_POLICY,
                lastSelectedDistanceRates: undefined,
                expenseDate: '2025-06-01',
            });

            expect(result).toBe('RATE_2025_ID');
        });

        it('returns the unbounded default rate when no date-bound rates are eligible for the expense date', () => {
            const result = DistanceRequestUtils.getCustomUnitRateID({
                reportID: '1234',
                isPolicyExpenseChat: true,
                policy: DATE_BOUND_POLICY,
                lastSelectedDistanceRates: undefined,
                expenseDate: '2024-06-01',
            });

            expect(result).toBe('DEFAULT_RATE_ID');
        });

        it('returns the policy default rate when no expense date is provided and no last selected rate exists', () => {
            const result = DistanceRequestUtils.getCustomUnitRateID({
                reportID: '1234',
                isPolicyExpenseChat: true,
                policy: DATE_BOUND_POLICY,
                lastSelectedDistanceRates: undefined,
            });

            expect(result).toBe('DEFAULT_RATE_ID');
        });

        it('returns the policy default rate as a fallback when no rates are eligible for the expense date', () => {
            const boundedOnlyPolicy: Policy = {
                ...DATE_BOUND_POLICY,
                customUnits: {
                    C9031B6F4725D: {
                        ...distanceCustomUnitBase,
                        rates: {
                            DEFAULT_RATE_ID: {
                                attributes: {},
                                currency: 'USD',
                                customUnitRateID: 'DEFAULT_RATE_ID',
                                enabled: true,
                                name: 'Default Rate',
                                rate: 67,
                                subRates: [],
                                index: 0,
                                startDate: '2025-01-01',
                                endDate: '2025-12-31',
                            },
                            RATE_2026_ID: {
                                attributes: {},
                                currency: 'USD',
                                customUnitRateID: 'RATE_2026_ID',
                                enabled: true,
                                name: '2026 Rate',
                                rate: 75,
                                subRates: [],
                                index: 1,
                                startDate: '2026-01-01',
                                endDate: '2026-12-31',
                            },
                        },
                    },
                },
            };

            const result = DistanceRequestUtils.getCustomUnitRateID({
                reportID: '1234',
                isPolicyExpenseChat: true,
                policy: boundedOnlyPolicy,
                lastSelectedDistanceRates: undefined,
                expenseDate: '2024-06-01',
            });

            expect(result).toBe('DEFAULT_RATE_ID');
        });
    });

    describe('getDistanceForDisplay', () => {
        it('returns empty string when distance is 0 and isManualDistanceRequest is false', () => {
            const result = DistanceRequestUtils.getDistanceForDisplay(true, 0, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, translateLocal, false, false);
            expect(result).toBe('');
        });

        it('formats zero distance when isManualDistanceRequest is true', () => {
            const result = DistanceRequestUtils.getDistanceForDisplay(true, 0, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, translateLocal, false, true);
            expect(result).toBe(`0.00 ${translateLocal('common.miles')}`);
        });

        it('formats zero reimbursable commuter distance', () => {
            const commuterExclusionData = {
                commuterExclusion: 1,
                reimbursableDistance: 0,
                distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
            };

            const result = DistanceRequestUtils.getDistanceForDisplay(
                true,
                DistanceRequestUtils.convertToDistanceInMeters(1, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES),
                CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                translateLocal,
                false,
                false,
                commuterExclusionData,
            );

            expect(result).toBe(`0.00 ${translateLocal('common.miles')}`);
        });
    });

    describe('getDistanceDisplayDetailsWithCommuter', () => {
        it.each([
            [1, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, 'Removed 1.00 commuter mile'],
            [2, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, 'Removed 2.00 commuter miles'],
            [1, CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS, 'Removed 1.00 commuter kilometer'],
            [2, CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS, 'Removed 2.00 commuter kilometers'],
        ])('localizes a commuter exclusion of %s %s', (commuterExclusion, unit, expected) => {
            const translation = en.distance.commuterExclusion.removedCommuterDistance[unit]({distance: commuterExclusion.toFixed(2)});

            expect(commuterExclusion === 1 ? translation.one : translation.other).toBe(expected);
        });

        it('passes commuter distance semantics to localization', () => {
            const translateMock = jest.fn();
            const translate: LocaleContextProps['translate'] = (path, ...parameters) => {
                translateMock(path, ...parameters);
                return translateLocal(path, ...parameters);
            };

            DistanceRequestUtils.getDistanceDisplayDetailsWithCommuter(
                {
                    commuterExclusion: 1,
                    reimbursableDistance: 3,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                },
                CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                translate,
            );

            expect(translateMock).toHaveBeenCalledWith('distance.commuterExclusion.removedCommuterDistance.mi', {
                distance: '1.00',
                count: 1,
            });
        });
    });

    describe('getCommuterExclusionDisplayData', () => {
        it('returns stored commuter display data from custom unit', () => {
            const result = DistanceRequestUtils.getCommuterExclusionDisplayData(
                {
                    quantity: 4,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    commuterExclusion: 1,
                    reimbursableDistance: 3,
                },
                CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
            );

            expect(result).toEqual({
                commuterExclusion: 1,
                reimbursableDistance: 3,
                distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
            });
        });
    });

    describe('shouldLoadCommuterExclusionPreviewForNewDate', () => {
        const weekdaysOnlyPolicy: Policy = {
            ...FAKE_POLICY,
            commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE, isWeekdaysOnly: true},
        };
        const twoWaypoints = {waypoint0: {lat: 1, lng: 1}, waypoint1: {lat: 2, lng: 2}};
        const buildTrip = (created: string, commuterExclusion?: number, iouRequestType: Transaction['iouRequestType'] = CONST.IOU.REQUEST_TYPE.DISTANCE_MAP): Transaction => ({
            ...createRandomTransaction(1),
            created,
            iouRequestType,
            comment: {waypoints: twoWaypoints, customUnit: {quantity: 10, commuterExclusion, commuterExclusionMethod: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE}},
        });

        it.each([
            ['a weekend trip reimbursed in full', buildTrip('2026-12-12'), weekdaysOnlyPolicy, true],
            ['a weekday trip that is only partly a commute, which loses its exclusion on a weekend either way', buildTrip('2026-12-11', 3), weekdaysOnlyPolicy, false],
            ['a weekday trip excluded in full, which only stays excluded on a weekend if it runs between home and the office', buildTrip('2026-12-11', 10), weekdaysOnlyPolicy, true],
            ['a weekend trip straight between home and the office, which stays excluded', buildTrip('2026-12-12', 10), weekdaysOnlyPolicy, false],
            ['an odometer trip, whose distance is reimbursed in full', buildTrip('2026-12-12', undefined, CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER), weekdaysOnlyPolicy, false],
            [
                'a split, which keeps the exclusion it was split with',
                {...buildTrip('2026-12-12'), comment: {waypoints: twoWaypoints, customUnit: {quantity: 10}, source: CONST.IOU.TYPE.SPLIT}},
                weekdaysOnlyPolicy,
                false,
            ],
            [
                'a weekend trip on a workspace that excludes commutes every day',
                buildTrip('2026-12-12'),
                {...weekdaysOnlyPolicy, commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE}},
                false,
            ],
        ])('decides whether to ask the backend for %s', (_description, transaction, policy, expected) => {
            // Given a saved trip whose owner is about to pick a new date
            // When the app decides whether to ask the backend for its commute
            const shouldLoad = DistanceRequestUtils.shouldLoadCommuterExclusionPreviewForNewDate(transaction, policy);

            // Then it asks only when the backend's measure of the member's commute decides the trip's exclusion on another day
            expect(shouldLoad).toBe(expected);
        });
    });

    describe('getTransactionCommuterExclusionData', () => {
        const policyWithCommuterExclusion: Policy = {
            ...FAKE_POLICY,
            commuterExclusions: {
                method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                fixedDistance: 1,
                fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
            },
        };
        const policyWithZeroCommuterExclusion: Policy = {
            ...policyWithCommuterExclusion,
            commuterExclusions: {
                method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                fixedDistance: 0,
                fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
            },
        };
        const distanceTransaction = {
            ...createRandomTransaction(1),
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                customUnit: {
                    customUnitRateID: '222AAF6B93BCB',
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    quantity: 4,
                },
            },
        } as Transaction;
        const policyWithHomeAndOfficeExclusion: Policy = {
            ...FAKE_POLICY,
            commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE},
        };

        it('uses the policy commuter exclusion when no stored custom unit exists', () => {
            const getCurrencySymbolMock = (currency: string): string | undefined => (currency === CONST.CURRENCY.USD ? '$' : undefined);
            const toLocaleDigitMock = (digit: string) => digit;
            const transaction = {
                ...createRandomTransaction(1),
                currency: CONST.CURRENCY.USD,
                comment: {
                    customUnit: {
                        customUnitRateID: '222AAF6B93BCB',
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        routeDistanceMeters: DistanceRequestUtils.convertToDistanceInMeters(4, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES),
                    },
                },
            } as Transaction;
            const policy = {
                ...FAKE_POLICY,
                commuterExclusions: {
                    method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                    fixedDistance: 1,
                    fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                },
            };

            const result = DistanceRequestUtils.getTransactionCommuterExclusionData({
                transaction,
                policy,
                storedCustomUnit: undefined,
                translate: translateLocal,
                toLocaleDigit: toLocaleDigitMock,
                getCurrencySymbol: getCurrencySymbolMock,
            });

            expect(result?.modifiedAmount).toBe(201);
            expect(result?.modifiedMerchant).toBe('3.00 mi @ $0.67 / mi');
            expect(result?.customUnit.quantity).toBe(4);
            expect(result?.customUnit.commuterExclusion).toBe(1);
            expect(result?.customUnit.reimbursableDistance).toBe(3);
        });

        it('uses the transaction route when the custom unit has no distance', () => {
            const transaction: Transaction = {
                ...distanceTransaction,
                comment: {customUnit: {...distanceTransaction.comment?.customUnit, quantity: undefined}},
                routes: {
                    route0: {
                        distance: DistanceRequestUtils.convertToDistanceInMeters(4, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES),
                        geometry: {coordinates: [], type: 'LineString'},
                    },
                },
            };

            const result = DistanceRequestUtils.getTransactionCommuterExclusionData({
                transaction,
                policy: policyWithCommuterExclusion,
            });

            expect(result?.modifiedAmount).toBe(201);
            expect(result?.customUnit.quantity).toBe(4);
            expect(result?.customUnit.commuterExclusion).toBe(1);
            expect(result?.customUnit.reimbursableDistance).toBe(3);
        });

        it('rounds the trip and the commute the way the backend stores them', () => {
            // Real values from a 146.95 mile trip with a 7.76 mile commute. Both convert to more than two decimal
            // places, and the backend rounds each before subtracting, so the app has to as well or the amount it
            // sends lands a cent away from the one the backend calculates and is taken for a manual override.
            const transaction: Transaction = {
                ...distanceTransaction,
                comment: {customUnit: {...distanceTransaction.comment?.customUnit, quantity: undefined, routeDistanceMeters: 236501.094}},
                commuterExclusionPreview: {policyID: FAKE_POLICY.id, hasExclusion: true, isWholeTripExcluded: false, commuteDistanceMeters: 12487.866},
            };

            const result = DistanceRequestUtils.getTransactionCommuterExclusionData({
                transaction,
                policy: policyWithHomeAndOfficeExclusion,
            });

            expect(result?.customUnit.quantity).toBe(146.95);
            expect(result?.customUnit.commuterExclusion).toBe(7.76);
            expect(result?.customUnit.reimbursableDistance).toBe(139.19);
        });

        it('excludes the whole trip when the backend says the trip runs between home and the office', () => {
            const transaction: Transaction = {
                ...distanceTransaction,
                commuterExclusionPreview: {policyID: FAKE_POLICY.id, hasExclusion: true, isWholeTripExcluded: true, commuteDistanceMeters: 0},
            };

            const result = DistanceRequestUtils.getTransactionCommuterExclusionData({
                transaction,
                policy: policyWithHomeAndOfficeExclusion,
            });

            expect(result?.modifiedAmount).toBe(0);
            expect(result?.customUnit.quantity).toBe(4);
            expect(result?.customUnit.commuterExclusion).toBe(4);
            expect(result?.customUnit.reimbursableDistance).toBe(0);
            expect(result?.customUnit.commuterExclusionMethod).toBe(CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE);
        });

        it('takes the usual commute off a trip that only starts or ends at home', () => {
            const transaction: Transaction = {
                ...distanceTransaction,
                commuterExclusionPreview: {
                    policyID: FAKE_POLICY.id,
                    hasExclusion: true,
                    isWholeTripExcluded: false,
                    commuteDistanceMeters: DistanceRequestUtils.convertToDistanceInMeters(1.5, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES),
                },
            };

            const result = DistanceRequestUtils.getTransactionCommuterExclusionData({
                transaction,
                policy: policyWithHomeAndOfficeExclusion,
            });

            // The 4 mile trip keeps the 2.5 miles beyond the 1.5 mile commute.
            expect(result?.customUnit.quantity).toBe(4);
            expect(result?.customUnit.commuterExclusion).toBe(1.5);
            expect(result?.customUnit.reimbursableDistance).toBe(2.5);
            expect(result?.customUnit.commuterExclusionMethod).toBe(CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE);
        });

        it('excludes no more than the trip itself when the usual commute is longer than it', () => {
            const transaction: Transaction = {
                ...distanceTransaction,
                commuterExclusionPreview: {
                    policyID: FAKE_POLICY.id,
                    hasExclusion: true,
                    isWholeTripExcluded: false,
                    commuteDistanceMeters: DistanceRequestUtils.convertToDistanceInMeters(10, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES),
                },
            };

            const result = DistanceRequestUtils.getTransactionCommuterExclusionData({
                transaction,
                policy: policyWithHomeAndOfficeExclusion,
            });

            expect(result?.customUnit.commuterExclusion).toBe(4);
            expect(result?.customUnit.reimbursableDistance).toBe(0);
        });

        it('drops a stored home and office exclusion once the backend rules the edited trip is not a commute', () => {
            const transaction: Transaction = {
                ...distanceTransaction,
                commuterExclusionPreview: {policyID: FAKE_POLICY.id, hasExclusion: false, isWholeTripExcluded: false, commuteDistanceMeters: 0},
            };

            const result = DistanceRequestUtils.getTransactionCommuterExclusionData({
                transaction,
                policy: policyWithHomeAndOfficeExclusion,
                storedCustomUnit: {
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    commuterExclusion: 4,
                    commuterExclusionMethod: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE,
                },
            });

            expect(result).toBeUndefined();
        });

        it('keeps a stored home and office exclusion while no preview for this workspace has arrived', () => {
            const result = DistanceRequestUtils.getTransactionCommuterExclusionData({
                transaction: distanceTransaction,
                policy: policyWithHomeAndOfficeExclusion,
                storedCustomUnit: {
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    commuterExclusion: 1,
                    commuterExclusionMethod: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE,
                },
            });

            expect(result?.customUnit.commuterExclusion).toBe(1);
            expect(result?.customUnit.reimbursableDistance).toBe(3);
        });

        it('keeps a stored fixed distance exclusion even when a preview for this workspace is present', () => {
            const transaction: Transaction = {
                ...distanceTransaction,
                commuterExclusionPreview: {policyID: FAKE_POLICY.id, hasExclusion: false, isWholeTripExcluded: false, commuteDistanceMeters: 0},
            };

            const result = DistanceRequestUtils.getTransactionCommuterExclusionData({
                transaction,
                policy: policyWithHomeAndOfficeExclusion,
                storedCustomUnit: {
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    commuterExclusion: 1,
                    commuterExclusionMethod: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                },
            });

            expect(result?.customUnit.commuterExclusion).toBe(1);
            expect(result?.customUnit.commuterExclusionMethod).toBe(CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE);
        });

        it('keeps the exclusion stored on an existing expense rather than re-deciding it against the home and office policy', () => {
            const result = DistanceRequestUtils.getTransactionCommuterExclusionData({
                transaction: distanceTransaction,
                policy: policyWithHomeAndOfficeExclusion,
                storedCustomUnit: {
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    commuterExclusion: 1,
                    commuterExclusionMethod: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE,
                },
            });

            expect(result?.customUnit.commuterExclusion).toBe(1);
            expect(result?.customUnit.reimbursableDistance).toBe(3);
            expect(result?.customUnit.commuterExclusionMethod).toBe(CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE);
        });

        it.each([
            ['manual distance requests', {...distanceTransaction, iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL}, policyWithCommuterExclusion],
            ['a home and office trip with no preview fetched yet', distanceTransaction, policyWithHomeAndOfficeExclusion],
            [
                'a home and office trip that neither starts nor ends at home',
                {...distanceTransaction, commuterExclusionPreview: {policyID: FAKE_POLICY.id, hasExclusion: false, isWholeTripExcluded: false, commuteDistanceMeters: 0}},
                policyWithHomeAndOfficeExclusion,
            ],
            [
                'a preview left behind by a workspace the member switched away from',
                {
                    ...distanceTransaction,
                    commuterExclusionPreview: {policyID: 'A1B2C3D4E5F60789', hasExclusion: true, isWholeTripExcluded: true, commuteDistanceMeters: 0},
                },
                policyWithHomeAndOfficeExclusion,
            ],
            ['odometer distance requests', {...distanceTransaction, iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER}, policyWithCommuterExclusion],
            ['missing route distance', {...distanceTransaction, comment: {customUnit: {distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES}}}, policyWithCommuterExclusion],
            ['missing commuter exclusion settings', distanceTransaction, FAKE_POLICY],
            ['zero commuter exclusion distance', distanceTransaction, policyWithZeroCommuterExclusion],
            ['zero route distance', {...distanceTransaction, comment: {customUnit: {...distanceTransaction.comment?.customUnit, quantity: 0}}}, policyWithCommuterExclusion],
        ])('returns no commuter data for %s', (_caseName, transaction, policy) => {
            expect(DistanceRequestUtils.getTransactionCommuterExclusionData({transaction, policy})).toBeUndefined();
        });

        describe('on a workspace that only excludes commutes on weekdays', () => {
            const policyWithWeekdaysOnlyExclusion: Policy = {
                ...FAKE_POLICY,
                commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE, isWeekdaysOnly: true},
            };
            const tripFromHomePreview = {
                policyID: FAKE_POLICY.id,
                hasExclusion: true,
                isWholeTripExcluded: false,
                commuteDistanceMeters: DistanceRequestUtils.convertToDistanceInMeters(1.5, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES),
            };
            const FRIDAY = '2026-12-11';
            const SATURDAY = '2026-12-12';
            const SUNDAY = '2026-12-13';

            it.each([SATURDAY, SUNDAY])('reimburses a trip that starts at home in full when it is dated %s', (created) => {
                // Given a 4 mile trip from home to somewhere other than the office, dated on a weekend
                const transaction: Transaction = {...distanceTransaction, created, modifiedCreated: '', commuterExclusionPreview: tripFromHomePreview};

                // When the exclusion is decided for the trip
                const result = DistanceRequestUtils.getTransactionCommuterExclusionData({transaction, policy: policyWithWeekdaysOnlyExclusion});

                // Then nothing is excluded, because only weekday trips have the usual commute taken off
                expect(result).toBeUndefined();
            });

            it('takes the usual commute off a trip that starts at home when it is dated on a weekday', () => {
                // Given the same trip dated on a Friday
                const transaction: Transaction = {...distanceTransaction, created: FRIDAY, modifiedCreated: '', commuterExclusionPreview: tripFromHomePreview};

                // When the exclusion is decided for the trip
                const result = DistanceRequestUtils.getTransactionCommuterExclusionData({transaction, policy: policyWithWeekdaysOnlyExclusion});

                // Then the 1.5 mile commute comes off, the same as on a workspace that excludes commutes every day
                expect(result?.customUnit.commuterExclusion).toBe(1.5);
                expect(result?.customUnit.reimbursableDistance).toBe(2.5);
            });

            it('excludes the whole of a weekend trip that runs between home and the office', () => {
                // Given a trip straight between home and the office, dated on a Saturday
                const transaction: Transaction = {
                    ...distanceTransaction,
                    created: SATURDAY,
                    modifiedCreated: '',
                    commuterExclusionPreview: {policyID: FAKE_POLICY.id, hasExclusion: true, isWholeTripExcluded: true, commuteDistanceMeters: 0},
                };

                // When the exclusion is decided for the trip
                const result = DistanceRequestUtils.getTransactionCommuterExclusionData({transaction, policy: policyWithWeekdaysOnlyExclusion});

                // Then the whole trip is still excluded, because that trip is a commute on any day
                expect(result?.customUnit.commuterExclusion).toBe(4);
                expect(result?.customUnit.reimbursableDistance).toBe(0);
            });

            it('goes by the edited date rather than the date the expense was created with', () => {
                // Given an expense created on a Friday whose date was then changed to a Saturday
                const transaction: Transaction = {...distanceTransaction, created: FRIDAY, modifiedCreated: SATURDAY, commuterExclusionPreview: tripFromHomePreview};

                // When the exclusion is decided for the trip
                const result = DistanceRequestUtils.getTransactionCommuterExclusionData({transaction, policy: policyWithWeekdaysOnlyExclusion});

                // Then the Saturday date decides, so nothing is excluded
                expect(result).toBeUndefined();
            });

            it('takes the usual commute off a weekend trip when the workspace excludes commutes every day', () => {
                // Given a weekend trip that starts at home, on a workspace without the weekdays only setting
                const transaction: Transaction = {...distanceTransaction, created: SATURDAY, modifiedCreated: '', commuterExclusionPreview: tripFromHomePreview};

                // When the exclusion is decided for the trip
                const result = DistanceRequestUtils.getTransactionCommuterExclusionData({transaction, policy: policyWithHomeAndOfficeExclusion});

                // Then the usual commute comes off regardless of the day
                expect(result?.customUnit.commuterExclusion).toBe(1.5);
            });
        });
    });

    describe('getRate', () => {
        it('returns the rate from policyForMovingExpenses if an unreported transaction rate belongs to it', () => {
            const transaction = {...createRandomTransaction(1), reportID: '0', comment: {customUnit: {customUnitRateID: 'EE75E6DBC6FF8'}}};
            const result = DistanceRequestUtils.getRate({policyForMovingExpenses: FAKE_POLICY, transaction, policy: undefined, personalPolicyOutputCurrency: undefined});
            expect(result.customUnitRateID).toBe('EE75E6DBC6FF8');
        });

        it('does not return the default rate of the policy if the customUnitRateID of the tracked transaction does not exist', () => {
            const transaction = {...createRandomTransaction(1), reportID: '0', comment: {customUnit: {customUnitRateID: 'some-rate'}}};
            const result = DistanceRequestUtils.getRate({policy: FAKE_POLICY, transaction, personalPolicyOutputCurrency: undefined});
            expect(result.customUnitRateID).toBeUndefined();
        });

        describe('output currency resolution', () => {
            // getRate resolves the currency as `policy.outputCurrency ?? personalPolicyOutputCurrency ?? personal policy ?? USD`.
            // Every caller that threads personalPolicyOutputCurrency relies on this precedence, and it's what lets the
            // getPersonalPolicy() fallback be removed later: a caller that passes the currency must get the same result.
            // A non-P2P rate ID that doesn't resolve to any policy rate + `isMovingTransactionFromTrackExpense` forces the
            // mileage rate to be undefined, so the returned `currency` falls through to the resolved policy currency.
            const unresolvedRateTransaction = {
                ...createRandomTransaction(1),
                comment: {customUnit: {customUnitRateID: 'nonexistent-rate-id'}},
            } as Transaction;

            it('uses personalPolicyOutputCurrency when no policy currency is available', () => {
                const result = DistanceRequestUtils.getRate({
                    transaction: unresolvedRateTransaction,
                    policy: undefined,
                    isMovingTransactionFromTrackExpense: true,
                    personalPolicyOutputCurrency: 'EUR',
                });
                expect(result.currency).toBe('EUR');
            });

            it('prefers the policy outputCurrency over personalPolicyOutputCurrency', () => {
                const result = DistanceRequestUtils.getRate({
                    transaction: unresolvedRateTransaction,
                    policy: {...FAKE_POLICY, outputCurrency: 'GBP'},
                    isMovingTransactionFromTrackExpense: true,
                    personalPolicyOutputCurrency: 'EUR',
                });
                expect(result.currency).toBe('GBP');
            });

            it('falls back to USD when neither a policy currency nor personalPolicyOutputCurrency is provided', () => {
                const result = DistanceRequestUtils.getRate({
                    transaction: unresolvedRateTransaction,
                    policy: undefined,
                    isMovingTransactionFromTrackExpense: true,
                    personalPolicyOutputCurrency: undefined,
                });
                expect(result.currency).toBe(CONST.CURRENCY.USD);
            });
        });
    });

    describe('getRateForP2P', () => {
        // These tests run with the default P2P mileage rate unloaded (it's fetched asynchronously when a
        // distance request starts), which is the case for flows that don't start a new distance request,
        // such as editing an existing distance expense.
        it('falls back to the existing transaction currency and unit when the default P2P rate is not loaded', () => {
            // Given an existing P2P distance expense in GBP measured in kilometers, with its own saved rate
            const transaction = {
                ...createRandomTransaction(1),
                currency: 'GBP',
                comment: {customUnit: {distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS, defaultP2PRate: 45}},
            } as Transaction;

            // When reading the P2P rate for that transaction's currency
            const result = DistanceRequestUtils.getRateForP2P('GBP', transaction);

            // Then it preserves the transaction's currency, unit, and saved rate instead of flipping to USD/miles
            expect(result.currency).toBe('GBP');
            expect(result.unit).toBe(CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS);
            expect(result.rate).toBe(45);
        });

        it('falls back to USD and miles for a brand-new request with no transaction', () => {
            // Given a brand-new distance request that has no transaction yet
            // When reading the P2P rate
            const result = DistanceRequestUtils.getRateForP2P('GBP', undefined);

            // Then it falls back to the hardcoded USD/miles default
            expect(result.currency).toBe(CONST.CURRENCY.USD);
            expect(result.unit).toBe(CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES);
            expect(result.rate).toBe(67);
        });
    });

    describe('getRateByCustomUnitRateIDAcrossPolicies', () => {
        const customUnitRateID = '222AAF6B93BCB';

        it('returns the rate from the supplied policy', () => {
            const rate = DistanceRequestUtils.getRateByCustomUnitRateIDAcrossPolicies({customUnitRateID, policy: FAKE_POLICY});

            expect(rate?.customUnitRateID).toBe(customUnitRateID);
            expect(rate?.rate).toBe(67);
        });

        it('falls back to the policy that owns the enabled rate', () => {
            const rate = DistanceRequestUtils.getRateByCustomUnitRateIDAcrossPolicies({
                customUnitRateID,
                policies: {[FAKE_POLICY.id]: FAKE_POLICY},
            });

            expect(rate?.customUnitRateID).toBe(customUnitRateID);
            expect(rate?.rate).toBe(67);
        });
    });

    describe('getDistanceMerchant', () => {
        const toLocaleDigitMock = (dot: string): string => dot;
        const getCurrencySymbolMock = (currency: string): string | undefined => {
            if (currency === 'USD') {
                return '$';
            }
            return undefined;
        };

        it('formats zero distance when isManualDistanceRequest is true', () => {
            const result = DistanceRequestUtils.getDistanceMerchant(
                true,
                0,
                CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                67,
                'USD',
                translateLocal,
                toLocaleDigitMock,
                getCurrencySymbolMock,
                true,
            );
            expect(result).toBe('0.00 mi @ $0.67 / mi');
        });

        it('formats distance merchants with a currency amount', () => {
            const result = DistanceRequestUtils.getDistanceMerchant(
                true,
                DistanceRequestUtils.convertToDistanceInMeters(3.49, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES),
                CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                67,
                'USD',
                translateLocal,
                toLocaleDigitMock,
                getCurrencySymbolMock,
                true,
            );

            expect(result).toBe('3.49 mi @ $0.67 / mi');
        });

        it('formats a $0 rate instead of treating it as pending', () => {
            // Given a 12 mile route on a $0 rate
            // When the distance merchant is built
            const result = DistanceRequestUtils.getDistanceMerchant(
                true,
                DistanceRequestUtils.convertToDistanceInMeters(12, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES),
                CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                0,
                'USD',
                translateLocal,
                toLocaleDigitMock,
                getCurrencySymbolMock,
            );

            // Then it shows the $0 rate, since $0 is a real rate rather than a missing one
            expect(result).toBe('12.00 mi @ $0.00 / mi');
        });

        it('returns pending when there is no rate', () => {
            // Given a 12 mile route whose rate hasn't been resolved
            // When the distance merchant is built
            const result = DistanceRequestUtils.getDistanceMerchant(
                true,
                DistanceRequestUtils.convertToDistanceInMeters(12, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES),
                CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                undefined,
                'USD',
                translateLocal,
                toLocaleDigitMock,
                getCurrencySymbolMock,
            );

            // Then it shows pending until a rate is known
            expect(result).toBe(translateLocal('iou.fieldPending'));
        });

        it('formats zero reimbursable commuter distance', () => {
            const result = DistanceRequestUtils.getDistanceMerchant(
                true,
                DistanceRequestUtils.convertToDistanceInMeters(1, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES),
                CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                67,
                'USD',
                translateLocal,
                toLocaleDigitMock,
                getCurrencySymbolMock,
                false,
                {
                    commuterExclusion: 1,
                    reimbursableDistance: 0,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                },
            );

            expect(result).toBe('0.00 mi @ $0.67 / mi');
        });
    });

    describe('getTaxableAmount', () => {
        it('should return 0 if tax reclaimable percentage is undefined', () => {
            const result = DistanceRequestUtils.getTaxableAmount(FAKE_POLICY, customUnitRateIDWithOutTaxClaimablePercentage, totalDistance);
            expect(result).toBe(0);
        });

        it('should return taxable amount that is greater than 0 if tax reclaimable percentage is greater than 0', () => {
            const result = DistanceRequestUtils.getTaxableAmount(FAKE_POLICY, customUnitRateIDWithTaxClaimablePercentage, totalDistance);
            const expectedTaxableAmount = taxClaimablePercentage * DistanceRequestUtils.getDistanceRequestAmount(totalDistance, distanceUnit, rateWithTaxClaimablePercentage);
            expect(result).toEqual(expectedTaxableAmount);
        });
    });

    describe('getRateForExpenseDisplay', () => {
        const toLocaleDigitMock = (dot: string): string => dot;
        const getCurrencySymbolMock = (currency: string): string | undefined => {
            if (currency === 'USD') {
                return '$';
            }
            return currency;
        };
        const rateParams = ['mi' as const, 67, 'USD', translateLocal, toLocaleDigitMock, getCurrencySymbolMock, false] as const;

        it('should return rate name for workspace expenses', () => {
            const result = DistanceRequestUtils.getRateForExpenseDisplay('Default Rate', false, ...rateParams);
            expect(result).toBe('Default Rate');
        });

        it('should return formatted rate value for P2P expenses (no rate name)', () => {
            const result = DistanceRequestUtils.getRateForExpenseDisplay(undefined, false, ...rateParams);
            expect(result).toBe(`$0.67 / ${translateLocal('common.mile')}`);
        });

        it('should return out-of-policy message for workspace expenses with invalid rate', () => {
            const result = DistanceRequestUtils.getRateForExpenseDisplay('Default Rate', true, ...rateParams);
            expect(result).toBe(translateLocal('common.rateOutOfPolicy'));
        });

        it('should format a $0 rate for P2P expenses', () => {
            // Given a P2P distance expense on a $0 rate
            // When its rate is formatted for display
            const result = DistanceRequestUtils.getRateForExpenseDisplay(undefined, false, 'mi', 0, 'USD', translateLocal, toLocaleDigitMock, getCurrencySymbolMock, false);

            // Then it reads as $0 per mile
            expect(result).toBe(`$0 / ${translateLocal('common.mile')}`);
        });

        it('should show the actual $0 rate rather than the default rate label while offline', () => {
            // Given a P2P distance expense on a $0 rate while offline
            // When its rate is formatted for display
            const result = DistanceRequestUtils.getRateForExpenseDisplay(undefined, false, 'mi', 0, 'USD', translateLocal, toLocaleDigitMock, getCurrencySymbolMock, true);

            // Then the $0 rate is shown, as the offline default rate label is only for a rate that isn't known
            expect(result).toBe(`$0 / ${translateLocal('common.mile')}`);
        });
    });

    describe('isRateEligibleForDate', () => {
        const boundedRate = {
            customUnitRateID: 'rate_1',
            rate: 65,
            unit: distanceUnit,
            startDate: '2025-01-01',
            endDate: '2025-12-31',
        };

        it('should treat a DB timestamp on the inclusive end date as eligible', () => {
            expect(DistanceRequestUtils.isRateEligibleForDate(boundedRate, '2025-12-31 10:00:00')).toBe(true);
        });

        it('should treat a DB timestamp on the inclusive start date as eligible', () => {
            expect(DistanceRequestUtils.isRateEligibleForDate(boundedRate, '2025-01-01 08:30:00')).toBe(true);
        });

        it('should treat a DB timestamp after the end date as ineligible', () => {
            expect(DistanceRequestUtils.isRateEligibleForDate(boundedRate, '2026-01-01 00:00:00')).toBe(false);
        });
    });

    describe('getRateForPolicyChange', () => {
        const expenseDate = '2026-03-15';
        const currentRate = {customUnitRateID: 'SOURCE_RATE_ID', rate: 70, currency: 'USD', unit: distanceUnit};

        const buildRate = (customUnitRateID: string, rate: number, overrides: Partial<Rate> = {}): Rate => ({
            attributes: {},
            currency: 'USD',
            customUnitRateID,
            enabled: true,
            name: customUnitRateID,
            rate,
            subRates: [],
            ...overrides,
        });

        const buildDestinationPolicy = (rates: Record<string, Rate>, unit: Unit = distanceUnit): Policy => ({
            ...FAKE_POLICY,
            id: 'DESTINATION_POLICY_ID',
            customUnits: {
                C9031B6F4725D: {
                    ...distanceCustomUnitBase,
                    attributes: {taxEnabled: true, unit},
                    rates,
                },
            },
        });

        const buildTransaction = (overrides: Partial<Transaction> = {}): Transaction =>
            ({
                ...createRandomTransaction(1),
                created: expenseDate,
                modifiedCreated: '',
                currency: 'USD',
                modifiedCurrency: '',
                comment: {customUnit: {customUnitRateID: 'SOURCE_RATE_ID', distanceUnit}},
                ...overrides,
            }) as Transaction;

        const defaultRate = buildRate('DEFAULT_RATE_ID', 67, {index: 0});

        afterEach(() => {
            jest.mocked(getStoredDefaultP2PMileageRate).mockReset();
        });

        it('prefers a rate matching the current value, currency and unit over the default rate', () => {
            // Given a destination policy that has a rate equivalent to the expense's current rate
            const policy = buildDestinationPolicy({
                DEFAULT_RATE_ID: defaultRate,
                MATCHING_RATE_ID: buildRate('MATCHING_RATE_ID', 70, {index: 1}),
            });

            // When selecting the rate for the policy change
            const result = DistanceRequestUtils.getRateForPolicyChange({transaction: buildTransaction(), policy, currentRate});

            // Then the equivalent rate is chosen so the expense is not repriced
            expect(result).toMatchObject({rate: {customUnitRateID: 'MATCHING_RATE_ID'}, isMatchingRate: true});
        });

        it('does not match a disabled rate and falls back to the default rate', () => {
            // Given the only value-matching rate on the destination policy is disabled
            const policy = buildDestinationPolicy({
                DEFAULT_RATE_ID: defaultRate,
                MATCHING_RATE_ID: buildRate('MATCHING_RATE_ID', 70, {index: 1, enabled: false}),
            });

            // When selecting the rate for the policy change
            const result = DistanceRequestUtils.getRateForPolicyChange({transaction: buildTransaction(), policy, currentRate});

            // Then the default rate is used instead
            expect(result).toMatchObject({rate: {customUnitRateID: 'DEFAULT_RATE_ID'}, isMatchingRate: false});
        });

        it('does not match a rate with the same value in a different currency', () => {
            // Given a destination rate with the same value but a different currency
            const policy = buildDestinationPolicy({
                DEFAULT_RATE_ID: defaultRate,
                MATCHING_RATE_ID: buildRate('MATCHING_RATE_ID', 70, {index: 1, currency: 'GBP'}),
            });

            // When selecting the rate for the policy change
            const result = DistanceRequestUtils.getRateForPolicyChange({transaction: buildTransaction(), policy, currentRate});

            // Then it is not treated as a match
            expect(result).toMatchObject({rate: {customUnitRateID: 'DEFAULT_RATE_ID'}, isMatchingRate: false});
        });

        it('compares against the currency of the expense, not the currency of its current rate', () => {
            // Given a USD expense whose source rate now reads 70 CAD because its workspace changed currency
            const policy = buildDestinationPolicy({
                DEFAULT_RATE_ID: buildRate('DEFAULT_RATE_ID', 70, {index: 0, currency: 'CAD', startDate: '2025-01-01', endDate: '2025-12-31'}),
            });

            // When selecting the rate for the policy change
            const result = DistanceRequestUtils.getRateForPolicyChange({transaction: buildTransaction(), policy, currentRate: {...currentRate, currency: 'CAD'}});

            // Then the 70 CAD fallback isn't equivalent, because the expense is priced in USD
            expect(result).toMatchObject({rate: {customUnitRateID: 'DEFAULT_RATE_ID'}, isMatchingRate: false, isEquivalentRate: false});
        });

        it('does not match any rate when the destination policy uses a different distance unit', () => {
            // Given a destination policy measured in kilometers while the expense is in miles
            const policy = buildDestinationPolicy(
                {
                    DEFAULT_RATE_ID: defaultRate,
                    MATCHING_RATE_ID: buildRate('MATCHING_RATE_ID', 70, {index: 1}),
                },
                CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
            );

            // When selecting the rate for the policy change
            const result = DistanceRequestUtils.getRateForPolicyChange({transaction: buildTransaction(), policy, currentRate});

            // Then the unit mismatch disqualifies the whole policy from matching and the default rate is used
            expect(result).toMatchObject({rate: {customUnitRateID: 'DEFAULT_RATE_ID'}, isMatchingRate: false});
        });

        it('does not match a value-matching rate whose date range excludes the expense date', () => {
            // Given a value-matching rate that expired before the expense date
            const policy = buildDestinationPolicy({
                DEFAULT_RATE_ID: defaultRate,
                MATCHING_RATE_ID: buildRate('MATCHING_RATE_ID', 70, {index: 1, startDate: '2025-01-01', endDate: '2025-12-31'}),
            });

            // When selecting the rate for the policy change
            const result = DistanceRequestUtils.getRateForPolicyChange({transaction: buildTransaction(), policy, currentRate});

            // Then the default rate is used
            expect(result).toMatchObject({rate: {customUnitRateID: 'DEFAULT_RATE_ID'}, isMatchingRate: false});
        });

        it('picks the narrowest date range when several rates match the current value', () => {
            // Given two value-matching rates covering the expense date, one with a narrower range
            const policy = buildDestinationPolicy({
                DEFAULT_RATE_ID: defaultRate,
                MATCHING_YEAR_RATE_ID: buildRate('MATCHING_YEAR_RATE_ID', 70, {index: 1, startDate: '2026-01-01', endDate: '2026-12-31'}),
                MATCHING_H1_RATE_ID: buildRate('MATCHING_H1_RATE_ID', 70, {index: 2, startDate: '2026-01-01', endDate: '2026-06-30'}),
            });

            // When selecting the rate for the policy change
            const result = DistanceRequestUtils.getRateForPolicyChange({transaction: buildTransaction(), policy, currentRate});

            // Then the narrower range wins, matching the date ranking used everywhere else
            expect(result).toMatchObject({rate: {customUnitRateID: 'MATCHING_H1_RATE_ID'}, isMatchingRate: true});
        });

        it('returns undefined when the destination policy has no enabled rate', () => {
            // Given a destination policy whose only rate is disabled
            const policy = buildDestinationPolicy({
                DEFAULT_RATE_ID: buildRate('DEFAULT_RATE_ID', 67, {index: 0, enabled: false}),
            });

            // When selecting the rate for the policy change
            const result = DistanceRequestUtils.getRateForPolicyChange({transaction: buildTransaction(), policy, currentRate});

            // Then nothing is selected so the caller keeps the out of policy violation
            expect(result).toBeUndefined();
        });

        it('derives the current rate from a P2P expense when no current rate is passed', () => {
            // Given a P2P expense that stores its own rate value on the transaction
            const transaction = buildTransaction({
                comment: {customUnit: {customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID, defaultP2PRate: 70, distanceUnit}},
            });
            const policy = buildDestinationPolicy({
                DEFAULT_RATE_ID: defaultRate,
                MATCHING_RATE_ID: buildRate('MATCHING_RATE_ID', 70, {index: 1}),
            });

            // When selecting the rate for the policy change without an explicit current rate
            const result = DistanceRequestUtils.getRateForPolicyChange({transaction, policy});

            // Then the P2P rate value is matched against the destination policy
            expect(result).toMatchObject({rate: {customUnitRateID: 'MATCHING_RATE_ID'}, isMatchingRate: true});
        });

        it('matches a P2P expense against the unit saved on the transaction, not the loaded global default unit', () => {
            // Given the global default P2P rate is loaded in miles while the expense itself was saved in kilometers
            jest.mocked(getStoredDefaultP2PMileageRate).mockReturnValue({rate: 67, unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES});
            const transaction = buildTransaction({
                comment: {customUnit: {customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID, defaultP2PRate: 70, distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS}},
            });
            const policy = buildDestinationPolicy(
                {
                    DEFAULT_RATE_ID: defaultRate,
                    MATCHING_RATE_ID: buildRate('MATCHING_RATE_ID', 70, {index: 1}),
                },
                CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
            );

            // When selecting the rate for the policy change
            const result = DistanceRequestUtils.getRateForPolicyChange({transaction, policy});

            // Then the kilometer rate still matches, so the expense is not repriced by the fallback rate
            expect(result).toMatchObject({rate: {customUnitRateID: 'MATCHING_RATE_ID'}, isMatchingRate: true});
        });

        it('does not match a P2P expense against a destination policy whose unit differs from the transaction unit', () => {
            // Given the global default P2P rate is loaded in miles and the destination policy is in miles, but the expense was saved in kilometers
            jest.mocked(getStoredDefaultP2PMileageRate).mockReturnValue({rate: 67, unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES});
            const transaction = buildTransaction({
                comment: {customUnit: {customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID, defaultP2PRate: 70, distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS}},
            });
            const policy = buildDestinationPolicy({
                DEFAULT_RATE_ID: defaultRate,
                MATCHING_RATE_ID: buildRate('MATCHING_RATE_ID', 70, {index: 1}),
            });

            // When selecting the rate for the policy change
            const result = DistanceRequestUtils.getRateForPolicyChange({transaction, policy});

            // Then the unit mismatch disqualifies the match and the destination's default rate is used
            expect(result).toMatchObject({rate: {customUnitRateID: 'DEFAULT_RATE_ID'}, isMatchingRate: false});
        });

        it('uses the modified date over the created date when checking rate eligibility', () => {
            // Given an expense created in 2026 but backdated to 2025
            const transaction = buildTransaction({modifiedCreated: '2025-06-15'});
            const policy = buildDestinationPolicy({
                DEFAULT_RATE_ID: defaultRate,
                MATCHING_2025_RATE_ID: buildRate('MATCHING_2025_RATE_ID', 70, {index: 1, startDate: '2025-01-01', endDate: '2025-12-31'}),
            });

            // When selecting the rate for the policy change
            const result = DistanceRequestUtils.getRateForPolicyChange({transaction, policy, currentRate});

            // Then the rate valid for the modified date is matched
            expect(result).toMatchObject({rate: {customUnitRateID: 'MATCHING_2025_RATE_ID'}, isMatchingRate: true});
        });

        it.each([
            {endDate: '2026-03-14', isMatchingRate: false},
            {endDate: '2026-03-15', isMatchingRate: true},
        ])('distinguishes an equivalent fallback from an eligible match ending on $endDate', ({endDate, isMatchingRate}) => {
            // Given a destination whose only enabled rate has the same value as the source rate
            const policy = buildDestinationPolicy({ONLY_RATE_ID: buildRate('ONLY_RATE_ID', 70, {endDate})});

            // When selecting a rate for the expense date
            const result = DistanceRequestUtils.getRateForPolicyChange({transaction: buildTransaction(), policy, currentRate});

            // Then the selected ID alone does not imply that it was an eligible equivalent match
            expect(result).toMatchObject({rate: {customUnitRateID: 'ONLY_RATE_ID'}, isMatchingRate});
        });

        describe('selection reason', () => {
            it('returns true for a selected rate equivalent to the current rate', () => {
                // Given a selected rate with the same value, currency and unit as the current rate
                const policy = buildDestinationPolicy({MATCHING_RATE_ID: buildRate('MATCHING_RATE_ID', 70)});
                // When checking whether the expense keeps its price
                const result = DistanceRequestUtils.getRateForPolicyChange({transaction: buildTransaction(), policy, currentRate});
                // Then the eligible equivalent rate preserves its price
                expect(result?.isMatchingRate).toBe(true);
            });
            it('returns false for a different default rate', () => {
                // Given the destination default differs from the current rate
                const policy = buildDestinationPolicy({DEFAULT_RATE_ID: defaultRate});
                // When selecting the rate
                const result = DistanceRequestUtils.getRateForPolicyChange({transaction: buildTransaction(), policy, currentRate});
                // Then the expense must be recalculated
                expect(result?.isMatchingRate).toBe(false);
            });
            it('matches the saved P2P rate and unit without a resolved current rate', () => {
                // Given a P2P expense saved in kilometers
                const transaction = buildTransaction({
                    comment: {customUnit: {customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID, defaultP2PRate: 70, distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS}},
                });
                const policy = buildDestinationPolicy({MATCHING_RATE_ID: buildRate('MATCHING_RATE_ID', 70)}, CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS);
                // When selecting its destination rate
                const result = DistanceRequestUtils.getRateForPolicyChange({transaction, policy});
                // Then the saved P2P value is an eligible match
                expect(result?.isMatchingRate).toBe(true);
            });
            it('treats an unknown non-P2P source rate as a fallback', () => {
                // Given a workspace rate that could not be resolved
                const policy = buildDestinationPolicy({DEFAULT_RATE_ID: buildRate('DEFAULT_RATE_ID', 70)});
                // When selecting without a source rate
                const result = DistanceRequestUtils.getRateForPolicyChange({transaction: buildTransaction(), policy});
                // Then no equivalent rate is known
                expect(result?.isMatchingRate).toBe(false);
            });
        });
    });

    describe('getRateDisplayName', () => {
        const baseName = 'Cars & Vans (Diesel/Hybrid) - Up to 1600cc';
        const governmentAttributes = {governmentRate: {sourceRateID: 'GB_2026-06-01', rate: 14, startDate: '2026-06-01'}};

        it('strips a trailing date range suffix from an ended government band', () => {
            // Given an ended government band whose name carries the date range the backend appends for uniqueness
            const rate = {name: `${baseName} - 6/1/26 - 8/31/26`, startDate: '2026-06-01', endDate: '2026-08-31', attributes: governmentAttributes};

            // When getting its display name
            const result = DistanceRequestUtils.getRateDisplayName(rate);

            // Then the suffix is removed, because the date range is already shown next to the name
            expect(result).toBe(baseName);
        });

        it('strips a trailing "From" suffix from a government band', () => {
            // Given an open-ended government band whose name carries a "From" date suffix
            const rate = {name: `${baseName} - From 9/1/26`, startDate: '2026-09-01', attributes: governmentAttributes};

            // When getting its display name
            const result = DistanceRequestUtils.getRateDisplayName(rate);

            // Then the suffix is removed
            expect(result).toBe(baseName);
        });

        it('keeps the suffix on a custom dated rate', () => {
            // Given a custom rate with dates that a user named with a date on purpose, so it has no government rate snapshot
            const rate = {name: 'Summer - 6/1/26 - 8/31/26', startDate: '2026-06-01', endDate: '2026-08-31'};

            // When getting its display name
            const result = DistanceRequestUtils.getRateDisplayName(rate);

            // Then the name is unchanged, because the backend only adds the suffix to government rates
            expect(result).toBe(rate.name);
        });

        it('leaves names that start with a date unchanged', () => {
            // Given a government rate whose name puts the date range first
            const rate = {name: '4/6/26 - 4/5/27 United Kingdom', startDate: '2026-04-06', endDate: '2027-04-05', attributes: governmentAttributes};

            // When getting its display name
            const result = DistanceRequestUtils.getRateDisplayName(rate);

            // Then the name is unchanged, because only a trailing suffix is stripped
            expect(result).toBe(rate.name);
        });

        it('leaves names without a suffix unchanged', () => {
            // Given a government rate whose name has no date suffix
            const rate = {name: baseName, startDate: '2026-09-01', attributes: governmentAttributes};

            // When getting its display name
            const result = DistanceRequestUtils.getRateDisplayName(rate);

            // Then the name is unchanged
            expect(result).toBe(baseName);
        });

        it('ignores a date in the middle of a name', () => {
            // Given a government rate whose name has a date that isn't at the end
            const rate = {name: `${baseName} - 6/1/26 - 8/31/26 (Legacy)`, startDate: '2026-06-01', endDate: '2026-08-31', attributes: governmentAttributes};

            // When getting its display name
            const result = DistanceRequestUtils.getRateDisplayName(rate);

            // Then the name is unchanged
            expect(result).toBe(rate.name);
        });

        it('returns the raw name when stripping would leave it empty', () => {
            // Given a government rate whose whole name is a date suffix
            const rate = {name: ' - 6/1/26 - 8/31/26', startDate: '2026-06-01', endDate: '2026-08-31', attributes: governmentAttributes};

            // When getting its display name
            const result = DistanceRequestUtils.getRateDisplayName(rate);

            // Then the raw name is kept so the rate still has a visible name
            expect(result).toBe(rate.name);
        });
    });

    describe('getRateNameWithDateSuffix', () => {
        const governmentAttributes = {governmentRate: {sourceRateID: 'GB_2026-09-01', rate: 14, startDate: '2026-09-01'}};

        it('appends the hidden date suffix to the edited name', () => {
            // Given a government band whose date suffix is hidden in the editors
            const rate = {name: 'Cars - From 9/1/26', startDate: '2026-09-01', attributes: governmentAttributes};

            // When the user renames it from "Cars" to "Vans"
            const result = DistanceRequestUtils.getRateNameWithDateSuffix(rate, 'Vans');

            // Then the saved name keeps the original suffix, so Onyx and the API still get the full raw name
            expect(result).toBe('Vans - From 9/1/26');
        });

        it('returns the edited name as is when no suffix is hidden', () => {
            // Given a custom dated rate that keeps its date in the editors, because it has no government rate snapshot
            const rate = {name: 'Summer - 6/1/26 - 8/31/26', startDate: '2026-06-01', endDate: '2026-08-31'};

            // When the user renames it
            const result = DistanceRequestUtils.getRateNameWithDateSuffix(rate, 'Winter');

            // Then nothing is appended, because the editors showed the full name
            expect(result).toBe('Winter');
        });

        it('keeps an empty name empty', () => {
            // Given a government band whose date suffix is hidden in the editors
            const rate = {name: 'Cars - From 9/1/26', startDate: '2026-09-01', attributes: governmentAttributes};

            // When the user clears the name
            const result = DistanceRequestUtils.getRateNameWithDateSuffix(rate, '');

            // Then the name stays empty, so the required-name check fails instead of saving only the suffix
            expect(result).toBe('');
        });
    });

    describe('compareRatesByDisplayName', () => {
        const localeCompare: LocaleContextProps['localeCompare'] = (a, b) => a.localeCompare(b);
        const baseName = 'Cars & Vans (Diesel/Hybrid) - Up to 1600cc';
        const governmentAttributes = {governmentRate: {sourceRateID: 'GB_2026-09-01', rate: 14, startDate: '2026-09-01'}};
        const currentBand = {name: `${baseName} - From 9/1/26`, startDate: '2026-09-01', attributes: governmentAttributes};
        const endedBand = {name: `${baseName} - 6/1/26 - 8/31/26`, startDate: '2026-06-01', endDate: '2026-08-31', attributes: governmentAttributes};
        const undatedRate = {name: baseName};
        const otherRate = {name: 'Bicycle', startDate: '2026-01-01'};

        it('sorts by display name, then newest start date first, then rates without a start date last', () => {
            // Given rates where several share the same display name
            const rates = [undatedRate, endedBand, otherRate, currentBand];

            // When sorting them by display name
            const result = [...rates].sort((a, b) => DistanceRequestUtils.compareRatesByDisplayName(a, b, localeCompare));

            // Then the current band sits above its ended band, and the undated rate with the same display name sorts last
            expect(result).toEqual([otherRate, currentBand, endedBand, undatedRate]);
        });

        it('keeps the start date tie-break when the display name order is reversed', () => {
            // Given the same rates
            const rates = [undatedRate, endedBand, otherRate, currentBand];

            // When sorting them by display name in descending order
            const result = [...rates].sort((a, b) => DistanceRequestUtils.compareRatesByDisplayName(a, b, localeCompare, -1));

            // Then only the display name order flips, so the current band still sits above its ended band
            expect(result).toEqual([currentBand, endedBand, undatedRate, otherRate]);
        });
    });
});
