/** The approval workflow editor's fields and step cards keep their navigation, step actions and error feedback. */
import {fireEvent, render, screen} from '@testing-library/react-native';

import DropdownFieldRow from '@components/DropdownFieldRow';
import FormHelpMessage from '@components/FormHelpMessage';
import InlineIcon from '@components/Icon/InlineIcon';
import MenuItem from '@components/MenuItem';
import type {PopoverMenuProps} from '@components/PopoverMenu';
import RadioButton from '@components/RadioButton';
import ThreeDotsMenu from '@components/ThreeDotsMenu';

import Navigation from '@libs/Navigation/Navigation';
import type * as WorkflowUtils from '@libs/WorkflowUtils';

import ApprovalWorkflowEditor from '@pages/workspace/workflows/approvals/ApprovalWorkflowEditor';
import type {ApprovalWorkflowEditorMode} from '@pages/workspace/workflows/approvals/ApprovalWorkflowEditor';
import ChooseMemberApprovalWorkflow from '@pages/workspace/workflows/approvals/ChooseMemberApprovalWorkflow';

import {clearApprovalWorkflowStepApprover, removeApprovalWorkflowApprover} from '@userActions/Workflow';
import type * as WorkflowActions from '@userActions/Workflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {ApprovalWorkflowOnyx, Policy} from '@src/types/onyx';

import React from 'react';

import createMock from '../utils/createMock';

const policyID = 'approval-menu-test';
const pressEvent = {nativeEvent: {}};
const mockApprovalWorkflowKey = ONYXKEYS.APPROVAL_WORKFLOW;
const mockAdditionalApproverEmail = 'additional@example.com';
let mockWorkflow: ApprovalWorkflowOnyx;
type NativeText = React.ComponentType<React.PropsWithChildren>;

jest.mock('@hooks/useOnyx', () => (key: string) => [key === mockApprovalWorkflowKey ? mockWorkflow : undefined]);
jest.mock('@hooks/useLocalize', () => () => ({
    translate: (key: string, params?: {member: string; approver?: string; amount?: string}) => {
        if (key === 'workflowsEditApprovalsPage.createNewWorkflowDescription') {
            return `Add a new workflow for ${params?.member} with ${params?.approver} as the first approver.`;
        }
        if (key === 'workflowsPage.ifReportIsOver') {
            return `If report is over ${params?.amount}`;
        }
        if (key === 'workflowsApprovalForkPage.overAmount') {
            return `over ${params?.amount}`;
        }
        if (key === 'workflowsEditApprovalsPage.chooseWorkflowDescription') {
            return `${params?.approver} is the first approver in more than one workflow. Choose the one ${params?.member} should join.`;
        }
        if (key === 'workflowsEditApprovalsPage.memberChangeDescription') {
            return `Changing the first approver moves only ${params?.member} to a different workflow.`;
        }
        if (key === 'workflowsEditApprovalsPage.memberNewWorkflowHeader') {
            return 'Add more approvers and confirm.';
        }
        if (key === 'workflowsEditApprovalsPage.memberNewWorkflowDescription') {
            return `${params?.member} will move to this new workflow.`;
        }
        if (key === 'workflowsEditApprovalsPage.memberJoinWorkflowDescription') {
            return `${params?.member} will join this workflow.`;
        }
        return key;
    },
    formatPhoneNumber: (name: string) => name,
    toLocaleOrdinalWithWords: (index: number) => String(index),
    localeCompare: (a: string, b: string) => a.localeCompare(b),
}));
jest.mock('@hooks/useCurrencyList', () => ({useCurrencyListActions: () => ({getCurrencyDecimals: () => 2, convertToDisplayString: () => '$10.00'})}));
let mockShouldUseApprovalWorkflowRules = false;
jest.mock('@hooks/useShouldUseApprovalWorkflowRules', () => () => mockShouldUseApprovalWorkflowRules);
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({login: 'admin@example.com'}));
jest.mock('@hooks/usePersonalDetailsByEmail', () => () => ({[mockAdditionalApproverEmail]: {displayName: 'Additional Approver'}}));
jest.mock('@userActions/Session', () => ({callIfAuthenticated: (callback: () => void) => callback}));
jest.mock('@libs/PolicyUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils'),
    canMemberWrite: () => true,
    shouldHideDynamicExternalWorkflowPeople: () => false,
}));
jest.mock('@libs/WorkflowUtils', () => ({
    ...jest.requireActual<typeof WorkflowUtils>('@libs/WorkflowUtils'),
    isApprovalWorkflowLockedByIntegration: () => false,
}));
jest.mock('@userActions/Workflow', () => ({
    ...jest.requireActual<typeof WorkflowActions>('@userActions/Workflow'),
    removeApprovalWorkflowApprover: jest.fn(),
    clearApprovalWorkflowStepApprover: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn(), goBack: jest.fn(), getActiveRoute: () => 'active-editor-route'}));
jest.mock('@pages/workspace/withPolicyAndFullscreenLoading', () => ({__esModule: true, default: (component: React.ComponentType) => component}));
jest.mock(
    '@pages/workspace/AccessOrNotFoundWrapper',
    () =>
        ({children}: React.PropsWithChildren) =>
            children,
);
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: React.PropsWithChildren) =>
            children,
);
jest.mock(
    '@components/BlockingViews/FullPageNotFoundView',
    () =>
        ({children}: React.PropsWithChildren) =>
            children,
);
jest.mock(
    '@components/FixedFooter',
    () =>
        ({children}: React.PropsWithChildren) =>
            children,
);
jest.mock('@components/AmountFormAdapters/AmountFormInline', () => () => null);
jest.mock('@components/RenderHTML', () => () => null);
// The popover doesn't open in this environment, so the menu shows its items while it's visible
jest.mock('@components/PopoverMenu', () => {
    const {Text} = jest.requireActual<{Text: React.ComponentType<React.PropsWithChildren<{onPress?: () => void}>>}>('react-native');
    return ({isVisible, menuItems}: PopoverMenuProps) =>
        isVisible
            ? menuItems.map((item) => (
                  <Text
                      key={item.text}
                      onPress={() => {
                          item.onSelected?.();
                      }}
                  >
                      {item.text}
                  </Text>
              ))
            : null;
});
jest.mock('@components/UserPill', () => {
    const {Text} = jest.requireActual<{Text: NativeText}>('react-native');
    return ({displayName}: {displayName: string}) => <Text>{displayName}</Text>;
});

const policy = createMock<Policy>({id: policyID, type: CONST.POLICY.TYPE.CORPORATE, outputCurrency: CONST.CURRENCY.USD});

function renderEditor(mode: ApprovalWorkflowEditorMode = CONST.APPROVAL_WORKFLOW.EDITOR_MODE.SIMPLE) {
    return render(
        <ApprovalWorkflowEditor
            suggestedName={undefined}
            approvalWorkflow={mockWorkflow}
            policy={policy}
            policyID={policyID}
            mode={mode}
            onModeChange={jest.fn()}
            ref={null}
        />,
    );
}

beforeEach(() => {
    jest.clearAllMocks();
    mockShouldUseApprovalWorkflowRules = false;
    mockWorkflow = {
        action: CONST.APPROVAL_WORKFLOW.ACTION.EDIT,
        isDefault: false,
        members: [{email: 'member@example.com', displayName: 'Member One'}],
        approvers: [{email: 'approver@example.com', displayName: 'Approver One'}],
        availableMembers: [],
        usedApproverEmails: [],
        originalApprovers: [{email: 'approver@example.com', displayName: 'Approver One'}],
    };
});

describe('Approval workflow editor', () => {
    it('offers creation as a plus-icon row with member-specific supporting copy and a chevron', () => {
        // Given the chooser knows the moved member and selected first approver
        const onSelect = jest.fn();

        // When the creation option is displayed
        const view = render(
            <ChooseMemberApprovalWorkflow
                matches={[]}
                approverName="First Approver"
                memberName="Moving Member"
                onSelect={onSelect}
                onBack={jest.fn()}
            />,
        );

        // Then the row includes its description and navigation icons, and pressing it still starts a new workflow
        expect(screen.getByText('Add a new workflow for Moving Member with First Approver as the first approver.')).toBeOnTheScreen();
        expect(view.UNSAFE_getAllByType(MenuItem.Icon)).toHaveLength(1);
        expect(view.UNSAFE_getAllByType(MenuItem.Chevron)).toHaveLength(1);
        expect(view.UNSAFE_queryAllByType(InlineIcon)).toHaveLength(0);
        fireEvent.press(screen.getByText('workflowsEditApprovalsPage.createNewWorkflow'), pressEvent);
        expect(onSelect).toHaveBeenCalledTimes(1);
        expect(onSelect).toHaveBeenCalledWith();
    });

    it('renders workflow names, ordered conditional chains and radios as immediately selectable rows', () => {
        // Given custom and default destinations, with unsorted submitters and a conditional approver
        const workflow = {
            members: [
                {email: 'z@example.com', displayName: 'Zed'},
                {email: 'a@example.com', displayName: 'Amy'},
            ],
            approvers: [
                {email: 'first@example.com', displayName: 'First'},
                {email: 'next@example.com', displayName: 'Next', overLimitAmount: 1000},
            ],
            isDefault: false,
        };
        const defaultWorkflow = {...workflow, isDefault: true};
        const onSelect = jest.fn();

        // When a custom workflow row is pressed
        const view = render(
            <ChooseMemberApprovalWorkflow
                matches={[workflow, defaultWorkflow]}
                approverName="First"
                memberName="Moving Member"
                onSelect={onSelect}
                onBack={jest.fn()}
            />,
        );
        const workflowButton = screen.getByRole('button', {name: 'Amy, Zed, First › Next (over $10.00)'});
        const accessibilityState: unknown = workflowButton.props.accessibilityState;
        // React Native can include a checked key with an undefined value even for plain buttons.
        const checkedState = typeof accessibilityState === 'object' && accessibilityState !== null && 'checked' in accessibilityState ? accessibilityState.checked : undefined;
        expect(checkedState).toBeUndefined();
        fireEvent.press(workflowButton, pressEvent);

        // Then the whole workflow is selected immediately, with no card or secondary confirmation
        expect(onSelect).toHaveBeenCalledWith(workflow);
        expect(screen.getByText('Amy, Zed')).toBeOnTheScreen();
        expect(screen.getAllByText(/Next \(over \$10\.00\)/)).toHaveLength(2);
        expect(view.UNSAFE_getAllByType(InlineIcon).filter((icon) => icon.props.size === CONST.ICON_SIZE.SMALL)).toHaveLength(2);
        expect(screen.getByTestId('member-workflow-divider')).toBeOnTheScreen();
        expect(view.UNSAFE_getAllByType(RadioButton)).toHaveLength(2);
        for (const radio of view.UNSAFE_getAllByType(RadioButton)) {
            expect(radio.props.accessible).toBe(false);
            expect(radio.props.tabIndex).toBe(-1);
        }
        expect(workflow.members[0].displayName).toBe('Zed');
        fireEvent.press(screen.getByRole('button', {name: 'workspace.common.everyone, First › Next (over $10.00)'}), pressEvent);
        expect(onSelect).toHaveBeenLastCalledWith(defaultWorkflow);
    });

    it('explains which approver has multiple workflows and which member should join', () => {
        // Given a chooser opened for the moved member and their selected first approver
        const onSelect = jest.fn();

        // When the chooser renders below its title
        render(
            <ChooseMemberApprovalWorkflow
                matches={[]}
                approverName="Selected Approver"
                memberName="Moving Member"
                onSelect={onSelect}
                onBack={jest.fn()}
            />,
        );

        // Then the supporting copy identifies both people without selecting a destination
        expect(screen.getByText('Selected Approver is the first approver in more than one workflow. Choose the one Moving Member should join.')).toBeOnTheScreen();
        expect(onSelect).not.toHaveBeenCalled();
    });

    it.each([false, true])('describes a confirmed join and keeps who the workflow applies to read-only (default: %s)', (isDefault) => {
        // Given a member joining an existing workflow from their profile
        mockWorkflow.isDefault = isDefault;
        mockWorkflow.memberWorkflow = {
            policyID,
            member: {email: 'moving@example.com', displayName: 'Moving Member'},
            isConfirmed: true,
            destination: {members: mockWorkflow.members, approvers: [], isDefault},
        };

        // When the editor displays the confirmed destination
        const view = renderEditor();

        // Then the join helper names only the moved member, and who the workflow applies to can't be changed there
        expect(screen.getByText('Moving Member will join this workflow.')).toBeOnTheScreen();
        expect(screen.queryByText('Moving Member will move to this new workflow.')).toBeNull();
        expect(screen.queryByText(/Changing the first approver moves only/)).toBeNull();
        expect(view.UNSAFE_getByType(DropdownFieldRow).props.isInteractive).toBe(false);
        expect(screen.getByText(isDefault ? 'workspace.common.everyone' : 'Member One')).toBeOnTheScreen();
    });

    it.each(['new', 'existing', 'unconfirmed', 'ordinary'] as const)('shows new member workflow copy only for a confirmed new destination (%s)', (state) => {
        // Given a member's draft from their profile, or an ordinary workflow edit, without changing the EDIT action
        if (state !== 'ordinary') {
            mockWorkflow.memberWorkflow = {
                policyID,
                member: {email: 'moving@example.com', displayName: 'Moving Member'},
                isConfirmed: state !== 'unconfirmed',
                destination: state === 'existing' ? {members: mockWorkflow.members, approvers: [], isDefault: false} : undefined,
            };
        }

        // When the editor renders the destination
        renderEditor();

        // Then only a confirmed new workflow gets the heading and supporting copy, naming the moved member
        expect(screen.queryByText('Add more approvers and confirm.') !== null).toBe(state === 'new');
        expect(screen.queryByText('Moving Member will move to this new workflow.') !== null).toBe(state === 'new');
        if (state === 'new') {
            expect(screen.queryByText(/Changing the first approver moves only/)).toBeNull();
        }
    });

    it.each([false, true])('explains the single-member move only before confirmation (default workflow: %s)', (isDefault) => {
        // Given an unconfirmed draft from a member's profile, including when its source is the default workflow
        mockWorkflow.isDefault = isDefault;
        mockWorkflow.memberWorkflow = {
            policyID,
            member: {email: 'moving@example.com', displayName: 'Moving Member'},
            isConfirmed: false,
        };

        // When the editor previews changing the first approver
        const view = renderEditor();

        // Then the helper names only the member being moved, not all workflow members
        const description = 'Changing the first approver moves only Moving Member to a different workflow.';
        expect(screen.getByText(description)).toBeOnTheScreen();

        // When the destination is confirmed
        mockWorkflow = {...mockWorkflow, memberWorkflow: {...mockWorkflow.memberWorkflow, isConfirmed: true}};
        view.rerender(
            <ApprovalWorkflowEditor
                suggestedName={undefined}
                approvalWorkflow={mockWorkflow}
                policy={policy}
                policyID={policyID}
                mode={CONST.APPROVAL_WORKFLOW.EDITOR_MODE.SIMPLE}
                onModeChange={jest.fn()}
                ref={null}
            />,
        );

        // Then the pre-confirmation helper disappears
        expect(screen.queryByText(description)).toBeNull();
    });

    it('names the members and opens the approver picker from the approver chip', () => {
        // Given a workflow with one submitter and one approver
        renderEditor();

        // When the approver chip is pressed
        fireEvent.press(screen.getByRole('button', {name: 'Approver One'}), pressEvent);

        // Then the member is named in the field and the picker opens for the first step, since the chip is how the approver is changed
        expect(screen.getByText('Member One')).toBeOnTheScreen();
        expect(screen.getByText('Approver One')).toBeOnTheScreen();
        expect(screen.getByText('workflowsApprovalPanel.step')).toBeOnTheScreen();
        expect(screen.queryByText(/Changing the first approver moves only/)).toBeNull();
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_APPROVER.getRoute(policyID, 0));
    });

    it('keeps Everyone non-interactive in the default workflow', () => {
        // Given the default workflow whose submitters cannot be changed
        mockWorkflow.isDefault = true;

        // When its rows render
        const view = renderEditor();

        // Then plain-text Everyone keeps its value leaf but cannot be edited
        expect(view.UNSAFE_getAllByType(MenuItem.FieldValue)).toHaveLength(1);
        expect(view.UNSAFE_getByType(MenuItem.FieldValue).props.children).toBe('workspace.common.everyone');
        expect(screen.getByText('workspace.common.everyone')).toBeOnTheScreen();
        expect(screen.queryByRole('button', {name: 'workspace.common.everyone'})).toBeNull();
    });

    it('names every member in the members field', () => {
        // Given several submitters with long names
        mockWorkflow.members = Array.from({length: 7}, (_, index) => ({email: `member${index}@example.com`, displayName: `Member With A Long Display Name ${index}`}));

        // When the editor renders who the workflow applies to
        renderEditor();

        // Then none of them is left out of the field
        const memberNames = mockWorkflow.members.map((member) => member.displayName).join(', ');
        expect(screen.getByText(memberNames)).toBeOnTheScreen();
    });

    it('retains red dots and plain member errors alongside HTML approver errors', () => {
        // Given invalid submitters and a removed approver
        mockWorkflow.errors = {members: 'common.error.fieldRequired'};
        mockWorkflow.approvers = [{email: 'removed@example.com', displayName: 'Removed Approver', isNotWorkspaceMember: true}];

        // When the editor renders validation feedback
        const view = renderEditor();

        // Then errors keep their dots beside the feedback rather than restoring trailing row indicators
        expect(screen.getAllByLabelText('accessibilityHints.error')).toHaveLength(2);
        expect(screen.queryByTestId('menu-item-brick-road-indicator')).toBeNull();
        expect(screen.getByText('common.error.fieldRequired')).toBeOnTheScreen();
        const feedback = view.UNSAFE_getAllByType(FormHelpMessage);
        expect(feedback.find((message) => message.props.message === 'common.error.fieldRequired')?.props.shouldRenderMessageAsHTML).not.toBe(true);
        expect(feedback.find((message) => message.props.message === 'workflowsPage.approverNotWorkspaceMember')?.props.shouldRenderMessageAsHTML).toBe(true);
    });

    it('opens the approver picker for an empty first step of a new workflow', () => {
        // Given an unfinished new workflow whose first step has no approver yet
        mockWorkflow.action = CONST.APPROVAL_WORKFLOW.ACTION.CREATE;
        mockWorkflow.approvers = [undefined];

        // When the step's Add approver button is pressed
        renderEditor();
        fireEvent.press(screen.getByText('workflowsApprovalPanel.addApprover'), pressEvent);

        // Then the picker opens for the first step
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_APPROVER.getRoute(policyID, 0));
    });

    it('opens the condition of a step from its report total line in Advanced', () => {
        // Given a second step that only gets the reports over a set amount
        mockWorkflow.approvers.push({email: mockAdditionalApproverEmail, displayName: 'Additional Approver', overLimitAmount: 1000});

        // When the editor is in Advanced and the step's report total line is pressed
        renderEditor(CONST.APPROVAL_WORKFLOW.EDITOR_MODE.ADVANCED);
        fireEvent.press(screen.getByRole('button', {name: 'If report is over $10.00'}), pressEvent);

        // Then the condition page opens to edit that step's condition rather than to add one
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_APPROVAL_LIMIT.getRoute(policyID, 1, false));
    });

    it('hides the report total conditions in Simple', () => {
        // Given a second step that only gets the reports over a set amount
        mockWorkflow.approvers.push({email: mockAdditionalApproverEmail, displayName: 'Additional Approver', overLimitAmount: 1000});

        // When the editor is in Simple
        renderEditor();

        // Then neither the condition nor a way to add one is shown, since Simple only shows who approves
        expect(screen.queryByRole('button', {name: 'If report is over $10.00'})).toBeNull();
        expect(screen.queryByText('workflowsApprovalLimitPage.addCondition')).toBeNull();
    });

    it('never offers a condition on the first step, even with rules', () => {
        // Given approval workflow rules, which can route the later steps by report total
        mockShouldUseApprovalWorkflowRules = true;

        // When the editor is in Advanced
        renderEditor(CONST.APPROVAL_WORKFLOW.EDITOR_MODE.ADVANCED);

        // Then the first step has no Add condition, since every report goes to the first approver
        expect(screen.queryByText('workflowsApprovalLimitPage.addCondition')).toBeNull();
    });

    it('only offers to delete the steps after the first one', () => {
        // Given a workflow with a second step
        mockWorkflow.approvers.push({email: mockAdditionalApproverEmail, displayName: 'Additional Approver'});

        // When the editor renders both steps
        const view = renderEditor();

        // Then only the second step has a menu, since every workflow needs a first step
        expect(view.UNSAFE_getAllByType(ThreeDotsMenu)).toHaveLength(1);
    });

    it('deletes a later step from its menu', async () => {
        // Given a workflow with a second step
        mockWorkflow.approvers.push({email: mockAdditionalApproverEmail, displayName: 'Additional Approver'});
        renderEditor();

        // When the admin picks Delete step from the second step's menu
        fireEvent.press(screen.getByLabelText('common.more'), pressEvent);
        fireEvent.press(await screen.findByText('workflowsApprovalPanel.deleteStep'));

        // Then that step is taken out of the workflow
        expect(removeApprovalWorkflowApprover).toHaveBeenCalledWith({approverIndex: 1, currentApprovalWorkflow: mockWorkflow});
        expect(clearApprovalWorkflowStepApprover).not.toHaveBeenCalled();
    });

    it('offers to edit and delete a later step with a condition, and hides Edit condition in Simple', async () => {
        // Given a second step that only gets the reports over an amount
        mockWorkflow.approvers.push({email: mockAdditionalApproverEmail, displayName: 'Additional Approver', overLimitAmount: 1000});

        // When its menu is opened in Advanced
        const view = renderEditor(CONST.APPROVAL_WORKFLOW.EDITOR_MODE.ADVANCED);
        fireEvent.press(screen.getByLabelText('common.more'), pressEvent);

        // Then it offers both actions
        expect(await screen.findByText('workflowsApprovalLimitPage.editCondition')).toBeOnTheScreen();
        expect(screen.getByText('workflowsApprovalPanel.deleteStep')).toBeOnTheScreen();

        // When the editor switches to Simple, which hides the conditions
        view.rerender(
            <ApprovalWorkflowEditor
                suggestedName={undefined}
                approvalWorkflow={mockWorkflow}
                policy={policy}
                policyID={policyID}
                mode={CONST.APPROVAL_WORKFLOW.EDITOR_MODE.SIMPLE}
                onModeChange={jest.fn()}
                ref={null}
            />,
        );

        // Then the menu only offers to delete the step
        expect(screen.queryByText('workflowsApprovalLimitPage.editCondition')).toBeNull();
        expect(screen.getByText('workflowsApprovalPanel.deleteStep')).toBeOnTheScreen();
    });

    it('empties a step without removing it when the approver is removed from its chip', () => {
        // Given a workflow with a second step
        mockWorkflow.approvers.push({email: mockAdditionalApproverEmail, displayName: 'Additional Approver'});
        renderEditor();

        // When the admin presses the remove button on the second approver's chip
        const removeButtons = screen.getAllByRole('button', {name: 'workflowsApprovalPanel.removeApprover'});
        expect(removeButtons).toHaveLength(2);
        fireEvent.press(removeButtons[1], pressEvent);

        // Then only the approver is taken off, so the step stays in place for a new approver
        expect(clearApprovalWorkflowStepApprover).toHaveBeenCalledWith({approverIndex: 1, currentApprovalWorkflow: mockWorkflow});
        expect(removeApprovalWorkflowApprover).not.toHaveBeenCalled();
    });

    it("keeps the first approver's remove button off when editing from a member's profile", () => {
        // Given a workflow with a second step, opened from a member's profile
        mockWorkflow.approvers.push({email: mockAdditionalApproverEmail, displayName: 'Additional Approver'});
        mockWorkflow.memberWorkflow = {
            policyID,
            member: {email: 'moving@example.com', displayName: 'Moving Member'},
            isConfirmed: false,
        };

        // When the editor renders
        renderEditor();

        // Then only the second step can be emptied, since emptying the first one and picking again would move the member to a new workflow without the later steps
        const removeButtons = screen.getAllByRole('button', {name: 'workflowsApprovalPanel.removeApprover'});
        expect(removeButtons).toHaveLength(1);
        fireEvent.press(removeButtons[0], pressEvent);
        expect(clearApprovalWorkflowStepApprover).toHaveBeenCalledWith({approverIndex: 1, currentApprovalWorkflow: mockWorkflow});
    });

    it('comes back to the open editor after upgrading from Advanced on a Collect workspace', () => {
        // Given a Collect workspace whose draft first approver no longer matches the editor's route, as after picking a new first approver from a member's profile
        mockWorkflow.originalApprovers = [{email: 'new-first@example.com', displayName: 'New First'}];
        render(
            <ApprovalWorkflowEditor
                suggestedName={undefined}
                approvalWorkflow={mockWorkflow}
                policy={{...policy, type: CONST.POLICY.TYPE.TEAM}}
                policyID={policyID}
                mode={CONST.APPROVAL_WORKFLOW.EDITOR_MODE.SIMPLE}
                onModeChange={jest.fn()}
                ref={null}
            />,
        );

        // When the admin picks Advanced
        fireEvent.press(screen.getByRole('tab', {name: 'workflowsApprovalPanel.advanced'}), pressEvent);

        // Then the upgrade returns to the editor that is open, so a second editor isn't stacked on top of it
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_UPGRADE.getRoute(policyID, CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvals.alias, 'active-editor-route'));
    });
});
