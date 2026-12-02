import type {SearchQueryJSON} from '@components/Search/types';

import useActiveAccountingSubtabDefinition from '@libs/Navigation/FlatNav/useActiveAccountingSubtabDefinition';

import React from 'react';

import AccountingSubtabTabSelector from './AccountingSubtabTabSelector';
import SearchPageHeaderCommon from './SearchPageHeaderCommon';

type SearchPageHeaderWideProps = {
    queryJSON: SearchQueryJSON;
};

function SearchPageHeaderWide({queryJSON}: SearchPageHeaderWideProps) {
    const accountingSubtabDefinition = useActiveAccountingSubtabDefinition();

    return (
        <>
            <SearchPageHeaderCommon
                queryJSONType={queryJSON.type}
                accountingSubtabDefinition={accountingSubtabDefinition}
            />
            {!!accountingSubtabDefinition && <AccountingSubtabTabSelector subtabDefinition={accountingSubtabDefinition} />}
        </>
    );
}

export default SearchPageHeaderWide;
