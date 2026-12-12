/** Measures real bulk action preparation with API persistence excluded from timing. */
import {setPolicyDistanceRatesEnabled} from '@libs/actions/Policy/DistanceRate';
import {deleteWorkspacePerDiemRates} from '@libs/actions/Policy/PerDiem';
import {deleteReportFields} from '@libs/actions/Policy/ReportField';
import {deletePolicyTaxes} from '@libs/actions/TaxRate';
import * as API from '@libs/API';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';
import {measureFunction} from 'reassure';

import createBulkWorkspaceFixture from '../utils/createBulkWorkspaceFixture';

const COUNTS = [100, 1000, 5000];
const ACTIONS = ['taxes', 'distance', 'fields', 'perDiem'] as const;

describe('workspace bulk action preparation', () => {
    const write = jest.spyOn(API, 'write').mockResolvedValue(undefined);
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    afterAll(() => write.mockRestore());

    test.each(ACTIONS.flatMap((action) => COUNTS.map((count) => ({action, count}))))('$action with $count entries', async ({action, count}) => {
        // Given the same data on both revisions, with fixture construction excluded from timing.
        const {policy, unit, ids, perDiem, selectedSubRates} = createBulkWorkspaceFixture(count);
        const updates = Object.values(unit.rates).map((rate) => ({
            ...rate,
            enabled: false,
        }));
        const original = JSON.stringify({policy, perDiem});
        const runAction = () => {
            write.mockClear();
            switch (action) {
                case 'taxes':
                    deletePolicyTaxes(policy, ids, (a, b) => a.localeCompare(b));
                    break;
                case 'distance':
                    setPolicyDistanceRatesEnabled(policy.id, unit, updates);
                    break;
                case 'fields':
                    deleteReportFields({policy, reports: {}, reportFieldsToUpdate: ids});
                    break;
                case 'perDiem':
                    deleteWorkspacePerDiemRates(policy.id, perDiem, selectedSubRates);
                    break;
                default:
                    break;
            }
        };

        // When the actual action prepares its payload, omit storage and network execution.
        const result = await measureFunction(runAction, {
            runs: 10,
            warmupRuns: 1,
            writeFile: false,
        });

        // Then each measured invocation reaches the API boundary without changing its input.
        expect(write).toHaveBeenCalledTimes(1);
        expect(JSON.stringify({policy, perDiem})).toBe(original);
        process.stdout.write(`${JSON.stringify({action, count, mean: result.meanDuration, durations: result.durations, outliers: result.outlierDurations ?? []})}\n`);
    });
});
