/* eslint-disable rulesdir/no-multiple-api-calls -- Each test invokes one action; the rule's ancestor scan combines otherwise independent tests. */
import {
    clearPerDiemRateError,
    clearPolicyPerDiemRatesErrorFields,
    deleteWorkspacePerDiemRates,
    editPerDiemRateAmount,
    editPerDiemRateCurrency,
    editPerDiemRateDestination,
    editPerDiemRateSubrate,
} from '@libs/actions/Policy/PerDiem';
import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';

import CONST from '@src/CONST';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CustomUnit, Rate} from '@src/types/onyx/Policy';

import Onyx from 'react-native-onyx';

import type {MockFetch} from '../utils/TestHelper';

import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const customUnitID = 'custom-unit';
const rateID = 'destination-one';
const unchangedRateID = 'destination-two';
const unchangedSubRateID = 'breakfast-two';
const currentRate: Rate = {
    customUnitRateID: rateID,
    name: 'Destination One',
    currency: 'USD',
    enabled: true,
    rate: 0,
    subRates: [
        {id: 'breakfast', name: 'Breakfast', rate: 1700},
        {id: 'lunch', name: 'Lunch', rate: 1904},
    ],
};
const customUnit: CustomUnit = {
    customUnitID,
    name: 'Per Diem International',
    enabled: true,
    rates: {
        [rateID]: currentRate,
        [unchangedRateID]: {
            customUnitRateID: unchangedRateID,
            name: 'Destination Two',
            currency: 'USD',
            enabled: true,
            rate: 0,
            subRates: [{id: unchangedSubRateID, name: 'Breakfast', rate: 2000}],
        },
    },
};

function getSelectedSubRates(unit: CustomUnit) {
    return Object.values(unit.rates).flatMap((rate) =>
        (rate.subRates ?? []).map((subRate) => ({
            destination: rate.name ?? '',
            subRateName: subRate.name,
            rate: subRate.rate,
            currency: rate.currency ?? 'USD',
            rateID: rate.customUnitRateID,
            subRateID: subRate.id,
        })),
    );
}

function getRatesWithClearedErrors(unit: CustomUnit) {
    return Object.fromEntries(Object.entries(unit.rates).map(([id, rate]) => [id, {...rate, errorFields: {}}]));
}

OnyxUpdateManager();
describe('actions/Policy/PerDiem', () => {
    let mockFetch: MockFetch;

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(async () => {
        mockFetch = TestHelper.getGlobalFetchMock();
        mockFetch.succeed();
        global.fetch = mockFetch;
        await Onyx.clear();
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}policy`, {
            id: 'policy',
            customUnits: {[customUnitID]: customUnit},
        });
        await waitForBatchedUpdates();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('sends only the changed rate when editing a destination', () => {
        // Given a Per Diem custom unit with multiple destinations.
        const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

        // When one destination is renamed.
        editPerDiemRateDestination('policy', rateID, customUnit, 'Updated Destination');

        // Then only that destination is sent and optimistically updated.
        expect(writeSpy).toHaveBeenCalledTimes(1);
        const updatedRate = {...currentRate, name: 'Updated Destination'};
        expect(writeSpy).toHaveBeenCalledWith(
            WRITE_COMMANDS.UPDATE_WORKSPACE_CUSTOM_UNIT,
            {
                policyID: 'policy',
                customUnitID,
                customUnitRate: JSON.stringify(updatedRate),
            },
            expect.objectContaining({
                optimisticData: [
                    expect.objectContaining({
                        value: expect.objectContaining({
                            customUnits: {
                                [customUnitID]: {
                                    errorFields: {deleteRates: null},
                                    rates: {
                                        [rateID]: expect.objectContaining({name: 'Updated Destination'}),
                                    },
                                },
                            },
                        }),
                    }),
                ],
            }),
        );
    });

    it('sends only the changed rate when editing a subrate name', () => {
        // Given a Per Diem custom unit with multiple destinations and subrates.
        const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

        // When one subrate is renamed.
        editPerDiemRateSubrate('policy', rateID, 'breakfast', customUnit, 'Morning meal');

        // Then only its parent destination is sent.
        const updatedRate = {
            ...currentRate,
            subRates: [
                {id: 'breakfast', name: 'Morning meal', rate: 1700},
                {id: 'lunch', name: 'Lunch', rate: 1904},
            ],
        };
        expect(writeSpy).toHaveBeenCalledWith(
            WRITE_COMMANDS.UPDATE_WORKSPACE_CUSTOM_UNIT,
            {policyID: 'policy', customUnitID, customUnitRate: JSON.stringify(updatedRate)},
            expect.any(Object),
        );
    });

    it('sends only the changed rate when editing an amount', () => {
        // Given a Per Diem custom unit with multiple destinations and subrates.
        const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

        // When one subrate amount is changed.
        editPerDiemRateAmount('policy', rateID, 'breakfast', customUnit, 1701);

        // Then only its parent destination is sent.
        const updatedRate = {
            ...currentRate,
            subRates: [
                {id: 'breakfast', name: 'Breakfast', rate: 1701},
                {id: 'lunch', name: 'Lunch', rate: 1904},
            ],
        };
        expect(writeSpy).toHaveBeenCalledWith(
            WRITE_COMMANDS.UPDATE_WORKSPACE_CUSTOM_UNIT,
            {policyID: 'policy', customUnitID, customUnitRate: JSON.stringify(updatedRate)},
            expect.any(Object),
        );
    });

    it('sends only the changed rate when editing a currency', () => {
        // Given a Per Diem custom unit with multiple destinations.
        const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

        // When one destination's currency is changed.
        editPerDiemRateCurrency('policy', rateID, customUnit, 'EUR');

        // Then only that destination is sent.
        const updatedRate = {...currentRate, currency: 'EUR'};
        expect(writeSpy).toHaveBeenCalledWith(
            WRITE_COMMANDS.UPDATE_WORKSPACE_CUSTOM_UNIT,
            {policyID: 'policy', customUnitID, customUnitRate: JSON.stringify(updatedRate)},
            expect.any(Object),
        );
    });

    it('restores the previous subrate and attaches the error to the edited row when an edit fails', async () => {
        // Given a Per Diem destination stored in Onyx and a paused API request.
        mockFetch.pause();

        // When the Breakfast amount is optimistically updated and the request fails.
        editPerDiemRateAmount('policy', rateID, 'breakfast', customUnit, 1701);
        await waitForBatchedUpdates();
        let policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        expect(policy?.customUnits?.[customUnitID]?.rates?.[rateID]?.subRates?.[0].rate).toBe(1701);

        mockFetch.fail();
        await mockFetch.resume();
        await waitForBatchedUpdates();

        // Then the previous amount is restored and only the edited subrate receives the error.
        policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        const failedRate = policy?.customUnits?.[customUnitID]?.rates?.[rateID];
        expect(failedRate?.subRates?.[0].rate).toBe(currentRate.subRates?.[0].rate);
        expect(failedRate?.pendingAction).toBeFalsy();
        expect(failedRate?.errors).toBeFalsy();
        expect(failedRate?.errorFields?.breakfast).toBeTruthy();
        expect(failedRate?.errorFields?.lunch).toBeFalsy();

        clearPerDiemRateError('policy', customUnitID, rateID, 'breakfast');
        await waitForBatchedUpdates();
        policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        expect(policy?.customUnits?.[customUnitID]?.rates?.[rateID]?.errorFields?.breakfast).toBeFalsy();
    });

    it('sends compact updates and IDs for a mixed Per Diem deletion', () => {
        // Given selected subrates that partially update one destination and remove another.
        const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

        // When the selected subrates are deleted.
        deleteWorkspacePerDiemRates('policy', customUnit, [
            {
                destination: 'Destination One',
                subRateName: 'Breakfast',
                rate: 1700,
                currency: 'USD',
                rateID,
                subRateID: 'breakfast',
            },
            {
                destination: 'Destination Two',
                subRateName: 'Breakfast',
                rate: 2000,
                currency: 'USD',
                rateID: unchangedRateID,
                subRateID: 'breakfast-two',
            },
        ]);

        // Then the request contains only the remaining parent and deleted destination ID.
        const updatedRate = {
            ...currentRate,
            subRates: [{id: 'lunch', name: 'Lunch', rate: 1904}],
        };
        expect(writeSpy).toHaveBeenCalledWith(
            WRITE_COMMANDS.UPDATE_WORKSPACE_CUSTOM_UNIT,
            {
                policyID: 'policy',
                customUnitID,
                customUnitRateIDs: JSON.stringify([unchangedRateID]),
                customUnitRateUpdates: JSON.stringify([updatedRate]),
            },
            expect.objectContaining({
                optimisticData: [
                    expect.objectContaining({
                        value: {
                            customUnits: {
                                [customUnitID]: {
                                    rates: {
                                        [rateID]: {
                                            subRates: [{...currentRate.subRates?.[0], pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}, currentRate.subRates?.[1]],
                                            errors: null,
                                            errorFields: {breakfast: null},
                                        },
                                        [unchangedRateID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, errors: null, errorFields: {[unchangedSubRateID]: null}},
                                    },
                                    errorFields: {deleteRates: null},
                                },
                            },
                        },
                    }),
                ],
            }),
        );
    });

    it('uses the compact clear-all mode when every Per Diem row is selected', () => {
        // Given every subrate in the custom unit is selected.
        const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

        // When all rows are deleted.
        deleteWorkspacePerDiemRates('policy', customUnit, [
            {
                destination: 'Destination One',
                subRateName: 'Breakfast',
                rate: 1700,
                currency: 'USD',
                rateID,
                subRateID: 'breakfast',
            },
            {
                destination: 'Destination One',
                subRateName: 'Lunch',
                rate: 1904,
                currency: 'USD',
                rateID,
                subRateID: 'lunch',
            },
            {
                destination: 'Destination Two',
                subRateName: 'Breakfast',
                rate: 2000,
                currency: 'USD',
                rateID: unchangedRateID,
                subRateID: 'breakfast-two',
            },
        ]);

        // Then the request uses the constant-size clear-all flag and omits rate data.
        expect(writeSpy).toHaveBeenCalledWith(
            WRITE_COMMANDS.UPDATE_WORKSPACE_CUSTOM_UNIT,
            {policyID: 'policy', customUnitID, deleteAllRates: true},
            expect.objectContaining({
                optimisticData: [
                    expect.objectContaining({
                        value: {
                            customUnits: {
                                [customUnitID]: {
                                    rates: {
                                        [rateID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, errors: null, errorFields: {breakfast: null, lunch: null}},
                                        [unchangedRateID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, errors: null, errorFields: {[unchangedSubRateID]: null}},
                                    },
                                    errorFields: {deleteRates: null},
                                },
                            },
                        },
                    }),
                ],
            }),
        );
    });

    it('deletes a fully selected destination by ID instead of clearing all rates when another destination remains', () => {
        // Given every subrate of one destination is selected while another destination stays unselected.
        const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

        // When the selected rows are deleted.
        deleteWorkspacePerDiemRates('policy', customUnit, [
            {
                destination: 'Destination One',
                subRateName: 'Breakfast',
                rate: 1700,
                currency: 'USD',
                rateID,
                subRateID: 'breakfast',
            },
            {
                destination: 'Destination One',
                subRateName: 'Lunch',
                rate: 1904,
                currency: 'USD',
                rateID,
                subRateID: 'lunch',
            },
        ]);

        // Then only that destination is removed by ID, because clearing all rates would also delete the unselected destination.
        expect(writeSpy).toHaveBeenCalledWith(
            WRITE_COMMANDS.UPDATE_WORKSPACE_CUSTOM_UNIT,
            {policyID: 'policy', customUnitID, customUnitRateIDs: JSON.stringify([rateID])},
            expect.objectContaining({
                optimisticData: [
                    expect.objectContaining({
                        value: {
                            customUnits: {
                                [customUnitID]: {
                                    rates: {[rateID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, errors: null, errorFields: {breakfast: null, lunch: null}}},
                                    errorFields: {deleteRates: null},
                                },
                            },
                        },
                    }),
                ],
            }),
        );
    });

    it('keeps every destination pending deletion and restores them when clearing all rates fails', async () => {
        // Given multiple destinations and a paused request so the optimistic state can be checked.
        mockFetch.pause();
        const selectedSubRates = getSelectedSubRates(customUnit);

        // When every row is deleted, every destination remains available for offline feedback.
        deleteWorkspacePerDiemRates('policy', customUnit, selectedSubRates);
        await waitForBatchedUpdates();
        let policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        expect(policy?.customUnits?.[customUnitID]?.rates?.[rateID]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
        expect(policy?.customUnits?.[customUnitID]?.rates?.[unchangedRateID]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
        expect(policy?.customUnits?.[customUnitID]?.rates?.[rateID]?.subRates).toEqual(currentRate.subRates);
        expect(policy?.customUnits?.[customUnitID]?.errorFields?.deleteRates).toBeFalsy();

        mockFetch.fail();
        await mockFetch.resume();
        await waitForBatchedUpdates();

        // Then failure restores every rate unchanged, with one dismissible bulk error.
        policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        const restoredRates = policy?.customUnits?.[customUnitID]?.rates;
        expect(Array.isArray(restoredRates)).toBe(false);
        expect(Object.keys(restoredRates ?? {})).toEqual(Object.keys(customUnit.rates));
        expect(restoredRates?.[rateID]?.subRates).toEqual(currentRate.subRates);
        expect(restoredRates?.[rateID]?.pendingAction).toBeFalsy();
        expect(restoredRates?.[unchangedRateID]).toEqual(getRatesWithClearedErrors(customUnit)[unchangedRateID]);
        expect(restoredRates).toEqual(getRatesWithClearedErrors(customUnit));
        expect(Object.values(policy?.customUnits?.[customUnitID]?.errorFields?.deleteRates ?? {})).toEqual(['workspace.perDiem.deleteRatesError']);

        clearPolicyPerDiemRatesErrorFields('policy', customUnitID, {deleteRates: null});
        await waitForBatchedUpdates();
        policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        expect(policy?.customUnits?.[customUnitID]?.errorFields?.deleteRates).toBeFalsy();
        expect(policy?.customUnits?.[customUnitID]?.rates).toEqual(getRatesWithClearedErrors(customUnit));
    });

    it('restores a mixed bulk selection without replacing unrelated errors', async () => {
        // Given a partial destination and a complete destination selected, plus an unrelated settings error.
        const unrelatedError = {existingError: 'Existing settings error'};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy`, {
            customUnits: {[customUnitID]: {errorFields: {defaultCategory: unrelatedError}}},
        });
        const selectedSubRates = getSelectedSubRates(customUnit).filter((subRate) => subRate.subRateID !== 'lunch');
        mockFetch.pause();

        // When the mixed deletion fails.
        deleteWorkspacePerDiemRates('policy', customUnit, selectedSubRates);
        await waitForBatchedUpdates();
        let policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        expect(policy?.customUnits?.[customUnitID]?.rates?.[rateID]?.subRates).toEqual([
            {...currentRate.subRates?.[0], pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
            currentRate.subRates?.[1],
        ]);
        expect(policy?.customUnits?.[customUnitID]?.rates?.[unchangedRateID]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
        mockFetch.fail();
        await mockFetch.resume();
        await waitForBatchedUpdates();

        // Then every affected rate returns without deletion row errors, and dismissal preserves the other error.
        policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        expect(policy?.customUnits?.[customUnitID]?.rates).toEqual(getRatesWithClearedErrors(customUnit));
        expect(Object.keys(policy?.customUnits?.[customUnitID]?.errorFields?.deleteRates ?? {})).toHaveLength(1);
        clearPolicyPerDiemRatesErrorFields('policy', customUnitID, {deleteRates: null});
        await waitForBatchedUpdates();
        policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        expect(policy?.customUnits?.[customUnitID]?.errorFields?.deleteRates).toBeFalsy();
        expect(policy?.customUnits?.[customUnitID]?.errorFields?.defaultCategory).toEqual(unrelatedError);
        expect(policy?.customUnits?.[customUnitID]?.rates).toEqual(getRatesWithClearedErrors(customUnit));
    });

    it.each([false, true])('does not restore selected row errors after a failed bulk retry (deleteAll=%s)', async (deleteAll) => {
        // Given a failed single-row deletion, plus errors on rows outside a partial bulk selection.
        const otherRateID = 'destination-three';
        const otherRate: Rate = {...customUnit.rates[unchangedRateID], customUnitRateID: otherRateID, name: 'Destination Three'};
        const unit: CustomUnit = {...customUnit, rates: {...customUnit.rates, [otherRateID]: otherRate}};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy`, {customUnits: {[customUnitID]: unit}});
        mockFetch.fail();
        deleteWorkspacePerDiemRates(
            'policy',
            unit,
            getSelectedSubRates(unit).filter((subRate) => subRate.rateID === rateID && subRate.subRateID === 'breakfast'),
        );
        await waitForBatchedUpdates();
        const unrelatedError = {existingError: 'Existing row error'};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy`, {
            customUnits: {
                [customUnitID]: {
                    rates: {[rateID]: {errorFields: {lunch: unrelatedError}}, [otherRateID]: {errorFields: {[unchangedSubRateID]: unrelatedError}}},
                    errorFields: {defaultCategory: unrelatedError},
                },
            },
        });
        let policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        const failedUnit = policy?.customUnits?.[customUnitID];
        expect(failedUnit?.rates?.[rateID]?.errorFields?.breakfast).toBeTruthy();
        const selectedRows = getSelectedSubRates(unit).filter((subRate) => deleteAll || (subRate.rateID !== otherRateID && subRate.subRateID !== 'lunch'));

        // When the row is retried in a bulk request, both the optimistic state and rollback should supersede its old error.
        mockFetch.pause();
        deleteWorkspacePerDiemRates('policy', failedUnit, selectedRows);
        await waitForBatchedUpdates();
        const optimisticPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        await mockFetch.resume();
        await waitForBatchedUpdates();
        policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        expect(Object.values(policy?.customUnits?.[customUnitID]?.errorFields?.deleteRates ?? {})).toEqual(['workspace.perDiem.deleteRatesError']);
        clearPolicyPerDiemRatesErrorFields('policy', customUnitID, {deleteRates: null});
        await waitForBatchedUpdates();
        const dismissedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);

        // Then selected errors stay cleared even after dismissal, without discarding unrelated row or settings errors.
        for (const snapshot of [optimisticPolicy, policy, dismissedPolicy]) {
            const snapshotUnit = snapshot?.customUnits?.[customUnitID];
            for (const row of selectedRows) {
                expect(snapshotUnit?.rates?.[row.rateID]?.errorFields?.[row.subRateID]).toBeFalsy();
            }
            expect(snapshotUnit?.errorFields?.defaultCategory).toEqual(unrelatedError);
            if (!deleteAll) {
                expect(snapshotUnit?.rates?.[rateID]?.errorFields?.lunch).toEqual(unrelatedError);
                expect(snapshotUnit?.rates?.[otherRateID]?.errorFields?.['breakfast-two']).toEqual(unrelatedError);
            }
        }
        expect(dismissedPolicy?.customUnits?.[customUnitID]?.errorFields?.deleteRates).toBeFalsy();
        for (const rate of Object.values(unit.rates)) {
            expect(dismissedPolicy?.customUnits?.[customUnitID]?.rates?.[rate.customUnitRateID]?.subRates).toEqual(rate.subRates);
        }
    });

    it.each([true, false])('clears the previous bulk error when retrying with success=%s', async (shouldSucceed) => {
        // Given a previous bulk failure that has not been dismissed.
        const selectedSubRates = getSelectedSubRates(customUnit);
        mockFetch.fail();
        deleteWorkspacePerDiemRates('policy', customUnit, selectedSubRates);
        await waitForBatchedUpdates();
        let policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        expect(policy?.customUnits?.[customUnitID]?.errorFields?.deleteRates).toBeTruthy();
        mockFetch.pause();

        // When the user retries, the previous error clears before the response arrives.
        deleteWorkspacePerDiemRates('policy', customUnit, selectedSubRates);
        await waitForBatchedUpdates();
        policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        expect(policy?.customUnits?.[customUnitID]?.errorFields?.deleteRates).toBeFalsy();
        if (shouldSucceed) {
            mockFetch.succeed();
        } else {
            mockFetch.fail();
        }
        await mockFetch.resume();
        await waitForBatchedUpdates();

        // Then success leaves no error, while another failure shows only one new error and restores the rates.
        policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        expect(Object.keys(policy?.customUnits?.[customUnitID]?.errorFields?.deleteRates ?? {})).toHaveLength(shouldSucceed ? 0 : 1);
        expect(policy?.customUnits?.[customUnitID]?.rates).toEqual(shouldSucceed ? [] : getRatesWithClearedErrors(customUnit));
    });

    describe.each(['delete', 'edit'] as const)('single-row %s after a bulk failure', (operation) => {
        it.each([true, false])('clears stale bulk feedback with success=%s', async (shouldSucceed) => {
            // Given a bulk failure that has not been dismissed and an unrelated settings error that must survive the next action.
            const unrelatedError = {existingError: 'Existing settings error'};
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy`, {
                customUnits: {[customUnitID]: {errorFields: {defaultCategory: unrelatedError}}},
            });
            mockFetch.fail();
            deleteWorkspacePerDiemRates('policy', customUnit, getSelectedSubRates(customUnit));
            await waitForBatchedUpdates();
            let policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
            expect(policy?.customUnits?.[customUnitID]?.errorFields?.deleteRates).toBeTruthy();
            mockFetch.pause();

            // When a different action starts, stale bulk feedback should clear before its response arrives.
            if (operation === 'delete') {
                deleteWorkspacePerDiemRates(
                    'policy',
                    policy?.customUnits?.[customUnitID],
                    getSelectedSubRates(customUnit).filter((subRate) => subRate.subRateID === 'breakfast'),
                );
            } else {
                editPerDiemRateAmount('policy', rateID, 'breakfast', policy?.customUnits?.[customUnitID], 2200);
            }
            await waitForBatchedUpdates();
            policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
            expect(policy?.customUnits?.[customUnitID]?.errorFields?.deleteRates).toBeFalsy();
            expect(policy?.customUnits?.[customUnitID]?.errorFields?.defaultCategory).toEqual(unrelatedError);
            if (shouldSucceed) {
                mockFetch.succeed();
            } else {
                mockFetch.fail();
            }
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the old banner stays cleared, and failure belongs only to the row involved in the new action.
            policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
            const unit = policy?.customUnits?.[customUnitID];
            const rate = unit?.rates?.[rateID];
            expect(unit?.errorFields?.deleteRates).toBeFalsy();
            expect(unit?.errorFields?.defaultCategory).toEqual(unrelatedError);
            expect(unit?.rates?.[unchangedRateID]).toEqual(getRatesWithClearedErrors(customUnit)[unchangedRateID]);
            expect(rate?.subRates).toEqual(
                operation === 'delete' && shouldSucceed
                    ? [{id: 'lunch', name: 'Lunch', rate: 1904}]
                    : [
                          {id: 'breakfast', name: 'Breakfast', rate: operation === 'edit' && shouldSucceed ? 2200 : 1700},
                          {id: 'lunch', name: 'Lunch', rate: 1904},
                      ],
            );
            expect(!!rate?.errorFields?.breakfast).toBe(!shouldSucceed);
            expect(rate?.errorFields?.lunch).toBeFalsy();
        });
    });

    it('keeps a single-row error when the selection contains the same row twice', async () => {
        // Given a duplicated selection that still represents only one deleted row.
        const selectedSubRates = getSelectedSubRates(customUnit).filter((subRate) => subRate.subRateID === 'breakfast');
        mockFetch.fail();

        // When the request fails, duplicate entries must not turn it into a bulk failure.
        deleteWorkspacePerDiemRates('policy', customUnit, [...selectedSubRates, ...selectedSubRates]);
        await waitForBatchedUpdates();

        // Then both sibling subrates remain and only the selected row receives feedback.
        const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        const restoredUnit = policy?.customUnits?.[customUnitID];
        expect(restoredUnit?.rates?.[rateID]?.subRates).toEqual(currentRate.subRates);
        expect(restoredUnit?.rates?.[rateID]?.errorFields?.breakfast).toBeTruthy();
        expect(restoredUnit?.rates?.[rateID]?.errorFields?.lunch).toBeFalsy();
        expect(restoredUnit?.errorFields?.deleteRates).toBeFalsy();
        expect(restoredUnit?.rates?.[unchangedRateID]).toEqual(customUnit.rates[unchangedRateID]);
    });

    it('shows a bulk error for matching subrate IDs in different destinations', async () => {
        // Given two destinations whose Breakfast rows share an ID, with Lunch left unselected.
        const unit: CustomUnit = {
            ...customUnit,
            rates: {
                ...customUnit.rates,
                [unchangedRateID]: {...customUnit.rates[unchangedRateID], subRates: [{id: 'breakfast', name: 'Breakfast', rate: 2000}]},
            },
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy`, {customUnits: {[customUnitID]: unit}});
        const selectedSubRates = getSelectedSubRates(unit).filter((subRate) => subRate.subRateID === 'breakfast');
        mockFetch.fail();

        // When both rows fail deletion, their destination IDs must keep them distinct.
        deleteWorkspacePerDiemRates('policy', unit, selectedSubRates);
        await waitForBatchedUpdates();

        // Then both destinations are restored without row errors, with exactly one bulk message.
        const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        const restoredUnit = policy?.customUnits?.[customUnitID];
        expect(restoredUnit?.rates).toEqual(getRatesWithClearedErrors(unit));
        expect(Object.values(restoredUnit?.errorFields?.deleteRates ?? {})).toEqual(['workspace.perDiem.deleteRatesError']);
    });

    it('keeps a row error when deleting the last remaining subrate fails', async () => {
        // Given a workspace containing only one subrate, which uses delete-all transport.
        const lastRate = customUnit.rates[unchangedRateID];
        const singleRateUnit = {...customUnit, rates: {[unchangedRateID]: lastRate}};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy`, {customUnits: {[customUnitID]: {rates: {[rateID]: null}}}});
        mockFetch.fail();

        // When deletion of that last row fails.
        deleteWorkspacePerDiemRates('policy', singleRateUnit, getSelectedSubRates(singleRateUnit));
        await waitForBatchedUpdates();

        // Then only the restored row has a dismissible error, not a bulk error.
        const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        expect(policy?.customUnits?.[customUnitID]?.rates?.[unchangedRateID]?.subRates).toEqual(lastRate.subRates);
        expect(policy?.customUnits?.[customUnitID]?.rates?.[unchangedRateID]?.errorFields?.['breakfast-two']).toBeTruthy();
        expect(policy?.customUnits?.[customUnitID]?.errorFields?.deleteRates).toBeFalsy();
    });

    it.each([
        ['partial destination', ['breakfast'], [rateID, unchangedRateID], ['lunch']],
        ['whole destination', ['breakfast', 'lunch'], [unchangedRateID], undefined],
        ['all destinations', ['breakfast', 'lunch', 'breakfast-two'], [], undefined],
    ])('removes the selected rows only after a successful deletion of %s', async (_description, selectedIDs, expectedRateIDs, remainingSubRateIDs) => {
        // Given a paused request, as when a deletion is queued offline.
        mockFetch.pause();
        const selectedRows = Object.values(customUnit.rates).flatMap((rate) =>
            (rate.subRates ?? [])
                .filter((subRate) => selectedIDs.includes(subRate.id))
                .map((subRate) => ({destination: rate.name ?? '', subRateName: subRate.name, rate: subRate.rate, currency: 'USD', rateID: rate.customUnitRateID, subRateID: subRate.id})),
        );

        // When deletion is requested, the original rows remain until the request succeeds.
        deleteWorkspacePerDiemRates('policy', customUnit, selectedRows);
        await waitForBatchedUpdates();
        let policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        expect(policy?.customUnits?.[customUnitID]?.rates?.[rateID]?.subRates?.map((subRate) => subRate.id)).toEqual(['breakfast', 'lunch']);
        await mockFetch.resume();
        await waitForBatchedUpdates();

        // Then only the selected rows are removed, including the empty array expected for delete-all.
        policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        const rates = policy?.customUnits?.[customUnitID]?.rates;
        expect(Object.keys(rates ?? {})).toEqual(expectedRateIDs);
        expect(rates?.[rateID]?.subRates?.map((subRate) => subRate.id)).toEqual(remainingSubRateIDs);
        if (!expectedRateIDs.length) {
            expect(rates).toEqual([]);
        }
    });

    it('marks only the selected subrate and restores it with an error if deletion fails', async () => {
        // Given a destination with two subrates and a paused deletion request.
        mockFetch.pause();

        // When only Breakfast is deleted, Lunch must remain editable rather than being marked for deletion.
        deleteWorkspacePerDiemRates('policy', customUnit, [{destination: 'Destination One', subRateName: 'Breakfast', rate: 1700, currency: 'USD', rateID, subRateID: 'breakfast'}]);
        await waitForBatchedUpdates();
        let policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        const pendingRate = policy?.customUnits?.[customUnitID]?.rates?.[rateID];
        expect(pendingRate?.pendingAction).toBeFalsy();
        expect(pendingRate?.subRates?.[0].pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
        expect(pendingRate?.subRates?.[1]).toEqual(currentRate.subRates?.[1]);
        mockFetch.fail();
        await mockFetch.resume();
        await waitForBatchedUpdates();

        // Then failure restores both subrates without pending state and attaches the error only to Breakfast.
        policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        const restoredRate = policy?.customUnits?.[customUnitID]?.rates?.[rateID];
        expect(restoredRate?.subRates).toEqual(currentRate.subRates);
        expect(restoredRate?.errorFields?.breakfast).toBeTruthy();
        expect(restoredRate?.errorFields?.lunch).toBeFalsy();
    });

    it.each([false, true])('preserves the earlier destination deletion outcome when a later delete-all fails (first succeeds: %s)', async (doesFirstDeletionSucceed) => {
        // Given an online destination deletion whose response is held while another destination remains available.
        await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: false});
        await waitForBatchedUpdates();
        let responseCount = 0;
        mockFetch.mockAPICommand(WRITE_COMMANDS.UPDATE_WORKSPACE_CUSTOM_UNIT, () => ({jsonCode: responseCount++ === 0 && doesFirstDeletionSucceed ? 200 : 400}));
        mockFetch.pause();
        const writeSpy = jest.spyOn(API, 'write');
        deleteWorkspacePerDiemRates('policy', customUnit, [
            {destination: 'Destination Two', subRateName: 'Breakfast', rate: 2000, currency: 'USD', rateID: unchangedRateID, subRateID: 'breakfast-two'},
        ]);
        await waitForBatchedUpdates();
        expect(mockFetch).toHaveBeenCalled();
        let policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        expect(policy?.customUnits?.[customUnitID]?.rates?.[unchangedRateID]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

        // When all remaining rows are deleted before the first request finishes, and delete-all then fails.
        deleteWorkspacePerDiemRates(
            'policy',
            policy?.customUnits?.[customUnitID],
            (currentRate.subRates ?? []).map((subrate) => ({
                destination: 'Destination One',
                subRateName: subrate.name,
                rate: subrate.rate,
                currency: 'USD',
                rateID,
                subRateID: subrate.id,
            })),
        );
        expect(writeSpy).toHaveBeenNthCalledWith(2, WRITE_COMMANDS.UPDATE_WORKSPACE_CUSTOM_UNIT, {policyID: 'policy', customUnitID, deleteAllRates: true}, expect.any(Object));
        await waitForBatchedUpdates();
        await mockFetch.resume();
        await waitForBatchedUpdates();

        // Then only its own request decides whether the earlier destination is restored, with its original failure error.
        expect(responseCount).toBe(2);
        policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        const rates = policy?.customUnits?.[customUnitID]?.rates;
        expect(rates?.[rateID]?.subRates).toEqual(currentRate.subRates);
        expect(rates?.[rateID]?.errorFields?.breakfast).toBeFalsy();
        expect(policy?.customUnits?.[customUnitID]?.errorFields?.deleteRates).toBeTruthy();
        const earlierRate = rates?.[unchangedRateID];
        if (doesFirstDeletionSucceed) {
            expect(earlierRate).toBeFalsy();
        } else {
            expect(earlierRate?.subRates).toEqual(customUnit.rates[unchangedRateID].subRates);
            expect(earlierRate?.pendingAction).toBeFalsy();
            expect(earlierRate?.errorFields?.['breakfast-two']).toBeTruthy();
        }
    });

    it.each([true, false])('does not restore an earlier deleted subrate when the next deletion succeeds: %s', async (doesSecondDeletionSucceed) => {
        // Given three sibling subrates, so two deletions can be queued independently while offline.
        const unit = {...customUnit, rates: {...customUnit.rates, [rateID]: {...currentRate, subRates: [...(currentRate.subRates ?? []), {id: 'dinner', name: 'Dinner', rate: 2500}]}}};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy`, {customUnits: {[customUnitID]: unit}});
        let deletionCount = 0;
        mockFetch.mockAPICommand(WRITE_COMMANDS.UPDATE_WORKSPACE_CUSTOM_UNIT, () => ({jsonCode: deletionCount++ === 0 || doesSecondDeletionSucceed ? 200 : 400}));
        mockFetch.pause();
        deleteWorkspacePerDiemRates('policy', unit, [{destination: 'Destination One', subRateName: 'Breakfast', rate: 1700, currency: 'USD', rateID, subRateID: 'breakfast'}]);
        await waitForBatchedUpdates();
        let policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);

        // When Lunch is also deleted before Breakfast's deletion has completed.
        deleteWorkspacePerDiemRates('policy', policy?.customUnits?.[customUnitID], [
            {destination: 'Destination One', subRateName: 'Lunch', rate: 1904, currency: 'USD', rateID, subRateID: 'lunch'},
        ]);
        await waitForBatchedUpdates();
        await mockFetch.resume();
        await waitForBatchedUpdates();

        // Then completing the later request cannot bring back Breakfast, even as a permanently pending row.
        policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        const rate = policy?.customUnits?.[customUnitID]?.rates?.[rateID];
        expect(rate?.subRates?.map((subRate) => subRate.id)).toEqual(doesSecondDeletionSucceed ? ['dinner'] : ['lunch', 'dinner']);
        expect(rate?.subRates?.some((subRate) => subRate.pendingAction)).toBe(false);
        expect(!!rate?.errorFields?.lunch).toBe(!doesSecondDeletionSucceed);
    });

    it.each([true, false])('preserves a completed deletion when a queued sibling edit succeeds: %s', async (doesEditSucceed) => {
        // Given a subrate deletion followed by a sibling amount edit, both queued offline.
        let requestCount = 0;
        mockFetch.mockAPICommand(WRITE_COMMANDS.UPDATE_WORKSPACE_CUSTOM_UNIT, () => ({jsonCode: requestCount++ === 0 || doesEditSucceed ? 200 : 400}));
        mockFetch.pause();
        deleteWorkspacePerDiemRates('policy', customUnit, [{destination: 'Destination One', subRateName: 'Breakfast', rate: 1700, currency: 'USD', rateID, subRateID: 'breakfast'}]);
        await waitForBatchedUpdates();
        let policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        editPerDiemRateAmount('policy', rateID, 'lunch', policy?.customUnits?.[customUnitID], 2200);
        await waitForBatchedUpdates();

        // When the deletion succeeds and the following edit completes.
        await mockFetch.resume();
        await waitForBatchedUpdates();

        // Then Breakfast stays removed, and Lunch has either its confirmed amount or its restored amount and error.
        policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        const rate = policy?.customUnits?.[customUnitID]?.rates?.[rateID];
        expect(rate?.subRates).toEqual([{id: 'lunch', name: 'Lunch', rate: doesEditSucceed ? 2200 : 1904}]);
        expect(!!rate?.errorFields?.lunch).toBe(!doesEditSucceed);
    });

    it('restores deleted Per Diem rows with dismissible errors when deletion fails', async () => {
        // Given one complete destination selected for deletion and a paused API request.
        mockFetch.pause();

        // When the deletion is rejected.
        deleteWorkspacePerDiemRates('policy', customUnit, [
            {
                destination: 'Destination Two',
                subRateName: 'Breakfast',
                rate: 2000,
                currency: 'USD',
                rateID: unchangedRateID,
                subRateID: 'breakfast-two',
            },
        ]);
        await waitForBatchedUpdates();
        let policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        expect(policy?.customUnits?.[customUnitID]?.rates?.[unchangedRateID]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

        mockFetch.fail();
        await mockFetch.resume();
        await waitForBatchedUpdates();

        // Then the original destination returns and its selected row owns the error.
        policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        const restoredRate = policy?.customUnits?.[customUnitID]?.rates?.[unchangedRateID];
        expect(restoredRate?.subRates).toEqual(customUnit.rates[unchangedRateID].subRates);
        expect(restoredRate?.pendingAction).toBeFalsy();
        expect(restoredRate?.errorFields?.['breakfast-two']).toBeTruthy();

        clearPerDiemRateError('policy', customUnitID, unchangedRateID, 'breakfast-two');
        await waitForBatchedUpdates();
        policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}policy`);
        expect(policy?.customUnits?.[customUnitID]?.rates?.[unchangedRateID]?.errorFields?.['breakfast-two']).toBeFalsy();
    });
});
