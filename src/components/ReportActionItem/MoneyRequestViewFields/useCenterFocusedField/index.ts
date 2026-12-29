import type {ComponentRef} from 'react';
import type {View} from 'react-native';

import {useRef} from 'react';

import type UseCenterFocusedField from './types';

/**
 * Only iOS centers the field while the keyboard opens, see index.ios.ts. Browsers already scroll a focused input into
 * view. Android can't scroll its list in step with the keyboard without the field jumping, so there
 * `useRevealFocusedInputInList` scrolls the list once the keyboard has opened. On both, `fieldRef` is attached
 * harmlessly and nothing is scrolled here.
 */
const useCenterFocusedField: UseCenterFocusedField = () => {
    const fieldRef = useRef<ComponentRef<typeof View>>(null);
    return {fieldRef, centerField: () => {}, prepareCentering: () => {}, stopCentering: () => {}};
};

export default useCenterFocusedField;
