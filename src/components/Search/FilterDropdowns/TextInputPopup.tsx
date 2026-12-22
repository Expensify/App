import useFilterPopupFocusWithoutPan from '@components/Search/hooks/useFilterPopupFocusWithoutPan';
import TextInput from '@components/TextInput';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {StyleProp, ViewStyle} from 'react-native';

import React, {useRef, useState} from 'react';

import BasePopup from './BasePopup';

type TextInputPopupProps = {
    /** The value the input starts with when the popup opens */
    initialValue: string;

    /** The value restored when Reset is pressed, defaults to an empty string */
    defaultValue?: string;

    label?: string;
    placeholder?: string;
    shouldShowResetButton?: boolean;
    applySentryLabel: SentryLabel;
    resetSentryLabel: SentryLabel;
    style?: StyleProp<ViewStyle>;
    onBackButtonPress?: () => void;
    closeOverlay: () => void;
    onChange: (value: string) => void;
};

function TextInputPopup({
    style,
    initialValue,
    defaultValue = '',
    label,
    placeholder,
    shouldShowResetButton = true,
    onBackButtonPress,
    closeOverlay,
    onChange,
    applySentryLabel,
    resetSentryLabel,
}: TextInputPopupProps) {
    const styles = useThemeStyles();
    const [value, setValue] = useState(initialValue);

    const inputRef = useRef<BaseTextInputRef>(null);
    useFilterPopupFocusWithoutPan(inputRef);

    const applyChanges = () => {
        onChange(value);
        closeOverlay();
    };

    const resetChanges = () => {
        onChange(defaultValue);
        closeOverlay();
    };

    return (
        <BasePopup
            label={label}
            onReset={shouldShowResetButton ? resetChanges : undefined}
            onApply={applyChanges}
            onBackButtonPress={onBackButtonPress}
            resetSentryLabel={resetSentryLabel}
            applySentryLabel={applySentryLabel}
            shouldSubmitOnEnter
            style={style}
        >
            <TextInput
                ref={inputRef}
                placeholder={placeholder}
                value={value}
                onChangeText={setValue}
                accessibilityLabel={placeholder}
                role={CONST.ROLE.PRESENTATION}
                containerStyles={[styles.ph5, styles.mb2]}
            />
        </BasePopup>
    );
}

export default TextInputPopup;
