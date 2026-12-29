import {setPolicyDistanceRatesEnabled} from '@libs/actions/Policy/DistanceRate';
import {deleteWorkspacePerDiemRates} from '@libs/actions/Policy/PerDiem';
import {deleteReportFields} from '@libs/actions/Policy/ReportField';
import {deletePolicyTaxes} from '@libs/actions/TaxRate';
import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import createBulkWorkspaceFixture from '../utils/createBulkWorkspaceFixture';

describe('workspace bulk lookups', () => {
    const write = jest.spyOn(API, 'write').mockResolvedValue(undefined);
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(() => write.mockClear());
    afterAll(() => write.mockRestore());

    it('keeps the first duplicate distance rate and ignores IDs outside the workspace', () => {
        // Given conflicting duplicate updates and an update for a missing rate.
        const {policy, unit, ids} = createBulkWorkspaceFixture(2);
        const first = {...unit.rates['item-0'], enabled: false};
        const original = JSON.stringify(unit);

        // When enabling or disabling a selection, the first duplicate must still win.
        setPolicyDistanceRatesEnabled(policy.id, unit, [first, {...first, enabled: true}, {...first, customUnitRateID: 'missing'}]);

        // Then only the existing selected rate changes, and rollback keeps its original enabled state.
        const data = write.mock.calls[0][2];
        expect(data?.optimisticData?.[0]).toMatchObject({
            value: {
                customUnits: {distance: {rates: {[ids[0]]: {enabled: false}}}},
            },
        });
        expect(data?.failureData?.[0]).toMatchObject({
            value: {
                customUnits: {distance: {rates: {[ids[0]]: {enabled: true}}}},
            },
        });
        expect(JSON.stringify(data?.optimisticData)).not.toContain('missing');
        expect(JSON.stringify(data?.optimisticData)).not.toContain('item-1');
        expect(JSON.stringify(unit)).toBe(original);
    });

    it.each([true, false])('preserves tax references and defaults when the foreign default is selected: %s', (deleteDefault) => {
        // Given two taxed distance rates, only one of which is selected for tax deletion.
        const {policy} = createBulkWorkspaceFixture(2);
        const selected = deleteDefault ? 'item-0' : 'item-1';
        const retained = deleteDefault ? 'item-1' : 'item-0';

        // When the selection contains duplicate tax IDs, only matching rates should change.
        deletePolicyTaxes(policy, [selected, selected], (a, b) => a.localeCompare(b));

        // Then tax links clear optimistically and rollback restores the previous attributes.
        const data = write.mock.calls[0][2];
        expect(data?.optimisticData?.[0]).toMatchObject({value: {taxRates: {pendingFields: {foreignTaxDefault: deleteDefault ? 'update' : null}}}});
        expect(data?.optimisticData?.[0]).toMatchObject({
            value: {
                customUnits: {
                    distance: {
                        rates: {
                            [selected]: {attributes: {taxRateExternalID: null}},
                        },
                    },
                },
            },
        });
        expect(data?.failureData?.[0]).toMatchObject({
            value: {
                customUnits: {
                    distance: {
                        rates: {
                            [selected]: {attributes: {taxRateExternalID: selected}},
                        },
                    },
                },
            },
        });
        expect(JSON.stringify(data?.optimisticData?.[0])).not.toContain(`"${retained}":`);
        expect(policy.customUnits.distance.rates[selected].attributes?.taxRateExternalID).toBe(selected);
    });

    it.each(['expense', 'invoice'] as const)('retains unselected %s fields when duplicate and unknown IDs are deleted', (target) => {
        // Given two fields of one target and an unrelated field of the other target.
        const {policy, ids} = createBulkWorkspaceFixture(3);
        policy.fieldList['item-0'].target = target;
        policy.fieldList['item-1'].target = target;
        policy.fieldList['item-2'].target = target === 'expense' ? 'invoice' : 'expense';

        // When one field is selected twice alongside an unknown ID, the other fields must survive.
        deleteReportFields({
            policy,
            reports: {},
            reportFieldsToUpdate: ['item-0', 'missing', 'item-0'],
        });

        // Then the correct endpoint receives only the remaining fields for that target.
        const payloadKey = target === 'invoice' ? 'invoiceFields' : 'reportFields';
        expect(write).toHaveBeenCalledWith(
            target === 'invoice' ? WRITE_COMMANDS.DELETE_POLICY_INVOICE_FIELD : WRITE_COMMANDS.DELETE_POLICY_REPORT_FIELD,
            expect.objectContaining({
                [payloadKey]: JSON.stringify([policy.fieldList['item-1']]),
            }),
            expect.objectContaining({
                failureData: [
                    expect.objectContaining({
                        value: expect.objectContaining({
                            fieldList: {[ids[0]]: {pendingAction: null}},
                        }),
                    }),
                ],
            }),
        );
        expect(Object.keys(policy.fieldList)).toHaveLength(3);
    });

    it.each([false, true])('handles duplicate and missing per diem selections when all valid rows are selected: %s', (deleteAll) => {
        // Given a destination with two subrates and a selection containing stale entries.
        const {perDiem, selectedSubRates} = createBulkWorkspaceFixture(2);
        const selection = deleteAll ? selectedSubRates : selectedSubRates.slice(0, 1);
        const original = JSON.stringify(perDiem);

        // When deleting valid rows together with duplicate, missing-subrate and missing-destination entries.
        deleteWorkspacePerDiemRates('policy', perDiem, [...selection, selection[0], {...selection[0], subRateID: 'missing'}, {...selection[0], rateID: 'missing'}]);

        // Then delete-all is used only for a complete selection and the fixture remains unchanged for rollback.
        expect(write).toHaveBeenCalledTimes(1);
        if (deleteAll) {
            expect(write.mock.calls[0][1]).toEqual(expect.objectContaining({deleteAllRates: true}));
        } else {
            expect(write.mock.calls[0][1]).not.toHaveProperty('deleteAllRates');
            expect(JSON.stringify(write.mock.calls[0][1])).toContain('item-1');
        }
        expect(write.mock.calls[0][2]?.failureData).not.toHaveLength(0);
        expect(JSON.stringify(perDiem)).toBe(original);
    });
});
