/** Hooks for elements nested in a Search list row that the list's arrow keys move to or measure. */
import useIsSearchRowFocused from '@components/Search/hooks/useIsSearchRowFocused';
import {useSearchListFocusTargetContext} from '@components/Search/SearchList/BaseSearchList/SearchListFocusTargetContext';
import type {ExtendedTargetedEvent} from '@components/SelectionList/ListItem/types';

import useSyncFocus from '@hooks/useSyncFocus';

import type {ComponentRef, RefObject} from 'react';
import type {NativeSyntheticEvent, View} from 'react-native';

import {useLayoutEffect, useRef} from 'react';

type SearchListFocusTargetParams = {
    /** The key of the list's focus stop for this element */
    keyForList: string;

    /** What Enter does while it has focus */
    activate?: () => void;
};

type SearchListFocusTargetState = {
    ref: RefObject<ComponentRef<typeof View> | null>;
    isFocused: boolean;
    onFocus: (event: NativeSyntheticEvent<ExtendedTargetedEvent>) => void;
};

/** Registers an element the list measures for the stop with this key, without making it focusable */
function useRegisterSearchListFocusTarget(keyForList: string | undefined, ref: RefObject<ComponentRef<typeof View> | null>, activate?: () => void) {
    const {registerFocusTarget} = useSearchListFocusTargetContext();

    useLayoutEffect(() => {
        if (!keyForList) {
            return;
        }
        return registerFocusTarget(keyForList, {ref, activate});
    }, [registerFocusTarget, keyForList, ref, activate]);
}

/**
 * Makes a nested element a focus stop. It reads its own focus by key like a row does, so a focus change doesn't
 * re-render every row.
 */
function useSearchListFocusTarget({keyForList, activate}: SearchListFocusTargetParams): SearchListFocusTargetState {
    const ref = useRef<ComponentRef<typeof View>>(null);
    const isFocused = useIsSearchRowFocused(keyForList);
    const {moveFocusToTarget} = useSearchListFocusTargetContext();

    useSyncFocus(ref, isFocused, true, true);
    useRegisterSearchListFocusTarget(keyForList, ref, activate);

    const moveListFocusToTarget = (event: NativeSyntheticEvent<ExtendedTargetedEvent>) => {
        // The row holding this element is focusable too, and would take the focus back if the event reached it. A list
        // without a stop for this element, such as the report list, leaves the focus to the row.
        if (!moveFocusToTarget(keyForList, event)) {
            return;
        }
        event.stopPropagation();
    };

    return {ref, isFocused, onFocus: moveListFocusToTarget};
}

export default useSearchListFocusTarget;
export {useRegisterSearchListFocusTarget};
