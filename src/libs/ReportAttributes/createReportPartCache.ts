/**
 * Builds the module-level cache of one part of the report attributes (names, emptiness, attention or status). A part is
 * computed on demand from the Onyx state that the `useOnyxState` hooks hand in: the first reader after a write diffs the
 * part's own dependencies against the ones behind the cached value and hands the changed collection members to the
 * part's compute, and every other reader of the same state gets the cached value back.
 */
import dropUnchangedCollectionMembers from '@libs/actions/OnyxDerived/dropUnchangedCollectionMembers';
import type {DerivedSourceValues} from '@libs/actions/OnyxDerived/types';
import getCollectionDelta from '@libs/getCollectionDelta';
import Log from '@libs/Log';

import IntlStore from '@src/languages/IntlStore';
import type {OnyxKey} from '@src/ONYXKEYS';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxStateView, OnyxValue} from 'react-native-onyx';

import OnyxKeys from 'react-native-onyx/dist/OnyxKeys';

// Mapping over a type parameter keeps the result a tuple; mapping over the concrete tuple type would not.
type DependencyValues<Dependencies extends readonly OnyxKey[]> = {
    -readonly [Index in keyof Dependencies]: OnyxValue<Dependencies[Index]>;
};

/** What changed since the previous compute: the changed collection members, and every dependency that changed. */
type ReportPartComputeContext<Dependencies extends readonly OnyxKey[]> = {
    sourceValues?: DerivedSourceValues<Dependencies>;
    triggeredKeys: Set<OnyxKey>;

    /** True on the first compute after a reset, when every report is computed from scratch */
    isFullCompute: boolean;
};

type ReportPartCacheConfig<Dependencies extends readonly OnyxKey[], Value, Extra> = {
    /** Used in logs */
    name: string;
    dependencies: Dependencies;
    emptyValue: Value;

    /** Another part this one is built on, read from the same state before computing */
    readExtra?: (state: OnyxStateView) => Extra;
    compute: (
        values: DependencyValues<Dependencies>,
        context: ReportPartComputeContext<Dependencies>,
        previousValue: Value | undefined,
        extra: Extra | undefined,
        previousExtra: Extra | undefined,
    ) => Value;

    /** Drops the baselines the compute keeps between runs, so the next compute starts from scratch */
    resetComputeState?: () => void;

    /** Saves the baselines the compute keeps between runs and returns a function that restores them, used when the compute throws */
    saveComputeState?: () => () => void;
};

type ReportPartCache<Value> = {
    get: (state: OnyxStateView) => Value;
    getLastComputed: () => Value;
    reset: () => void;
};

type CollectionDelta = {current: OnyxCollection<unknown>; previous: OnyxCollection<unknown>; delta: OnyxCollection<unknown> | undefined};

// The parts usually diff the same two snapshots of a collection after a write, so each collection's delta is computed once
const lastCollectionDeltas = new Map<OnyxKey, CollectionDelta>();

function getSharedCollectionDelta(key: OnyxKey, current: OnyxCollection<unknown>, previous: OnyxCollection<unknown>) {
    const lastDelta = lastCollectionDeltas.get(key);
    if (lastDelta && lastDelta.current === current && lastDelta.previous === previous) {
        return lastDelta.delta;
    }
    const delta = dropUnchangedCollectionMembers(getCollectionDelta(current, previous), previous);
    lastCollectionDeltas.set(key, {current, previous, delta});
    return delta;
}

let lastCheckedReports: OnyxCollection<Report> | undefined;
let lastReportsAreEmpty = true;

function areReportsEmpty(reports: OnyxCollection<Report> | undefined): boolean {
    if (reports !== lastCheckedReports) {
        lastCheckedReports = reports;
        lastReportsAreEmpty = isEmptyObject(reports);
    }
    return lastReportsAreEmpty;
}

let loadedLocale: ReturnType<typeof IntlStore.getCurrentLocale>;

/**
 * Names must not be computed in a new locale before its translations are loaded, so the locale is taken from IntlStore
 * only once loading has finished. The flag is undefined after Onyx.clear until the next locale change, and the loaded
 * translations stay usable then.
 */
function readLoadedLocale(state: OnyxStateView) {
    if (state[ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING] !== true) {
        loadedLocale = IntlStore.getCurrentLocale() ?? loadedLocale;
    }
    return loadedLocale;
}

function createReportPartCache<const Dependencies extends readonly OnyxKey[], Value, Extra = undefined>(config: ReportPartCacheConfig<Dependencies, Value, Extra>): ReportPartCache<Value> {
    const {name, dependencies, emptyValue, readExtra, compute, resetComputeState, saveComputeState} = config;
    const localeIndex = dependencies.indexOf(ONYXKEYS.NVP_PREFERRED_LOCALE);

    let cachedDependencyValues: DependencyValues<Dependencies> | undefined;
    let cachedExtra: Extra | undefined;
    let cachedValue: Value | undefined;
    // The inputs the last compute threw on, so every other reader of the same state doesn't run it again.
    let failedDependencyValues: DependencyValues<Dependencies> | undefined;
    let failedExtra: Extra | undefined;

    function reset() {
        resetComputeState?.();
        cachedDependencyValues = undefined;
        cachedExtra = undefined;
        cachedValue = undefined;
        failedDependencyValues = undefined;
        failedExtra = undefined;
    }

    function readDependencyValues(state: OnyxStateView, locale: typeof loadedLocale): DependencyValues<Dependencies> {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- a tuple built by mapping over the keys loses its per-index types
        const values = dependencies.map((key) => state[key]) as unknown as DependencyValues<Dependencies>;
        if (localeIndex !== -1) {
            values[localeIndex] = locale;
        }
        return values;
    }

    function areInputsUnchanged(
        values: DependencyValues<Dependencies>,
        extra: Extra | undefined,
        previousValues: DependencyValues<Dependencies> | undefined,
        previousExtra: Extra | undefined,
    ) {
        if (!previousValues || extra !== previousExtra) {
            return false;
        }
        for (let index = 0; index < values.length; index++) {
            if (values[index] !== previousValues[index]) {
                return false;
            }
        }
        return true;
    }

    /** Builds the same delta the OnyxDerived engine handed a config: the changed members of each collection, and every changed key. */
    function buildComputeContext(values: DependencyValues<Dependencies>, previousValues: DependencyValues<Dependencies>): ReportPartComputeContext<Dependencies> {
        const triggeredKeys = new Set<OnyxKey>();
        const sourceValues: Record<string, unknown> = {};
        let hasSourceValues = false;
        for (let index = 0; index < dependencies.length; index++) {
            if (values[index] === previousValues[index]) {
                continue;
            }
            const key = dependencies[index];
            if (OnyxKeys.isCollectionKey(key)) {
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- a collection dependency holds a collection at every collection index
                const previousCollection = previousValues[index] as OnyxCollection<unknown>;
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- same collection index as the line above
                const delta = getSharedCollectionDelta(key, values[index] as OnyxCollection<unknown>, previousCollection);
                // A full ReconnectApp sets every member to a new object, so a collection whose members all kept their value didn't change
                if (delta !== undefined && isEmptyObject(delta)) {
                    continue;
                }
                triggeredKeys.add(key);
                if (delta !== undefined) {
                    sourceValues[key] = delta;
                    hasSourceValues = true;
                }
                continue;
            }
            triggeredKeys.add(key);
            if (values[index] !== undefined) {
                sourceValues[key] = values[index];
                hasSourceValues = true;
            }
        }
        return {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- built from the same dependency list the type is keyed by
            sourceValues: hasSourceValues ? (sourceValues as DerivedSourceValues<Dependencies>) : undefined,
            triggeredKeys,
            isFullCompute: false,
        };
    }

    function get(state: OnyxStateView): Value {
        const locale = readLoadedLocale(state);

        // The first compute of every report would delay the startup, so it waits until the splash screen hides
        if (state[ONYXKEYS.RAM_ONLY_IS_REPORT_ATTRIBUTES_COMPUTE_DEFERRED]) {
            return cachedValue ?? emptyValue;
        }

        // No reports means Onyx was cleared (sign out) or has not loaded yet, so the next compute must start from scratch.
        if (areReportsEmpty(state[ONYXKEYS.COLLECTION.REPORT])) {
            reset();
            return emptyValue;
        }

        // The names depend on the loaded translations, so wait for them instead of computing every name twice.
        if (localeIndex !== -1 && !locale) {
            return cachedValue ?? emptyValue;
        }

        const extra = readExtra?.(state);
        const values = readDependencyValues(state, locale);
        if (cachedValue !== undefined && areInputsUnchanged(values, extra, cachedDependencyValues, cachedExtra)) {
            return cachedValue;
        }
        if (areInputsUnchanged(values, extra, failedDependencyValues, failedExtra)) {
            return cachedValue ?? emptyValue;
        }

        const context: ReportPartComputeContext<Dependencies> =
            cachedValue !== undefined && cachedDependencyValues
                ? buildComputeContext(values, cachedDependencyValues)
                : {sourceValues: undefined, triggeredKeys: new Set<OnyxKey>(dependencies), isFullCompute: true};

        // Nothing the part reads really changed, so the cached value still holds and only the baseline moves on
        if (cachedValue !== undefined && context.triggeredKeys.size === 0 && extra === cachedExtra) {
            cachedDependencyValues = values;
            return cachedValue;
        }

        const restoreComputeState = saveComputeState?.();
        try {
            cachedValue = compute(values, context, cachedValue, extra, context.isFullCompute ? undefined : cachedExtra);
            cachedDependencyValues = values;
            cachedExtra = extra;
            failedDependencyValues = undefined;
            failedExtra = undefined;
        } catch (error) {
            // Keep the old baselines, so the next change re-diffs everything since the last good compute.
            failedDependencyValues = values;
            failedExtra = extra;
            restoreComputeState?.();
            Log.alert(`[ReportAttributes] ${name} compute threw, keeping the previous value`, {error});
        }
        return cachedValue ?? emptyValue;
    }

    return {
        get,
        getLastComputed: () => cachedValue ?? emptyValue,
        reset,
    };
}

export default createReportPartCache;
export type {DependencyValues, ReportPartCache, ReportPartComputeContext};
