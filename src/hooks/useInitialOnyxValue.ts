import type {OnyxKey, OnyxValue} from 'react-native-onyx';

import {useState} from 'react';

import useOnyx from './useOnyx';

/**
 * Returns the Onyx value captured when the component mounts, then never updates again.
 * Useful when you need a stable snapshot of Onyx data at mount time.
 */
export default function useInitialOnyxValue<TKey extends OnyxKey>(onyxKey: TKey): OnyxValue<TKey> | undefined {
    const [value] = useOnyx(onyxKey);
    const [initialValue] = useState(value);
    return initialValue;
}
