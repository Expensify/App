/** Merge HR manager mode warns before a workflow save stops the HR sync from updating members' approvers. */
import {renderHook} from '@testing-library/react-native';

import {ModalActions} from '@components/Modal/Global/ModalContext';

import useConfirmStopSyncingApprovers from '@hooks/useConfirmStopSyncingApprovers';
import useShouldUseApprovalWorkflowRules from '@hooks/useShouldUseApprovalWorkflowRules';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import type {ValueOf} from 'type-fest';

import createMock from '../utils/createMock';

const mockShowConfirmModal = jest.fn();

jest.mock('@hooks/useConfirmModal', () => () => ({showConfirmModal: mockShowConfirmModal}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string, params?: Record<string, unknown>) => (params ? `${key} ${JSON.stringify(params)}` : key)}));
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: () => true}));

const managerEmail = 'manager@example.com';
const newApproverEmail = 'new@example.com';
const finalApproverEmail = 'final@example.com';
const memberOneEmail = 'one@example.com';
const memberTwoEmail = 'two@example.com';
const memberThreeEmail = 'three@example.com';

function buildPolicy(approvalMode: ValueOf<typeof CONST.MERGE.APPROVAL_MODE>): Policy {
    return createMock<Policy>({
        id: 'stop-syncing-approvers',
        connections: {
            [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {config: {integration: 'bamboohr', approvalMode, finalApprover: finalApproverEmail, groups: []}},
        },
        employeeList: {
            [memberOneEmail]: {email: memberOneEmail, submitsTo: managerEmail},
            [memberTwoEmail]: {email: memberTwoEmail, submitsTo: managerEmail},
            [memberThreeEmail]: {email: memberThreeEmail, submitsTo: newApproverEmail},
        },
    });
}

function buildWorkflow(memberEmails: string[]) {
    return {
        members: memberEmails.map((email) => ({email, displayName: email})),
        approvers: [
            {email: newApproverEmail, displayName: newApproverEmail},
            {email: finalApproverEmail, displayName: finalApproverEmail},
        ],
    };
}

describe('useConfirmStopSyncingApprovers', () => {
    beforeEach(() => {
        mockShowConfirmModal.mockReset();
    });

    it('names the one member whose approver the save moves', async () => {
        // Given a manager-mode workspace where only one@example.com's approver changes, since three@example.com already submits to the new approver
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});
        const {result} = renderHook(() => useConfirmStopSyncingApprovers());

        // When the admin saves
        const shouldSave = await result.current({approvalWorkflow: buildWorkflow([memberOneEmail, memberThreeEmail]), policy: buildPolicy(CONST.MERGE.APPROVAL_MODE.MANAGER)});

        // Then the warning names that member and the save goes ahead once confirmed
        expect(shouldSave).toBe(true);
        expect(mockShowConfirmModal).toHaveBeenCalledWith(
            expect.objectContaining({
                title: 'workflowsEditApprovalsPage.stopSyncingApproverTitle',
                prompt: expect.stringContaining('"memberName":"one@example.com"') as unknown,
            }),
        );
    });

    it('counts the members whose approver the save moves and stops the save when cancelled', async () => {
        // Given a manager-mode workspace where two members' approvers change and one leaves the workflow
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CLOSE});
        const {result} = renderHook(() => useConfirmStopSyncingApprovers());

        // When the admin saves and then cancels the warning
        const shouldSave = await result.current({
            approvalWorkflow: buildWorkflow([memberOneEmail, memberTwoEmail]),
            membersToRemove: [{email: memberThreeEmail, displayName: memberThreeEmail}],
            policy: buildPolicy(CONST.MERGE.APPROVAL_MODE.MANAGER),
        });

        // Then the warning counts all three members and nothing is saved
        expect(shouldSave).toBe(false);
        expect(mockShowConfirmModal).toHaveBeenCalledWith(
            expect.objectContaining({
                title: 'workflowsEditApprovalsPage.stopSyncingApproversTitle',
                prompt: expect.stringContaining('"count":3') as unknown,
            }),
        );
    });

    it.each([
        ['another approval mode', CONST.MERGE.APPROVAL_MODE.BASIC, [memberOneEmail]],
        ['no approver change', CONST.MERGE.APPROVAL_MODE.MANAGER, [memberThreeEmail]],
    ])('saves without a warning for %s', async (_, approvalMode, memberEmails) => {
        // Given a save that leaves every synced approver alone, or a mode where the sync doesn't own single approvers
        const {result} = renderHook(() => useConfirmStopSyncingApprovers());

        // When the admin saves
        const shouldSave = await result.current({approvalWorkflow: buildWorkflow(memberEmails), policy: buildPolicy(approvalMode)});

        // Then the save goes ahead without asking
        expect(shouldSave).toBe(true);
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
    });
});

describe('useShouldUseApprovalWorkflowRules', () => {
    it.each([
        [CONST.MERGE.APPROVAL_MODE.MANAGER, false],
        [CONST.MERGE.APPROVAL_MODE.BASIC, true],
    ])('in Merge HR %s mode with the beta on returns %s', (approvalMode, expected) => {
        // Given the multiple approvers beta, and a Merge HR mode that does or doesn't sync each member's approver into employeeList
        const policy = buildPolicy(approvalMode);

        // When the hook decides where workflows live
        const {result} = renderHook(() => useShouldUseApprovalWorkflowRules(policy));

        // Then manager mode keeps them in employeeList, where the sync writes them
        expect(result.current).toBe(expected);
    });
});
