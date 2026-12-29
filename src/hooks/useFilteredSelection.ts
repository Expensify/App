import filterSet from '@libs/filterSet';

import {useState} from 'react';

/**
 * Custom hook to manage a selection of keys from a given set of options.
 * It filters the selected keys based on a provided filter function whenever the options or the filter change.
 *
 * @param options - Option data
 * @param filter - Filter function
 * @returns The filtered selection and its setter.
 */
function useFilteredSelection<TKey extends string | number, TValue>(options: Record<TKey, TValue> | undefined, filter: (option: TValue | undefined) => boolean) {
    const [selectedKeys, setSelectedKeys] = useState<ReadonlySet<TKey>>(() => new Set());
    const selectedOptions = filterSet(selectedKeys, (key) => filter(options?.[key]));
    return [selectedOptions, setSelectedKeys] as const;
}

export default useFilteredSelection;
