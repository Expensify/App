/**
 * Helpers for per-member visibility, shared by categories and tags. Both store the members who can use an item in
 * visibleTo, keyed by accountID, where null or missing means every member can use it.
 */

/** The fields of a category or a tag that visibility reads */
type VisibilityItem = {
    name: string;
    enabled: boolean;
    visibleTo?: Record<string, boolean> | null;
};

type VisibleToPatches = {
    /** Merged into the item's visibleTo to make the change. null opens the item to everyone */
    optimisticVisibleTo: Record<string, boolean | null> | null;

    /** Merged into the item's visibleTo to undo the change */
    failureVisibleTo: Record<string, boolean | null> | null;
};

/**
 * Returns true when the item is visible to everyone or to this member.
 */
function isVisibleToMember(item: VisibilityItem | undefined, accountID: number): boolean {
    return !!item && (!item.visibleTo || !!item.visibleTo[accountID]);
}

/**
 * Returns the names of the enabled items the member can use: those visible to everyone, or to the member explicitly.
 */
function getMemberVisibleNames(items: Record<string, VisibilityItem> | undefined, accountID: number): string[] {
    return Object.values(items ?? {})
        .filter((item) => item.enabled && isVisibleToMember(item, accountID))
        .map((item) => item.name);
}

/**
 * Works out how each enabled item's visibleTo changes so the given members can use exactly the selected items, keyed
 * by item name. Items that don't change are left out.
 *
 * visibleTo is merged, so an existing restriction is changed by patching only the members that move: true adds a
 * member and null removes one. An item open to everyone is restricted to every other workspace member when the given
 * members lose access to it. The failure patch is the inverse, so it puts back exactly what was there.
 */
function getMemberVisibilityPatches(
    items: Record<string, VisibilityItem> | undefined,
    accountIDs: number[],
    selectedNames: string[],
    policyMemberAccountIDs: number[],
): Record<string, VisibleToPatches> {
    const selectedItems = new Set(selectedNames);
    const changingAccountIDs = new Set(accountIDs);
    const everyOtherMemberVisibleTo = Object.fromEntries(policyMemberAccountIDs.filter((accountID) => !changingAccountIDs.has(accountID)).map((accountID) => [accountID, true]));
    const patches: Record<string, VisibleToPatches> = {};

    for (const item of Object.values(items ?? {})) {
        if (!item.enabled) {
            continue;
        }

        const previousVisibleTo = item.visibleTo;
        const shouldBeVisible = selectedItems.has(item.name);
        if (!previousVisibleTo) {
            if (!shouldBeVisible) {
                patches[item.name] = {optimisticVisibleTo: {...everyOtherMemberVisibleTo}, failureVisibleTo: null};
            }
            continue;
        }

        const changedAccountIDs = accountIDs.filter((accountID) => !!previousVisibleTo[accountID] !== shouldBeVisible);
        if (changedAccountIDs.length === 0) {
            continue;
        }
        patches[item.name] = {
            optimisticVisibleTo: Object.fromEntries(changedAccountIDs.map((accountID) => [accountID, shouldBeVisible ? true : null])),
            failureVisibleTo: Object.fromEntries(changedAccountIDs.map((accountID) => [accountID, shouldBeVisible ? null : true])),
        };
    }

    return patches;
}

/**
 * Returns the members who can use at least one of the items being disabled but no other enabled item, so disabling
 * them would leave these members with nothing to choose from. Without any restriction there's no visibility to
 * update, so nobody is returned even when every item is being disabled; whether that's allowed is up to the
 * required-field checks.
 */
function getMembersWithoutVisibleItems(items: Record<string, VisibilityItem> | undefined, namesToDisable: string[], memberAccountIDs: number[]): number[] {
    const itemsToDisable = new Set(namesToDisable);
    // Members who can use an item that stays enabled, and members who can use one being disabled. An item open to
    // everyone covers every member, so it's tracked as a flag rather than by adding every member to a set.
    const membersKeepingAnItem = new Set<string>();
    const membersLosingAnItem = new Set<string>();
    let isEveryoneLosingAnItem = false;
    let hasRestrictedItem = false;

    for (const item of Object.values(items ?? {})) {
        if (!item.enabled) {
            continue;
        }
        const isBeingDisabled = itemsToDisable.has(item.name);
        if (!item.visibleTo) {
            if (!isBeingDisabled) {
                return [];
            }
            isEveryoneLosingAnItem = true;
            continue;
        }
        hasRestrictedItem = true;
        const members = isBeingDisabled ? membersLosingAnItem : membersKeepingAnItem;
        for (const [accountID, isVisible] of Object.entries(item.visibleTo)) {
            if (isVisible) {
                members.add(accountID);
            }
        }
    }

    if (!hasRestrictedItem) {
        return [];
    }

    return memberAccountIDs.filter((accountID) => {
        const key = String(accountID);
        return !membersKeepingAnItem.has(key) && (isEveryoneLosingAnItem || membersLosingAnItem.has(key));
    });
}

/**
 * Returns true when both lists hold the same names, in any order, so saving one over the other changes nothing.
 */
function hasSameNames(names: string[], otherNames: string[]): boolean {
    const otherNameSet = new Set(otherNames);
    return names.length === otherNames.length && names.every((name) => otherNameSet.has(name));
}

export {isVisibleToMember, getMemberVisibleNames, getMemberVisibilityPatches, getMembersWithoutVisibleItems, hasSameNames};
export type {VisibleToPatches};
