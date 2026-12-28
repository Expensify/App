/**
 * The dropdown of the Approver field on a tag's settings: the workspace's members anchored to the field. Picking one
 * saves the approver and closes the list, through the same write the approver page uses.
 */
import AnchoredSelectionListPopover from '@components/AnchoredSelectionListPopover';
import type {DropdownFieldRenderProps} from '@components/DropdownField';
import WorkspaceMembersSelectionList from '@components/WorkspaceMembersSelectionList';

import useLocalize from '@hooks/useLocalize';
import usePolicy from '@hooks/usePolicy';

import {getTagApproverRule} from '@libs/PolicyUtils';

import {setPolicyTagApprover} from '@userActions/Policy/Tag';

import CONST from '@src/CONST';

import React from 'react';

type TagApproverDropdownProps = DropdownFieldRenderProps & {
    policyID: string;

    /** The tag whose approver is picked */
    tagName: string;
};

function TagApproverDropdown({policyID, tagName, onClose, ...popoverProps}: TagApproverDropdownProps) {
    const {translate} = useLocalize();
    const policy = usePolicy(policyID);
    const selectedApprover = getTagApproverRule(policy, tagName)?.approver ?? '';

    return (
        <AnchoredSelectionListPopover
            {...popoverProps}
            onClose={onClose}
            optionCount={Object.keys(policy?.employeeList ?? {}).length}
            isSearchable
            title={translate('workspace.tags.approverDescription')}
            backButtonSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAGS.SETTINGS_APPROVER_BACK}
            shouldFitContentHeight
            shouldShowHeader
        >
            <WorkspaceMembersSelectionList
                policyID={policyID}
                selectedApprover={selectedApprover}
                setApprover={(email) => {
                    setPolicyTagApprover(policy, tagName, email);
                    onClose();
                }}
            />
        </AnchoredSelectionListPopover>
    );
}

export default TagApproverDropdown;
