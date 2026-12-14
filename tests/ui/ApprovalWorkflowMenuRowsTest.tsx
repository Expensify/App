/** The approval workflow editor's fields and step cards keep their navigation, step actions and error feedback. */
import {fireEvent, render, screen} from '@testing-library/react-native';

import FormHelpMessage from '@components/FormHelpMessage';
import MenuItem from '@components/MenuItem';
import type {PopoverMenuProps} from '@components/PopoverMenu';
import ThreeDotsMenu from '@components/ThreeDotsMenu';

import Navigation from '@libs/Navigation/Navigation';
import type * as WorkflowUtils from '@libs/WorkflowUtils';

import ApprovalWorkflowEditor from '@pages/workspace/workflows/approvals/ApprovalWorkflowEditor';
import type {ApprovalWorkflowEditorMode} from '@pages/workspace/workflows/approvals/ApprovalWorkflowEditor';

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
    translate: (key: string) => key,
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
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn(), goBack: jest.fn()}));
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
    it('names the members and opens the approver picker from the approver chip', () => {
        // Given a workflow with one submitter and one approver
        renderEditor();

        // When the approver chip is pressed
        fireEvent.press(screen.getByRole('button', {name: 'Approver One'}), pressEvent);

        // Then the member is named in the field and the picker opens for the first step, since the chip is how the approver is changed
        expect(screen.getByText('Member One')).toBeOnTheScreen();
        expect(screen.getByText('Approver One')).toBeOnTheScreen();
        expect(screen.getByText('workflowsApprovalPanel.step')).toBeOnTheScreen();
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
        expect(screen.getAllByLabelText(CONST.ACCESSIBILITY_LABELS.ERROR)).toHaveLength(2);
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
        fireEvent.press(screen.getByRole('button', {name: 'workflowsPage.ifReportIsOver'}), pressEvent);

        // Then the condition page opens to edit that step's condition rather than to add one
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_APPROVAL_LIMIT.getRoute(policyID, 1, false));
    });

    it('hides the report total conditions in Simple', () => {
        // Given a second step that only gets the reports over a set amount
        mockWorkflow.approvers.push({email: mockAdditionalApproverEmail, displayName: 'Additional Approver', overLimitAmount: 1000});

        // When the editor is in Simple
        renderEditor();

        // Then neither the condition nor a way to add one is shown, since Simple only shows who approves
        expect(screen.queryByRole('button', {name: 'workflowsPage.ifReportIsOver'})).toBeNull();
        expect(screen.queryByText('workflowsApprovalLimitPage.addCondition')).toBeNull();
    });

    it.each([
        ['a custom workflow', false, true],
        ['the default workflow', true, false],
    ])('with rules, offers a condition on the first step of %s only when it is not the default workflow', (_description, isDefault, shouldOfferCondition) => {
        // Given approval workflow rules, which can route the first step by report total
        mockShouldUseApprovalWorkflowRules = true;
        mockWorkflow.isDefault = isDefault;

        // When the editor is in Advanced
        renderEditor(CONST.APPROVAL_WORKFLOW.EDITOR_MODE.ADVANCED);

        // Then the default workflow's first step can't get a condition, since its approver is the workspace's default approver
        expect(!!screen.queryByText('workflowsApprovalLimitPage.addCondition')).toBe(shouldOfferCondition);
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
});
