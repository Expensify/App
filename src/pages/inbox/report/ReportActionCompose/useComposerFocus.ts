import willBlurTextInputOnTapOutsideFunc from '@libs/willBlurTextInputOnTapOutside';

import type {WebElement} from '@src/types/utils/PlatformTypes';

import type {ComponentRef, FocusEvent, RefObject} from 'react';
import type {BlurEvent, View} from 'react-native';

import {useRef, useState} from 'react';

import type {SuggestionsRef} from './ComposerContext';
import type {ComposerWithSuggestionsRef} from './ComposerWithSuggestions';

const willBlurTextInputOnTapOutside = willBlurTextInputOnTapOutsideFunc();

type UseComposerFocusParams = {
    composerRef: RefObject<ComposerWithSuggestionsRef | null>;
    suggestionsRef: RefObject<SuggestionsRef | null>;
    actionButtonRef: RefObject<ComponentRef<typeof View> | WebElement<HTMLDivElement> | null>;
    initialFocused: boolean;

    /** Called when the input gains or loses focus */
    onFocusChange?: (isFocused: boolean) => void;
};

function useComposerFocus({composerRef, suggestionsRef, actionButtonRef, initialFocused, onFocusChange}: UseComposerFocusParams) {
    const [isFocused, setIsFocused] = useState(initialFocused);
    const isKeyboardVisibleWhenShowingModalRef = useRef(false);
    const isNextModalWillOpenRef = useRef(false);

    const onAddActionPressed = () => {
        if (!willBlurTextInputOnTapOutside) {
            isKeyboardVisibleWhenShowingModalRef.current = !!composerRef.current?.isFocused();
        }
        composerRef.current?.blur();
    };

    const onItemSelected = () => {
        isKeyboardVisibleWhenShowingModalRef.current = false;
    };

    const onTriggerAttachmentPicker = () => {
        isNextModalWillOpenRef.current = true;
        isKeyboardVisibleWhenShowingModalRef.current = true;
    };

    const onBlur = (event: BlurEvent) => {
        const webEvent = event as unknown as FocusEvent;
        setIsFocused(false);
        onFocusChange?.(false);
        if (suggestionsRef.current) {
            suggestionsRef.current.resetSuggestions();
        }
        if (webEvent.relatedTarget && webEvent.relatedTarget === actionButtonRef.current) {
            isKeyboardVisibleWhenShowingModalRef.current = true;
        }
    };

    const onFocus = () => {
        setIsFocused(true);
        onFocusChange?.(true);
    };

    return {isFocused, onBlur, onFocus, onAddActionPressed, onItemSelected, onTriggerAttachmentPicker, isNextModalWillOpenRef};
}

export default useComposerFocus;
