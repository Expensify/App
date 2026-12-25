/**
 * The dropdown of the Approver field on a category's settings: the workspace's members anchored to the field. Picking
 * one saves the approver and closes the list, through the same write the approver page uses.
 */
import AnchoredSelectionListPopover from '@components/AnchoredSelectionListPopover';
import type {DropdownFieldRenderProps} from '@components/DropdownField';
import WorkspaceMembersSelectionList from '@components/WorkspaceMembersSelectionList';

import useLocalize from '@hooks/useLocalize';
import usePolicy from '@hooks/usePolicy';

import {getCategoryApproverRule} from '@libs/CategoryUtils';

import {setPolicyCategoryApprover} from '@userActions/Policy/Category';

import CONST from '@src/CONST';

import React from 'react';

type CategoryApproverDropdownProps = DropdownFieldRenderProps & {
    policyID: string;

    /** The category whose approver is picked */
    categoryName: string;
};

function CategoryApproverDropdown({policyID, categoryName, onClose, ...popoverProps}: CategoryApproverDropdownProps) {
    const {translate} = useLocalize();
    const policy = usePolicy(policyID);
    const approvalRules = policy?.rules?.approvalRules ?? [];
    const selectedApprover = getCategoryApproverRule(approvalRules, categoryName)?.approver ?? '';

    return (
        <AnchoredSelectionListPopover
            {...popoverProps}
            onClose={onClose}
            optionCount={Object.keys(policy?.employeeList ?? {}).length}
            isSearchable
            title={translate('workspace.rules.categoryRules.approver')}
            backButtonSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_APPROVER_BACK}
            shouldFitContentHeight
            shouldShowHeader
        >
            <WorkspaceMembersSelectionList
                policyID={policyID}
                selectedApprover={selectedApprover}
                setApprover={(email) => {
                    setPolicyCategoryApprover(policyID, categoryName, email, approvalRules);
                    onClose();
                }}
            />
        </AnchoredSelectionListPopover>
    );
}

export default CategoryApproverDropdown;
