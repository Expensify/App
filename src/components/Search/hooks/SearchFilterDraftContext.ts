/** Editor-owned changes invalidate completion effects without publishing an applied query. */
import {createContext} from 'react';

const SearchFilterDraftContext = createContext<() => void>(() => {});

export default SearchFilterDraftContext;
