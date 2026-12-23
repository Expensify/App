import * as PersistedRequests from '@libs/actions/PersistedRequests';
import {simulateWiseEvent, simulateWiseOnboardingEvent} from '@libs/actions/Wise';
import {setHasRadio} from '@libs/NetworkState';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {OnyxEntry, OnyxKey, OnyxValue} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const REPORT_ID = '4242';
const BANK_ACCOUNT_ID = 1;

function readOnyxValue<TKey extends OnyxKey>(key: TKey) {
    return new Promise<OnyxEntry<OnyxValue<TKey>>>((resolve) => {
        const connection = Onyx.connectWithoutView({
            key,
            callback: (value) => {
                connection.unsubscribe();
                resolve(value);
            },
        });
    });
}

describe('actions/Wise sandbox simulations', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        // Offline, so requests stay in the queue as they do while the server has not answered
        setHasRadio(false);
        await PersistedRequests.clear();
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('queues one payment simulation per report, however fast the tester presses', async () => {
        // Given two presses on a report before any rerender could disable the buttons
        simulateWiseEvent(REPORT_ID, CONST.WISE.SIMULATION_EVENT.PROCESSING);
        simulateWiseEvent(REPORT_ID, CONST.WISE.SIMULATION_EVENT.DIRECT_DEBIT_SETTLED);

        // And a press on another report
        simulateWiseEvent('1', CONST.WISE.SIMULATION_EVENT.PROCESSING);
        await waitForBatchedUpdates();

        // Then the second press is refused without touching the pending state of the first one
        expect(PersistedRequests.getAll().map((request) => request.data?.reportID)).toEqual([REPORT_ID, '1']);
        const reportMetadata = await readOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${REPORT_ID}`);
        expect(reportMetadata?.pendingWiseSimulation).toBe(CONST.WISE.SIMULATION_EVENT.PROCESSING);
    });

    it('queues one onboarding simulation per bank account, however fast the tester presses', async () => {
        // Given two presses for a bank account before any rerender could disable the buttons
        simulateWiseOnboardingEvent(BANK_ACCOUNT_ID, CONST.WISE.SIMULATION_ONBOARDING_EVENT.SKIP_HOSTED_PAGE);
        simulateWiseOnboardingEvent(BANK_ACCOUNT_ID, CONST.WISE.SIMULATION_ONBOARDING_EVENT.APPROVE);

        // And a press for another bank account
        simulateWiseOnboardingEvent(2, CONST.WISE.SIMULATION_ONBOARDING_EVENT.APPROVE);
        await waitForBatchedUpdates();

        // Then the second press is refused without touching the pending state of the first one
        expect(PersistedRequests.getAll().map((request) => request.data?.bankAccountID)).toEqual([BANK_ACCOUNT_ID, 2]);
        const bankAccountList = await readOnyxValue(ONYXKEYS.BANK_ACCOUNT_LIST);
        expect(bankAccountList?.[BANK_ACCOUNT_ID]?.pendingWiseSimulation).toBe(CONST.WISE.SIMULATION_ONBOARDING_EVENT.SKIP_HOSTED_PAGE);
    });
});
