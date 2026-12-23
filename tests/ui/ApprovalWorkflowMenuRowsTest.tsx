/** Approval rows keep their pills, navigation and error feedback when composed. */
import {fireEvent, render, screen} from '@testing-library/react-native';

import FormHelpMessage from '@components/FormHelpMessage';
import InlineIcon from '@components/Icon/InlineIcon';
import MenuItem from '@components/MenuItem';
import RadioButton from '@components/RadioButton';

import Navigation from '@libs/Navigation/Navigation';
import type * as WorkflowUtils from '@libs/WorkflowUtils';

import ApprovalWorkflowEditor from '@pages/workspace/workflows/approvals/ApprovalWorkflowEditor';
import ChooseMemberApprovalWorkflow from '@pages/workspace/workflows/approvals/ChooseMemberApprovalWorkflow';
import WorkspaceWorkflowsApprovalsApprovalLimitPage from '@pages/workspace/workflows/approvals/WorkspaceWorkflowsApprovalsApprovalLimitPage';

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
jest.mock('@hooks/useShouldUseApprovalWorkflowRules', () => () => false);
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
jest.mock('@components/UserPill', () => {
    const {Text} = jest.requireActual<{Text: NativeText}>('react-native');
    return ({displayName}: {displayName: string}) => <Text>{displayName}</Text>;
});

const policy = createMock<Policy>({id: policyID, type: CONST.POLICY.TYPE.CORPORATE, outputCurrency: CONST.CURRENCY.USD});

function renderEditor(editorPolicy: Policy = policy) {
    return render(
        <ApprovalWorkflowEditor
            approvalWorkflow={mockWorkflow}
            policy={editorPolicy}
            policyID={policyID}
            ref={null}
        />,
    );
}

function renderLimitPage(approverIndex = 0) {
    return render(
        <WorkspaceWorkflowsApprovalsApprovalLimitPage
            {...createMock<React.ComponentProps<typeof WorkspaceWorkflowsApprovalsApprovalLimitPage>>({route: {params: {policyID, approverIndex}}})}
            {...{policy}}
        />,
    );
}

beforeEach(() => {
    jest.clearAllMocks();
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

describe('Approval workflow composed rows', () => {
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

    it.each([false, true])('describes a confirmed join and keeps destination submitters read-only (default: %s)', (isDefault) => {
        // Given a member joining an existing workflow whose submitters are not the moved member
        mockWorkflow.isDefault = isDefault;
        mockWorkflow.memberWorkflow = {
            policyID,
            member: {email: 'moving@example.com', displayName: 'Moving Member'},
            isConfirmed: true,
            destination: {members: mockWorkflow.members, approvers: [], isDefault},
        };

        // When the editor displays the confirmed destination
        const view = renderEditor();

        // Then the join helper names only the moved member, and Expenses from cannot be edited
        expect(screen.getByText('Moving Member will join this workflow.')).toBeOnTheScreen();
        expect(screen.queryByText('Moving Member will move to this new workflow.')).toBeNull();
        expect(screen.queryByText(/Changing the first approver moves only/)).toBeNull();
        const expensesFromRow = view.UNSAFE_getAllByType(MenuItem.Root).at(0);
        expect(expensesFromRow?.props.onPress).toBeUndefined();
        expect(expensesFromRow?.findAll((node) => node.type === MenuItem.Chevron)).toHaveLength(0);
        expect(screen.queryByRole('button', {name: isDefault ? 'workspace.common.everyone' : 'Member One'})).toBeNull();
    });

    it.each(['new', 'existing', 'unconfirmed', 'ordinary'] as const)('shows new member workflow copy only for a confirmed new destination (%s)', (state) => {
        // Given a Members edit draft, or an ordinary workflow edit, without changing the EDIT action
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
        expect(screen.queryByText('workflowsCreateApprovalsPage.header')).toBeNull();
        if (state === 'new') {
            expect(screen.queryByText(/Changing the first approver moves only/)).toBeNull();
            expect(screen.queryByRole('button', {name: 'Member One'})).toBeNull();
        }
    });

    it.each([false, true])('explains the single-member move only before confirmation (default workflow: %s)', (isDefault) => {
        // Given an unconfirmed Members draft, including when its source is the default workflow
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
                approvalWorkflow={mockWorkflow}
                policy={policy}
                policyID={policyID}
                ref={null}
            />,
        );

        // Then the pre-confirmation helper disappears
        expect(screen.queryByText(description)).toBeNull();
    });

    it('keeps member and approver pills outside text value leaves with readable names and edit navigation', () => {
        // Given a workflow with one submitter and one approver
        const view = renderEditor();

        // When the approver row is pressed
        fireEvent.press(screen.getByRole('button', {name: 'Approver One'}), pressEvent);

        // Then pills avoid native text attachment clipping while their rows retain accessible names
        expect(view.UNSAFE_queryAllByType(MenuItem.FieldValue)).toHaveLength(0);
        expect(screen.getByRole('button', {name: 'Member One'})).toBeOnTheScreen();
        expect(screen.getByRole('button', {name: 'Approver One'})).toBeOnTheScreen();
        expect(screen.getByText('Member One')).toBeOnTheScreen();
        expect(screen.getByText('Approver One')).toBeOnTheScreen();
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

    it('allows multiple long-name member pills to wrap outside text value leaves', () => {
        // Given several submitters whose real UserPills container can wrap on a narrow screen
        mockWorkflow.members = Array.from({length: 7}, (_, index) => ({email: `member${index}@example.com`, displayName: `Member With A Long Display Name ${index}`}));

        // When the editor composes the member value
        const view = renderEditor();

        // Then every visible pill is retained and the value does not truncate its wrapping container
        expect(view.UNSAFE_queryAllByType(MenuItem.FieldValue)).toHaveLength(0);
        for (const member of mockWorkflow.members) {
            expect(screen.getByText(member.displayName)).toBeOnTheScreen();
        }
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

    it('preserves an empty approver field and the create-flow selector', () => {
        // Given an unfinished new workflow
        mockWorkflow.action = CONST.APPROVAL_WORKFLOW.ACTION.CREATE;
        mockWorkflow.approvers = [undefined];

        // When its empty approver row is pressed
        const view = renderEditor();
        fireEvent.press(screen.getByRole('button', {name: 'workflowsPage.approver'}), pressEvent);

        // Then the empty value remains a named placeholder, and selection goes to the first approver step
        expect(view.UNSAFE_queryAllByType(MenuItem.FieldValue)).toHaveLength(0);
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_APPROVER.getRoute(policyID, 0));
    });

    it('keeps the shared-workflow hint as a press target for editing its approver', () => {
        // Given an approver who is also used by another workflow
        mockWorkflow.usedApproverEmails = ['approver@example.com'];
        renderEditor();

        // When the admin presses the hint rather than the pill
        fireEvent.press(screen.getByText('workflowsPage.approverInMultipleWorkflows'), pressEvent);

        // Then the existing approver editor still opens
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_APPROVER.getRoute(policyID, 0));
    });

    it('preserves the primary approver change action in the redesigned editor', () => {
        // Given an existing workflow with its primary approver
        renderLimitPage();

        // When the named primary approver is pressed
        fireEvent.press(screen.getByRole('button', {name: 'Approver One'}), pressEvent);

        // Then the current approver-change route opens without restoring the removed over-limit picker
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_APPROVER_CHANGE.getRoute(policyID, 0));
    });

    it('retains conditional approver titles and edit navigation', () => {
        // Given an additional approver who only receives reports over a set amount
        mockWorkflow.approvers.push({email: 'additional@example.com', displayName: 'Additional Approver', overLimitAmount: 1000});

        // When the composed additional approver row is pressed
        renderEditor();
        fireEvent.press(screen.getByRole('button', {name: 'Additional Approver'}), pressEvent);

        // Then the new conditional title and approval-limit destination are retained
        expect(screen.getByText('If report is over $10.00')).toBeOnTheScreen();
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_APPROVAL_LIMIT.getRoute(policyID, 1));
    });

    it('opens an over-limit approver of a new workflow to edit them rather than to pick them again', () => {
        // Given a new workflow whose second approver only receives reports over a set amount and is followed by a final approver
        mockWorkflow.action = CONST.APPROVAL_WORKFLOW.ACTION.CREATE;
        mockWorkflow.approvers.push(
            {email: mockAdditionalApproverEmail, displayName: 'Additional Approver', overLimitAmount: 1000},
            {email: 'final@example.com', displayName: 'Final Approver'},
        );

        // When the admin goes back to the over-limit approver's row
        renderEditor();
        fireEvent.press(screen.getByRole('button', {name: 'Additional Approver'}), pressEvent);

        // Then their approval limit page opens, the same way as in an existing workflow, instead of the approver picker
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_APPROVAL_LIMIT.getRoute(policyID, 1));
    });

    it('does not restore the removed additional-approver picker when the primary approver is missing', () => {
        // Given an edit flow with an unselected primary approver
        mockWorkflow.approvers = [undefined];

        // When the redesigned approval-limit editor renders
        const view = renderLimitPage();

        // Then only the primary approver field remains, without an obsolete disabled picker
        expect(view.UNSAFE_getAllByType(MenuItem.Root)).toHaveLength(1);
        expect(screen.queryByText('workflowsApprovalLimitPage.additionalApproverLabel')).toBeNull();
    });

    it('lets the admin change only the first approver when a Merge HR integration routes approvals by manager', () => {
        // Given a BambooHR manager-mode workspace, whose own settings pick the final approver after the admin's choice
        const hrManagerPolicy = createMock<Policy>({
            ...policy,
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {
                    config: {integration: 'bamboohr', approvalMode: CONST.MERGE.APPROVAL_MODE.MANAGER, finalApprover: 'final@example.com', groups: []},
                },
            },
        });
        mockWorkflow.approvers.push({email: 'final@example.com', displayName: 'Final Approver'});

        // When the admin presses the final approver's row
        renderEditor(hrManagerPolicy);
        fireEvent.press(screen.getByText('Final Approver'), pressEvent);

        // Then nothing opens and no further approver can be added, since the HR settings own the rest of the chain
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(screen.queryByText('workflowsCreateApprovalsPage.additionalApprover')).toBeNull();

        // When the admin presses the first approver's row
        fireEvent.press(screen.getByRole('button', {name: 'Approver One'}), pressEvent);

        // Then its picker opens as usual
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_APPROVER.getRoute(policyID, 0));
    });
});
