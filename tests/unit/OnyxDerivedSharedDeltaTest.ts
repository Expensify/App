import type hasSentInvoiceReportConfig from '@libs/actions/OnyxDerived/configs/hasSentInvoiceReport';
import {MIN_DELTA_SIZE_FOR_VALUE_CHECK} from '@libs/actions/OnyxDerived/dropUnchangedCollectionMembers';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxMultiSetInput} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import {createRandomReport} from '../utils/collections/reports';
import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// Record every diff the engine runs, so the test can count how many scanned the reports collection.
const mockDiffedSnapshots: unknown[] = [];
jest.mock('@libs/getCollectionDelta', () => {
    const actual = jest.requireActual<{default: (current: unknown, previous: unknown) => unknown}>('@libs/getCollectionDelta');
    return {
        __esModule: true,
        default: (current: unknown, previous: unknown) => {
            mockDiffedSnapshots.push(current);
            return actual.default(current, previous);
        },
    };
});

// Lets one test push hasSentInvoiceReport off the shared baseline by failing a single compute.
let mockShouldThrowCompute = false;
// Counts hasSentInvoiceReport computes, so a test can check that a write with no real change skips them.
let mockComputeCount = 0;
// The dependencies the last hasSentInvoiceReport compute was told had changed.
let mockLastTriggeredKeys: string[] = [];
// The reports the last hasSentInvoiceReport compute was told had changed.
let mockLastChangedReportKeys: string[] = [];
// jest.mock factories can't read ONYXKEYS
const mockReportCollectionKey = 'report_';
jest.mock('@libs/actions/OnyxDerived/configs/hasSentInvoiceReport', () => {
    const actual = jest.requireActual<{default: typeof hasSentInvoiceReportConfig}>('@libs/actions/OnyxDerived/configs/hasSentInvoiceReport');
    const actualCompute = actual.default.compute;
    return {
        __esModule: true,
        default: {
            ...actual.default,
            compute: (dependencyValues: Parameters<typeof actualCompute>[0], context: Parameters<typeof actualCompute>[1]) => {
                mockComputeCount++;
                mockLastTriggeredKeys = [...(context.triggeredKeys ?? [])];
                mockLastChangedReportKeys = Object.keys(context.sourceValues?.[mockReportCollectionKey] ?? {});
                if (mockShouldThrowCompute) {
                    mockShouldThrowCompute = false;
                    throw new Error('compute boom');
                }
                return actualCompute(dependencyValues, context);
            },
        },
    };
});

const ACCOUNT_ID = 1;

function reportKey(reportID: string) {
    return `${ONYXKEYS.COLLECTION.REPORT}${reportID}` as const;
}

function reportDiffCount(): number {
    return mockDiffedSnapshots.filter((snapshot) => !!snapshot && typeof snapshot === 'object' && Object.keys(snapshot).some((key) => key.startsWith(ONYXKEYS.COLLECTION.REPORT))).length;
}

function createReport(index: number): Report {
    const reportID = String(index);
    return {...createRandomReport(index), reportID, reportName: `Report ${index}`};
}

function createValueCheckedReports(): Report[] {
    return Array.from({length: MIN_DELTA_SIZE_FOR_VALUE_CHECK}, (_, index) => createReport(1000 + index));
}

function toMultiSetInput(reports: Report[]): OnyxMultiSetInput {
    const input: OnyxMultiSetInput = {};
    for (const report of reports) {
        input[reportKey(report.reportID)] = {...report};
    }
    return input;
}

describe('OnyxDerived shared collection delta', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        initOnyxDerivedValues();
        await waitForBatchedUpdates();
    });

    beforeEach(async () => {
        mockShouldThrowCompute = false;
        await Onyx.clear();
        await waitForBatchedUpdates();

        // Seed some reports and write once more, so every derived value has flushed and holds the same baseline
        const seed: OnyxMultiSetInput = {[ONYXKEYS.SESSION]: {accountID: ACCOUNT_ID}};
        for (let i = 1; i <= 5; i++) {
            seed[reportKey(String(i))] = createReport(i);
        }
        await Onyx.multiSet(seed);
        await waitForBatchedUpdates();
        await Onyx.merge(reportKey('1'), {reportName: 'Renamed 1'});
        await waitForBatchedUpdates();
        mockDiffedSnapshots.length = 0;
    });

    it('scans the reports collection once per write, however many derived values depend on it', async () => {
        // Given several derived values depend on reports

        // When one report is edited
        await Onyx.merge(reportKey('2'), {reportName: 'Renamed 2'});
        await waitForBatchedUpdates();

        // Then the collection is diffed once, since a scan costs a loop over every report on large accounts
        expect(reportDiffCount()).toBe(1);

        // And the derived value still sees the change through the shared delta
        expect(mockLastChangedReportKeys).toEqual([reportKey('2')]);
    });

    it('diffs separately for a derived value whose baseline fell behind, so it still gets every missed change', async () => {
        // Given hasSentInvoiceReport failed one compute, so it kept its older baseline while the others moved on
        mockShouldThrowCompute = true;
        await Onyx.merge(reportKey('3'), {reportName: 'Renamed 3'});
        await waitForBatchedUpdates();
        mockDiffedSnapshots.length = 0;

        // When another report is edited
        await Onyx.merge(reportKey('4'), {reportName: 'Renamed 4'});
        await waitForBatchedUpdates();

        // Then it diffs from its own older baseline instead of reusing the others' delta, which would skip the missed edit
        expect(mockLastChangedReportKeys).toEqual(expect.arrayContaining([reportKey('3'), reportKey('4')]));
    });

    it.each([
        ['skips the compute when every report is rewritten unchanged', undefined, 0],
        ['recomputes once when only one of the rewritten reports changed', 'Changed', 1],
    ])('%s', async (_description, changedName, expectedComputeCount) => {
        // Given enough reports that a write of all of them is compared by value
        const reports = createValueCheckedReports();
        await Onyx.multiSet(toMultiSetInput(reports));
        await waitForBatchedUpdates();
        mockComputeCount = 0;
        mockLastChangedReportKeys = [];

        // When a full-dataset write sets every one of them again as a new object, optionally with one name changed
        await Onyx.multiSet(toMultiSetInput(reports.map((report) => (changedName !== undefined && report.reportID === '1000' ? {...report, reportName: changedName} : report))));
        await waitForBatchedUpdates();

        // Then derived values recompute only when a value really changed, since a trigger without a delta would make them rebuild everything
        expect(mockComputeCount).toBe(expectedComputeCount);
        expect(mockLastChangedReportKeys).toEqual(changedName === undefined ? [] : [reportKey('1000')]);
    });

    it('leaves an unchanged collection out of the triggered keys when another dependency changed', async () => {
        // Given enough reports that a write of all of them is compared by value
        const reports = createValueCheckedReports();
        await Onyx.multiSet(toMultiSetInput(reports));
        await waitForBatchedUpdates();
        mockComputeCount = 0;

        // When a full-dataset write sets every report again unchanged, together with a new session
        await Onyx.multiSet({
            ...toMultiSetInput(reports),
            [ONYXKEYS.SESSION]: {accountID: ACCOUNT_ID + 1},
        });
        await waitForBatchedUpdates();

        // Then the compute sees only the session as triggered, so configs don't rebuild every report
        expect(mockComputeCount).toBe(1);
        expect(mockLastTriggeredKeys).toEqual([ONYXKEYS.SESSION]);
    });

    it('writes a derived key back when a clear that kept its dependencies is followed by an unchanged rewrite', async () => {
        // Given a clear that keeps the dependencies but drops the derived key, so the derived value isn't notified
        const reports = createValueCheckedReports();
        await Onyx.multiSet(toMultiSetInput(reports));
        await waitForBatchedUpdates();
        await Onyx.clear([ONYXKEYS.COLLECTION.REPORT, ONYXKEYS.SESSION]);
        await waitForBatchedUpdates();

        // When a full-dataset write sets every report again unchanged
        await Onyx.multiSet(toMultiSetInput(reports));
        await waitForBatchedUpdates();

        // Then the derived key is written back
        expect(await getOnyxValue(ONYXKEYS.DERIVED.HAS_SENT_INVOICE_REPORT)).toBeDefined();
    });
});
