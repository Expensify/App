/**
 * The `Workflow applies to` field of the approval workflow being edited. Its members list opens anchored to the field, and
 * each member picked there joins or leaves the workflow right away, so the admin never leaves the editor.
 */
import AnchoredSelectionListPopover from '@components/AnchoredSelectionListPopover';
import DropdownField from '@components/DropdownField';
import type {DropdownFieldRenderProps} from '@components/DropdownField';
import SelectionList from '@components/SelectionList';
import InviteMemberListItem from '@components/SelectionList/ListItem/InviteMemberListItem';
import type {ListItem} from '@components/SelectionList/ListItem/types';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import {usePersonalDetailsByLogins} from '@hooks/usePersonalDetailByLogin';
import useSearchResults from '@hooks/useSearchResults';

import {shouldFilterExpensifyTeam} from '@libs/PolicyUtils/expensifyTeam';
import sortAlphabetically from '@libs/sortAlphabetically';
import tokenizedSearch from '@libs/tokenizedSearch';
import {getEligibleApprovalWorkflowEmployees} from '@libs/WorkflowUtils';

import {setApprovalWorkflowMembers} from '@userActions/Workflow';

import CONST from '@src/CONST';
import type {ApprovalWorkflowOnyx, Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {Str} from 'expensify-common';
import React from 'react';

import useConfirmApprovalWorkflowMembersChange from './useConfirmApprovalWorkflowMembersChange';

type ApprovalWorkflowMembersFieldProps = {
    approvalWorkflow: ApprovalWorkflowOnyx;
    policy: OnyxEntry<Policy>;
};

type ApprovalWorkflowMembersDropdownProps = DropdownFieldRenderProps & ApprovalWorkflowMembersFieldProps;

type MemberListItem = ListItem & {
    login: string;
};

function ApprovalWorkflowMembersDropdown({approvalWorkflow, policy, onClose, ...popoverProps}: ApprovalWorkflowMembersDropdownProps) {
    const {translate, localeCompare, formatPhoneNumber} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['FallbackAvatar']);
    const {login: currentUserLogin = ''} = useCurrentUserPersonalDetails();
    const employeePersonalDetails = usePersonalDetailsByLogins(Object.keys(policy?.employeeList ?? {}));
    const confirmMembersChange = useConfirmApprovalWorkflowMembersChange(policy);

    const selectedEmails = new Set(approvalWorkflow.members.map((member) => member.email));
    const approverEmails = new Set(approvalWorkflow.approvers.map((approver) => approver?.email));
    const eligibleEmployees = getEligibleApprovalWorkflowEmployees(policy?.employeeList, shouldFilterExpensifyTeam(policy?.owner, currentUserLogin));

    const buildMemberListItem = (email: string, displayName: string | undefined, avatar: ListItem['icons']): MemberListItem => {
        const name = displayName ?? email;
        const formattedName = Str.isSMSLogin(name) ? formatPhoneNumber(name) : name;
        return {
            text: formattedName,
            alternateText: email,
            keyForList: email,
            login: email,
            isSelected: selectedEmails.has(email),
            icons: avatar,
        };
    };

    // A workspace that stops members approving their own reports can't add an approver of the workflow to it
    const employeeItems = eligibleEmployees
        .filter((employee) => !!employee.email && (selectedEmails.has(employee.email) || !policy?.preventSelfApproval || !approverEmails.has(employee.email)))
        .map((employee) => {
            const email = employee.email ?? '';
            const personalDetail = employeePersonalDetails[email];
            const name = personalDetail?.displayName ?? email;
            return buildMemberListItem(email, name, [{source: personalDetail?.avatar ?? icons.FallbackAvatar, type: CONST.ICON_TYPE_AVATAR, name, id: personalDetail?.accountID}]);
        });

    // A member the list leaves out, e.g. one still being invited, stays on it while they're in the workflow so they can be taken out
    const listedEmails = new Set(employeeItems.map((item) => item.login));
    const unlistedMemberItems = approvalWorkflow.members
        .filter((member) => !listedEmails.has(member.email))
        .map((member) => buildMemberListItem(member.email, member.displayName, [{source: member.avatar ?? icons.FallbackAvatar, type: CONST.ICON_TYPE_AVATAR, name: member.displayName}]));

    const memberItems = sortAlphabetically([...employeeItems, ...unlistedMemberItems], 'text', localeCompare);
    const [searchValue, setSearchValue, filteredItems] = useSearchResults(
        memberItems,
        (item, searchInput) => tokenizedSearch([item], searchInput, () => [item.text ?? '', item.login]).length > 0,
    );

    const toggleMember = async (item: MemberListItem) => {
        const selectedItems = memberItems.filter((memberItem) => memberItem.isSelected);
        const nextItems = item.isSelected ? selectedItems.filter((selectedItem) => selectedItem.login !== item.login) : [...selectedItems, item];
        const isConfirmed = await confirmMembersChange(selectedItems, nextItems);
        if (!isConfirmed) {
            return;
        }

        setApprovalWorkflowMembers(
            nextItems.map((nextItem) => {
                const avatar = nextItem.icons?.at(0)?.source;
                return {email: nextItem.login, displayName: nextItem.text ?? nextItem.login, avatar: typeof avatar === 'string' ? avatar : undefined};
            }),
        );
    };

    return (
        <AnchoredSelectionListPopover
            {...popoverProps}
            onClose={onClose}
            optionCount={memberItems.length}
            isSearchable
            title={translate('workflowsApprovalPanel.workflowAppliesTo')}
            backButtonSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_EDITOR_MEMBERS_BACK}
            shouldFitContentHeight
        >
            <SelectionList
                data={filteredItems}
                onSelectRow={toggleMember}
                ListItem={InviteMemberListItem}
                canSelectMultiple
                textInputOptions={{
                    label: translate('workflowsApprovalPanel.searchMembers'),
                    value: searchValue,
                    onChangeText: setSearchValue,
                    headerMessage: searchValue && filteredItems.length === 0 ? translate('common.noResultsFound') : undefined,
                }}
                shouldStopPropagation
                shouldScrollToFocusedIndexOnMount={false}
                disableMaintainingScrollPosition
                addBottomSafeAreaPadding
            />
        </AnchoredSelectionListPopover>
    );
}

function ApprovalWorkflowMembersField({approvalWorkflow, policy}: ApprovalWorkflowMembersFieldProps) {
    const {translate, localeCompare, formatPhoneNumber} = useLocalize();
    const name = translate('workflowsApprovalPanel.workflowAppliesTo');

    // The default workflow is for everyone who isn't in another workflow, so who it applies to can't be picked
    if (approvalWorkflow.isDefault) {
        return (
            <DropdownField
                name={name}
                value={translate('workspace.common.everyone')}
                isInteractive={false}
                shouldOpenInDropdown={false}
                renderDropdown={() => null}
                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_EDITOR_MEMBERS}
            />
        );
    }

    const memberNames = sortAlphabetically(approvalWorkflow.members, 'displayName', localeCompare)
        .map((member) => (Str.isSMSLogin(member.displayName) ? formatPhoneNumber(member.displayName) : member.displayName))
        .join(', ');

    return (
        <DropdownField
            name={name}
            value={memberNames}
            errorText={approvalWorkflow.errors?.members ? translate(approvalWorkflow.errors.members) : undefined}
            shouldOpenInDropdown
            renderDropdown={(dropdownProps) => (
                <ApprovalWorkflowMembersDropdown
                    {...dropdownProps}
                    approvalWorkflow={approvalWorkflow}
                    policy={policy}
                />
            )}
            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_EDITOR_MEMBERS}
        />
    );
}

export default ApprovalWorkflowMembersField;
