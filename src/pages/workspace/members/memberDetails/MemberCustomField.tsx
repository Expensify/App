/** A custom field of the member, edited in place on the member profile and saved when the input loses focus */
import DropdownFieldRow from '@components/DropdownFieldRow';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import TextInput from '@components/TextInput';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import useLocalize from '@hooks/useLocalize';
import useMirroredInputValue from '@hooks/useMirroredInputValue';

import containsHtmlTag from '@libs/containsHtmlTag';

import {clearMemberCustomFieldError, updateMemberCustomField} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import type {PolicyEmployee} from '@src/types/onyx';
import type {CustomFieldType} from '@src/types/onyx/PolicyEmployee';

import type {OnyxEntry} from 'react-native-onyx';

import React, {useRef, useState} from 'react';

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
};

const SENTRY_LABELS = {
    customField1: CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_CUSTOM_FIELD_1,
    customField2: CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_CUSTOM_FIELD_2,
} as const;

function MemberCustomField({policyID, memberLogin, member, customFieldType, canEdit}: MemberCustomFieldProps) {
    const {translate} = useLocalize();
    const inputRef = useRef<BaseTextInputRef | null>(null);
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

    return (
        <OfflineWithFeedback
            pendingAction={member?.pendingFields?.[customFieldKey]}
            errors={member?.errorFields?.[customFieldKey]}
            onClose={() => clearMemberCustomFieldError(policyID, memberLogin, customFieldType)}
        >
            {canEdit ? (
                <TextInput
                    ref={inputRef}
                    value={inputValue}
                    onChangeText={setInputValue}
                    onFocus={startEditing}
                    onBlur={saveValue}
                    onSubmitEditing={() => inputRef.current?.blur()}
                    label={label}
                    accessibilityLabel={label}
                    errorText={inputError}
                    sentryLabel={SENTRY_LABELS[customFieldType]}
                    testID={`member-${customFieldType}-menu-item`}
                />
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
