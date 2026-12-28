/** Keys, caching and old-format conversion for personal details, which moved from the single `personalDetailsList` key to one key per person */
import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetails, PersonalDetailsList} from '@src/types/onyx';
import type {AnyOnyxUpdate, AnyRequest} from '@src/types/onyx/Request';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection} from 'react-native-onyx';

import {shallowEqual} from 'fast-equals';
import Onyx from 'react-native-onyx';

import {isRecord} from './ObjectUtils';

const PREFIX_LENGTH = ONYXKEYS.COLLECTION.PERSONAL_DETAILS.length;

function getPersonalDetailsKey(accountID: number | string | undefined) {
    return `${ONYXKEYS.COLLECTION.PERSONAL_DETAILS}${accountID}` as const;
}

function isPersonalDetailsKey(key: string): key is ReturnType<typeof getPersonalDetailsKey> {
    return key.startsWith(ONYXKEYS.COLLECTION.PERSONAL_DETAILS);
}

// Whole-map subscribers share one Onyx collection object, so they share one re-keyed copy too
const personalDetailsListCache = new WeakMap<NonNullable<OnyxCollection<PersonalDetails>>, PersonalDetailsList>();

/** Re-keys the personal details collection by accountID, the shape every consumer indexes. An empty collection reads as not loaded, like the legacy key after a clear. */
function toPersonalDetailsList(collection: OnyxCollection<PersonalDetails>): PersonalDetailsList | undefined {
    if (!collection) {
        return undefined;
    }
    // The empty check lists every key, so it runs only for a collection that isn't cached yet
    const cached = personalDetailsListCache.get(collection);
    if (cached) {
        return cached;
    }
    if (isEmptyObject(collection)) {
        return undefined;
    }
    const personalDetailsList: PersonalDetailsList = {};
    for (const [key, personalDetail] of Object.entries(collection)) {
        personalDetailsList[key.slice(PREFIX_LENGTH)] = personalDetail ?? null;
    }
    personalDetailsListCache.set(collection, personalDetailsList);
    return personalDetailsList;
}

/** The legacy `personalDetailsList` map that Search snapshots can still carry in their `data` */
function getSnapshotPersonalDetailsList(snapshotData: Record<string, unknown>): Record<string, unknown> | undefined {
    const personalDetailsList = snapshotData[ONYXKEYS.PERSONAL_DETAILS_LIST];
    return isRecord(personalDetailsList) ? personalDetailsList : undefined;
}

/** One person from a Search snapshot, which can carry people as `personalDetails_` keys, as the legacy `personalDetailsList` map, or both */
function getSnapshotPersonalDetail(snapshotData: SearchResultDataType, accountID: number | undefined): PersonalDetails | undefined {
    if (accountID === undefined) {
        return undefined;
    }
    return snapshotData[getPersonalDetailsKey(accountID)] ?? snapshotData.personalDetailsList?.[accountID];
}

let lastSnapshotPersonalDetails: Record<string, PersonalDetails> | undefined;

/**
 * Everyone in a Search snapshot, keyed by accountID, with the `personalDetails_` keys winning over the legacy map. Callers cache by
 * reference, so the previous list is returned while its people are unchanged.
 */
function getAllSnapshotPersonalDetails(snapshotData: SearchResultDataType): Record<string, PersonalDetails> | undefined {
    const personalDetails: Record<string, PersonalDetails> = {};
    for (const key of Object.keys(snapshotData)) {
        if (!isPersonalDetailsKey(key)) {
            continue;
        }
        const personalDetail = snapshotData[key];
        if (personalDetail) {
            personalDetails[key.slice(PREFIX_LENGTH)] = personalDetail;
        }
    }
    if (isEmptyObject(personalDetails)) {
        return snapshotData.personalDetailsList;
    }
    const allPersonalDetails = {...snapshotData.personalDetailsList, ...personalDetails};
    if (!shallowEqual(lastSnapshotPersonalDetails, allPersonalDetails)) {
        lastSnapshotPersonalDetails = allPersonalDetails;
    }
    return lastSnapshotPersonalDetails;
}

/**
 * The server and requests stored by an older app version can still write to the legacy key, which nothing reads anymore. Every legacy write
 * is a merge, so each one becomes the matching collection merge. Null values are kept, because they remove people added optimistically.
 */
function convertLegacyPersonalDetailsUpdates(updates: AnyOnyxUpdate[]): AnyOnyxUpdate[] {
    return updates.map((update) => {
        if (update.key !== ONYXKEYS.PERSONAL_DETAILS_LIST || !isRecord(update.value)) {
            return update;
        }
        return {
            onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
            key: ONYXKEYS.COLLECTION.PERSONAL_DETAILS,
            value: Object.fromEntries(Object.entries(update.value).map(([accountID, personalDetail]) => [getPersonalDetailsKey(accountID), personalDetail])),
        };
    });
}

/** Converts a request queued by an older app version. Other requests are returned as they are, so they keep their identity and File objects. */
function convertLegacyPersonalDetailsInRequest(request: AnyRequest): AnyRequest {
    const {successData, failureData, finallyData} = request;
    if (![successData, failureData, finallyData].some((updates) => updates?.some((update) => update.key === ONYXKEYS.PERSONAL_DETAILS_LIST))) {
        return request;
    }
    return {
        ...request,
        ...(successData && {successData: convertLegacyPersonalDetailsUpdates(successData)}),
        ...(failureData && {failureData: convertLegacyPersonalDetailsUpdates(failureData)}),
        ...(finallyData && {finallyData: convertLegacyPersonalDetailsUpdates(finallyData)}),
    };
}

export {
    convertLegacyPersonalDetailsInRequest,
    convertLegacyPersonalDetailsUpdates,
    getAllSnapshotPersonalDetails,
    getPersonalDetailsKey,
    getSnapshotPersonalDetail,
    getSnapshotPersonalDetailsList,
    toPersonalDetailsList,
};
