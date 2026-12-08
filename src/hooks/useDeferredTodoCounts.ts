/**
 * To-do counts for a consumer that is always mounted, such as the flat nav bar, where the classification would otherwise
 * run synchronously on every write to the reports, transactions or report actions, on every screen.
 */
import {areTodosParamsEqual, getTodosReportsAndTransactions} from '@libs/TodosUtils';
import type {CreateTodosReportsAndTransactionsParams} from '@libs/TodosUtils';

import CONST from '@src/CONST';

import {useDeferredValue, useState} from 'react';

import type {TodoCounts} from './useTodoCounts';

import useTodoClassificationParams from './useTodoClassificationParams';
import {TODO_KEYS} from './useTodoCounts';

type ClassifiedCounts = {
    params: CreateTodosReportsAndTransactionsParams;
    counts: TodoCounts;
};

/**
 * Classifies only in the deferred render that has caught up with the latest Onyx data, so the pass runs at transition
 * priority after the write has been painted, and writes that land before it starts share one pass. Until then it
 * returns the last counts, undefined before the first pass. It classifies the live params, never older ones, because
 * the classification keeps only its last result: on screens where another consumer classifies the same data, such as
 * Home or the Spend subnav, the pass here reuses that result. A render with the data already classified runs no pass.
 */
function useDeferredTodoCounts(): TodoCounts | undefined {
    const params = useTodoClassificationParams();
    // React skips the deferral on mount when the initial value is undefined, so null keeps the first pass off the mount render.
    const deferredParams = useDeferredValue<CreateTodosReportsAndTransactionsParams | null>(params, null);
    const [classified, setClassified] = useState<ClassifiedCounts>();

    if (!deferredParams || !areTodosParamsEqual(deferredParams, params) || (classified && areTodosParamsEqual(classified.params, params))) {
        return classified?.counts;
    }

    const {reportsToSubmit, reportsToApprove, reportsToPay, reportsToExport} = getTodosReportsAndTransactions(params);
    const nextCounts: TodoCounts = {
        [CONST.SEARCH.SEARCH_KEYS.SUBMIT]: reportsToSubmit.length,
        [CONST.SEARCH.SEARCH_KEYS.APPROVE]: reportsToApprove.length,
        [CONST.SEARCH.SEARCH_KEYS.PAY]: reportsToPay.length,
        [CONST.SEARCH.SEARCH_KEYS.EXPORT]: reportsToExport.length,
    };

    // Keeps the stored object while the numbers are the same, so consumers do not re-render on writes that change no count.
    const previousCounts = classified?.counts;
    const counts = previousCounts && TODO_KEYS.every((key) => previousCounts[key] === nextCounts[key]) ? previousCounts : nextCounts;
    setClassified({params, counts});
    return counts;
}

export default useDeferredTodoCounts;
