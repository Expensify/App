import type {SearchQueryJSON} from '@components/Search/types';

import useActiveAccountingSubtabDefinition from '@libs/Navigation/FlatNav/useActiveAccountingSubtabDefinition';

import React from 'react';

import AccountingSubtabPageHeaderWide from './AccountingSubtabPageHeaderWide';
import SearchPageHeaderCommon from './SearchPageHeaderCommon';

type SearchPageHeaderWideProps = {
    queryJSON: SearchQueryJSON;
};

function SearchPageHeaderWide({queryJSON}: SearchPageHeaderWideProps) {
    const accountingSubtabDefinition = useActiveAccountingSubtabDefinition();

    if (accountingSubtabDefinition) {
        return <AccountingSubtabPageHeaderWide queryJSONType={queryJSON.type} />;
    }
    return <SearchPageHeaderCommon queryJSONType={queryJSON.type} />;
}

export default SearchPageHeaderWide;
