import useWorkspaceMemberApproverOptions from '@hooks/useWorkspaceMemberApproverOptions';
import type {SelectionListApprover} from '@hooks/useWorkspaceMemberApproverOptions';

import React from 'react';

import SelectionList from './SelectionList';

type WorkspaceMembersSelectionListProps = {
    policyID: string;
    selectedApprover: string;
    setApprover: (email: string) => void;
};

/** Workspace member picker that reports the member as soon as a row is tapped. */
function WorkspaceMembersSelectionList({policyID, selectedApprover, setApprover}: WorkspaceMembersSelectionListProps) {
    const {filteredApprovers, listProps} = useWorkspaceMemberApproverOptions(policyID, selectedApprover);

    return (
        <SelectionList
            data={filteredApprovers}
            onSelectRow={(approver) => setApprover(approver.login)}
            {...listProps}
        />
    );
}

export type {SelectionListApprover};

export default WorkspaceMembersSelectionList;
