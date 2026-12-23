import {renderHook} from '@testing-library/react-native';

import useOnyxState from '@hooks/useOnyxState';

import {getReportAttention} from '@libs/ReportAttributes/ReportAttentionCache';
import {getReportEmptiness} from '@libs/ReportAttributes/ReportEmptinessCache';
import {getReportNames} from '@libs/ReportAttributes/ReportNamesCache';
import {getReportStatuses} from '@libs/ReportAttributes/ReportStatusCache';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAttention, ReportName, ReportStatus} from '@src/types/onyx';

import waitForBatchedUpdatesWithAct from './waitForBatchedUpdatesWithAct';

type ReportAttributesForTests = ReportName & Partial<ReportAttention> & Partial<ReportStatus> & {isEmpty?: boolean};

/**
 * Reads every report attributes part the way components get them right now, through a reader mounted only for this
 * read, and merges them per report so a test can assert any field.
 */
export default async function readReportAttributes() {
    const {result, unmount} = renderHook(() =>
        useOnyxState(
            (state) => {
                const reports: Record<string, ReportAttributesForTests> = {};
                const names = getReportNames(state);
                const emptiness = getReportEmptiness(state);
                const attention = getReportAttention(state);
                const statuses = getReportStatuses(state);
                for (const reportKey of Object.keys(state[ONYXKEYS.COLLECTION.REPORT] ?? {})) {
                    const reportID = reportKey.slice(ONYXKEYS.COLLECTION.REPORT.length);
                    const name = names[reportID];
                    if (!name) {
                        continue;
                    }
                    reports[reportID] = {...name, isEmpty: emptiness[reportID], ...attention[reportID], ...statuses[reportID]};
                }
                return {reports};
            },
            {shouldUseLiveData: true},
        ),
    );
    await waitForBatchedUpdatesWithAct();
    const attributes = result.current;
    unmount();
    return attributes;
}
