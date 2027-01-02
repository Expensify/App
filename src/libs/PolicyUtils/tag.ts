/**
 * Helpers for a policy's tags: tag-list lookup, parent-tag matching for dependent tags, tag names, and GL codes.
 * Extracted from PolicyUtils/index.ts to keep that file smaller.
 */
import {getMemberVisibleNames, isVisibleToMember} from '@libs/MemberVisibilityUtils';
import getTagArrayFromName from '@libs/TransactionUtils/getTagArrayFromName';

import CONST from '@src/CONST';
import type {Policy, PolicyTag, PolicyTagLists, PolicyTags} from '@src/types/onyx';
import type {TagVisibilityFieldKey} from '@src/types/onyx/PolicyEmployee';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {Str} from 'expensify-common';

function getSortedTagKeys(policyTagList: OnyxEntry<PolicyTagLists>): Array<keyof PolicyTagLists> {
    if (isEmptyObject(policyTagList)) {
        return [];
    }

    return Object.keys(policyTagList).sort((key1, key2) => policyTagList[key1].orderWeight - policyTagList[key2].orderWeight);
}

/**
 * Gets a tag name of policy tags based on a tag's orderWeight.
 */
function getTagListName(policyTagList: OnyxEntry<PolicyTagLists>, orderWeight: number): string {
    if (isEmptyObject(policyTagList)) {
        return '';
    }

    return Object.values(policyTagList).find((tag) => tag.orderWeight === orderWeight)?.name ?? '';
}

/**
 * Gets the Onyx key and value of the tag list with the given orderWeight.
 * Tag list names can repeat (e.g. "Sub-projects" stored under both "Sub-projects" and "Sub-projects_2"),
 * so a tag list must be read and written by its key, never by its name.
 */
function getTagListEntryByOrderWeight(policyTagList: OnyxEntry<PolicyTagLists>, orderWeight: number): [string, ValueOf<PolicyTagLists>] | undefined {
    return Object.entries(policyTagList ?? {}).find(([, tagList]) => tagList?.orderWeight === orderWeight);
}

/**
 * Gets all tag lists of a policy
 */
function getTagLists(policyTagList: OnyxEntry<PolicyTagLists>): Array<ValueOf<PolicyTagLists>> {
    if (isEmptyObject(policyTagList)) {
        return [];
    }

    return Object.values(policyTagList)
        .filter((policyTagListValue) => policyTagListValue !== null)
        .sort((tagA, tagB) => tagA.orderWeight - tagB.orderWeight);
}

/**
 * Checks if a policy has any tags
 */
function hasTags(policyTagList: OnyxEntry<PolicyTagLists>): boolean {
    const tagLists = getTagLists(policyTagList);
    return tagLists.some((tagList) => Object.keys(tagList.tags ?? {}).length > 0);
}

// An anchored filter with no regex operators. Letter and digit escapes (\d, \w, ...) are classes, not literals.
const LITERAL_PARENT_TAGS_FILTER = /^\^((?:\\[^A-Za-z0-9]|[^\\.*+?()[\]{}|^$])*)\$$/;
const ESCAPED_CHARACTER = /\\([\s\S])/g;

/**
 * Whether a parentTagsFilter matches a parent tag path.
 * Filters are almost always an anchored, escaped parent path, which is compared as a string -
 * compiling a RegExp per tag dominates scans over large tag lists.
 */
function matchesParentTagsFilter(filter: string | undefined, parentTagPath: string): boolean {
    if (!filter) {
        return true;
    }

    const literal = LITERAL_PARENT_TAGS_FILTER.exec(filter)?.[1];

    if (literal !== undefined) {
        return literal.replaceAll(ESCAPED_CHARACTER, '$1') === parentTagPath;
    }

    return new RegExp(filter).test(parentTagPath);
}

/**
 * Checks whether a policy tag is selectable under a given parent tag path.
 * Tags of a dependent list only apply below the parents their parentTagsFilter matches,
 * while tags without a filter apply everywhere.
 */
function matchesParentTagPath(policyTag: ValueOf<PolicyTags>, parentTagPath: string): boolean {
    return matchesParentTagsFilter(policyTag.rules?.parentTagsFilter ?? policyTag.parentTagsFilter, parentTagPath);
}

const levelTagsByName = new WeakMap<PolicyTags, Map<string, Array<ValueOf<PolicyTags>>>>();

/**
 * Groups the tags of one tag list level by name, once per tags object and in their stored order. A tag that isn't stored
 * under its own name is looked up for every expense row and every rule, so scanning the whole level on every lookup would
 * cost rows × tags. A tag change saves a new tags object, which gets its own entry.
 */
function getLevelTagsByName(levelTags: PolicyTags): Map<string, Array<ValueOf<PolicyTags>>> {
    const cachedTagsByName = levelTagsByName.get(levelTags);
    if (cachedTagsByName) {
        return cachedTagsByName;
    }
    const tagsByName = new Map<string, Array<ValueOf<PolicyTags>>>();
    for (const levelTag of Object.values(levelTags)) {
        if (!levelTag) {
            continue;
        }
        const sameNameTags = tagsByName.get(levelTag.name);
        if (sameNameTags) {
            sameNameTags.push(levelTag);
        } else {
            tagsByName.set(levelTag.name, [levelTag]);
        }
    }
    // Only an object can be a key. A level that is stored as anything else is grouped again on every lookup, and still doesn't throw
    if (typeof levelTags === 'object') {
        levelTagsByName.set(levelTags, tagsByName);
    }
    return tagsByName;
}

/**
 * Finds the policy tag at a single tag list level that matches a tag name.
 * Dependent tag lists can hold same-named child tags under different parents (stored under unique
 * record keys), so a tag only matches by name when its parent filter also matches the parent tag path.
 */
function findPolicyTagAtLevel(levelTags: PolicyTags | null | undefined, tagName: string, parentTagPath: string): ValueOf<PolicyTags> | undefined {
    if (!levelTags) {
        return undefined;
    }

    const directMatch = levelTags[tagName];
    if (directMatch?.name === tagName && matchesParentTagPath(directMatch, parentTagPath)) {
        return directMatch;
    }
    return getLevelTagsByName(levelTags)
        .get(tagName)
        ?.find((levelTag) => matchesParentTagPath(levelTag, parentTagPath));
}

/**
 * Finds a policy tag record and its Onyx storage key within a tag list.
 * Dependent tag lists can hold same-named child tags under different parents (stored under unique
 * record keys), so a tag only matches by name when its parent filter also matches.
 */
function findPolicyTagEntryByParentFilter(tags: PolicyTags | undefined, tagName: string, parentTagsFilter?: string): {tag: ValueOf<PolicyTags>; tagKey: string} | undefined {
    if (!tags) {
        return undefined;
    }

    if (parentTagsFilter) {
        const match = Object.entries(tags).find(([, tag]) => tag.name === tagName && (tag.rules?.parentTagsFilter ?? tag.parentTagsFilter) === parentTagsFilter);
        if (match) {
            return {tag: match[1], tagKey: match[0]};
        }
        return undefined;
    }

    if (tags[tagName]) {
        return {tag: tags[tagName], tagKey: tagName};
    }

    const renamedTag = Object.entries(tags).find(([, tag]) => tag.previousTagName === tagName);
    if (renamedTag) {
        return {tag: renamedTag[1], tagKey: renamedTag[0]};
    }

    return undefined;
}

function isTagInPolicy(tagValue: string, policyTags: OnyxEntry<PolicyTagLists>): boolean {
    if (!policyTags) {
        return false;
    }
    const tagComponents = getTagArrayFromName(tagValue);
    const sortedTagLists = getTagLists(policyTags);

    return tagComponents.every((component, index) => {
        if (!component) {
            return true;
        }
        const levelTags = sortedTagLists.at(index)?.tags;
        if (!levelTags) {
            return false;
        }
        const tag = findPolicyTagAtLevel(levelTags, component, tagComponents.slice(0, index).join(':'));
        return !!tag && tag.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
    });
}

/**
 * Gets a tag list of a policy by a tag index
 */
function getTagList(policyTagList: OnyxEntry<PolicyTagLists>, tagIndex: number): ValueOf<PolicyTagLists> {
    const tagLists = getTagLists(policyTagList);
    return (
        tagLists.at(tagIndex) ?? {
            name: '',
            required: false,
            tags: {},
            orderWeight: 0,
        }
    );
}

/**
 * Gets a tag list of a policy by a tag's orderWeight.
 */
function getTagListByOrderWeight(policyTagList: OnyxEntry<PolicyTagLists>, orderWeight: number): ValueOf<PolicyTagLists> {
    const tagListEmpty = {
        name: '',
        required: false,
        tags: {},
        orderWeight: 0,
    };

    return getTagListEntryByOrderWeight(policyTagList, orderWeight)?.[1] ?? tagListEmpty;
}

function getTagNamesFromTagsLists(policyTagLists: PolicyTagLists): string[] {
    const uniqueTagNames = new Set<string>();

    for (const policyTagList of Object.values(policyTagLists ?? {})) {
        for (const tag of Object.values(policyTagList.tags ?? {})) {
            uniqueTagNames.add(tag.name);
        }
    }
    return Array.from(uniqueTagNames);
}

/**
 * Cleans up escaping of colons used to create multi-level tags (e.g. "Parent: Child"),
 * and HTML-decodes the result so tags stored with encoded entities display correctly (e.g. `R&amp;D`, renders as `R&D`)
 */
function getCleanedTagName(tag: string) {
    return Str.htmlDecode(tag?.replaceAll('\\:', CONST.COLON) ?? '');
}

/**
 * Converts a colon-delimited tag string into a comma-separated string, filtering out empty tags.
 */
function getCommaSeparatedTagNameWithSanitizedColons(tag: string): string {
    return getTagArrayFromName(tag)
        .filter((tagItem) => tagItem !== '')
        .map(getCleanedTagName)
        .join(', ');
}

function getLengthOfTag(tag: string): number {
    if (!tag) {
        return 0;
    }
    return getTagArrayFromName(tag).length;
}

/**
 * Resolves a transaction's tag to the GL codes configured on the matching policy tags.
 * Multi-level tags resolve each level against the tag list with the same order weight,
 * and the non-empty GL codes are joined into a single comma-separated string.
 */
function getTagGLCode(policyTagLists: OnyxEntry<PolicyTagLists>, transactionTag: string | undefined): string {
    if (isEmptyObject(policyTagLists) || !transactionTag) {
        return '';
    }

    const tagLists = getTagLists(policyTagLists);
    const tagParts = getTagArrayFromName(transactionTag);
    return tagParts
        .map((tagName, index) => {
            const levelTags = tagLists.at(index)?.tags;
            if (!levelTags) {
                return '';
            }

            return getGLCodeFromPolicyTag(findPolicyTagAtLevel(levelTags, tagName, tagParts.slice(0, index).join(':')));
        })
        .filter(Boolean)
        .join(', ');
}

/**
 * Resolves the GL code for a single policy tag object, stripping wrapping quotes from the backend.
 */
function getGLCodeFromPolicyTag(tag: {['GL Code']?: string | number} | undefined): string {
    const glCode = tag?.['GL Code'];
    return glCode != null ? String(glCode).replaceAll('"', '') : '';
}

/**
 * Whether at least one selectable tag on the workspace, in any tag list, has a non-blank GL code. Disabled and
 * pending-deletion tags can't be picked in the tag picker, so their GL codes don't count.
 */
function hasAnyTagGLCode(policyTagLists: OnyxEntry<PolicyTagLists>): boolean {
    return getTagLists(policyTagLists).some((tagList) =>
        Object.values(tagList.tags ?? {}).some((tag) => !!tag?.enabled && tag.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE && !!getGLCodeFromPolicyTag(tag).trim()),
    );
}

/**
 * Escape colon from tag name. A colon preceded by an odd number of backslashes is already escaped and is left as-is,
 * otherwise `\:` would become `\\:`, which is read as an escaped backslash followed by a tag level separator.
 * A colon preceded by an even number of backslashes (e.g. `\\:`) is a bare separator, so it is escaped, matching `getTagArrayFromName`.
 */
function escapeTagName(tag: string) {
    return tag?.replaceAll(/(?<!\\)((?:\\\\)*):/g, '$1\\:');
}

/**
 * Checks if a tag list name is the default 'Tag' name
 */
function isDefaultTagName(tagName: string | undefined): boolean {
    if (!tagName) {
        return false;
    }
    return tagName.trim().toLowerCase() === CONST.POLICY.DEFAULT_TAG_NAME.trim().toLowerCase();
}

/**
 * Gets a count of enabled tags of a policy
 */
function getCountOfEnabledTagsOfList(policyTags: PolicyTags | undefined): number {
    if (!policyTags) {
        return 0;
    }
    return Object.values(policyTags).filter((policyTag) => policyTag.enabled).length;
}

/**
 * Returns true when the tag is visible to everyone or to this member.
 */
function isTagVisibleToMember(tag: PolicyTag | undefined, accountID: number): boolean {
    return isVisibleToMember(tag, accountID);
}

/**
 * Returns the names of the list's enabled tags the member can use: those visible to everyone, or to the member explicitly.
 */
function getMemberVisibleTagNames(policyTagList: ValueOf<PolicyTagLists> | undefined, accountID: number): string[] {
    return getMemberVisibleNames(policyTagList?.tags, accountID);
}

/**
 * Returns the tag lists whose visibility can be set per member, in orderWeight order. Visibility isn't supported for
 * dependent tags, so there are none then, and a list with no enabled tag has nothing to restrict.
 */
function getTagVisibilityLists(policy: OnyxEntry<Policy>, policyTagLists: OnyxEntry<PolicyTagLists>): Array<ValueOf<PolicyTagLists>> {
    if (hasDependentTags(policy, policyTagLists)) {
        return [];
    }
    return getTagLists(policyTagLists).filter((tagList) => getCountOfEnabledTagsOfList(tagList.tags) > 0);
}

/**
 * The member field that holds the pending state and errors of their visibility for one tag list, so each list's row
 * shows its own state. It's keyed by the list's orderWeight, which a rename keeps, so a change still queued when the
 * list is renamed keeps showing on its row.
 */
function getTagVisibilityFieldKey(tagListOrderWeight: number): TagVisibilityFieldKey {
    return `tagVisibility_${tagListOrderWeight}`;
}
/**
 * Gets count of required tag lists of a policy
 */
function getCountOfRequiredTagLists(policyTagLists: OnyxEntry<PolicyTagLists>): number {
    if (!policyTagLists) {
        return 0;
    }
    return Object.values(policyTagLists).filter((tagList) => tagList.required).length;
}

/**
 * Whether the policy has multi-level tags
 */
function isMultiLevelTags(policyTagList: OnyxEntry<PolicyTagLists>): boolean {
    return Object.keys(policyTagList ?? {}).length > 1;
}

function hasDependentTags(policy: OnyxEntry<Policy>, policyTagList: OnyxEntry<PolicyTagLists>) {
    if (!policy?.hasMultipleTagLists) {
        return false;
    }

    // Walks the records instead of `Object.values(...).some(...)`: a tag list can hold thousands of tags, and copying
    // them into an array to ask whether any of them has a filter costs that copy on every caller render.
    // An empty tag list arrives without the `tags` key, despite the type.
    for (const tagListName in policyTagList) {
        if (!Object.hasOwn(policyTagList, tagListName)) {
            continue;
        }

        const tags = policyTagList[tagListName]?.tags;

        for (const tagName in tags) {
            if (!Object.hasOwn(tags, tagName)) {
                continue;
            }

            const tag = tags[tagName];

            if (tag?.rules?.parentTagsFilter || tag?.parentTagsFilter) {
                return true;
            }
        }
    }

    return false;
}

function hasIndependentTags(policy: OnyxEntry<Policy>, policyTagList: OnyxEntry<PolicyTagLists>) {
    if (!policy?.hasMultipleTagLists || hasDependentTags(policy, policyTagList)) {
        return false;
    }
    return Object.values(policyTagList ?? {}).some((tagList) => Object.values(tagList.tags ?? {}).length > 0);
}

/**
 * Whether Required lives on each tag list rather than on the policy-wide requiresTag flag.
 *
 * Deliberately not hasIndependentTags: this gates on the tag list count instead of the hasMultipleTagLists flag, and it
 * must stay true for a multi-level workspace whose lists are still empty, otherwise the per-level rows would disappear.
 */
function hasPerTagListRequired(policy: OnyxEntry<Policy>, policyTagList: OnyxEntry<PolicyTagLists>) {
    return isMultiLevelTags(policyTagList) && !hasDependentTags(policy, policyTagList);
}

/** Admins name their tag lists, so prefer that name and fall back to the caller's generic label. */
function getTagListLabel(tagListName: string | undefined, fallbackLabel: string) {
    return (tagListName ? getCleanedTagName(tagListName) : '') || fallbackLabel;
}

export {
    getSortedTagKeys,
    getTagListName,
    getTagListEntryByOrderWeight,
    getTagLists,
    hasTags,
    matchesParentTagsFilter,
    matchesParentTagPath,
    findPolicyTagAtLevel,
    findPolicyTagEntryByParentFilter,
    isTagInPolicy,
    getTagList,
    getTagListByOrderWeight,
    getTagNamesFromTagsLists,
    getCleanedTagName,
    getCommaSeparatedTagNameWithSanitizedColons,
    getLengthOfTag,
    getTagGLCode,
    getGLCodeFromPolicyTag,
    hasAnyTagGLCode,
    escapeTagName,
    isDefaultTagName,
    getCountOfEnabledTagsOfList,
    isTagVisibleToMember,
    getMemberVisibleTagNames,
    getTagVisibilityLists,
    getTagVisibilityFieldKey,
    getCountOfRequiredTagLists,
    isMultiLevelTags,
    hasDependentTags,
    hasIndependentTags,
    hasPerTagListRequired,
    getTagListLabel,
};
