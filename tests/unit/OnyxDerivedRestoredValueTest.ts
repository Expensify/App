import initOnyxDerivedValues from '@userActions/OnyxDerived';
import * as OnyxDerivedUtils from '@userActions/OnyxDerived/utils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import {createRandomReport} from '../utils/collections/reports';
import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const CHAT_REPORT_KEY = `${ONYXKEYS.COLLECTION.REPORT}100` as const;

describe('OnyxDerived with a value restored from disk', () => {
    it('should not rewrite a restored value when compute returns it unchanged', async () => {
        // Given the outstanding reports and the reports they come from are already stored, as after an app restart
        Onyx.init({keys: ONYXKEYS});
        await Onyx.set(CHAT_REPORT_KEY, {...createRandomReport(100), type: CONST.REPORT.TYPE.CHAT, policyID: undefined});
        await Onyx.set(ONYXKEYS.DERIVED.OUTSTANDING_REPORTS_BY_POLICY_ID, {});
        await waitForBatchedUpdates();
        const setDerivedValueSpy = jest.spyOn(OnyxDerivedUtils, 'setDerivedValue');

        // When the engine starts and runs its first compute from scratch
        initOnyxDerivedValues();
        await waitForBatchedUpdates();

        // Then the restored value is kept as it is, without another write
        const outstandingReportsWrites = setDerivedValueSpy.mock.calls.filter(([key]) => key === ONYXKEYS.DERIVED.OUTSTANDING_REPORTS_BY_POLICY_ID);
        expect(outstandingReportsWrites).toHaveLength(0);
        expect(await getOnyxValue(ONYXKEYS.DERIVED.OUTSTANDING_REPORTS_BY_POLICY_ID)).toEqual({});
    });
});
