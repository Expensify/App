import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import useWorkspaceMemberApproverOptions from '@hooks/useWorkspaceMemberApproverOptions';
import type {SelectionListApprover} from '@hooks/useWorkspaceMemberApproverOptions';

import React from 'react';

import SelectionList from './SelectionList';

type WorkspaceMembersClearableSelectionListProps = {
    policyID: string;
    selectedApprover: string;

    /** Called when Save is pressed, with the picked member's email or an empty string when the member was cleared */
    onSave: (email: string) => void;
};

/**
 * Workspace member picker for an optional member: a row tap only marks the member,
 * tapping the marked member clears it, and Save reports the result.
 */
function WorkspaceMembersClearableSelectionList({policyID, selectedApprover, onSave}: WorkspaceMembersClearableSelectionListProps) {
    const {approvers, filteredApprovers, listProps} = useWorkspaceMemberApproverOptions(policyID, selectedApprover);

    // Clearing is a real draft value, but not an extra visible member row.
    const clearOption: SelectionListApprover = {text: '', alternateText: '', keyForList: '', value: '', login: '', icons: [], isSelected: !selectedApprover};
    const draft = useAccountingSelectionDraft(filteredApprovers, (row) => onSave(row.login), [...approvers, clearOption]);

    return (
        <SelectionList
            data={draft.data}
            onSelectRow={(approver) => draft.selectRow(approver.isSelected ? clearOption : approver)}
            confirmButtonOptions={draft.confirmButtonOptions}
            {...listProps}
        />
    );
}

export default WorkspaceMembersClearableSelectionList;
