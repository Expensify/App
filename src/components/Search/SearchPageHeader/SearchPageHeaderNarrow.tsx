import CollapsibleHeaderOnKeyboardGroupMember from '@components/CollapsibleHeaderOnKeyboard/GroupMember';
import TopBar from '@components/Navigation/TopBar';
import {useSearchQueryContext} from '@components/Search/SearchContext';
import type {SearchQueryJSON} from '@components/Search/types';

import useLocalize from '@hooks/useLocalize';
import usePermissions from '@hooks/usePermissions';

import {getFlatNavSectionDefinitionForSearchKey} from '@libs/Navigation/FlatNav/FlatNavUtils';
import useActiveAccountingSubtabDefinition from '@libs/Navigation/FlatNav/useActiveAccountingSubtabDefinition';

import SearchSelectedNarrow from '@pages/Search/SearchSelectedNarrow';

import CONST from '@src/CONST';

import React from 'react';

import AccountingSubtabSwitcher from './AccountingSubtabSwitcher';

type SearchPageHeaderNarrowProps = {
    queryJSON: SearchQueryJSON;
    shouldShowLoadingBar: boolean;
    isMobileSelectionModeEnabled: boolean;
};

function SearchPageHeaderNarrow({queryJSON, shouldShowLoadingBar = false, isMobileSelectionModeEnabled}: SearchPageHeaderNarrowProps) {
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    const {currentSearchKey} = useSearchQueryContext();
    const accountingSubtabDefinition = useActiveAccountingSubtabDefinition();

    if (isMobileSelectionModeEnabled) {
        return <SearchSelectedNarrow queryJSON={queryJSON} />;
    }

    // The tab selector under the header names the current search, so the header names what holds it: "Spend", or with
    // flat nav the section the search belongs to. The section is found from the search key alone, like the flat nav tab
    // bar finds the tab to select, so the header stays cheap enough for the static phase of the page. A subtab page is
    // named after its subtab instead, since its tabs only list that subtab's searches.
    const sectionDefinition = isBetaEnabled(CONST.BETAS.FLAT_NAV) ? getFlatNavSectionDefinitionForSearchKey(currentSearchKey) : undefined;
    const title = translate(sectionDefinition?.translationPath ?? 'common.spend');

    return (
        <CollapsibleHeaderOnKeyboardGroupMember>
            <TopBar.Root shouldShowLoadingBar={shouldShowLoadingBar}>
                <TopBar.Breadcrumb>{accountingSubtabDefinition ? <AccountingSubtabSwitcher fallbackTitle={title} /> : <TopBar.Title>{title}</TopBar.Title>}</TopBar.Breadcrumb>
                <TopBar.Actions shouldDisplayHelpButton />
            </TopBar.Root>
        </CollapsibleHeaderOnKeyboardGroupMember>
    );
}

export default SearchPageHeaderNarrow;
