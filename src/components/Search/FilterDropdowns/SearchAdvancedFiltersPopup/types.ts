import type {SearchQueryJSON} from '@components/Search/types';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import type {Ref} from 'react';

type SearchAdvancedFiltersPopupProps = {
    queryJSON: SearchQueryJSON;

    /** Closes the filters popover overlay */
    closeOverlay: () => void;

    /** Ref to the filter search input, so the popover can focus it once it has opened */
    filterSearchInputRef?: Ref<BaseTextInputRef>;
};

export default SearchAdvancedFiltersPopupProps;
