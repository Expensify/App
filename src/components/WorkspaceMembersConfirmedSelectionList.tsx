import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import useWorkspaceMemberApproverOptions from '@hooks/useWorkspaceMemberApproverOptions';

import React from 'react';

import SelectionList from './SelectionList';

type WorkspaceMembersConfirmedSelectionListProps = {
    policyID: string;
    selectedApprover: string;

    /** Called with the picked member's email when Save is pressed */
    onSave: (email: string) => void;
};

/** Workspace member picker where a row tap only marks the member and Save reports it. */
function WorkspaceMembersConfirmedSelectionList({policyID, selectedApprover, onSave}: WorkspaceMembersConfirmedSelectionListProps) {
    const {approvers, filteredApprovers, listProps} = useWorkspaceMemberApproverOptions(policyID, selectedApprover);
    const draft = useAccountingSelectionDraft(filteredApprovers, (row) => onSave(row.login), approvers);

    return (
        <SelectionList
            data={draft.data}
            onSelectRow={draft.selectRow}
            confirmButtonOptions={draft.confirmButtonOptions}
            {...listProps}
        />
    );
}

export default WorkspaceMembersConfirmedSelectionList;
