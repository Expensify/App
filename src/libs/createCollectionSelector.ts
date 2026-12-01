import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

/**
 * A shared selector over an Onyx collection that recomputes only the members a write changed. Onyx keeps unchanged
 * members at the same reference, so a write costs one reference check per member plus the work for the changed ones,
 * instead of the full per-member work a plain selector repeats on every write.
 */
import {registerSessionCleanupCallback} from './SessionCleanup';

type CollectionSelectorOptions<TMember, TParams extends readonly unknown[], TMemberResult, TResult> = {
    /** The part of the result that depends on one member. It runs again only when that member changes. */
    selectMember: (member: OnyxEntry<TMember>, ...params: TParams) => TMemberResult;

    /**
     * Builds the result from every member's part, keyed by member key. Parts keep the order of the first snapshot,
     * with members added later at the end. It runs only when a part changed.
     */
    combine: (memberResults: ReadonlyMap<string, TMemberResult>) => TResult;

    /** How many parameter combinations stay cached, the least recently used one is dropped first. */
    maxSize?: number;
};

type State<TMember, TParams extends readonly unknown[], TMemberResult, TResult> = {
    params: TParams;
    source: OnyxCollection<TMember>;
    memberResults: Map<string, TMemberResult>;
    result: TResult;
};

/** A `combine` for yes/no questions: whether any member's part is true. */
function hasAnyTrueMemberResult(memberResults: ReadonlyMap<string, boolean>): boolean {
    for (const memberResult of memberResults.values()) {
        if (memberResult) {
            return true;
        }
    }
    return false;
}

function areParamsEqual(first: readonly unknown[], second: readonly unknown[]): boolean {
    return first.length === second.length && first.every((param, index) => Object.is(param, second.at(index)));
}

/**
 * Params are compared with `Object.is`, so pass primitives, not closures. `selectMember` and `combine` must be pure:
 * anything they read besides their arguments is not part of the cache key.
 */
function createCollectionSelector<TMember, TParams extends readonly unknown[], TMemberResult, TResult>({
    selectMember,
    combine,
    maxSize = 1,
}: CollectionSelectorOptions<TMember, TParams, TMemberResult, TResult>): (source: OnyxCollection<TMember>, ...params: TParams) => TResult {
    let states: Array<State<TMember, TParams, TMemberResult, TResult>> = [];

    // Results are built from the signed-in account's data.
    registerSessionCleanupCallback(() => {
        states = [];
    });

    function build(source: OnyxCollection<TMember>, params: TParams): State<TMember, TParams, TMemberResult, TResult> {
        const memberResults = new Map<string, TMemberResult>();
        for (const [key, member] of Object.entries(source ?? {})) {
            memberResults.set(key, selectMember(member, ...params));
        }
        return {params, source, memberResults, result: combine(memberResults)};
    }

    /** Brings the member parts up to date with a new snapshot, and returns whether any part changed. */
    function updateMemberResults(memberResults: Map<string, TMemberResult>, previousSource: OnyxCollection<TMember>, source: OnyxCollection<TMember>, params: TParams): boolean {
        const previousMembers = previousSource ?? {};
        const nextMembers = source ?? {};
        const nextKeys = Object.keys(nextMembers);
        let hasChangedResult = false;

        for (const key of nextKeys) {
            const member = nextMembers[key];
            if (member === previousMembers[key] && (member !== undefined || key in previousMembers)) {
                continue;
            }
            const memberResult = selectMember(member, ...params);
            if (!memberResults.has(key) || !Object.is(memberResults.get(key), memberResult)) {
                memberResults.set(key, memberResult);
                hasChangedResult = true;
            }
        }

        // Skips the second walk on the common write that only changes or adds members.
        if (memberResults.size !== nextKeys.length) {
            for (const key of memberResults.keys()) {
                if (!(key in nextMembers)) {
                    memberResults.delete(key);
                    hasChangedResult = true;
                }
            }
        }

        return hasChangedResult;
    }

    return (source: OnyxCollection<TMember>, ...params: TParams): TResult => {
        // Onyx freezes every collection snapshot it hands out. Any other object can still be changed by its owner after
        // the call while keeping its reference, so it is never cached.
        if (source && !Object.isFrozen(source)) {
            return build(source, params).result;
        }

        const index = states.findIndex((state) => areParamsEqual(state.params, params));
        const state = index === -1 ? undefined : states.at(index);

        if (!state) {
            const newState = build(source, params);
            states.unshift(newState);
            if (states.length > maxSize) {
                states.pop();
            }
            return newState.result;
        }

        if (index > 0) {
            states.splice(index, 1);
            states.unshift(state);
        }

        if (!Object.is(state.source, source)) {
            const hasChangedResult = updateMemberResults(state.memberResults, state.source, source, params);
            state.source = source;
            if (hasChangedResult) {
                state.result = combine(state.memberResults);
            }
        }
        return state.result;
    };
}

export default createCollectionSelector;
export {hasAnyTrueMemberResult};
export type {CollectionSelectorOptions};
