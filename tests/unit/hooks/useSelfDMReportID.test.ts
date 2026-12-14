import {act, renderHook} from '@testing-library/react-native';

import useSelfDMReportID from '@hooks/useSelfDMReportID';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const STORED_SELF_DM_REPORT_ID = 'storedSelfDM';
const SELF_DM_REPORT_ID = 'selfDM';
const SELF_DM_THREAD_REPORT_ID = 'selfDMThread';
const OTHER_REPORT_ID = 'otherReport';

const selfDMReport: Report = {reportID: SELF_DM_REPORT_ID, chatType: CONST.REPORT.CHAT_TYPE.SELF_DM};
const selfDMThreadReport: Report = {
    reportID: SELF_DM_THREAD_REPORT_ID,
    chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
    parentReportID: SELF_DM_REPORT_ID,
    parentReportActionID: 'parentAction',
};
const otherReport: Report = {reportID: OTHER_REPORT_ID, type: CONST.REPORT.TYPE.CHAT};

describe('useSelfDMReportID', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('returns the stored self DM report ID even when its report is not loaded', async () => {
        // Given a stored self DM report ID whose report was filtered out of the local collection
        await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, STORED_SELF_DM_REPORT_ID);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${OTHER_REPORT_ID}`, otherReport);
        await waitForBatchedUpdates();

        // When the hook resolves the self DM report ID
        const {result} = renderHook(() => useSelfDMReportID());
        await waitForBatchedUpdates();

        // Then it returns the stored ID, because a valid ID can exist without its report being available locally
        expect(result.current).toBe(STORED_SELF_DM_REPORT_ID);
    });

    it('prefers the stored self DM report ID over a self DM found in the report collection', async () => {
        // Given both a stored self DM report ID and a different self DM report in the collection
        await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, STORED_SELF_DM_REPORT_ID);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, selfDMReport);
        await waitForBatchedUpdates();

        // When the hook resolves the self DM report ID
        const {result} = renderHook(() => useSelfDMReportID());
        await waitForBatchedUpdates();

        // Then the stored ID wins, matching findSelfDMReportID which only scans reports when no ID is stored
        expect(result.current).toBe(STORED_SELF_DM_REPORT_ID);
    });

    it('falls back to the self DM in the report collection and skips self DM threads', async () => {
        // Given no stored self DM report ID, and a collection holding a self DM thread before the real self DM
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_THREAD_REPORT_ID}`, selfDMThreadReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, selfDMReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${OTHER_REPORT_ID}`, otherReport);
        await waitForBatchedUpdates();

        // When the hook resolves the self DM report ID
        const {result} = renderHook(() => useSelfDMReportID());
        await waitForBatchedUpdates();

        // Then it returns the self DM itself, because a thread on the self DM shares its chat type but is not the user's personal space
        expect(result.current).toBe(SELF_DM_REPORT_ID);
    });

    it('returns undefined when there is no stored ID and no self DM in the report collection', async () => {
        // Given an account with no self DM yet
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${OTHER_REPORT_ID}`, otherReport);
        await waitForBatchedUpdates();

        // When the hook resolves the self DM report ID
        const {result} = renderHook(() => useSelfDMReportID());
        await waitForBatchedUpdates();

        // Then it returns undefined, so callers don't point at a report that doesn't exist
        expect(result.current).toBeUndefined();
    });

    it('treats an empty stored ID as missing and falls back to the report collection', async () => {
        // Given an empty stored self DM report ID and a self DM in the collection
        await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, '');
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, selfDMReport);
        await waitForBatchedUpdates();

        // When the hook resolves the self DM report ID
        const {result} = renderHook(() => useSelfDMReportID());
        await waitForBatchedUpdates();

        // Then it returns the self DM from the collection, matching the truthiness check in findSelfDMReportID
        expect(result.current).toBe(SELF_DM_REPORT_ID);
    });

    it('updates when the stored self DM report ID is set and then cleared', async () => {
        // Given a self DM in the collection and no stored ID
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, selfDMReport);
        await waitForBatchedUpdates();
        const {result} = renderHook(() => useSelfDMReportID());
        await waitForBatchedUpdates();
        expect(result.current).toBe(SELF_DM_REPORT_ID);

        // When the stored ID is set
        await act(async () => {
            await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, STORED_SELF_DM_REPORT_ID);
            await waitForBatchedUpdates();
        });

        // Then the hook re-renders with the stored ID, since callers read it during render and must not see a stale value
        expect(result.current).toBe(STORED_SELF_DM_REPORT_ID);

        // When the stored ID is cleared
        await act(async () => {
            await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, null);
            await waitForBatchedUpdates();
        });

        // Then the hook falls back to the self DM in the collection again
        expect(result.current).toBe(SELF_DM_REPORT_ID);
    });
});
