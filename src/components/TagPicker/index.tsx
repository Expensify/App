import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import SelectionListWithSections from '@components/SelectionList/SelectionListWithSections';
import isTextInputRef from '@components/TextInput/BaseTextInput/isTextInputRef';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLoadPolicyTags from '@hooks/useLoadPolicyTags';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import canFocusInputOnScreenFocus from '@libs/canFocusInputOnScreenFocus';
import {getHeaderMessageForNonUserList} from '@libs/OptionsListUtils';
import {getCountOfEnabledTagsOfList, getTagList, matchesParentTagPath} from '@libs/PolicyUtils';
import type {OptionData} from '@libs/ReportUtils';
import type {SelectedTagOption} from '@libs/TagsOptionsListUtils';
import {getTagListSections} from '@libs/TagsOptionsListUtils';
import {getTagArrayFromName} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PolicyTag, PolicyTags} from '@src/types/onyx';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import React, {useState} from 'react';

type TagPickerProps = {
    /** The policyID we are getting tags for */
    policyID: string | undefined;

    /** The selected tag of the expense */
    selectedTag: string;

    /** The current transaction tag of the expense */
    transactionTag?: string;

    /** Whether the policy has dependent tags */
    hasDependentTags?: boolean;

    /** The name of tag list we are getting tags for */
    tagListName: string;

    onSubmit: (selectedTag: Partial<OptionData>) => void;
    shouldShowDisabledAndSelectedOption?: boolean;

    /** Whether the list should be sorted by tag name. default is false */
    shouldOrderListByTagName?: boolean;

    tagListIndex: number;

    /**
     * Extra tag names to always surface as selectable options, on top of the policy's own tags.
     * Used to keep "orphaned" tags from a deleted source workspace selectable in flows like
     * split-edit where the active workspace no longer carries the original tag value.
     */
    additionalTagsToInclude?: string[];

    /** Whether to add bottom safe area padding to the list (for edge-to-edge bottom-docked modals) */
    addBottomSafeAreaPadding?: boolean;
    /**
     * Optional override for whether to show GL codes. When omitted, TagPicker reads
     * `showTagGLCodes && glCodes` from the policy in Onyx.
     */
    shouldShowGLCode?: boolean;

    /** Whether the search input should auto-focus when the picker mounts. Only opted into by the inline-edit popover wrapper. */
    shouldAutoFocusSearchInput?: boolean;

    /** Number of available tags at which the search input appears. Defaults to `CONST.STANDARD_LIST_ITEM_LIMIT`. */
    searchInputThreshold?: number;
};

const getSelectedOptions = (selectedTag: string): SelectedTagOption[] => {
    if (!selectedTag) {
        return [];
    }
    return [
        {
            name: selectedTag,
            enabled: true,
            accountID: undefined,
        },
    ];
};

type TagPickerOptionsProps = Pick<
    TagPickerProps,
    | 'policyID'
    | 'selectedTag'
    | 'transactionTag'
    | 'hasDependentTags'
    | 'tagListIndex'
    | 'shouldShowDisabledAndSelectedOption'
    | 'additionalTagsToInclude'
    | 'shouldShowGLCode'
    | 'searchInputThreshold'
> & {
    /** Defaults to the current policy tag list's name when a caller doesn't supply one. */
    tagListName?: string;
};

function useTagPickerData({policyID, tagListIndex, tagListName}: Pick<TagPickerOptionsProps, 'policyID' | 'tagListIndex' | 'tagListName'>) {
    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`);
    const [shouldShowGLCodeFromPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        selector: (policy) => !!policy?.showTagGLCodes && !!policy?.glCodes,
    });
    const {translate, localeCompare} = useLocalize();
    const policyTagList = getTagList(policyTags, tagListIndex);
    const recentTagListName = tagListName ?? policyTagList.name;
    const [policyRecentlyUsedTagsList] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS}${policyID}`, {selector: (recentTags) => recentTags?.[recentTagListName]});
    return {policyTagList, policyRecentlyUsedTagsList, shouldShowGLCodeFromPolicy, translate, localeCompare};
}

function getTagPickerOptions(
    {policyTagList, policyRecentlyUsedTagsList, shouldShowGLCodeFromPolicy, translate, localeCompare}: ReturnType<typeof useTagPickerData>,
    {
        selectedTag,
        transactionTag,
        hasDependentTags,
        tagListIndex,
        shouldShowDisabledAndSelectedOption = false,
        additionalTagsToInclude,
        shouldShowGLCode: shouldShowGLCodeProp,
        searchInputThreshold = CONST.STANDARD_LIST_ITEM_LIMIT,
    }: Omit<TagPickerOptionsProps, 'policyID' | 'tagListName'>,
) {
    const shouldShowGLCode = shouldShowGLCodeProp ?? shouldShowGLCodeFromPolicy;
    const selectedOptions = getSelectedOptions(selectedTag);

    // Merge any orphaned tag names into the policy's tag map so they appear as selectable options.
    let policyTagsWithAdditions: PolicyTags;
    const baseTags = policyTagList.tags ?? {};
    if (!additionalTagsToInclude?.length) {
        policyTagsWithAdditions = baseTags;
    } else {
        const extras: PolicyTags = {};
        for (const name of additionalTagsToInclude) {
            if (!name || baseTags[name]) {
                continue;
            }
            extras[name] = {
                name,
                enabled: true,
            } as PolicyTag;
        }
        policyTagsWithAdditions = Object.keys(extras).length
            ? {
                  ...baseTags,
                  ...extras,
              }
            : baseTags;
    }

    const getEnabledTags = (): PolicyTags | Array<PolicyTag | SelectedTagOption> => {
        if (!shouldShowDisabledAndSelectedOption && !hasDependentTags) {
            return policyTagsWithAdditions;
        }

        if (!shouldShowDisabledAndSelectedOption && hasDependentTags) {
            // Truncate transactionTag to the current level (e.g., "California:North")
            const parentTag = getTagArrayFromName(transactionTag ?? '')
                .slice(0, tagListIndex)
                .join(':');

            return Object.values(policyTagsWithAdditions).filter((policyTag) => matchesParentTagPath(policyTag, parentTag));
        }

        const selectedNames = new Set(selectedOptions.map((s) => s.name));

        return [...selectedOptions, ...Object.values(policyTagsWithAdditions).filter((policyTag) => policyTag.enabled && !selectedNames.has(policyTag.name))];
    };

    const enabledTags = getEnabledTags();
    const enabledTagsList = Array.isArray(enabledTags) ? enabledTags : Object.values(enabledTags ?? {});
    const availableTagsCount = enabledTagsList.filter((tag) => tag.enabled).length;

    const getSections = (searchValue: string) =>
        getTagListSections({
            searchValue,
            selectedOptions,
            tags: enabledTags,
            recentlyUsedTags: policyRecentlyUsedTagsList,
            localeCompare,
            translate,
            shouldShowGLCode,
            searchInputThreshold,
        });
    // The popover reserves search space from the full policy list, even if dependencies narrow the tags shown.
    const policyTagCount = enabledTags === baseTags ? availableTagsCount : getCountOfEnabledTagsOfList(policyTagList.tags);
    return {
        hasSearchablePolicyTags: policyTagCount >= searchInputThreshold,
        shouldShowTextInput: availableTagsCount >= searchInputThreshold,
        getSections,
    };
}

function useTagPickerOptions({policyID, tagListName, tagListIndex, ...options}: TagPickerOptionsProps) {
    const data = useTagPickerData({policyID, tagListName, tagListIndex});
    return getTagPickerOptions(data, {...options, tagListIndex});
}

type TagPickerListProps = Pick<
    TagPickerProps,
    'policyID' | 'selectedTag' | 'shouldOrderListByTagName' | 'onSubmit' | 'additionalTagsToInclude' | 'addBottomSafeAreaPadding' | 'shouldAutoFocusSearchInput'
> & {
    options: ReturnType<typeof getTagPickerOptions>;
    sections: ReturnType<ReturnType<typeof getTagPickerOptions>['getSections']>;
    searchValue: string;
    setSearchValue: (value: string) => void;
};

function useTagPickerListProps({
    selectedTag,
    policyID,
    shouldOrderListByTagName = false,
    onSubmit,
    additionalTagsToInclude,
    addBottomSafeAreaPadding = false,
    shouldAutoFocusSearchInput = false,
    options,
    sections: tagSections,
    searchValue,
    setSearchValue,
}: TagPickerListProps) {
    const styles = useThemeStyles();
    const {inputCallbackRef} = useAutoFocusInput();
    const {translate, localeCompare} = useLocalize();
    const sections = tagSections.map((section) => ({
        ...section,
        data: (shouldOrderListByTagName ? section.data.toSorted((a, b) => localeCompare(a.text ?? '', b.text ?? '')) : section.data).map((tag) => ({...tag, titleStyles: styles.w100})),
    }));

    const selectedOptionKey = sections.at(0)?.data?.find((policyTag) => policyTag.searchText === selectedTag)?.keyForList;

    // Backfill the policy's tags when the list mounts so it doesn't get stuck showing only the selected tag.
    const {isLoadingPolicyTags} = useLoadPolicyTags(policyID);
    // While the on-demand fetch above is in flight, show the list skeleton instead of flashing the selected-only
    // fallback. Orphaned tags passed in by the caller are a complete local list, so they render immediately.
    const isLoadingNewOptions = isLoadingPolicyTags && !additionalTagsToInclude?.length;

    const textInputOptions = {
        value: searchValue,
        onChangeText: setSearchValue,
        headerMessage: getHeaderMessageForNonUserList(translate, (sections?.at(0)?.data?.length ?? 0) > 0, searchValue),
        label: translate('common.search'),
        // Auto-focus is opt-in (inline-edit popover only) and skipped on touch surfaces to avoid popping the keyboard.
        disableAutoFocus: !(shouldAutoFocusSearchInput && canFocusInputOnScreenFocus()),
        ref: (ref: BaseTextInputRef | null) => inputCallbackRef(isTextInputRef(ref) ? ref : null),
    };

    return {
        // The list only renders the skeleton when it has no items, so the sections have to be emptied too.
        // Otherwise the selected-only fallback row still shows while the fetch is in flight.
        sections: isLoadingNewOptions ? getEmptyArray<never>() : sections,
        ListItem: SingleSelectListItem,
        style: {sectionTitleStyles: styles.mt5},
        textInputOptions,
        shouldShowTextInput: options.shouldShowTextInput,
        shouldShowLoadingPlaceholder: isLoadingNewOptions,
        isLoadingNewOptions,
        initiallyFocusedItemKey: selectedOptionKey,
        onSelectRow: onSubmit,
        addBottomSafeAreaPadding,
        titleNumberOfLines: CONST.TRANSACTION_TAG_AND_CATEGORY_PICKER_MAX_TITLE_LINES,
    };
}

function TagPickerList(props: TagPickerListProps) {
    const listProps = useTagPickerListProps(props);
    return <SelectionListWithSections {...listProps} />;
}

function TagPicker({
    policyID,
    selectedTag,
    tagListName,
    tagListIndex,
    transactionTag,
    hasDependentTags,
    shouldShowGLCode,
    shouldShowDisabledAndSelectedOption,
    additionalTagsToInclude,
    searchInputThreshold,
    ...pickerProps
}: TagPickerProps) {
    const [searchValue, setSearchValue] = useState('');
    const options = useTagPickerOptions({
        policyID,
        selectedTag,
        tagListName,
        tagListIndex,
        transactionTag,
        hasDependentTags,
        shouldShowGLCode,
        shouldShowDisabledAndSelectedOption,
        additionalTagsToInclude,
        searchInputThreshold,
    });
    const sections = options.getSections(searchValue);
    const listProps = useTagPickerListProps({...pickerProps, policyID, selectedTag, additionalTagsToInclude, options, sections, searchValue, setSearchValue});
    return <SelectionListWithSections {...listProps} />;
}

export default TagPicker;
export {getTagPickerOptions, TagPickerList, useTagPickerData};
export type {TagPickerProps, TagPickerListProps};
