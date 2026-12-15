/** Shared sorting and search for the single-member and bulk-member destination group pickers. */
import type {ListItem} from '@components/SelectionList/ListItem/types';

import useLocalize from '@hooks/useLocalize';
import useSearchResults from '@hooks/useSearchResults';

import tokenizedSearch from '@libs/tokenizedSearch';

import CONST from '@src/CONST';

import type {DomainSecurityGroupWithID} from '@selectors/Domain';

type SecurityGroupItem = ListItem & {
    value: string;
};

function useDomainGroupOptions(securityGroups: DomainSecurityGroupWithID[] | undefined, selectedGroupId: string | undefined) {
    const {translate, localeCompare} = useLocalize();
    const options: SecurityGroupItem[] = (securityGroups ?? [])
        .map(({id, details}) => ({
            text: details.name ?? '',
            keyForList: id,
            value: id,
            isSelected: id === selectedGroupId,
        }))
        .sort((a, b) => localeCompare(a.text, b.text) || localeCompare(a.value, b.value));

    const [searchTerm, setSearchTerm, filteredOptions] = useSearchResults(options, (option, searchInput) => tokenizedSearch([option], searchInput, () => [option.text ?? '']).length > 0);

    // Use the full list so narrowing the results never hides the search input.
    const shouldShowSearchInput = options.length >= CONST.STANDARD_LIST_ITEM_LIMIT;

    return {
        data: filteredOptions,
        textInputOptions: {
            label: shouldShowSearchInput ? translate('common.search') : undefined,
            value: searchTerm,
            onChangeText: setSearchTerm,
            headerMessage: options.length > 0 && filteredOptions.length === 0 ? translate('common.noResultsFound') : '',
        },
    };
}

export default useDomainGroupOptions;
export type {SecurityGroupItem};
