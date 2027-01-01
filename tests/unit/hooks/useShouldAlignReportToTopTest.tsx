import {renderHook} from '@testing-library/react-native';

import {IsInConciergePageContext} from '@hooks/useIsInConciergePage';
import useShouldAlignReportToTop from '@hooks/useShouldAlignReportToTop';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import {createRandomReport} from '../../utils/collections/reports';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@hooks/usePermissions', () => ({
    __esModule: true,
    default: () => ({isBetaEnabled: () => true}),
}));

const CONCIERGE_REPORT_ID = '1';
const CONCIERGE_THREAD_REPORT_ID = '2';
const NESTED_THREAD_REPORT_ID = '3';

function ConciergePage({children}: {children: React.ReactNode}) {
    return <IsInConciergePageContext.Provider value>{children}</IsInConciergePageContext.Provider>;
}

describe('useShouldAlignReportToTop', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${CONCIERGE_REPORT_ID}`, {...createRandomReport(1, undefined), reportID: CONCIERGE_REPORT_ID, parentReportID: undefined});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${CONCIERGE_THREAD_REPORT_ID}`, {
            ...createRandomReport(2, undefined),
            reportID: CONCIERGE_THREAD_REPORT_ID,
            parentReportID: CONCIERGE_REPORT_ID,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${NESTED_THREAD_REPORT_ID}`, {
            ...createRandomReport(3, undefined),
            reportID: NESTED_THREAD_REPORT_ID,
            parentReportID: CONCIERGE_THREAD_REPORT_ID,
        });
        await waitForBatchedUpdates();
    });

    it('opens a thread nested under a Concierge thread at its first message on the Concierge page', async () => {
        // Given the Concierge page, where nested threads should look like the thread they belong to
        // When a nested thread is open
        const {result} = renderHook(() => useShouldAlignReportToTop(NESTED_THREAD_REPORT_ID), {wrapper: ConciergePage});
        await waitForBatchedUpdates();

        // Then it starts at the top, because it reads as one conversation from its first message
        expect(result.current).toBe(true);
    });

    it('leaves the Concierge DM at the bottom on the Concierge page', async () => {
        // Given the Concierge page, where the DM only starts new conversations
        // When the DM is open
        const {result} = renderHook(() => useShouldAlignReportToTop(CONCIERGE_REPORT_ID), {wrapper: ConciergePage});
        await waitForBatchedUpdates();

        // Then it isn't aligned to the top, because it is a chat and not a thread
        expect(result.current).toBe(false);
    });
});
