import CollapsibleHeaderOnKeyboardGroupMember from '@components/CollapsibleHeaderOnKeyboard/GroupMember';
import TopBar from '@components/Navigation/TopBar';
import type {SearchQueryJSON} from '@components/Search/types';

import useLocalize from '@hooks/useLocalize';

import useActiveAccountingSubtabDefinition from '@libs/Navigation/FlatNav/useActiveAccountingSubtabDefinition';

import SearchSelectedNarrow from '@pages/Search/SearchSelectedNarrow';

import React from 'react';

import AccountingSubtabSwitcher from './AccountingSubtabSwitcher';

type SearchPageHeaderNarrowProps = {
    queryJSON: SearchQueryJSON;
    shouldShowLoadingBar: boolean;
    isMobileSelectionModeEnabled: boolean;
};

function SearchPageHeaderNarrow({queryJSON, shouldShowLoadingBar = false, isMobileSelectionModeEnabled}: SearchPageHeaderNarrowProps) {
    const {translate} = useLocalize();
    const accountingSubtabDefinition = useActiveAccountingSubtabDefinition();

    if (isMobileSelectionModeEnabled) {
        return <SearchSelectedNarrow queryJSON={queryJSON} />;
    }

    // The narrow header is the top-level page title, so it stays a static "Spend". The tab selector rendered directly
    // below it already names the current view, and repeating that name here would show the same label twice. A subtab
    // page is named after its subtab instead, since its tabs only list that subtab's searches.
    return (
        <CollapsibleHeaderOnKeyboardGroupMember>
            <TopBar.Root shouldShowLoadingBar={shouldShowLoadingBar}>
                <TopBar.Breadcrumb>
                    {accountingSubtabDefinition ? <AccountingSubtabSwitcher fallbackTitle={translate('common.spend')} /> : <TopBar.Title>{translate('common.spend')}</TopBar.Title>}
                </TopBar.Breadcrumb>
                <TopBar.Actions shouldDisplayHelpButton />
            </TopBar.Root>
        </CollapsibleHeaderOnKeyboardGroupMember>
    );
}

export default SearchPageHeaderNarrow;
