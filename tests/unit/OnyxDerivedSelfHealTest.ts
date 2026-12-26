import type hasSentInvoiceReportConfig from '@libs/actions/OnyxDerived/configs/hasSentInvoiceReport';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';
import OnyxUtils from 'react-native-onyx/dist/OnyxUtils';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// Force hasSentInvoiceReport's compute to throw once, on demand, so we can verify the engine
// self-heals: a compute that throws must not lose the deltas that triggered the failed flush. It has to be
// the compute (not the Onyx write) that throws — a thrown write would still leave the change in the
// in-memory derived value, masking the bug.
let mockShouldThrowCompute = false;
jest.mock('@libs/actions/OnyxDerived/configs/hasSentInvoiceReport', () => {
    const actual = jest.requireActual<{default: typeof hasSentInvoiceReportConfig}>('@libs/actions/OnyxDerived/configs/hasSentInvoiceReport');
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

const ACCOUNT_ID = 1;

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
        // Given a signed-in user with one chat report and no sent invoice. With a value already computed, later report
        // changes take the incremental path, which only looks at the changed reports and so is the one that can lose a delta.
        await Onyx.set(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}rA`, {reportID: 'rA', type: CONST.REPORT.TYPE.CHAT});
        await waitForBatchedUpdates();
        expect(await OnyxUtils.get(ONYXKEYS.DERIVED.HAS_SENT_INVOICE_REPORT)).toBe(false);

        // When the user sends an invoice report rB in a flush whose compute throws
        mockShouldThrowCompute = true;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}rB`, {reportID: 'rB', type: CONST.REPORT.TYPE.INVOICE, ownerAccountID: ACCOUNT_ID});
        await waitForBatchedUpdates();

        // Then the failed flush wrote nothing
        expect(await OnyxUtils.get(ONYXKEYS.DERIVED.HAS_SENT_INVOICE_REPORT)).toBe(false);

        // When a later, unrelated change to rA triggers a successful flush
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}rA`, {reportName: 'renamed'});
        await waitForBatchedUpdates();

        // Then that flush includes the delta of the failed one, so the invoice in rB is found
        expect(await OnyxUtils.get(ONYXKEYS.DERIVED.HAS_SENT_INVOICE_REPORT)).toBe(true);
    });
});
