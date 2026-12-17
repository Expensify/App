/** A custom field of the member, edited in place on the member profile and saved when the input loses focus */
import DropdownFieldRow from '@components/DropdownFieldRow';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import type {AnimatedTextInputRef} from '@components/RNTextInput';
import TextInput from '@components/TextInput';

import useKeyboardDrivenScroll from '@hooks/useKeyboardDrivenScroll';
import type {KeyboardScrollable, ScrollWithKeyboardOptions} from '@hooks/useKeyboardDrivenScroll/types';
import useLocalize from '@hooks/useLocalize';
import useMirroredInputValue from '@hooks/useMirroredInputValue';
import useScrollOnKeyboardReopen from '@hooks/useScrollOnKeyboardReopen';

import containsHtmlTag from '@libs/containsHtmlTag';
import getPlatform from '@libs/getPlatform';

import {clearMemberCustomFieldError, updateMemberCustomField} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import type {PolicyEmployee} from '@src/types/onyx';
import type {CustomFieldType} from '@src/types/onyx/PolicyEmployee';

import type {ComponentRef} from 'react';
import type {OnyxEntry} from 'react-native-onyx';
import type {AnimatedRef} from 'react-native-reanimated';

import React, {useRef, useState} from 'react';
import {View} from 'react-native';

type MemberCustomFieldProps = {
    /** ID of the workspace the member belongs to */
    policyID: string;

    /** Login of the member whose custom field is shown */
    memberLogin: string;

    /** The member, whose stored value and pending state the field shows */
    member: OnyxEntry<PolicyEmployee>;

    /** Which of the two custom fields this is */
    customFieldType: CustomFieldType;

    /** Whether the current user can change the field */
    canEdit: boolean;

    /** The page's scroll view, which the field scrolls to bring itself above the keyboard */
    parentScrollViewRef: AnimatedRef<KeyboardScrollable>;
};

const SENTRY_LABELS = {
    customField1: CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_CUSTOM_FIELD_1,
    customField2: CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_CUSTOM_FIELD_2,
} as const;

/** Space kept between the field and the top of the visible page, as `scrollFocusedInputToTop` keeps */
const FIELD_TOP_SPACING = 16;

function MemberCustomField({policyID, memberLogin, member, customFieldType, canEdit, parentScrollViewRef}: MemberCustomFieldProps) {
    const {translate} = useLocalize();
    const fieldRef = useRef<ComponentRef<typeof View>>(null);
    const inputRef = useRef<AnimatedTextInputRef>(null);
    const scrollWithKeyboard = useKeyboardDrivenScroll(parentScrollViewRef);
    const customFieldKey = CONST.CUSTOM_FIELD_KEYS[customFieldType];
    const savedValue = member?.[customFieldKey] ?? '';
    const label = translate(`workspace.common.${customFieldType}`);
    const [inputError, setInputError] = useState('');
    const {inputValue, setInputValue, startEditing, finishEditing} = useMirroredInputValue(savedValue, () => setInputError(''));

    const saveValue = () => {
        const typedValue = finishEditing();
        if (typedValue === undefined) {
            setInputError('');
            return;
        }
        const newValue = typedValue.trim();
        if (containsHtmlTag(newValue)) {
            setInputError(translate('common.error.invalidCharacter'));
            return;
        }
        setInputError('');
        setInputValue(newValue);
        if (newValue === savedValue) {
            return;
        }
        updateMemberCustomField(policyID, memberLogin, customFieldType, newValue, savedValue, !!member?.pendingFields?.[customFieldKey]);
    };

    // The field sits inside the page's sections, so it is measured against the scroll content rather than its own parent
    const scrollFieldAboveKeyboard = (options?: ScrollWithKeyboardOptions) => {
        const scrollContent = parentScrollViewRef.current?.getInnerViewRef();
        if (!scrollContent) {
            return;
        }
        fieldRef.current?.measureLayout(scrollContent, (_x, y) => scrollWithKeyboard(y - FIELD_TOP_SPACING, options));
    };

    // The keyboard reopens for a field that kept focus, so a drag since that focus must not cancel the scroll
    const resetScrollOnKeyboardReopen = useScrollOnKeyboardReopen(inputRef, () => scrollFieldAboveKeyboard({shouldIgnoreEarlierDrag: true}), canEdit);

    const startEditingAboveKeyboard = () => {
        startEditing();
        // A genuine focus already scrolls, so the keyboard showing for it must not scroll again
        resetScrollOnKeyboardReopen();
        // Browsers already scroll a focused input into view
        if (getPlatform() === CONST.PLATFORM.WEB) {
            return;
        }
        scrollFieldAboveKeyboard();
    };

    const stopEditing = () => {
        resetScrollOnKeyboardReopen();
        saveValue();
    };

    return (
        <OfflineWithFeedback
            pendingAction={member?.pendingFields?.[customFieldKey]}
            errors={member?.errorFields?.[customFieldKey]}
            onClose={() => clearMemberCustomFieldError(policyID, memberLogin, customFieldType)}
        >
            {canEdit ? (
                <View ref={fieldRef}>
                    <TextInput
                        ref={inputRef}
                        value={inputValue}
                        onChangeText={setInputValue}
                        onFocus={startEditingAboveKeyboard}
                        onBlur={stopEditing}
                        submitBehavior="blurAndSubmit"
                        label={label}
                        accessibilityLabel={label}
                        errorText={inputError}
                        sentryLabel={SENTRY_LABELS[customFieldType]}
                        testID={`member-${customFieldType}-menu-item`}
                    />
                </View>
            ) : (
                <DropdownFieldRow
                    name={label}
                    value={savedValue}
                    isInteractive={false}
                    sentryLabel={SENTRY_LABELS[customFieldType]}
                    testID={`member-${customFieldType}-menu-item`}
                />
            )}
        </OfflineWithFeedback>
    );
}

export default MemberCustomField;
