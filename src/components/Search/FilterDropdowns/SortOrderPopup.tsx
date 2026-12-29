import useSearchSort from '@components/Search/hooks/useSearchSort';
import {useSearchQueryContext} from '@components/Search/SearchContext';
import type {SearchQueryJSON, SearchSortBy, SortOrder} from '@components/Search/types';

import useLocalize from '@hooks/useLocalize';

import {getDisplayDefaultSort} from '@libs/SearchDisplayUtils';
import {getDisplayDefaultQueryJSON} from '@libs/SearchQueryUtils';
import {getSortOrderOptions} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';

import React from 'react';

import SingleSelectPopup from './SingleSelectPopup';

type SortOrderPopupProps = {
    isActive?: boolean;
    queryJSON: SearchQueryJSON;
    selectedSortBy: SearchSortBy;
    onSort: () => void;
    onBackButtonPress: () => void;
    closeOverlay: () => void;
    shouldShowResetButton: boolean;
};

function SortOrderPopup({queryJSON, selectedSortBy, shouldShowResetButton, onSort, onBackButtonPress, closeOverlay, isActive}: SortOrderPopupProps) {
    const {translate} = useLocalize();
    const {sort} = useSearchSort(queryJSON, onSort);
    const {currentDefaultSearchQueryJSON} = useSearchQueryContext();

    const onSortChange = (sortOrder: SortOrder, isCurrent?: () => boolean) => {
        return sort({sortBy: selectedSortBy, sortOrder}, isCurrent);
    };

    const sortOrderOptions = getSortOrderOptions(translate);
    const defaultQueryJSON = getDisplayDefaultQueryJSON(queryJSON, currentDefaultSearchQueryJSON);
    const defaultSortOrder = defaultQueryJSON ? getDisplayDefaultSort(queryJSON, defaultQueryJSON).sortOrder : undefined;
    const sortOrder = {text: translate(`search.filters.sortOrder.${queryJSON.sortOrder}`), value: queryJSON.sortOrder};

    return (
        <SingleSelectPopup
            isActive={isActive}
            items={sortOrderOptions}
            value={sortOrder}
            label={translate('search.display.sortOrder')}
            onBackButtonPress={onBackButtonPress}
            closeOverlay={closeOverlay}
            defaultValue={defaultSortOrder}
            shouldShowResetButton={shouldShowResetButton}
            onChange={(item, isCurrent) => {
                if (!item) {
                    return;
                }
                return onSortChange(item.value, isCurrent);
            }}
            applySentryLabel={CONST.SENTRY_LABEL.SEARCH.DISPLAY_POPUP_APPLY.SORT_ORDER}
            resetSentryLabel={CONST.SENTRY_LABEL.SEARCH.DISPLAY_POPUP_RESET.SORT_ORDER}
        />
    );
}

export default SortOrderPopup;
