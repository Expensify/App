/** The input that names an approval workflow in the editor, prefilled with the suggested name until the admin types in it. */
import TextInput from '@components/TextInput';

import useLocalize from '@hooks/useLocalize';

import {isWorkflowNameTooLong} from '@libs/WorkflowUtils';

import {setApprovalWorkflowName} from '@userActions/Workflow';

import CONST from '@src/CONST';

import React, {useState} from 'react';

type ApprovalWorkflowNameFieldProps = {
    /** The name in the draft, undefined until the workflow has one or the admin types in the field */
    name: string | undefined;

    /** Shown until the admin types in the field */
    suggestedName: string;
};

function ApprovalWorkflowNameField({name, suggestedName}: ApprovalWorkflowNameFieldProps) {
    const {translate} = useLocalize();

    // The draft only updates after the input has rendered, which would move the cursor to the end while typing in the middle of a name
    const [typedName, setTypedName] = useState<string>();
    const value = typedName ?? name ?? suggestedName;
    const label = translate('workflowsApprovalPanel.workflowName');

    const changeName = (newName: string) => {
        setTypedName(newName);
        setApprovalWorkflowName(newName);
    };

    return (
        <TextInput
            label={label}
            accessibilityLabel={label}
            role={CONST.ROLE.PRESENTATION}
            value={value}
            onChangeText={changeName}
            errorText={isWorkflowNameTooLong(value) ? translate('common.error.characterLimitExceedCounter', Array.from(value.trim()).length, CONST.TITLE_CHARACTER_LIMIT) : undefined}
        />
    );
}

export default ApprovalWorkflowNameField;
