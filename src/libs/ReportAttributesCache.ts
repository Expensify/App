/**
 * One module-level cache of the report attributes map, computed on demand from the Onyx state that the
 * `useOnyxState` hooks hand in. useOnyxState caches per hook instance, so without this every consumer would
 * recompute the whole map. The first consumer that renders after a write diffs the dependencies against the
 * ones behind the cached map, recomputes only the reports that change touched, and every other consumer of the
 * same state gets the cached map back.
 */

import IntlStore from '@src/languages/IntlStore';
import type {OnyxKey} from '@src/ONYXKEYS';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAttributesDerivedValue} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxStateView} from 'react-native-onyx';

import OnyxKeys from 'react-native-onyx/dist/OnyxKeys';

import type {ReportAttributesComputeContext, ReportAttributesDependencyValues} from './computeReportAttributes';

import dropUnchangedCollectionMembers from './actions/OnyxDerived/dropUnchangedCollectionMembers';
import computeReportAttributes, {REPORT_ATTRIBUTES_DEPENDENCIES, resetReportAttributesComputeState} from './computeReportAttributes';
import getCollectionDelta from './getCollectionDelta';
import Log from './Log';

const PREFERRED_LOCALE_INDEX = REPORT_ATTRIBUTES_DEPENDENCIES.indexOf(ONYXKEYS.NVP_PREFERRED_LOCALE);

const EMPTY_REPORT_ATTRIBUTES: ReportAttributesDerivedValue = {reports: {}, locale: null};

let cachedDependencyValues: ReportAttributesDependencyValues | undefined;
let cachedValue: ReportAttributesDerivedValue | undefined;
// The inputs the last compute threw on, so every other reader of the same state doesn't run it again.
let failedDependencyValues: ReportAttributesDependencyValues | undefined;
let loadedLocale: ReturnType<typeof IntlStore.getCurrentLocale>;
let lastCheckedReports: OnyxCollection<Report> | undefined;
let lastReportsAreEmpty = true;

function areReportsEmpty(reports: OnyxCollection<Report> | undefined): boolean {
    if (reports !== lastCheckedReports) {
        lastCheckedReports = reports;
        lastReportsAreEmpty = isEmptyObject(reports);
    }
    return lastReportsAreEmpty;
}

function resetReportAttributesCache() {
    resetReportAttributesComputeState();
    cachedDependencyValues = undefined;
    cachedValue = undefined;
    failedDependencyValues = undefined;
}

function selectReportAttributesLocale(state: OnyxStateView) {
    // IntlStore exposes the previous locale until the new translations have finished loading.
    if (state[ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING] !== true || !loadedLocale) {
        loadedLocale = IntlStore.getCurrentLocale() ?? loadedLocale;
    }
    return loadedLocale;
}

function readDependencyValues(state: OnyxStateView): ReportAttributesDependencyValues {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- a tuple built by mapping over the keys loses its per-index types
    const values = REPORT_ATTRIBUTES_DEPENDENCIES.map((key) => state[key]) as unknown as ReportAttributesDependencyValues;
    values[PREFERRED_LOCALE_INDEX] = loadedLocale;
    return values;
}

function areDependencyValuesUnchanged(values: ReportAttributesDependencyValues, previousValues: ReportAttributesDependencyValues | undefined): boolean {
    if (!previousValues) {
        return false;
    }
    for (let index = 0; index < values.length; index++) {
        if (values[index] !== previousValues[index]) {
            return false;
        }
    }
    return true;
}

/** Builds the same delta the OnyxDerived engine hands a config: the changed members of each collection, and every changed key. */
function buildComputeContext(values: ReportAttributesDependencyValues, previousValues: ReportAttributesDependencyValues): ReportAttributesComputeContext {
    const triggeredKeys = new Set<OnyxKey>();
    const sourceValues: Record<string, unknown> = {};
    let hasSourceValues = false;
    for (let index = 0; index < REPORT_ATTRIBUTES_DEPENDENCIES.length; index++) {
        if (values[index] === previousValues[index]) {
            continue;
        }
        const key = REPORT_ATTRIBUTES_DEPENDENCIES[index];
        if (OnyxKeys.isCollectionKey(key)) {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- a collection dependency holds a collection at every collection index
            const previousCollection = previousValues[index] as OnyxCollection<unknown>;
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- same collection index as the line above
            const delta = dropUnchangedCollectionMembers(getCollectionDelta(values[index] as OnyxCollection<unknown>, previousCollection), previousCollection);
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
        currentValue: cachedValue,
        sourceValues: hasSourceValues ? sourceValues : undefined,
        triggeredKeys,
    };
}

/**
 * Returns the report attributes for the given Onyx state, computing only what changed since the last call.
 * Returns the same reference while none of the dependencies changed.
 */
function getReportAttributes(state: OnyxStateView): ReportAttributesDerivedValue {
    // Names must not be computed in a new locale before its translations are loaded, so the locale is taken from
    // IntlStore only once loading has finished. The flag is undefined after Onyx.clear until the next locale change,
    // and the loaded translations stay usable then.
    selectReportAttributesLocale(state);

    if (state[ONYXKEYS.RAM_ONLY_IS_REPORT_ATTRIBUTES_COMPUTE_DEFERRED]) {
        return cachedValue ?? EMPTY_REPORT_ATTRIBUTES;
    }

    const reports = state[ONYXKEYS.COLLECTION.REPORT];
    // No reports means Onyx was cleared (sign out) or has not loaded yet, so the next compute must start from scratch.
    if (areReportsEmpty(reports)) {
        resetReportAttributesCache();
        return EMPTY_REPORT_ATTRIBUTES;
    }

    // The names depend on the loaded translations, so wait for them instead of computing every name twice.
    if (!loadedLocale) {
        return cachedValue ?? EMPTY_REPORT_ATTRIBUTES;
    }

    const values = readDependencyValues(state);
    if (cachedValue && areDependencyValuesUnchanged(values, cachedDependencyValues)) {
        return cachedValue;
    }
    if (areDependencyValuesUnchanged(values, failedDependencyValues)) {
        return cachedValue ?? EMPTY_REPORT_ATTRIBUTES;
    }

    const context: ReportAttributesComputeContext = cachedDependencyValues
        ? buildComputeContext(values, cachedDependencyValues)
        : {currentValue: undefined, sourceValues: undefined, triggeredKeys: new Set<OnyxKey>(REPORT_ATTRIBUTES_DEPENDENCIES)};

    // Nothing the attributes read really changed, so the cached map still holds and only the baseline moves on
    if (cachedValue && context.triggeredKeys?.size === 0) {
        cachedDependencyValues = values;
        return cachedValue;
    }

    try {
        cachedValue = computeReportAttributes(values, context);
        cachedDependencyValues = values;
        failedDependencyValues = undefined;
    } catch (error) {
        // Keep the old baselines, so the next change re-diffs everything since the last good compute.
        failedDependencyValues = values;
        Log.alert('[ReportAttributesCache] compute threw, keeping the previous report attributes', {error});
    }
    return cachedValue ?? EMPTY_REPORT_ATTRIBUTES;
}

/**
 * Returns the last computed report attributes, for an event handler that reads them once. AuthScreensInitHandler
 * reads them for as long as the user is signed in, so they are computed after every change.
 */
function getLastComputedReportAttributes(): ReportAttributesDerivedValue {
    return cachedValue ?? EMPTY_REPORT_ATTRIBUTES;
}

export {getLastComputedReportAttributes, getReportAttributes, resetReportAttributesCache, selectReportAttributesLocale};
