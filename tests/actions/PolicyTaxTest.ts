import {createPolicyTax, deletePolicyTaxes, renamePolicyTax, setPolicyTaxCode, setPolicyTaxesEnabled, updatePolicyTaxValue} from '@libs/actions/TaxRate';

import CONST from '@src/CONST';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import * as Policy from '@src/libs/actions/Policy/Policy';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy as PolicyType, TaxRate} from '@src/types/onyx';
import type {ExpenseRule} from '@src/types/onyx/Policy';

import Onyx from 'react-native-onyx';

import type {MockFetch} from '../utils/TestHelper';

import createRandomPolicy from '../utils/collections/policies';
import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

OnyxUpdateManager();
describe('actions/PolicyTax', () => {
    const fakePolicy: PolicyType = {
        ...createRandomPolicy(0),
        taxRates: CONST.DEFAULT_TAX,
        customUnits: {
            [CONST.CUSTOM_UNITS.NAME_DISTANCE]: {
                name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                customUnitID: 'id_CUSTOM_UNIT_1',
                enabled: true,
                rates: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    id_CUSTOM_UNIT_1: {
                        name: 'Distance',
                        customUnitRateID: 'id_CUSTOM_UNIT_1',
                        enabled: true,
                        currency: 'USD',
                        rate: 67,
                    },
                },
            },
        },
    };
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    let mockFetch: MockFetch;
    beforeEach(() => {
        mockFetch = TestHelper.getGlobalFetchMock();
        global.fetch = mockFetch;
        return Onyx.clear()
            .then(() => Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy))
            .then(waitForBatchedUpdates);
    });

    describe('SetPolicyCustomTaxName', () => {
        it('Set policy`s custom tax name', () => {
            const customTaxName = 'Custom tag name';
            mockFetch?.pause?.();
            Policy.setPolicyCustomTaxName(fakePolicy.id, customTaxName, undefined);
            return waitForBatchedUpdates()
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    expect(policy?.taxRates?.name).toBe(customTaxName);
                                    expect(policy?.taxRates?.pendingFields?.name).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                                    expect(policy?.taxRates?.errorFields).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                )
                .then(mockFetch?.resume)
                .then(waitForBatchedUpdates)
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    expect(policy?.taxRates?.pendingFields?.name).toBeFalsy();
                                    expect(policy?.taxRates?.errorFields).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                );
        });
        it('Reset policy`s custom tax name when API returns an error', () => {
            const customTaxName = 'Custom tag name';
            const originalCustomTaxName = fakePolicy?.taxRates?.name;

            mockFetch?.pause?.();
            Policy.setPolicyCustomTaxName(fakePolicy.id, customTaxName, originalCustomTaxName);
            return waitForBatchedUpdates()
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    expect(policy?.taxRates?.name).toBe(customTaxName);
                                    expect(policy?.taxRates?.pendingFields?.name).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                                    expect(policy?.taxRates?.errorFields).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                )
                .then(() => {
                    mockFetch?.fail?.();
                    return mockFetch?.resume?.() as Promise<unknown>;
                })
                .then(waitForBatchedUpdates)
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    expect(policy?.taxRates?.name).toBe(originalCustomTaxName);
                                    expect(policy?.taxRates?.pendingFields?.name).toBeFalsy();
                                    expect(policy?.taxRates?.errorFields?.name).toBeTruthy();
                                    resolve();
                                },
                            });
                        }),
                );
        });
    });

    describe('SetPolicyCurrencyDefaultTax', () => {
        it('Set policy`s currency default tax', () => {
            const taxCode = 'id_TAX_RATE_1';

            mockFetch?.pause?.();
            Policy.setWorkspaceCurrencyDefault(fakePolicy.id, taxCode, undefined);
            return waitForBatchedUpdates()
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    expect(policy?.taxRates?.defaultExternalID).toBe(taxCode);
                                    expect(policy?.taxRates?.pendingFields?.defaultExternalID).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                                    expect(policy?.taxRates?.errorFields).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                )
                .then(mockFetch?.resume)
                .then(waitForBatchedUpdates)
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    expect(policy?.taxRates?.pendingFields?.defaultExternalID).toBeFalsy();
                                    expect(policy?.taxRates?.errorFields).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                );
        });
        it('Reset policy`s currency default tax when API returns an error', () => {
            const taxCode = 'id_TAX_RATE_1';
            const originalDefaultExternalID = fakePolicy?.taxRates?.defaultExternalID;

            mockFetch?.pause?.();
            Policy.setWorkspaceCurrencyDefault(fakePolicy.id, taxCode, originalDefaultExternalID);
            return waitForBatchedUpdates()
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    expect(policy?.taxRates?.defaultExternalID).toBe(taxCode);
                                    expect(policy?.taxRates?.pendingFields?.defaultExternalID).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                                    expect(policy?.taxRates?.errorFields).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                )
                .then(() => {
                    mockFetch?.fail?.();
                    return mockFetch?.resume?.() as Promise<unknown>;
                })
                .then(waitForBatchedUpdates)
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    expect(policy?.taxRates?.defaultExternalID).toBe(originalDefaultExternalID);
                                    expect(policy?.taxRates?.pendingFields?.defaultExternalID).toBeFalsy();
                                    expect(policy?.taxRates?.errorFields?.defaultExternalID).toBeTruthy();
                                    resolve();
                                },
                            });
                        }),
                );
        });
    });
    describe('SetPolicyForeignCurrencyDefaultTax', () => {
        it('Set policy`s foreign currency default', () => {
            const taxCode = 'id_TAX_RATE_1';

            mockFetch?.pause?.();
            Policy.setForeignCurrencyDefault(fakePolicy.id, taxCode, undefined);
            return waitForBatchedUpdates()
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    expect(policy?.taxRates?.foreignTaxDefault).toBe(taxCode);
                                    expect(policy?.taxRates?.pendingFields?.foreignTaxDefault).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                                    expect(policy?.taxRates?.errorFields).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                )
                .then(mockFetch?.resume)
                .then(waitForBatchedUpdates)
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    // Check if the policy pendingFields was cleared
                                    expect(policy?.taxRates?.pendingFields?.foreignTaxDefault).toBeFalsy();
                                    expect(policy?.taxRates?.errorFields).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                );
        });
        it('Reset policy`s foreign currency default when API returns an error', () => {
            const taxCode = 'id_TAX_RATE_1';
            const originalDefaultForeignCurrencyID = fakePolicy?.taxRates?.foreignTaxDefault;

            mockFetch?.pause?.();
            Policy.setForeignCurrencyDefault(fakePolicy.id, taxCode, originalDefaultForeignCurrencyID);
            return waitForBatchedUpdates()
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    expect(policy?.taxRates?.foreignTaxDefault).toBe(taxCode);
                                    expect(policy?.taxRates?.pendingFields?.foreignTaxDefault).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                                    expect(policy?.taxRates?.errorFields).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                )

                .then(() => {
                    mockFetch?.fail?.();
                    return mockFetch?.resume?.() as Promise<unknown>;
                })
                .then(waitForBatchedUpdates)
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    // Check if the policy pendingFields was cleared
                                    expect(policy?.taxRates?.foreignTaxDefault).toBe(originalDefaultForeignCurrencyID);
                                    expect(policy?.taxRates?.pendingFields?.foreignTaxDefault).toBeFalsy();
                                    expect(policy?.taxRates?.errorFields?.foreignTaxDefault).toBeTruthy();
                                    resolve();
                                },
                            });
                        }),
                );
        });
    });
    describe('CreatePolicyTax', () => {
        it('Create a new tax', () => {
            const newTaxRate: TaxRate = {
                name: 'Tax rate 2',
                value: '2%',
                code: 'id_TAX_RATE_2',
            };

            mockFetch?.pause?.();
            createPolicyTax(fakePolicy.id, newTaxRate);
            return waitForBatchedUpdates()
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    const createdTax = policy?.taxRates?.taxes?.[newTaxRate.code ?? ''];
                                    expect(createdTax?.code).toBe(newTaxRate.code);
                                    expect(createdTax?.name).toBe(newTaxRate.name);
                                    expect(createdTax?.value).toBe(newTaxRate.value);
                                    expect(createdTax?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                                    resolve();
                                },
                            });
                        }),
                )
                .then(mockFetch?.resume)
                .then(waitForBatchedUpdates)
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    const createdTax = policy?.taxRates?.taxes?.[newTaxRate.code ?? ''];
                                    expect(createdTax?.errors).toBeFalsy();
                                    expect(createdTax?.pendingFields).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                );
        });

        it('Remove the optimistic tax if the API returns an error', () => {
            const newTaxRate: TaxRate = {
                name: 'Tax rate 2',
                value: '2%',
                code: 'id_TAX_RATE_2',
            };

            mockFetch?.pause?.();
            createPolicyTax(fakePolicy.id, newTaxRate);
            return waitForBatchedUpdates()
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    const createdTax = policy?.taxRates?.taxes?.[newTaxRate.code ?? ''];
                                    expect(createdTax?.code).toBe(newTaxRate.code);
                                    expect(createdTax?.name).toBe(newTaxRate.name);
                                    expect(createdTax?.value).toBe(newTaxRate.value);
                                    expect(createdTax?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                                    resolve();
                                },
                            });
                        }),
                )
                .then(() => {
                    mockFetch?.fail?.();
                    return mockFetch?.resume?.() as Promise<unknown>;
                })
                .then(waitForBatchedUpdates)
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    const createdTax = policy?.taxRates?.taxes?.[newTaxRate.code ?? ''];
                                    expect(createdTax?.errors).toBeTruthy();
                                    resolve();
                                },
                            });
                        }),
                );
        });
    });
    describe('SetPolicyTaxesEnabled', () => {
        it('Disable policy`s taxes', () => {
            const disableTaxID = 'id_TAX_RATE_1';
            mockFetch?.pause?.();
            setPolicyTaxesEnabled(fakePolicy, [disableTaxID], false);
            return waitForBatchedUpdates()
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    const disabledTax = policy?.taxRates?.taxes?.[disableTaxID];
                                    expect(disabledTax?.isDisabled).toBeTruthy();
                                    expect(disabledTax?.pendingFields?.isDisabled).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                                    expect(disabledTax?.errorFields?.isDisabled).toBeFalsy();

                                    resolve();
                                },
                            });
                        }),
                )
                .then(mockFetch?.resume)
                .then(waitForBatchedUpdates)
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    const disabledTax = policy?.taxRates?.taxes?.[disableTaxID];
                                    expect(disabledTax?.errorFields?.isDisabled).toBeFalsy();
                                    expect(disabledTax?.pendingFields?.isDisabled).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                );
        });

        it('Disable policy`s taxes but API returns an error, then enable policy`s taxes again', () => {
            const disableTaxID = 'id_TAX_RATE_1';
            mockFetch?.pause?.();
            setPolicyTaxesEnabled(fakePolicy, [disableTaxID], false);
            const originalTaxes = {...fakePolicy?.taxRates?.taxes};
            return waitForBatchedUpdates()
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    const disabledTax = policy?.taxRates?.taxes?.[disableTaxID];
                                    expect(disabledTax?.isDisabled).toBeTruthy();
                                    expect(disabledTax?.pendingFields?.isDisabled).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                                    expect(disabledTax?.errorFields?.isDisabled).toBeFalsy();

                                    resolve();
                                },
                            });
                        }),
                )
                .then(() => {
                    mockFetch?.fail?.();
                    return mockFetch?.resume?.() as Promise<unknown>;
                })
                .then(waitForBatchedUpdates)
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    const disabledTax = policy?.taxRates?.taxes?.[disableTaxID];
                                    expect(disabledTax?.isDisabled).toBe(!!originalTaxes[disableTaxID].isDisabled);
                                    expect(disabledTax?.errorFields?.isDisabled).toBeTruthy();
                                    expect(disabledTax?.pendingFields?.isDisabled).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                );
        });
    });

    describe('RenamePolicyTax', () => {
        it('Rename tax', () => {
            const taxID = 'id_TAX_RATE_1';
            const newTaxName = 'Tax rate 1 updated';
            mockFetch?.pause?.();
            // @ts-expect-error - we can send undefined tax rate here for testing
            renamePolicyTax(fakePolicy.id, taxID, newTaxName, fakePolicy?.taxRates?.taxes[taxID]);
            return waitForBatchedUpdates()
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    const updatedTax = policy?.taxRates?.taxes?.[taxID];
                                    expect(updatedTax?.name).toBe(newTaxName);
                                    expect(updatedTax?.pendingFields?.name).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                                    expect(updatedTax?.errorFields?.name).toBeFalsy();

                                    resolve();
                                },
                            });
                        }),
                )
                .then(mockFetch?.resume)
                .then(waitForBatchedUpdates)
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    const updatedTax = policy?.taxRates?.taxes?.[taxID];
                                    expect(updatedTax?.errorFields?.name).toBeFalsy();
                                    expect(updatedTax?.pendingFields?.name).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                );
        });

        it('Rename tax but API returns an error, then recover the original tax`s name', () => {
            const taxID = 'id_TAX_RATE_1';
            const newTaxName = 'Tax rate 1 updated';
            const originalTaxRate = {...fakePolicy?.taxRates?.taxes[taxID]};
            mockFetch?.pause?.();
            // @ts-expect-error - we can send undefined tax rate here for testing
            renamePolicyTax(fakePolicy.id, taxID, newTaxName, fakePolicy?.taxRates?.taxes[taxID]);
            return waitForBatchedUpdates()
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    const updatedTax = policy?.taxRates?.taxes?.[taxID];
                                    expect(updatedTax?.name).toBe(newTaxName);
                                    expect(updatedTax?.pendingFields?.name).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                                    expect(updatedTax?.errorFields?.name).toBeFalsy();

                                    resolve();
                                },
                            });
                        }),
                )
                .then(() => {
                    mockFetch?.fail?.();
                    return mockFetch?.resume?.() as Promise<unknown>;
                })
                .then(waitForBatchedUpdates)
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    const updatedTax = policy?.taxRates?.taxes?.[taxID];
                                    expect(updatedTax?.name).toBe(originalTaxRate.name);
                                    expect(updatedTax?.errorFields?.name).toBeTruthy();
                                    expect(updatedTax?.pendingFields?.name).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                );
        });
    });
    describe('UpdatePolicyTaxValue', () => {
        it('Update tax`s value', () => {
            const taxID = 'id_TAX_RATE_1';
            const newTaxValue = 10;
            const stringTaxValue = `${newTaxValue}%`;
            mockFetch?.pause?.();
            // @ts-expect-error - we can send undefined tax rate here for testing
            updatePolicyTaxValue(fakePolicy.id, taxID, newTaxValue, fakePolicy?.taxRates?.taxes[taxID]);
            return waitForBatchedUpdates()
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    const updatedTax = policy?.taxRates?.taxes?.[taxID];
                                    expect(updatedTax?.value).toBe(stringTaxValue);
                                    expect(updatedTax?.pendingFields?.value).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                                    expect(updatedTax?.errorFields?.value).toBeFalsy();

                                    resolve();
                                },
                            });
                        }),
                )
                .then(mockFetch?.resume)
                .then(waitForBatchedUpdates)
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    const updatedTax = policy?.taxRates?.taxes?.[taxID];
                                    expect(updatedTax?.errorFields?.value).toBeFalsy();
                                    expect(updatedTax?.pendingFields?.value).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                );
        });

        it('Update tax`s value but API returns an error, then recover the original tax`s value', () => {
            const taxID = 'id_TAX_RATE_1';
            const newTaxValue = 10;
            const originalTaxRate = {...fakePolicy?.taxRates?.taxes[taxID]};
            const stringTaxValue = `${newTaxValue}%`;
            mockFetch?.pause?.();
            // @ts-expect-error - we can send undefined tax rate here for testing
            updatePolicyTaxValue(fakePolicy.id, taxID, newTaxValue, fakePolicy?.taxRates?.taxes[taxID]);
            return waitForBatchedUpdates()
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    const updatedTax = policy?.taxRates?.taxes?.[taxID];
                                    expect(updatedTax?.value).toBe(stringTaxValue);
                                    expect(updatedTax?.pendingFields?.value).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                                    expect(updatedTax?.errorFields?.value).toBeFalsy();

                                    resolve();
                                },
                            });
                        }),
                )
                .then(() => {
                    mockFetch?.fail?.();
                    return mockFetch?.resume?.() as Promise<unknown>;
                })
                .then(waitForBatchedUpdates)
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    const updatedTax = policy?.taxRates?.taxes?.[taxID];
                                    expect(updatedTax?.value).toBe(originalTaxRate.value);
                                    expect(updatedTax?.errorFields?.value).toBeTruthy();
                                    expect(updatedTax?.pendingFields?.value).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                );
        });
    });
    describe('DeletePolicyTaxes', () => {
        it('Delete tax that is not foreignTaxDefault', () => {
            // Given an enabled tax that can be deleted without changing the foreign default
            const foreignTaxDefault = fakePolicy?.taxRates?.foreignTaxDefault;
            const taxID = 'id_TAX_RATE_1';

            // When the server response is paused to inspect the rate before deletion completes
            mockFetch?.pause?.();
            deletePolicyTaxes(fakePolicy, [taxID], TestHelper.localeCompare);
            return waitForBatchedUpdates()
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    const taxRates = policy?.taxRates;
                                    const deletedTax = taxRates?.taxes?.[taxID];

                                    // Then the pending tax is disabled so it no longer appears active offline
                                    expect(taxRates?.pendingFields?.foreignTaxDefault).toBeFalsy();
                                    expect(taxRates?.foreignTaxDefault).toBe(foreignTaxDefault);
                                    expect(deletedTax?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
                                    expect(deletedTax?.isDisabled).toBe(true);
                                    expect(deletedTax?.errors).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                )
                .then(mockFetch?.resume)
                .then(waitForBatchedUpdates)
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    const taxRates = policy?.taxRates;
                                    const deletedTax = taxRates?.taxes?.[taxID];
                                    expect(taxRates?.pendingFields?.foreignTaxDefault).toBeFalsy();
                                    expect(deletedTax).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                );
        });

        it('Delete tax that is foreignTaxDefault', () => {
            const taxID = 'id_TAX_RATE_1';
            const firstTaxID = 'id_TAX_EXEMPT';

            const fakePolicyWithForeignTaxDefault: PolicyType = {
                ...fakePolicy,
                taxRates: {
                    ...CONST.DEFAULT_TAX,
                    foreignTaxDefault: 'id_TAX_RATE_1',
                },
            };
            mockFetch?.pause?.();
            deletePolicyTaxes(fakePolicyWithForeignTaxDefault, [taxID], TestHelper.localeCompare);
            return waitForBatchedUpdates()
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicyWithForeignTaxDefault.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    const taxRates = policy?.taxRates;
                                    const deletedTax = taxRates?.taxes?.[taxID];
                                    expect(taxRates?.pendingFields?.foreignTaxDefault).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                                    expect(taxRates?.foreignTaxDefault).toBe(firstTaxID);
                                    expect(deletedTax?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
                                    expect(deletedTax?.errors).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                )
                .then(mockFetch?.resume)
                .then(waitForBatchedUpdates)
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicyWithForeignTaxDefault.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    const taxRates = policy?.taxRates;
                                    const deletedTax = taxRates?.taxes?.[taxID];
                                    expect(taxRates?.pendingFields?.foreignTaxDefault).toBeFalsy();
                                    expect(deletedTax).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                );
        });

        it('restores each tax enabled state when bulk deletion fails', async () => {
            // Given one disabled rate and two enabled rates, one with no saved switch state
            const taxIDs = ['implicitEnabledTax', 'explicitEnabledTax', 'disabledTax'];
            const policyWithMixedTaxes: PolicyType = {
                ...fakePolicy,
                taxRates: {
                    ...CONST.DEFAULT_TAX,
                    taxes: {
                        ...CONST.DEFAULT_TAX.taxes,
                        implicitEnabledTax: {name: 'Implicit enabled tax', value: '5%'},
                        explicitEnabledTax: {name: 'Explicit enabled tax', value: '10%', isDisabled: false},
                        disabledTax: {name: 'Disabled tax', value: '15%', isDisabled: true},
                    },
                },
            };
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}` as const;
            await Onyx.set(policyKey, policyWithMixedTaxes);

            // When the server response is paused to inspect all three rates before deletion completes
            mockFetch.pause();
            deletePolicyTaxes(policyWithMixedTaxes, taxIDs, TestHelper.localeCompare);
            await waitForBatchedUpdates();

            // Then no selected rate appears active while the request is pending offline
            const pendingPolicy = await getOnyxValue(policyKey);
            for (const taxID of taxIDs) {
                expect(pendingPolicy?.taxRates?.taxes[taxID]?.isDisabled).toBe(true);
                expect(pendingPolicy?.taxRates?.taxes[taxID]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
            }
            expect(pendingPolicy?.taxRates?.taxes.id_TAX_RATE_1).toEqual(CONST.DEFAULT_TAX.taxes.id_TAX_RATE_1);

            mockFetch.fail();
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the rollback restores each rate separately so a failed deletion cannot enable a disabled rate
            const restoredPolicy = await getOnyxValue(policyKey);
            expect(restoredPolicy?.taxRates?.taxes.implicitEnabledTax?.isDisabled).toBe(false);
            expect(restoredPolicy?.taxRates?.taxes.explicitEnabledTax?.isDisabled).toBe(false);
            expect(restoredPolicy?.taxRates?.taxes.disabledTax?.isDisabled).toBe(true);
            for (const taxID of taxIDs) {
                expect(restoredPolicy?.taxRates?.taxes[taxID]?.pendingAction).toBeFalsy();
                expect(restoredPolicy?.taxRates?.taxes[taxID]?.errors).toBeTruthy();
            }
        });

        it('Delete tax that is not foreignTaxDefault but API return an error, then recover the deleted tax', () => {
            // Given a tax with no saved switch state, which means the rate is enabled
            const foreignTaxDefault = fakePolicy?.taxRates?.foreignTaxDefault;
            const taxID = 'id_TAX_RATE_1';

            // When a delete request fails after the app applies the pending state
            mockFetch?.pause?.();
            deletePolicyTaxes(fakePolicy, [taxID], TestHelper.localeCompare);
            return waitForBatchedUpdates()
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    const taxRates = policy?.taxRates;
                                    const deletedTax = taxRates?.taxes?.[taxID];
                                    expect(taxRates?.pendingFields?.foreignTaxDefault).toBeFalsy();
                                    expect(taxRates?.foreignTaxDefault).toBe(foreignTaxDefault);
                                    expect(deletedTax?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
                                    expect(deletedTax?.errors).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                )
                .then(() => {
                    mockFetch?.fail?.();
                    return mockFetch?.resume?.() as Promise<unknown>;
                })
                .then(waitForBatchedUpdates)
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    const taxRates = policy?.taxRates;
                                    const deletedTax = taxRates?.taxes?.[taxID];
                                    expect(taxRates?.pendingFields?.foreignTaxDefault).toBeFalsy();
                                    expect(deletedTax?.pendingAction).toBeFalsy();

                                    // Then the rate is enabled again because it was enabled before the request
                                    expect(deletedTax?.isDisabled).toBe(false);
                                    expect(deletedTax?.errors).toBeTruthy();
                                    resolve();
                                },
                            });
                        }),
                );
        });
    });
    describe('SetPolicyTaxCode', () => {
        const oldTaxCode = 'id_TAX_RATE_1';
        const newTaxCode = 'id_TAX_RATE_2';
        const oldTaxRateName = fakePolicy?.taxRates?.taxes[oldTaxCode]?.name;

        // Release any request a test left paused, so it doesn't hold up the queue for the next test
        afterEach(() => (mockFetch?.resume?.() as Promise<unknown>).then(waitForBatchedUpdates));

        it('Set policy`s tax code', () => {
            mockFetch?.pause?.();
            const distanceRateCustomUnit = fakePolicy?.customUnits?.[CONST.CUSTOM_UNITS.NAME_DISTANCE];

            setPolicyTaxCode(
                fakePolicy.id,
                oldTaxCode,
                newTaxCode,
                // @ts-expect-error - we can send undefined tax rate here for testing
                fakePolicy?.taxRates?.taxes[oldTaxCode],
                fakePolicy?.taxRates?.foreignTaxDefault,
                fakePolicy?.taxRates?.defaultExternalID,
                distanceRateCustomUnit,
            );

            return waitForBatchedUpdates().then(
                () =>
                    new Promise<void>((resolve) => {
                        const connection = Onyx.connect({
                            key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                            callback: (policy) => {
                                connection.unsubscribe();
                                const taxRates = policy?.taxRates;
                                const updatedTaxRate = taxRates?.taxes?.[newTaxCode];

                                // We expected to have a new tax rate with the new tax code
                                expect(updatedTaxRate).toBeDefined();
                                expect(updatedTaxRate?.previousTaxCode).toBe(oldTaxCode);
                                // The old code is appended to the rename history so expenses still referencing it resolve to this rate
                                expect(updatedTaxRate?.previousTaxCodes).toEqual([oldTaxCode]);
                                expect(updatedTaxRate?.name).toBe(oldTaxRateName);
                                resolve();
                            },
                        });
                    }),
            );
        });

        it('updates only distance rates that reference the renamed tax code', async () => {
            // Given two distance rates that use different tax codes
            const customUnitID = 'distance';
            const matchingRateID = 'standard';
            const otherRateID = 'reduced';
            const otherTaxCode = 'id_TAX_EXEMPT';
            const distanceRateCustomUnit = {
                name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                customUnitID,
                rates: {
                    [matchingRateID]: {customUnitRateID: matchingRateID, attributes: {taxRateExternalID: oldTaxCode}},
                    [otherRateID]: {customUnitRateID: otherRateID, attributes: {taxRateExternalID: otherTaxCode}},
                },
            };
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}` as const;
            await Onyx.merge(policyKey, {customUnits: {[customUnitID]: distanceRateCustomUnit}});

            // When the tax code is renamed while the request is still pending
            mockFetch.pause();
            setPolicyTaxCode(fakePolicy.id, oldTaxCode, newTaxCode, {name: 'Standard tax', value: '10%'}, undefined, undefined, distanceRateCustomUnit);
            await waitForBatchedUpdates();

            // Then the matching rate resolves to the new code without affecting the other rate
            const policy = await getOnyxValue(policyKey);
            const rates = policy?.customUnits?.[customUnitID]?.rates;
            expect(rates?.[matchingRateID]?.attributes?.taxRateExternalID).toBe(newTaxCode);
            expect(rates?.[otherRateID]).toEqual(distanceRateCustomUnit.rates[otherRateID]);
        });

        describe('expense rules', () => {
            const buildRule = (categoryName: string, taxID: string): ExpenseRule => ({
                // eslint-disable-next-line @typescript-eslint/naming-convention
                tax: {field_id_TAX: {externalID: taxID}},
                applyWhen: [{condition: CONST.POLICY.RULE_CONDITIONS.MATCHES, field: CONST.POLICY.FIELDS.CATEGORY, value: categoryName}],
            });
            const expenseRules = [buildRule('Travel', oldTaxCode), buildRule('Meals', 'id_TAX_EXEMPT')];

            const renameTaxCode = () =>
                setPolicyTaxCode(
                    fakePolicy.id,
                    oldTaxCode,
                    newTaxCode,
                    // @ts-expect-error - we can send undefined tax rate here for testing
                    fakePolicy?.taxRates?.taxes[oldTaxCode],
                    fakePolicy?.taxRates?.foreignTaxDefault,
                    fakePolicy?.taxRates?.defaultExternalID,
                    undefined,
                    expenseRules,
                );

            beforeEach(() => Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, {rules: {expenseRules}}).then(waitForBatchedUpdates));

            it('moves the rules that referenced the old tax code onto the new one', async () => {
                // Given a category tax default rule on the old code and another on a different code, with the request held so only optimistic data applies
                mockFetch?.pause?.();

                // When the tax code is renamed
                renameTaxCode();
                await waitForBatchedUpdates();

                // Then only the rule on the old code points at the new code, mirroring the back end, so its tax rate still resolves
                const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);
                expect(policy?.rules?.expenseRules).toEqual([buildRule('Travel', newTaxCode), buildRule('Meals', 'id_TAX_EXEMPT')]);
            });

            it('restores the rules when the request fails', async () => {
                // Given a tax code rename that has moved the rules onto the new code optimistically
                mockFetch?.pause?.();
                renameTaxCode();
                await waitForBatchedUpdates();

                // When the server rejects the rename
                mockFetch?.fail?.();
                await mockFetch?.resume?.();
                await waitForBatchedUpdates();

                // Then the rules point at the old code again, matching the tax rate that the failure data restores
                const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);
                expect(policy?.rules?.expenseRules).toEqual(expenseRules);
            });
        });
    });
});
