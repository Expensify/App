import type {GetTransactionIndex} from '@libs/ReportRelationshipIndexes';
import {selectTransactionsByReport} from '@libs/ReportRelationshipIndexes';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction} from '@src/types/onyx';

import type {OnyxCollection, OnyxStateView} from 'react-native-onyx';

import useOnyxValue from './useOnyxValue';

type ReportRelationshipIndex = {
    childrenByChat: Record<string, string[]>;
    reportsByPolicy: Record<string, Report[]>;
};

const reportIndexes = new WeakMap<NonNullable<OnyxCollection<Report>>, ReportRelationshipIndex>();
const emptyReportIndex: ReportRelationshipIndex = {childrenByChat: {}, reportsByPolicy: {}};

function selectReportRelationshipIndex(state: OnyxStateView): ReportRelationshipIndex {
    const reports = state[ONYXKEYS.COLLECTION.REPORT];
    if (!reports) {
        return emptyReportIndex;
    }

    const cachedIndex = reportIndexes.get(reports);
    if (cachedIndex) {
        return cachedIndex;
    }

    const index: ReportRelationshipIndex = {childrenByChat: {}, reportsByPolicy: {}};
    for (const report of Object.values(reports)) {
        if (!report?.reportID) {
            continue;
        }
        if (report.chatReportID && report.chatReportID !== report.reportID) {
            (index.childrenByChat[report.chatReportID] ??= []).push(report.reportID);
        }
        if (report.policyID) {
            (index.reportsByPolicy[report.policyID] ??= []).push(report);
        }
    }
    reportIndexes.set(reports, index);
    return index;
}

/** The accessor reads from the same snapshot as the rest of the selector and only subscribes when called. */
function useReportRelationships<TValue>(selector: (getIndex: () => ReportRelationshipIndex, state: OnyxStateView) => TValue): TValue {
    return useOnyxValue((state) => {
        let index: ReportRelationshipIndex | undefined;
        return selector(() => (index ??= selectReportRelationshipIndex(state)), state);
    });
}

function useReportTransactionsIndex<TValue>(selector: (getIndex: GetTransactionIndex, state: OnyxStateView) => TValue): TValue {
    return useOnyxValue((state) => {
        let index: Record<string, Transaction[]> | undefined;
        return selector(() => (index ??= selectTransactionsByReport(state)), state);
    });
}

export {useReportRelationships, useReportTransactionsIndex};
export type {ReportRelationshipIndex};
