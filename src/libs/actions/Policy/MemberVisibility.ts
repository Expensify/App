/**
 * The Onyx updates shared by the requests that set which categories or tags members can use, from the member side. Both
 * patch each item's visibleTo the same way and keep the pending state and any error on the members, so they are built
 * here once. Only where the items live differs: categories are keyed by name, while tags sit under their tag list.
 */
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import {getMemberVisibilityPatches} from '@libs/MemberVisibilityUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PolicyEmployee} from '@src/types/onyx';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';
import type {TagVisibilityFieldKey} from '@src/types/onyx/PolicyEmployee';
import type {OnyxData} from '@src/types/onyx/Request';

import type {OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

/** The fields of the items visibility reads, keyed by item name */
type MemberVisibilityItems = Parameters<typeof getMemberVisibilityPatches>[0];

/** The visibleTo patch of each changed item, keyed by item name */
type MemberVisibilityItemUpdates = Record<string, {visibleTo?: Record<string, boolean | null> | null; pendingFields: {visibleTo: PendingAction | null}}>;

/** The Onyx keys the items live under */
type MemberVisibilityItemsKey = typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES | typeof ONYXKEYS.COLLECTION.POLICY_TAGS;

type MemberVisibilityOnyxDataParams = {
    /** ID of the workspace the members belong to */
    policyID: string;

    /** The items whose visibility changes, such as a workspace's categories or one tag list's tags */
    items: MemberVisibilityItems;

    /** Account IDs of the members whose visibility is being set */
    accountIDs: number[];

    /** Names of the items the members can use after the change */
    selectedNames: string[];

    /** Account IDs of every workspace member, for items open to everyone that the members lose */
    policyMemberAccountIDs: number[];

    /** Logins of the members whose visibility is being set, under which the pending state and errors are stored */
    memberLogins: string[];

    /** The member field that holds the pending state and errors */
    fieldKey: 'categoryVisibility' | TagVisibilityFieldKey;

    /** Wraps the item patches in the update of the Onyx key the items live under */
    buildItemsUpdate: (itemUpdates: MemberVisibilityItemUpdates) => OnyxUpdate<MemberVisibilityItemsKey>;
};

/**
 * Optimistically patches each changed item's visibleTo and marks the members' field pending. On failure, puts back
 * each item's previous visibleTo and shows a generic error on the members' field.
 */
function buildMemberVisibilityOnyxData({
    policyID,
    items,
    accountIDs,
    selectedNames,
    policyMemberAccountIDs,
    memberLogins,
    fieldKey,
    buildItemsUpdate,
}: MemberVisibilityOnyxDataParams): OnyxData<MemberVisibilityItemsKey | typeof ONYXKEYS.COLLECTION.POLICY> {
    const optimisticItems: MemberVisibilityItemUpdates = {};
    const successItems: MemberVisibilityItemUpdates = {};
    const failureItems: MemberVisibilityItemUpdates = {};

    const visibleToPatches = getMemberVisibilityPatches(items, accountIDs, selectedNames, policyMemberAccountIDs);
    for (const [itemName, {optimisticVisibleTo, failureVisibleTo}] of Object.entries(visibleToPatches)) {
        optimisticItems[itemName] = {
            visibleTo: optimisticVisibleTo,
            pendingFields: {visibleTo: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        };
        successItems[itemName] = {
            pendingFields: {visibleTo: null},
        };
        failureItems[itemName] = {
            visibleTo: failureVisibleTo,
            pendingFields: {visibleTo: null},
        };
    }

    const buildEmployeesUpdate = (employee: PolicyEmployee): OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY> => ({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
        value: {employeeList: Object.fromEntries(memberLogins.map((login) => [login, employee]))},
    });

    return {
        optimisticData: [
            buildItemsUpdate(optimisticItems),
            buildEmployeesUpdate({
                pendingFields: {[fieldKey]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                errorFields: {[fieldKey]: null},
            }),
        ],
        successData: [buildItemsUpdate(successItems), buildEmployeesUpdate({pendingFields: {[fieldKey]: null}})],
        failureData: [
            buildItemsUpdate(failureItems),
            buildEmployeesUpdate({
                pendingFields: {[fieldKey]: null},
                errorFields: {[fieldKey]: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
            }),
        ],
    };
}

export default buildMemberVisibilityOnyxData;
