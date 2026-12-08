import type {ComponentRef} from 'react';
import type {View} from 'react-native';

import {useRef} from 'react';

import type UseCenterFocusedField from './types';

/** Browsers already scroll a focused input into view, so on web `fieldRef` is attached harmlessly and nothing is scrolled. */
const useCenterFocusedField: UseCenterFocusedField = () => {
    const fieldRef = useRef<ComponentRef<typeof View>>(null);
    return {fieldRef, centerField: () => {}};
};

export default useCenterFocusedField;
