/**
 * The `Workflow applies to` field of the approval workflow being edited. Its members list opens anchored to the field, and
 * the members checked there are applied together with the Apply button, as the attendee list applies its selection.
 */
import AnchoredSelectionListPopover from '@components/AnchoredSelectionListPopover';
import Button from '@components/Button';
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

import {close} from '@userActions/Modal';
import {setApprovalWorkflowMembers} from '@userActions/Workflow';

import CONST from '@src/CONST';
import type {ApprovalWorkflowOnyx, Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {Str} from 'expensify-common';
import React, {useState} from 'react';

import useConfirmApprovalWorkflowMembersChange from './useConfirmApprovalWorkflowMembersChange';

type ApprovalWorkflowMembersFieldProps = {
    approvalWorkflow: ApprovalWorkflowOnyx;
    policy: OnyxEntry<Policy>;
};

type ApprovalWorkflowMembersDropdownProps = DropdownFieldRenderProps & ApprovalWorkflowMembersFieldProps;

type MemberListItem = ListItem & {
    login: string;
};

function ApprovalWorkflowMembersDropdown({approvalWorkflow, policy, isVisible, onClose, ...popoverProps}: ApprovalWorkflowMembersDropdownProps) {
    const {translate, localeCompare, formatPhoneNumber} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['FallbackAvatar']);
    const {login: currentUserLogin = ''} = useCurrentUserPersonalDetails();
    const employeePersonalDetails = usePersonalDetailsByLogins(Object.keys(policy?.employeeList ?? {}));
    const confirmMembersChange = useConfirmApprovalWorkflowMembersChange(policy);

    const selectedEmails = new Set(approvalWorkflow.members.map((member) => member.email));

    // The list stays mounted while closed, so picks dismissed without Apply are dropped each time it opens or closes
    const [pickedEmails, setPickedEmails] = useState<Set<string>>();
    const [wasVisible, setWasVisible] = useState(isVisible);
    if (wasVisible !== isVisible) {
        setWasVisible(isVisible);
        setPickedEmails(undefined);
    }
    const checkedEmails = pickedEmails ?? selectedEmails;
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
            isSelected: checkedEmails.has(email),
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

    const toggleMember = (item: MemberListItem) => {
        const nextEmails = new Set(checkedEmails);
        if (nextEmails.has(item.login)) {
            nextEmails.delete(item.login);
        } else {
            nextEmails.add(item.login);
        }
        setPickedEmails(nextEmails);
    };

    // The list stays mounted while closed, so a search left behind would still filter it on the next open
    const closeList = () => {
        setSearchValue('');
        onClose();
    };

    const applyMembers = () => {
        const selectedItems = memberItems.filter((memberItem) => selectedEmails.has(memberItem.login));
        const nextItems = memberItems.filter((memberItem) => memberItem.isSelected);

        // iOS can't show the confirm modal over the open sheet, so the list closes before asking
        close(async () => {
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
        });
    };

    return (
        <AnchoredSelectionListPopover
            {...popoverProps}
            isVisible={isVisible}
            onClose={closeList}
            optionCount={memberItems.length}
            isSearchable
            title={translate('workflowsApprovalPanel.workflowAppliesTo')}
            backButtonSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_EDITOR_MEMBERS_BACK}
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
                confirmButtonOptions={{onConfirm: applyMembers, isFooterConfirmEnabled: true}}
                footerContent={
                    <Button
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        onPress={applyMembers}
                        size={CONST.BUTTON_SIZE.MEDIUM}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_EDITOR_MEMBERS_APPLY}
                    >
                        <Button.KeyboardShortcut />
                        <Button.Text>{translate('common.apply')}</Button.Text>
                    </Button>
                }
                shouldStopPropagation
                shouldScrollToFocusedIndexOnMount={false}
                disableMaintainingScrollPosition
            />
        </AnchoredSelectionListPopover>
    );
}

function ApprovalWorkflowMembersField({approvalWorkflow, policy}: ApprovalWorkflowMembersFieldProps) {
    const {translate, localeCompare, formatPhoneNumber} = useLocalize();
    const name = translate('workflowsApprovalPanel.workflowAppliesTo');

    const memberNames = sortAlphabetically(approvalWorkflow.members, 'displayName', localeCompare)
        .map((member) => (Str.isSMSLogin(member.displayName) ? formatPhoneNumber(member.displayName) : member.displayName))
        .join(', ');

    // The default workflow is for everyone who isn't in another workflow, and from a member's profile the panel edits that
    // member's own chain, so who it applies to can't be picked in either
    if (approvalWorkflow.isDefault || approvalWorkflow.memberWorkflow) {
        // A member who hasn't joined the default workflow yet is shown on their own, not as everyone
        const shouldShowEveryone = approvalWorkflow.isDefault && (!approvalWorkflow.memberWorkflow || approvalWorkflow.memberWorkflow.isConfirmed);
        return (
            <DropdownField
                name={name}
                value={shouldShowEveryone ? translate('workspace.common.everyone') : memberNames}
                isInteractive={false}
                shouldOpenInDropdown={false}
                renderDropdown={() => null}
                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_EDITOR_MEMBERS}
            />
        );
    }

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
