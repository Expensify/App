import * as ActiveSpans from '@libs/telemetry/activeSpans';

import initOnyxDerivedValues from '@userActions/OnyxDerived';
import * as OnyxDerivedUtils from '@userActions/OnyxDerived/utils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

/* eslint-disable @typescript-eslint/naming-convention */
import Onyx from 'react-native-onyx';

import {createRandomReport} from '../utils/collections/reports';
import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const onyxDerivedTestSetup = () => {
    Onyx.init({keys: ONYXKEYS});
    initOnyxDerivedValues();
};

function getHasSentInvoiceReportWrites(setDerivedValueSpy: jest.Spied<typeof OnyxDerivedUtils.setDerivedValue>) {
    return setDerivedValueSpy.mock.calls.filter(([key]) => key === ONYXKEYS.DERIVED.HAS_SENT_INVOICE_REPORT);
}

describe('OnyxDerived', () => {
    beforeAll(async () => {
        onyxDerivedTestSetup();
    });

    beforeEach(async () => {
        await Onyx.clear();
    });

    describe('coalescing', () => {
        // Each flush writes the derived value exactly once via setDerivedValue, so counting its calls for a key
        // counts how many times that value was recomputed.
        const countRecomputes = (spy: jest.SpyInstance, derivedKey: string) => spy.mock.calls.filter(([calledKey]) => calledKey === derivedKey).length;

        const FIRST_ACCOUNT_ID = 1;
        const SECOND_ACCOUNT_ID = 2;
        const INVOICE_REPORT_KEY = `${ONYXKEYS.COLLECTION.REPORT}200` as const;
        // An invoice sent by the second account, so the flag is true only when both the report and the new session are seen.
        const INVOICE_REPORT = {...createRandomReport(200), type: CONST.REPORT.TYPE.INVOICE, ownerAccountID: SECOND_ACCOUNT_ID};

        it('coalesces the dependency changes from a single Onyx.update batch (without dropping any)', async () => {
            // Given the derived value is populated and its connections are warm
            await Onyx.set(ONYXKEYS.SESSION, {accountID: FIRST_ACCOUNT_ID});
            await waitForBatchedUpdates();
            const setDerivedValueSpy = jest.spyOn(OnyxDerivedUtils, 'setDerivedValue');

            // When one logical update touches both of its dependencies at once
            await Onyx.update([
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.SESSION,
                    value: {accountID: SECOND_ACCOUNT_ID},
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
                    key: ONYXKEYS.COLLECTION.REPORT,
                    value: {[INVOICE_REPORT_KEY]: INVOICE_REPORT},
                },
            ]);
            await waitForBatchedUpdates();

            // Then it recomputes fewer times than once per changed dependency, without dropping either change.
            // Onyx.update can span a couple of microtask turns, so the count is bounded rather than exact.
            expect(countRecomputes(setDerivedValueSpy, ONYXKEYS.DERIVED.HAS_SENT_INVOICE_REPORT)).toBeLessThan(2);
            expect(await getOnyxValue(ONYXKEYS.DERIVED.HAS_SENT_INVOICE_REPORT)).toBe(true);
            setDerivedValueSpy.mockRestore();
        });

        it('applies every change from separate merges in the same tick without dropping any', async () => {
            // Given the derived value is populated
            await Onyx.set(ONYXKEYS.SESSION, {accountID: FIRST_ACCOUNT_ID});
            await waitForBatchedUpdates();

            // When separate merges to both dependencies fire in the same tick, without awaiting in between
            Onyx.merge(ONYXKEYS.SESSION, {accountID: SECOND_ACCOUNT_ID});
            Onyx.merge(INVOICE_REPORT_KEY, INVOICE_REPORT);
            await waitForBatchedUpdates();

            // Then the final value reflects both, even if they took separate recomputes
            expect(await getOnyxValue(ONYXKEYS.DERIVED.HAS_SENT_INVOICE_REPORT)).toBe(true);
        });
    });

    describe('skipping the write when compute returns the current value', () => {
        const ACCOUNT_ID = 1;
        const CHAT_REPORT_KEY = `${ONYXKEYS.COLLECTION.REPORT}100` as const;
        // A chat report only, so every compute returns the same `false`
        const CHAT_REPORT = {...createRandomReport(100), type: CONST.REPORT.TYPE.CHAT, policyID: undefined};

        beforeEach(async () => {
            jest.restoreAllMocks();
            await Onyx.set(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID});
            await Onyx.set(CHAT_REPORT_KEY, CHAT_REPORT);
            await waitForBatchedUpdates();
        });

        it('should not write to Onyx when compute returns the current value', async () => {
            // Given the sent invoice flag has been computed and stored
            const valueBefore = await getOnyxValue(ONYXKEYS.DERIVED.HAS_SENT_INVOICE_REPORT);
            const setDerivedValueSpy = jest.spyOn(OnyxDerivedUtils, 'setDerivedValue');

            // When a chat report changes, which recomputes the flag to the value already held
            await Onyx.merge(CHAT_REPORT_KEY, {lastMessageText: 'new message'});
            await waitForBatchedUpdates();

            // Then nothing is written, so subscribers aren't notified and the value isn't rewritten to disk
            expect(getHasSentInvoiceReportWrites(setDerivedValueSpy)).toHaveLength(0);
            expect(await getOnyxValue(ONYXKEYS.DERIVED.HAS_SENT_INVOICE_REPORT)).toBe(valueBefore);
        });

        it('should still end the compute span when the write is skipped', async () => {
            // Given the compute span is observed
            const endSpanSpy = jest.spyOn(ActiveSpans, 'endSpan');

            // When a recompute returns the current value and skips the write
            await Onyx.merge(CHAT_REPORT_KEY, {lastMessageText: 'new message'});
            await waitForBatchedUpdates();

            // Then the early return still goes through finally, so no compute span is left open
            expect(endSpanSpy).toHaveBeenCalledWith(`${CONST.TELEMETRY.SPAN_ONYX_DERIVED_COMPUTE}_${ONYXKEYS.DERIVED.HAS_SENT_INVOICE_REPORT}`);
        });

        it('should rewrite the value after Onyx.clear', async () => {
            // Given a sent invoice report is stored, and Onyx is then cleared, as on sign-out
            const invoiceReportKey = `${ONYXKEYS.COLLECTION.REPORT}200` as const;
            const invoiceReport = {...createRandomReport(200), type: CONST.REPORT.TYPE.INVOICE, ownerAccountID: ACCOUNT_ID};
            await Onyx.set(invoiceReportKey, invoiceReport);
            await waitForBatchedUpdates();
            await Onyx.clear();
            await waitForBatchedUpdates();
            const setDerivedValueSpy = jest.spyOn(OnyxDerivedUtils, 'setDerivedValue');

            // When the same session and report come back, as on signing in again
            await Onyx.set(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID});
            await Onyx.set(invoiceReportKey, invoiceReport);
            await waitForBatchedUpdates();

            // Then the engine writes the value again instead of treating the pre-clear value as current
            expect(getHasSentInvoiceReportWrites(setDerivedValueSpy).length).toBeGreaterThan(0);
            expect(await getOnyxValue(ONYXKEYS.DERIVED.HAS_SENT_INVOICE_REPORT)).toBe(true);
        });

        it('should restore the derived key after a clear that keeps all of its dependencies', async () => {
            // Given the sent invoice flag is stored, and Onyx is cleared keeping every report and the session.
            // A preserved dependency is never notified, so the engine keeps its pre-clear value while Onyx drops the derived key.
            await Onyx.clear([ONYXKEYS.COLLECTION.REPORT, ONYXKEYS.SESSION]);
            await waitForBatchedUpdates();

            // When a report write recomputes the same value
            await Onyx.merge(CHAT_REPORT_KEY, {lastMessageText: 'new message'});
            await waitForBatchedUpdates();

            // Then the derived key is written again rather than staying empty until the value changes
            expect(await getOnyxValue(ONYXKEYS.DERIVED.HAS_SENT_INVOICE_REPORT)).toBe(false);
        });
    });
});
