/**
 * The small bordered search input that filters the list or table below it. It is short on wide layouts and taller on narrow ones.
 */
import TextInput from '@components/TextInput';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ForwardedFSClassProps} from '@libs/Fullstory/types';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import React, {useState} from 'react';

type FilterSearchInputProps = ForwardedFSClassProps &
    WithRequiredSentryLabel & {
        /** Used as the placeholder and the accessibility label. */
        label: string;

        value: string;

        onChangeText: (text: string) => void;

        /** Whether to use the taller size that fills the row, for narrow layouts. */
        shouldUseNarrowSize: boolean;

        editable?: boolean;

        onFocus?: () => void;

        ref?: React.Ref<BaseTextInputRef>;
    };

function FilterSearchInput({ref, label, value, onChangeText, shouldUseNarrowSize, editable, onFocus, forwardedFSClass, sentryLabel}: FilterSearchInputProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const [isFocused, setIsFocused] = useState(false);

    return (
        <TextInput
            ref={ref}
            hideFocusedState
            multiline={false}
            spellCheck={false}
            autoCorrect={false}
            editable={editable}
            placeholder={label}
            value={value}
            role={CONST.ROLE.SEARCHBOX}
            inputMode={CONST.INPUT_MODE.TEXT}
            placeholderTextColor={theme.textSupporting}
            inputStyle={shouldUseNarrowSize ? [styles.w100, styles.textLabel] : [styles.w100, styles.lineHeightUndefined, styles.fontSizeLabel]}
            containerStyles={shouldUseNarrowSize && styles.flex1}
            textInputContainerStyles={[styles.border, styles.borderRadiusComponentNormal, styles.appBG, styles.p2, isFocused && styles.borderColorFocus]}
            touchableInputWrapperStyle={shouldUseNarrowSize ? styles.h11 : styles.searchPageInputWideTouchableWrapper}
            accessibilityLabel={label}
            forwardedFSClass={forwardedFSClass}
            sentryLabel={sentryLabel}
            shouldHideClearButton={false}
            clearButtonStyle={shouldUseNarrowSize ? undefined : styles.mr0}
            clearButtonIconSize={shouldUseNarrowSize ? undefined : variables.iconSizeSmall}
            onBlur={() => setIsFocused(false)}
            onFocus={() => {
                setIsFocused(true);
                onFocus?.();
            }}
            onChangeText={onChangeText}
        />
    );
}

export default FilterSearchInput;
