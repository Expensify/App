import type {AnimatedTextInputRef} from '@components/RNTextInput';
import RoomNameInput from '@components/RoomNameInput';
import type RoomNameInputProps from '@components/RoomNameInput/types';
import TextInput from '@components/TextInput';
import type {BaseTextInputProps} from '@components/TextInput/BaseTextInput/types';

import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import type {ForwardedFSClassProps} from '@libs/Fullstory/types';
import getPlatform from '@libs/getPlatform';

import CONST from '@src/CONST';

import type {ComponentPropsWithoutRef, ComponentType, ForwardedRef} from 'react';
import type {SubmitBehavior} from 'react-native';

import React, {useContext, useEffect, useEffectEvent} from 'react';

import type {InputComponentBaseProps, InputComponentValueProps, ValidInputs, ValueTypeKey} from './types';

import FormContext from './FormContext';

type TextInputBasedComponents = Set<ComponentType<BaseTextInputProps> | ComponentType<RoomNameInputProps>>;

const textInputBasedComponents: TextInputBasedComponents = new Set([TextInput, RoomNameInput]);

type ComputedComponentSpecificRegistrationParams = {
    shouldSubmitForm: boolean;
    shouldSetTouchedOnBlurOnly: boolean;
    submitBehavior?: SubmitBehavior;
};

function computeComponentSpecificRegistrationParams({
    InputComponent,
    shouldSubmitForm,
    multiline,
    autoGrowHeight,
    autoGrowSingleLine,
    submitBehavior,
}: InputComponentBaseProps): ComputedComponentSpecificRegistrationParams {
    if (textInputBasedComponents.has(InputComponent)) {
        if (autoGrowSingleLine) {
            // These fields wrap but never accept a newline. On web, let the form dismiss the keyboard after validation
            // so the user can keep typing if Enter shows an error.
            return {
                shouldSetTouchedOnBlurOnly: true,
                submitBehavior: getPlatform() === CONST.PLATFORM.WEB ? 'submit' : 'blurAndSubmit',
                shouldSubmitForm: true,
            };
        }

        const isEffectivelyMultiline = !!multiline || !!autoGrowHeight;

        // If the user can use the hardware keyboard, they have access to an alternative way of inserting a new line
        // (like a Shift+Enter keyboard shortcut). For simplicity, we assume that when there's no touch screen, it's a
        // desktop setup with a keyboard.
        const canUseHardwareKeyboard = !canUseTouchScreen();

        // We want to avoid a situation when the user can't insert a new line. For single-line inputs, it's not a problem and we
        // force-enable form submission. For multi-line inputs, ensure that it was requested to enable form submission for this specific
        // input and that alternative ways exist to add a new line.
        const shouldReallySubmitForm = isEffectivelyMultiline ? !!shouldSubmitForm && canUseHardwareKeyboard : true;

        return {
            // There are inputs that don't have onBlur methods, to simulate the behavior of onBlur in e.g. checkbox, we had to
            // use different methods like onPress. This introduced a problem that inputs that have the onBlur method were
            // calling some methods too early or twice, so we had to add this check to prevent that side effect.
            // For now this side effect happened only in `TextInput` components.
            shouldSetTouchedOnBlurOnly: true,
            submitBehavior: isEffectivelyMultiline && shouldReallySubmitForm ? 'blurAndSubmit' : submitBehavior,
            shouldSubmitForm: shouldReallySubmitForm,
        };
    }

    return {
        shouldSetTouchedOnBlurOnly: false,
        // Forward the originally provided value
        submitBehavior,
        shouldSubmitForm: !!shouldSubmitForm,
    };
}

type InputWrapperProps<TInput extends ValidInputs, TValue extends ValueTypeKey = ValueTypeKey> = ComponentPropsWithoutRef<TInput> &
    InputComponentValueProps<TValue> &
    ForwardedFSClassProps & {
        InputComponent: TInput;
        inputID: string;
        isFocused?: boolean;

        /**
         * Should the containing form be submitted when this input is submitted itself?
         * Currently, meaningful only for text inputs.
         */
        shouldSubmitForm?: boolean;

        ref?: ForwardedRef<AnimatedTextInputRef>;
    };

function InputWrapper<TInput extends ValidInputs, TValue extends ValueTypeKey>({ref, ...props}: InputWrapperProps<TInput, TValue>) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the props depend on which of the valid inputs TInput is, and TypeScript cannot resolve ComponentPropsWithoutRef<TInput> for a generic TInput
    const inputProps = props as InputComponentBaseProps;
    const {InputComponent, inputID, valueType = 'string', shouldSubmitForm: propShouldSubmitForm, shouldFollowStoredValue = false, ...rest} = inputProps;
    const {registerInput, followStoredValue} = useContext(FormContext);
    const {value, defaultValue, shouldSaveDraft} = inputProps;

    const canFollowStoredValue = shouldFollowStoredValue && value === undefined && !shouldSaveDraft;
    const followDefaultValue = useEffectEvent(() => followStoredValue(inputID, defaultValue, valueType));

    // The form keeps the first value of its inputs, so it has to be told when the stored one changes
    useEffect(() => {
        if (!canFollowStoredValue) {
            return;
        }
        followDefaultValue();
    }, [canFollowStoredValue, defaultValue]);

    const {shouldSetTouchedOnBlurOnly, submitBehavior, shouldSubmitForm} = computeComponentSpecificRegistrationParams(inputProps);
    const {key, ...registerInputProps} = registerInput(inputID, shouldSubmitForm, {ref, valueType, ...rest, shouldSetTouchedOnBlurOnly, submitBehavior});

    return (
        <InputComponent
            key={key}
            // TODO: Sometimes we return too many props with register input, so we need to consider if it's better to make the returned type more general and disregard the issue, or we would like to omit the unused props somehow.

            {...registerInputProps}
        />
    );
}

export default InputWrapper;
