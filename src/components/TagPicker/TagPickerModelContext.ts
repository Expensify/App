/** Shares prepared tag data without making the data owner subscribe to the search query. */
import type {SelectedTagOption} from '@libs/TagsOptionsListUtils';

import type {PolicyTag} from '@src/types/onyx';

import {createContext, useContext} from 'react';

type TagPickerModel = {
    tags: Array<PolicyTag | SelectedTagOption>;
    selectedOptions: SelectedTagOption[];
    selectedTag: string;
    recentlyUsedTags: string[];
    searchInputThreshold: number;
    shouldOrderListByTagName: boolean;
    shouldShowGLCode: boolean;
    shouldShowSearchInput: boolean;
    hasSearchablePolicyTags: boolean;
    isLoading: boolean;
};

const TagPickerModelContext = createContext<TagPickerModel | null>(null);

function useTagPickerModel() {
    const model = useContext(TagPickerModelContext);
    if (!model) {
        throw new Error('Tag picker parts must be rendered inside TagPickerModelContext.Provider');
    }
    return model;
}

export default TagPickerModelContext;
export {useTagPickerModel};
export type {TagPickerModel};
