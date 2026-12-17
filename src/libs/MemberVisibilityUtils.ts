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
 * Returns true when both lists hold the same names, in any order, so saving one over the other changes nothing.
 */
function hasSameNames(names: string[], otherNames: string[]): boolean {
    const otherNameSet = new Set(otherNames);
    return names.length === otherNames.length && names.every((name) => otherNameSet.has(name));
}

export {isVisibleToMember, getMemberVisibleNames, getMemberVisibilityPatches, hasSameNames};
export type {VisibilityItem, VisibleToPatches};
