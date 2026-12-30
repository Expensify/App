import {act, renderHook} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {INITIAL_APPROVAL_WORKFLOW} from '@libs/WorkflowUtils';

import useConfirmApprovalWorkflowMembersChange from '@pages/workspace/workflows/approvals/builder/useConfirmApprovalWorkflowMembersChange';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import type {ReactNode} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import {translateLocal} from '../../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const mockShowConfirmModal = jest.fn<Promise<{action: string}>, [{title: string; prompt: string}]>(() => Promise.resolve({action: 'CONFIRM'}));
jest.mock('@hooks/useConfirmModal', () => ({
    __esModule: true,
    default: () => ({showConfirmModal: mockShowConfirmModal}),
}));

const POLICY_ID = 'members-change-test-policy';
const ALICE_EMAIL = 'alice@example.com';
const BOB_EMAIL = 'bob@example.com';
const CAROL_EMAIL = 'carol@example.com';
const DAVE_EMAIL = 'dave@example.com';

/** A workspace where Alice is the default approver and Bob is in Carol's workflow */
const policy: Policy = {
    id: POLICY_ID,
    name: 'Test Workspace',
    type: CONST.POLICY.TYPE.CORPORATE,
    role: CONST.POLICY.ROLE.ADMIN,
    owner: ALICE_EMAIL,
    approver: ALICE_EMAIL,
    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
    outputCurrency: CONST.CURRENCY.USD,
    employeeList: {
        [ALICE_EMAIL]: {email: ALICE_EMAIL, submitsTo: ALICE_EMAIL},
        [BOB_EMAIL]: {email: BOB_EMAIL, submitsTo: CAROL_EMAIL},
        [CAROL_EMAIL]: {email: CAROL_EMAIL, submitsTo: ALICE_EMAIL},
        [DAVE_EMAIL]: {email: DAVE_EMAIL, submitsTo: ALICE_EMAIL},
    },
};

function wrapper({children}: {children: ReactNode}) {
    return <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>{children}</ComposeProviders>;
}

describe('useConfirmApprovalWorkflowMembersChange', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockShowConfirmModal.mockClear();
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
            await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, {...INITIAL_APPROVAL_WORKFLOW, policyID: POLICY_ID});
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('warns about a member already in another workflow even when they are not the first one added', async () => {
        // Given a new workflow, and the hook that confirms its member changes
        const {result} = renderHook(() => useConfirmApprovalWorkflowMembersChange(policy), {wrapper});
        await waitForBatchedUpdatesWithAct();

        // When the admin applies Dave, who is in no workflow, together with Bob, who is in Carol's
        let isConfirmed = false;
        await act(async () => {
            isConfirmed = await result.current(
                [],
                [
                    {login: DAVE_EMAIL, text: 'dave'},
                    {login: BOB_EMAIL, text: 'bob'},
                ],
            );
        });

        // Then the admin is asked about moving Bob, and the change goes ahead once they agree
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        expect(mockShowConfirmModal).toHaveBeenCalledWith(expect.objectContaining({title: translateLocal('workflowsExpensesFromPage.memberAlreadyInWorkflowTitle')}));
        expect(mockShowConfirmModal.mock.calls.at(0)?.[0].prompt).toContain('bob');
        expect(isConfirmed).toBe(true);
    });

    it('warns about a member swapped in for another, even though the member count stays the same', async () => {
        // Given a new workflow for Dave, and the hook that confirms its member changes
        const {result} = renderHook(() => useConfirmApprovalWorkflowMembersChange(policy), {wrapper});
        await waitForBatchedUpdatesWithAct();

        // When the admin unchecks Dave and applies Bob, who is in Carol's workflow
        await act(async () => {
            await result.current([{login: DAVE_EMAIL, text: 'dave'}], [{login: BOB_EMAIL, text: 'bob'}]);
        });

        // Then the admin is asked about moving Bob
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        expect(mockShowConfirmModal.mock.calls.at(0)?.[0].prompt).toContain('bob');
    });

    it('stops the whole change when the admin declines moving one of the members', async () => {
        // Given the admin will decline the warning
        mockShowConfirmModal.mockImplementationOnce(() => Promise.resolve({action: 'CLOSE'}));
        const {result} = renderHook(() => useConfirmApprovalWorkflowMembersChange(policy), {wrapper});
        await waitForBatchedUpdatesWithAct();

        // When the admin applies Dave together with Bob, who is in Carol's workflow
        let isConfirmed = true;
        await act(async () => {
            isConfirmed = await result.current(
                [],
                [
                    {login: DAVE_EMAIL, text: 'dave'},
                    {login: BOB_EMAIL, text: 'bob'},
                ],
            );
        });

        // Then neither member is applied
        expect(isConfirmed).toBe(false);
    });
});
