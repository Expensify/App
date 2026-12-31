import {act, renderHook} from '@testing-library/react-native';

import useFindLastAccessedReport from '@hooks/useFindLastAccessedReport';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const ARCHIVED_REPORT_ID = '1';
const OPEN_REPORT_ID = '2';
const ARCHIVED_REPORT_KEY = `${ONYXKEYS.COLLECTION.REPORT}${ARCHIVED_REPORT_ID}` as const;
const OPEN_REPORT_KEY = `${ONYXKEYS.COLLECTION.REPORT}${OPEN_REPORT_ID}` as const;
const ARCHIVED_REPORT_PAIRS_KEY = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${ARCHIVED_REPORT_ID}` as const;
const OPEN_REPORT_PAIRS_KEY = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${OPEN_REPORT_ID}` as const;

// Pinned reports are always visible, so the test does not depend on the current user's notification preference
const ARCHIVED_REPORT: Report = {reportID: ARCHIVED_REPORT_ID, type: CONST.REPORT.TYPE.CHAT, isPinned: true};
const OPEN_REPORT: Report = {reportID: OPEN_REPORT_ID, type: CONST.REPORT.TYPE.CHAT, isPinned: true};

function renderWithRenderCount(initialEnabled: boolean) {
    let renderCount = 0;
    const hook = renderHook(
        ({enabled}: {enabled: boolean}) => {
            renderCount++;
            return useFindLastAccessedReport({enabled, openOnAdminRoom: false});
        },
        {initialProps: {enabled: initialEnabled}},
    );
    return {hook, getRenderCount: () => renderCount};
}

beforeAll(() => Onyx.init({keys: ONYXKEYS}));

describe('useFindLastAccessedReport', () => {
    beforeEach(async () => {
        await Onyx.clear();

        // The archived report is the most recently visited one, so only the archived check keeps it from being picked
        await Onyx.multiSet({
            [ARCHIVED_REPORT_KEY]: ARCHIVED_REPORT,
            [OPEN_REPORT_KEY]: OPEN_REPORT,
            [ONYXKEYS.REPORT_LAST_VISIT_TIMES]: {
                [ARCHIVED_REPORT_ID]: '2026-01-02 00:00:00.000',
                [OPEN_REPORT_ID]: '2026-01-01 00:00:00.000',
            },
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('should not re-render when report name value pairs change while the lookup is disabled', async () => {
        // Given a caller that already has a report ID in its route, so it disables the lookup
        const {hook, getRenderCount} = renderWithRenderCount(false);
        await waitForBatchedUpdatesWithAct();
        const rendersBefore = getRenderCount();

        // When report name value pairs are written, which happens for many reports during normal use
        await act(async () => {
            await Onyx.merge(OPEN_REPORT_PAIRS_KEY, {private_isArchived: ''});
            await Onyx.merge(ARCHIVED_REPORT_PAIRS_KEY, {private_isArchived: '2026-01-03 00:00:00.000'});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the caller does not re-render, because a disabled lookup has nothing to compute from those pairs
        expect(getRenderCount()).toBe(rendersBefore);
        expect(hook.result.current.lastAccessedReportID).toBeUndefined();
    });

    it('should skip an archived report when the lookup is enabled', async () => {
        // Given the most recently visited report is archived
        await Onyx.merge(ARCHIVED_REPORT_PAIRS_KEY, {private_isArchived: '2026-01-03 00:00:00.000'});
        await waitForBatchedUpdatesWithAct();

        // When the lookup runs
        const {hook} = renderWithRenderCount(true);
        await waitForBatchedUpdatesWithAct();

        // Then it returns the most recent report that is not archived, since the pairs still feed the lookup
        expect(hook.result.current.lastAccessedReportID).toBe(OPEN_REPORT_ID);
    });

    it('should skip an archived report that was archived while the lookup was disabled', async () => {
        // Given a disabled lookup, and the most recently visited report is archived while it is disabled
        const {hook} = renderWithRenderCount(false);
        await waitForBatchedUpdatesWithAct();
        await act(async () => {
            await Onyx.merge(ARCHIVED_REPORT_PAIRS_KEY, {private_isArchived: '2026-01-03 00:00:00.000'});
        });
        await waitForBatchedUpdatesWithAct();

        // When the caller turns the lookup on, for example after its route loses the report ID
        hook.rerender({enabled: true});
        await waitForBatchedUpdatesWithAct();

        // Then the lookup sees the current pairs and still skips the archived report
        expect(hook.result.current.lastAccessedReportID).toBe(OPEN_REPORT_ID);
    });
});
