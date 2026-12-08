/**
 * To-do counts for a consumer that is always mounted, such as the flat nav bar, where the classification would otherwise
 * run synchronously on every write to the reports, transactions or report actions, on every screen.
 */
import {areTodosParamsEqual, getTodosReportsAndTransactions} from '@libs/TodosUtils';
import type {CreateTodosReportsAndTransactionsParams} from '@libs/TodosUtils';

import CONST from '@src/CONST';

import {startTransition, useEffect, useState} from 'react';

import type {TodoCounts} from './useTodoCounts';

import useDebounce from './useDebounce';
import useTodoClassificationParams from './useTodoClassificationParams';
import {TODO_KEYS} from './useTodoCounts';

type ClassifiedCounts = {
    params: CreateTodosReportsAndTransactionsParams;
    counts: TodoCounts;
};

/**
 * Classifies once the to-do data has stopped changing for a moment, at transition priority, so a burst of writes such
 * as app start, reconnecting or opening a chat costs one pass, after it has been painted. The pass needs the data it
 * settled on to still be the live data: the classification keeps only its last result, and on screens where another
 * consumer classifies the live data, such as Home or the Spend subnav, the pass here reuses that result. A write landing
 * after the data settled schedules another settle, so the render in between keeps the last counts without a pass, and so
 * does a render with the data already classified. Returns undefined before the first pass.
 */
function useDeferredTodoCounts(): TodoCounts | undefined {
    const params = useTodoClassificationParams();
    const [settledParams, setSettledParams] = useState<CreateTodosReportsAndTransactionsParams>();
    const [classified, setClassified] = useState<ClassifiedCounts>();

    const settle = useDebounce(
        (nextParams: CreateTodosReportsAndTransactionsParams) => {
            startTransition(() => setSettledParams(nextParams));
        },
        CONST.TIMING.TODO_COUNTS_SETTLE_WAIT,
        {maxWait: CONST.TIMING.TODO_COUNTS_SETTLE_MAX_WAIT},
    );

    // The data comes from Onyx subscriptions that write in bursts, and the timer is what folds a burst into one pass.
    useEffect(() => {
        settle(params);
    }, [params, settle]);

    if (!settledParams || !areTodosParamsEqual(settledParams, params) || (classified && areTodosParamsEqual(classified.params, params))) {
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
