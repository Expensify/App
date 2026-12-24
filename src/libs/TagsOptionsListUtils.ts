import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import type {Policy, PolicyTag, PolicyTagLists, PolicyTags, Transaction} from '@src/types/onyx';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';

import type {OnyxEntry} from 'react-native-onyx';

import type {Option} from './OptionsListUtils';

import {insertTagIntoTransactionTagsString} from './IOUUtils';
import {hasEnabledOptions, isOptionEnabled} from './OptionsListUtils';
import {
    getCleanedTagName,
    getGLCodeFromPolicyTag,
    getTagList,
    getTagLists,
    hasDependentTags as hasDependentTagsPolicyUtils,
    isMultiLevelTags as isMultiLevelTagsPolicyUtils,
    matchesParentTagPath,
} from './PolicyUtils';
import tokenizedSearch from './tokenizedSearch';
import {getTagArrayFromName, getTagForDisplay} from './TransactionUtils';

type SelectedTagOption = {
    name: string;
    enabled: boolean;
    isSelected?: boolean;
    accountID: number | undefined;
    pendingAction?: PendingAction;
};

type TagOptionInput = Pick<PolicyTag, 'name' | 'enabled' | 'pendingAction'> & {
    glCode?: string;
};

type TagOption = Option & {
    keyForList: string;
};

type TagVisibility = {
    isTagRequired: boolean;

    /** Flag indicating if the tag should be shown */
    shouldShow: boolean;
};

type UpdatedTransactionTagParams = {
    transactionTag: string;
    selectedTagName: string;
    currentTag: string;
    tagListIndex: number;
    policyTags: OnyxEntry<PolicyTagLists>;
    hasDependentTags: boolean;
    hasMultipleTagLists: boolean;

    /** The policy's number of tag lists. Only pass it once every tag list has loaded, since values beyond it are dropped. */
    tagListCount?: number;
};

/**
 * Transforms the provided tags into option objects.
 *
 * @param tags - an initial tag array
 */
function getTagsOptions(tags: TagOptionInput[], selectedOptions?: SelectedTagOption[], shouldShowGLCode = false): TagOption[] {
    return tags.map((tag) => {
        // This is to remove unnecessary escaping backslash in tag name sent from backend.
        const cleanedName = getCleanedTagName(tag.name);
        const glCode = tag.glCode ?? '';
        return {
            text: cleanedName,
            ...(shouldShowGLCode && glCode ? {alternateText: glCode} : {}),
            keyForList: tag.name,
            searchText: tag.name,
            tooltipText: cleanedName,
            isDisabled: !tag.enabled || tag.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            isSelected: selectedOptions?.some((selectedTag) => selectedTag.name === tag.name),
            pendingAction: tag.pendingAction,
        };
    });
}

type SortedTagList = {
    localeCompare: LocaleContextProps['localeCompare'];
    shouldShowGLCode: boolean;
    tagByName: Map<string, PolicyTag>;
    enabledTags: TagOptionInput[];
    enabledTagsNames: Set<string>;
};

// The tag picker rebuilds its sections on every render, including every keystroke in its search. Sorting a list of
// tens of thousands of tags each time made typing slow, so the sorted list is kept per tags object. This is safe
// because Onyx never edits a stored tags object in place: any change to the tags gives a new object, which is sorted again.
const sortedTagListCache = new WeakMap<PolicyTags | Array<SelectedTagOption | PolicyTag>, SortedTagList>();

/**
 * Adds the GL code to a tag when GL codes are shown, looking it up by name for tags that do not carry it
 */
function getTagWithGLCode(tag: SelectedTagOption | PolicyTag, tagByName: Map<string, PolicyTag>, shouldShowGLCode: boolean): TagOptionInput {
    if (!shouldShowGLCode) {
        return tag;
    }
    const fullTag = 'GL Code' in tag ? tag : tagByName.get(tag.name);
    return {...tag, glCode: getGLCodeFromPolicyTag(fullTag)};
}

/**
 * Sorts the tags by name and lists the enabled ones, reusing the last result for the same tags, comparator and GL code setting
 */
function getSortedTagList(tags: PolicyTags | Array<SelectedTagOption | PolicyTag>, localeCompare: LocaleContextProps['localeCompare'], shouldShowGLCode: boolean): SortedTagList {
    const cachedList = sortedTagListCache.get(tags);
    if (cachedList?.localeCompare === localeCompare && cachedList.shouldShowGLCode === shouldShowGLCode) {
        return cachedList;
    }

    const sortedTags = sortTags(tags, localeCompare);
    const tagByName = new Map(sortedTags.map((tag) => [tag.name, tag]));
    const enabledTags = sortedTags.filter((tag) => tag.enabled).map((tag) => getTagWithGLCode(tag, tagByName, shouldShowGLCode));
    const sortedTagList = {localeCompare, shouldShowGLCode, tagByName, enabledTags, enabledTagsNames: new Set(enabledTags.map((tag) => tag.name))};
    sortedTagListCache.set(tags, sortedTagList);
    return sortedTagList;
}

/**
 * Build the section list for tags
 */
function getTagListSections({
    tags,
    localeCompare,
    recentlyUsedTags = [],
    selectedOptions = [],
    searchValue = '',
    maxRecentReportsToShow = CONST.IOU.MAX_RECENT_REPORTS_TO_SHOW,
    translate,
    shouldShowGLCode = false,
    searchInputThreshold = CONST.STANDARD_LIST_ITEM_LIMIT,
}: {
    tags: PolicyTags | Array<SelectedTagOption | PolicyTag>;
    localeCompare: LocaleContextProps['localeCompare'];
    recentlyUsedTags?: string[];
    selectedOptions?: SelectedTagOption[];
    searchValue?: string;
    maxRecentReportsToShow?: number;
    translate: LocalizedTranslate;
    shouldShowGLCode?: boolean;
    searchInputThreshold?: number;
}) {
    const tagSections = [];
    const {tagByName, enabledTags, enabledTagsNames} = getSortedTagList(tags, localeCompare, shouldShowGLCode);
    const withGLCode = (tag: SelectedTagOption | PolicyTag): TagOptionInput => getTagWithGLCode(tag, tagByName, shouldShowGLCode);

    const selectedOptionNames = new Set(selectedOptions.map((selectedOption) => selectedOption.name));
    const enabledTagsWithoutSelectedOptions = enabledTags.filter((tag) => !selectedOptionNames.has(tag.name));
    const selectedTagsWithDisabledState: TagOptionInput[] = [];
    const numberOfTags = enabledTags.length;

    for (const tag of selectedOptions) {
        if (enabledTagsNames.has(tag.name)) {
            selectedTagsWithDisabledState.push(withGLCode({...tag, enabled: true}));
            continue;
        }
        selectedTagsWithDisabledState.push(withGLCode({...tag, enabled: false}));
    }

    // If all tags are disabled but there's a previously selected tag, show only the selected tag
    if (numberOfTags === 0 && selectedOptions.length > 0) {
        tagSections.push({
            // "Selected" section
            title: '',
            sectionIndex: 0,
            data: getTagsOptions(selectedTagsWithDisabledState, selectedOptions, shouldShowGLCode),
        });

        return tagSections;
    }

    if (searchValue) {
        const tagsForSearch = [
            ...tokenizedSearch(selectedTagsWithDisabledState, searchValue, (tag) => (shouldShowGLCode ? [getCleanedTagName(tag.name), tag.glCode ?? ''] : [getCleanedTagName(tag.name)])),
            ...tokenizedSearch(enabledTagsWithoutSelectedOptions, searchValue, (tag) => (shouldShowGLCode ? [getCleanedTagName(tag.name), tag.glCode ?? ''] : [getCleanedTagName(tag.name)])),
        ];

        tagSections.push({
            // "Search" section
            title: '',
            sectionIndex: 1,
            data: getTagsOptions(tagsForSearch, selectedOptions, shouldShowGLCode),
        });

        return tagSections;
    }

    if (numberOfTags < searchInputThreshold) {
        tagSections.push({
            // "All" section when items amount less than the threshold
            title: '',
            sectionIndex: 2,
            data: getTagsOptions([...selectedTagsWithDisabledState, ...enabledTagsWithoutSelectedOptions], selectedOptions, shouldShowGLCode),
        });

        return tagSections;
    }

    const filteredRecentlyUsedTags = recentlyUsedTags
        .filter((recentlyUsedTag) => {
            const tagObject = tagByName.get(recentlyUsedTag);
            return !!tagObject?.enabled && !selectedOptionNames.has(recentlyUsedTag) && tagObject?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
        })
        .map((tagName) => {
            const tagObject = tagByName.get(tagName);
            return withGLCode(tagObject ?? {name: tagName, enabled: true});
        });

    if (selectedOptions.length) {
        tagSections.push({
            // "Selected" section
            title: '',
            sectionIndex: 3,
            data: getTagsOptions(selectedTagsWithDisabledState, selectedOptions, shouldShowGLCode),
        });
    }

    if (filteredRecentlyUsedTags.length > 0) {
        const cutRecentlyUsedTags = filteredRecentlyUsedTags.slice(0, maxRecentReportsToShow);

        tagSections.push({
            // "Recent" section
            title: translate('common.recent'),
            sectionIndex: 4,
            data: getTagsOptions(cutRecentlyUsedTags, selectedOptions, shouldShowGLCode),
        });
    }

    tagSections.push({
        // "All" section when items amount more than the threshold
        title: translate('common.all'),
        sectionIndex: 5,
        data: getTagsOptions(enabledTagsWithoutSelectedOptions, selectedOptions, shouldShowGLCode),
    });

    return tagSections;
}

/**
 * Verifies that there is at least one enabled tag
 */
function hasEnabledTags(policyTagList: Array<PolicyTagLists[keyof PolicyTagLists]>) {
    for (const tagList of policyTagList) {
        const tags = tagList?.tags;

        if (!tags) {
            continue;
        }

        for (const tagName in tags) {
            if (!Object.hasOwn(tags, tagName)) {
                continue;
            }

            const tag = tags[tagName];

            if (isOptionEnabled(tag)) {
                return true;
            }
        }
    }

    return false;
}

/**
 * Sorts tags alphabetically by name.
 */
function sortTags(tags: Record<string, PolicyTag | SelectedTagOption> | Array<PolicyTag | SelectedTagOption>, localeCompare: LocaleContextProps['localeCompare']) {
    return Object.values(tags ?? {}).sort((a, b) => localeCompare(a.name, b.name)) as PolicyTag[];
}

/**
 * Calculate tag visibility for each tag list
 */
function getTagVisibility({
    shouldShowTags,
    policy,
    policyTags,
    transaction,
}: {
    shouldShowTags: boolean;
    policy: Policy | undefined;
    policyTags: OnyxEntry<PolicyTagLists>;
    transaction: Pick<Transaction, 'tag'> | undefined;
}): TagVisibility[] {
    const hasDependentTags = hasDependentTagsPolicyUtils(policy, policyTags);
    const isMultilevelTags = isMultiLevelTagsPolicyUtils(policyTags);
    const policyTagLists = getTagLists(policyTags);

    return policyTagLists.map(({tags, required}, index) => {
        const isTagRequired = isMultilevelTags && !hasDependentTags ? (required ?? true) : required || !!policy?.requiresTag;
        let shouldShow = false;

        if (shouldShowTags) {
            if (hasDependentTags) {
                if (index === 0) {
                    shouldShow = true;
                } else {
                    const prevTagValue = getTagForDisplay(transaction, index - 1);
                    shouldShow = !!prevTagValue;
                }
            } else {
                shouldShow = !isMultilevelTags || hasEnabledOptions(tags);
            }
        }

        return {
            isTagRequired,
            shouldShow,
        };
    });
}

/**
 * Whether a tag list has an enabled tag under a parent tag path.
 *
 * Resolves on the first match, and skips disabled tags before touching their filter.
 */
function hasEnabledTagUnderParentTag(tags: PolicyTags | undefined, parentTag: string): boolean {
    for (const tagName in tags) {
        if (!Object.hasOwn(tags, tagName)) {
            continue;
        }

        const tag = tags[tagName];

        if (!isOptionEnabled(tag)) {
            continue;
        }

        if (matchesParentTagPath(tag, parentTag)) {
            return true;
        }
    }

    return false;
}

/**
 * Determines which tag lists are visible for a transaction tag, when the policy uses dependent tag lists.
 *
 * Answers every tag list in one call so the transaction tag is split once, and resolves a tag list on its first
 * selectable tag below the parent - a parent filter is a regular expression, so evaluating fewer tags is the point.
 *
 * @returns one entry per tag list, in the order given
 */
function getDependentTagVisibility(policyTagList: Array<PolicyTagLists[keyof PolicyTagLists]>, transactionTag: string | undefined): boolean[] {
    const tagParts = getTagArrayFromName(transactionTag ?? '');

    return policyTagList.map((tagList, index) => {
        // The first tag list has no parent to wait for
        if (index === 0) {
            return true;
        }

        // A deeper tag list waits for its parent level to have a value
        if (!tagParts.at(index - 1)) {
            return false;
        }

        return hasEnabledTagUnderParentTag(tagList?.tags, tagParts.slice(0, index).join(':'));
    });
}

/**
 * Checks if any tag from policy tag lists exists in the transaction tag string.
 *
 * @param policyTagLists - The policy tag lists object containing tag list records
 * @param transactionTag - The transaction tag string, potentially multi-level
 * @returns true if at least one tag from policyTagLists is found in the transaction tag string
 */
function hasMatchingTag(policyTagLists: OnyxEntry<PolicyTagLists>, transactionTag: string): boolean {
    if (!policyTagLists || !transactionTag) {
        return false;
    }

    const transactionTagArray = getTagArrayFromName(transactionTag);

    return transactionTagArray.some((tag) => {
        const tagName = tag.trim();
        return Object.values(policyTagLists).some((tagList) => {
            if (!tagList?.tags) {
                return false;
            }
            return Object.values(tagList.tags).some((policyTag) => policyTag.name === tagName && policyTag.enabled);
        });
    });
}

function getUpdatedTransactionTag({
    transactionTag,
    selectedTagName,
    currentTag,
    tagListIndex,
    policyTags,
    hasDependentTags,
    hasMultipleTagLists,
    tagListCount,
}: UpdatedTransactionTagParams): string {
    const isSelectedTag = selectedTagName === currentTag;

    if (hasDependentTags) {
        const tagParts = transactionTag ? getTagArrayFromName(transactionTag) : [];

        if (isSelectedTag) {
            // Deselect: clear this and all child tags.
            tagParts.splice(tagListIndex);
        } else {
            // Select new tag: replace this index and clear child tags.
            tagParts.splice(tagListIndex, tagParts.length - tagListIndex, selectedTagName);

            const policyTagLists = getTagLists(policyTags);
            // Auto-selects the next level when the selected parent leaves exactly one enabled option.
            for (let i = tagListIndex + 1; i < policyTagLists.length; i++) {
                const availableNextLevelTags = getTagList(policyTags, i);
                const enabledTags = getEnabledTags(availableNextLevelTags.tags, tagParts.join(':'), i);

                if (enabledTags.length === 1) {
                    const firstTag = enabledTags.at(0);
                    if (firstTag) {
                        tagParts.push(firstTag.name);
                    }
                } else {
                    break;
                }
            }
        }

        return tagParts.join(':');
    }

    // Independent tags (fallback): use comma-separated list.
    return insertTagIntoTransactionTagsString(transactionTag, isSelectedTag ? '' : selectedTagName, tagListIndex, hasMultipleTagLists, tagListCount);
}

/**
 * Writes the tags picked for several tag lists into an expense's tag, in list order, so a picked parent clears its
 * dependent levels before a level below it is written. `tagChanges` maps each edited list's index to its picked tag.
 */
function applyTagChanges(
    transactionTag: string,
    tagChanges: Record<string, string>,
    params: Omit<UpdatedTransactionTagParams, 'transactionTag' | 'selectedTagName' | 'currentTag' | 'tagListIndex'>,
): string {
    let updatedTag = transactionTag;
    for (const tagListIndex of Object.keys(tagChanges)
        .map(Number)
        .sort((first, second) => first - second)) {
        updatedTag = getUpdatedTransactionTag({
            ...params,
            transactionTag: updatedTag,
            selectedTagName: tagChanges[tagListIndex] ?? '',
            currentTag: '',
            tagListIndex,
        });
    }
    return updatedTag;
}

/**
 * Gets enabled tags filtered by parent tag at a specific index level.
 *
 * Filters the policy tags to return only enabled tags whose parent tag filter
 * matches the provided parent tag value at the given index level.
 *
 * @param tags - The policy tags object containing all available tags
 * @param tag - The tag string (potentially multi-level, e.g., "California:North")
 * @param index - The index level to truncate the tag to for parent filtering
 * @returns Array of enabled policy tags that match the parent tag filter
 */
function getEnabledTags(tags: PolicyTags | null | undefined, tag: string, index: number) {
    if (!tags) {
        return [];
    }

    // Truncate tag to the current level (e.g., "California:North")
    const parentTag = getTagArrayFromName(tag).slice(0, index).join(':');

    return Object.values(tags).filter((policyTag) => {
        if (!policyTag.enabled) {
            return false;
        }
        return matchesParentTagPath(policyTag, parentTag);
    });
}

export {getTagListSections, hasEnabledTags, sortTags, getTagVisibility, hasMatchingTag, getUpdatedTransactionTag, applyTagChanges, getDependentTagVisibility, getEnabledTags};
export type {SelectedTagOption, TagOption};
