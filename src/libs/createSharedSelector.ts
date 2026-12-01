import {deepEqual} from 'fast-equals';

/**
 * Shares one selector result between every useOnyx instance and across remounts. useOnyx caches a selector result
 * only inside one hook instance, so N subscribers of a collection otherwise run the same scan N times per write.
 */
import {registerSessionCleanupCallback} from './SessionCleanup';

type SharedSelectorOptions<TResult> = {
    /** How many parameter combinations stay cached, the least recently used one is dropped first. */
    maxSize?: number;

    /**
     * Decides whether a result computed from a new source can be swapped for the previous one, which keeps its
     * reference stable for useOnyx and downstream caches. Pass `false` when no consumer compares the result.
     */
    isEqual?: ((previous: TResult, next: TResult) => boolean) | false;
};

type Entry<TSource, TParams extends readonly unknown[], TResult> = {
    source: TSource;
    params: TParams;
    result: TResult;
};

function areParamsEqual(first: readonly unknown[], second: readonly unknown[]): boolean {
    return first.length === second.length && first.every((param, index) => Object.is(param, second.at(index)));
}

/**
 * Wraps a pure `compute(source, ...params)`. The source is the Onyx value, compared by reference because Onyx gives
 * a changed value a new reference. Params are compared with `Object.is`, so pass primitives, not closures.
 */
function createSharedSelector<TSource, TParams extends readonly unknown[], TResult>(
    compute: (source: TSource, ...params: TParams) => TResult,
    {maxSize = 1, isEqual = deepEqual}: SharedSelectorOptions<TResult> = {},
): (source: TSource, ...params: TParams) => TResult {
    let entries: Array<Entry<TSource, TParams, TResult>> = [];

    // Results are built from the signed-in account's data.
    registerSessionCleanupCallback(() => {
        entries = [];
    });

    return (source: TSource, ...params: TParams): TResult => {
        const index = entries.findIndex((entry) => areParamsEqual(entry.params, params));
        const entry = index === -1 ? undefined : entries.at(index);

        if (entry && index > 0) {
            entries.splice(index, 1);
            entries.unshift(entry);
        }

        if (entry && Object.is(entry.source, source)) {
            return entry.result;
        }

        const result = compute(source, ...params);

        if (entry) {
            entry.source = source;
            if (!isEqual || !isEqual(entry.result, result)) {
                entry.result = result;
            }
            return entry.result;
        }

        entries.unshift({source, params, result});
        if (entries.length > maxSize) {
            entries.pop();
        }
        return result;
    };
}

export default createSharedSelector;
export type {SharedSelectorOptions};
