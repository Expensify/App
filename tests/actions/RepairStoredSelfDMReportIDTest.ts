import '@libs/actions/repairStoredSelfDMReportID';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import {createRandomReport} from '../utils/collections/reports';
import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const ACCOUNT_ID = 1;
const STALE_REPORT_ID = '1';
const SELF_DM_REPORT_ID = '3';

const buildSelfDM = (index: number, overrides: Partial<Report> = {}): Report => ({...createRandomReport(index, CONST.REPORT.CHAT_TYPE.SELF_DM), ownerAccountID: ACCOUNT_ID, ...overrides});

describe('repairStoredSelfDMReportID', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID});
        await waitForBatchedUpdates();
    });

    it.each([
        ['was deleted', undefined],
        ['is only a leftover without chat data', {pendingFields: {}}],
    ])("should store the user's self-DM when the stored report %s", async (_description, storedReport) => {
        // Given a stored self-DM ID left over from an optimistic self-DM
        await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, STALE_REPORT_ID);
        if (storedReport) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${STALE_REPORT_ID}`, storedReport);
        }

        // When the user's real self-DM is in Onyx
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, buildSelfDM(3));
        await waitForBatchedUpdates();

        // Then the stored ID is the real one, because everything that adds to the self-DM trusts the stored ID
        expect(await getOnyxValue(ONYXKEYS.SELF_DM_REPORT_ID)).toBe(SELF_DM_REPORT_ID);
    });

    it("should leave the stored ID alone when only another user's self-DM is in Onyx", async () => {
        // Given a stored self-DM ID whose report is not loaded
        await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, STALE_REPORT_ID);

        // When a self-DM owned by someone else is added
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}2`, buildSelfDM(2, {ownerAccountID: 2}));
        await waitForBatchedUpdates();

        // Then the ID is unchanged, because the user's expenses must not go to someone else's chat
        expect(await getOnyxValue(ONYXKEYS.SELF_DM_REPORT_ID)).toBe(STALE_REPORT_ID);
    });

    it('should leave the stored ID alone while its optimistic self-DM is pending', async () => {
        // Given the real self-DM, which comes first in Onyx so that a search for the user's self-DM finds it before the optimistic one
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}2`, buildSelfDM(2));
        await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, SELF_DM_REPORT_ID);

        // When the optimistic self-DM that the stored ID points at is added and the server has not answered yet
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, buildSelfDM(3));
        await waitForBatchedUpdates();

        // Then the ID is unchanged, because the pending expenses are still shown in the optimistic self-DM
        expect(await getOnyxValue(ONYXKEYS.SELF_DM_REPORT_ID)).toBe(SELF_DM_REPORT_ID);
    });

    it('should skip threads and pending self-DMs when the real self-DM is loaded', async () => {
        // Given a stored ID without a report, a thread with the chat type and owner of the self-DM, and a self-DM the server has not confirmed
        await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, STALE_REPORT_ID);

        // When they arrive together with the real self-DM, which comes last
        await Onyx.multiSet({
            [`${ONYXKEYS.COLLECTION.REPORT}4` as const]: buildSelfDM(4, {parentReportID: SELF_DM_REPORT_ID, parentReportActionID: '10'}),
            [`${ONYXKEYS.COLLECTION.REPORT}5` as const]: buildSelfDM(5, {pendingFields: {createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}}),
            [`${ONYXKEYS.COLLECTION.REPORT}6` as const]: buildSelfDM(6),
        });
        await waitForBatchedUpdates();

        // Then the stored ID is the real one, because the server knows it and shows expenses there
        expect(await getOnyxValue(ONYXKEYS.SELF_DM_REPORT_ID)).toBe('6');
    });

    it('should not store a thread while the self-DM is not loaded', async () => {
        // Given a stored ID without a report
        await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, STALE_REPORT_ID);

        // When only a thread with the chat type and owner of the self-DM arrives
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}4`, buildSelfDM(4, {parentReportID: SELF_DM_REPORT_ID, parentReportActionID: '10'}));
        await waitForBatchedUpdates();

        // Then the ID is unchanged, because expenses sent to the thread would not show up in the self-DM
        expect(await getOnyxValue(ONYXKEYS.SELF_DM_REPORT_ID)).toBe(STALE_REPORT_ID);
    });

    it('should repair the stored ID when the session arrives after the reports', async () => {
        // Given reports and a stale stored ID that are loaded before the session
        await Onyx.set(ONYXKEYS.SESSION, null);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, buildSelfDM(3));
        await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, STALE_REPORT_ID);
        await waitForBatchedUpdates();

        // When the session is loaded
        await Onyx.set(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID});
        await waitForBatchedUpdates();

        // Then the stored ID is the real one, without waiting for another report update
        expect(await getOnyxValue(ONYXKEYS.SELF_DM_REPORT_ID)).toBe(SELF_DM_REPORT_ID);
    });

    it('should keep a new stored ID that arrives together with its report', async () => {
        // Given a leftover self-DM on the device
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}2`, buildSelfDM(2));
        await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, '2');
        await waitForBatchedUpdates();

        // When one update brings the real self-DM and its ID
        await Onyx.update([
            {onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.SELF_DM_REPORT_ID, value: SELF_DM_REPORT_ID},
            {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, value: buildSelfDM(3)},
        ]);
        await waitForBatchedUpdates();

        // Then the new ID stays, because the leftover is only a candidate while the report behind the new ID is still being written
        expect(await getOnyxValue(ONYXKEYS.SELF_DM_REPORT_ID)).toBe(SELF_DM_REPORT_ID);
    });
});
