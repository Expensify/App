import type {ReportRelationshipIndex} from '@libs/ReportRelationshipIndexes';
import {selectReportRelationshipIndex, selectTransactionsByReport} from '@libs/ReportRelationshipIndexes';

import type {Transaction} from '@src/types/onyx';

import type {OnyxStateView} from 'react-native-onyx';

import useOnyxValue from './useOnyxValue';

/** The accessor reads from the same snapshot as the rest of the selector and only subscribes when called. */
function useReportRelationships<TValue>(selector: (getIndex: () => ReportRelationshipIndex, state: OnyxStateView) => TValue): TValue {
    return useOnyxValue((state) => {
        let index: ReportRelationshipIndex | undefined;
        return selector(() => (index ??= selectReportRelationshipIndex(state)), state);
    });
}

function useReportTransactionsIndex<TValue>(selector: (getIndex: () => Record<string, Transaction[]>, state: OnyxStateView) => TValue): TValue {
    return useOnyxValue((state) => {
        let index: Record<string, Transaction[]> | undefined;
        return selector(() => (index ??= selectTransactionsByReport(state)), state);
    });
}

export {useReportRelationships, useReportTransactionsIndex};
