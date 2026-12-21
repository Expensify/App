/* eslint-disable @typescript-eslint/naming-convention -- report actions are keyed by their numeric reportActionID */
import type visibleReportActionsConfig from '@libs/actions/OnyxDerived/configs/visibleReportActions';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';
import OnyxUtils from 'react-native-onyx/dist/OnyxUtils';

import {getFakeReportAction} from '../utils/ReportTestUtils';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// Force visibleReportActions' compute to throw once, on demand, so we can verify the engine
// self-heals: a compute that throws must not lose the deltas that triggered the failed flush. It has to be
// the compute (not the Onyx write) that throws — a thrown write would still leave the change in the
// in-memory derived value, masking the bug.
let mockShouldThrowCompute = false;
jest.mock('@libs/actions/OnyxDerived/configs/visibleReportActions', () => {
    const actual = jest.requireActual<{default: typeof visibleReportActionsConfig}>('@libs/actions/OnyxDerived/configs/visibleReportActions');
    const actualCompute = actual.default.compute;
    return {
        __esModule: true,
        default: {
            ...actual.default,
            compute: (dependencyValues: Parameters<typeof actualCompute>[0], context: Parameters<typeof actualCompute>[1]) => {
                if (mockShouldThrowCompute) {
                    mockShouldThrowCompute = false;
                    throw new Error('compute boom');
                }
                return actualCompute(dependencyValues, context);
            },
        },
    };
});

describe('OnyxDerived self-healing after a compute throws', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        initOnyxDerivedValues();
        await waitForBatchedUpdates();
    });

    beforeEach(async () => {
        mockShouldThrowCompute = false;
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('should recover the deltas from a failed flush on the next dependency change', async () => {
        // Given report rA with one tracked action. Only report-action changes take the incremental path, which is the one that can lose a delta.
        const comment = (reportActionID: number) => getFakeReportAction(reportActionID, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}rA`, {'1': comment(1)});
        await waitForBatchedUpdates();

        // When a second action lands on rA in a flush whose compute throws
        mockShouldThrowCompute = true;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}rA`, {'2': comment(2)});
        await waitForBatchedUpdates();

        // Then the failed flush wrote nothing
        let derived = await OnyxUtils.get(ONYXKEYS.DERIVED.VISIBLE_REPORT_ACTIONS);
        expect(Object.keys(derived?.rA ?? {})).toEqual(['1']);

        // When a later, unrelated change to rB triggers a successful flush
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}rB`, {'3': comment(3)});
        await waitForBatchedUpdates();

        // Then that flush includes the delta of the failed one, so rA's second action is recovered
        derived = await OnyxUtils.get(ONYXKEYS.DERIVED.VISIBLE_REPORT_ACTIONS);
        expect(Object.keys(derived?.rA ?? {}).sort()).toEqual(['1', '2']);
        expect(Object.keys(derived?.rB ?? {})).toEqual(['3']);
    });
});
