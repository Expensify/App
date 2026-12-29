import {act, renderHook} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalActions} from '@components/Modal/Global/ModalContext';

import useRemoveMembersConfirmation, {REMOVE_MEMBERS_MODAL_ID} from '@hooks/useRemoveMembersConfirmation';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

type ConfirmModalOptions = {onModalHide?: () => void; shouldPreventDismissWhileLoading?: boolean};

const mockShowConfirmModal = jest.fn<Promise<{action: string}>, [ConfirmModalOptions]>();
const mockCloseModalByID = jest.fn();

jest.mock('@hooks/useConfirmModal', () =>
    jest.fn().mockImplementation(() => ({
        showConfirmModal: mockShowConfirmModal,
        closeModal: jest.fn(),
        closeModalByID: mockCloseModalByID,
    })),
);

jest.mock('@libs/actions/Policy/Member', () => ({
    clearBlockedMemberRemoval: jest.fn(),
    removeMembers: jest.fn(),
}));

const BLOCKED_EMAIL = 'blocked@example.com';
const REMOVED_EMAIL = 'removed@example.com';
const POLICY: Policy = {
    ...createRandomPolicy(1),
    areExpensifyCardsEnabled: true,
    employeeList: {[BLOCKED_EMAIL]: {email: BLOCKED_EMAIL}, [REMOVED_EMAIL]: {email: REMOVED_EMAIL}},
};

type HookProps = {currentPolicy: Policy; onMembersRemoved?: (removedEmails: string[]) => void};

/** Opens the Remove modal for the given members, confirms it, and returns the hook and the modal's options */
async function confirmRemoval(memberEmails: string[], initialProps: HookProps = {currentPolicy: POLICY}) {
    const hook = renderHook(({currentPolicy, onMembersRemoved}: HookProps) => useRemoveMembersConfirmation(currentPolicy, {[BLOCKED_EMAIL]: 2, [REMOVED_EMAIL]: 3}, {onMembersRemoved}), {
        wrapper: LocaleContextProvider,
        initialProps,
    });
    await waitForBatchedUpdatesWithAct();

    await act(async () => {
        await hook.result.current({title: 'Remove member', prompt: 'Remove them?'}, memberEmails, () => {
            Onyx.set(ONYXKEYS.RAM_ONLY_IS_REMOVING_WORKSPACE_MEMBERS, true);
        });
    });
    await waitForBatchedUpdatesWithAct();

    return {hook, removeModalOptions: mockShowConfirmModal.mock.calls.at(0)?.at(0)};
}

/** Sends back the server's response saying the member couldn't be removed because of their Expensify Card expenses */
async function respondWithBlockedMember() {
    await act(async () => {
        await Onyx.set(ONYXKEYS.BLOCKED_MEMBER_REMOVAL, {policyID: POLICY.id, emails: [BLOCKED_EMAIL]});
        await Onyx.set(ONYXKEYS.RAM_ONLY_IS_REMOVING_WORKSPACE_MEMBERS, false);
    });
    await waitForBatchedUpdatesWithAct();
}

describe('useRemoveMembersConfirmation', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});
        await act(async () => {
            await Onyx.clear();
        });
    });

    it("keeps the Remove modal open until the server responds, so the admin can't leave before it does", async () => {
        // Given a workspace with Expensify Cards, where the server's response decides whether to ask to submit and remove
        // When the admin confirms removing a member
        const {removeModalOptions} = await confirmRemoval([BLOCKED_EMAIL]);

        // Then the Remove modal can't be dismissed while it waits
        expect(removeModalOptions?.shouldPreventDismissWhileLoading).toBe(true);
    });

    it('asks to submit and remove when the server blocks the removal', async () => {
        // Given the admin confirmed removing a member on a workspace with Expensify Cards
        await confirmRemoval([BLOCKED_EMAIL]);

        // When the server says the member's Expensify Card expenses blocked the removal
        await respondWithBlockedMember();

        // Then the Remove modal is closed and the admin is asked to submit the expenses and remove the member
        expect(mockCloseModalByID).toHaveBeenCalledWith(REMOVE_MEMBERS_MODAL_ID);
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(2);
    });

    it("doesn't ask to submit and remove when the admin closed the Remove modal while it was waiting", async () => {
        // Given the admin confirmed removing a member on a workspace with Expensify Cards
        const {removeModalOptions} = await confirmRemoval([BLOCKED_EMAIL]);

        // When the admin closes the Remove modal before the server says the removal was blocked
        act(() => removeModalOptions?.onModalHide?.());
        await respondWithBlockedMember();

        // Then no other modal is closed and the admin isn't asked anything else, because they backed out
        expect(mockCloseModalByID).not.toHaveBeenCalled();
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
    });

    it('runs onMembersRemoved before removing the members when the removal cannot be blocked', async () => {
        // Given a workspace without Expensify Cards, where nothing can block the removal
        const onMembersRemoved = jest.fn();
        const removeSelectedMembers = jest.fn();
        const policy = {...POLICY, areExpensifyCardsEnabled: false};
        const {result} = renderHook(() => useRemoveMembersConfirmation(policy, {}, {onMembersRemoved}), {wrapper: LocaleContextProvider});
        await waitForBatchedUpdatesWithAct();

        // When the admin confirms removing the members
        await act(async () => {
            await result.current({title: 'Remove member', prompt: 'Remove them?'}, [BLOCKED_EMAIL, REMOVED_EMAIL], removeSelectedMembers);
        });

        // Then onMembersRemoved runs right away for all of them, before the removal request is made
        expect(onMembersRemoved).toHaveBeenCalledWith([BLOCKED_EMAIL, REMOVED_EMAIL]);
        expect(onMembersRemoved.mock.invocationCallOrder.at(0)).toBeLessThan(removeSelectedMembers.mock.invocationCallOrder.at(0) ?? 0);
    });

    it('runs onMembersRemoved only for the members the server removed', async () => {
        // Given the admin confirmed removing two members on a workspace with Expensify Cards
        const onMembersRemovedBeforeRemoval = jest.fn();
        const {hook} = await confirmRemoval([BLOCKED_EMAIL, REMOVED_EMAIL], {currentPolicy: POLICY, onMembersRemoved: onMembersRemovedBeforeRemoval});
        expect(onMembersRemovedBeforeRemoval).not.toHaveBeenCalled();

        // When the server removes one member and blocks the other, and the admin confirms "Submit and remove"
        const onMembersRemovedAfterRemoval = jest.fn();
        hook.rerender({currentPolicy: {...POLICY, employeeList: {[BLOCKED_EMAIL]: {email: BLOCKED_EMAIL}}}, onMembersRemoved: onMembersRemovedAfterRemoval});
        await respondWithBlockedMember();

        // Then the removed member goes to the callback from before the removal, since it works out the changes from the workspace as it was.
        // The blocked member isn't passed to any callback yet, because submitting their expenses can still fail.
        expect(onMembersRemovedBeforeRemoval).toHaveBeenCalledTimes(1);
        expect(onMembersRemovedBeforeRemoval).toHaveBeenCalledWith([REMOVED_EMAIL]);
        expect(onMembersRemovedAfterRemoval).not.toHaveBeenCalled();
    });

    it('runs the latest onMembersRemoved after Submit and remove', async () => {
        // Given the server removed one member and blocked the other, and "Submit and remove" is waiting for the admin
        let answerSubmitAndRemove: (result: {action: string}) => void = () => {};
        mockShowConfirmModal.mockResolvedValueOnce({action: ModalActions.CONFIRM}).mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    answerSubmitAndRemove = resolve;
                }),
        );
        const blockedPolicy = {...POLICY, employeeList: {[BLOCKED_EMAIL]: {email: BLOCKED_EMAIL}}};
        const onMembersRemovedWhenAsked = jest.fn();
        const {hook} = await confirmRemoval([BLOCKED_EMAIL, REMOVED_EMAIL]);
        hook.rerender({currentPolicy: blockedPolicy, onMembersRemoved: onMembersRemovedWhenAsked});
        await respondWithBlockedMember();

        // When the workflows change while the admin decides, and the admin confirms "Submit and remove"
        const onMembersRemovedWhenConfirmed = jest.fn();
        hook.rerender({currentPolicy: blockedPolicy, onMembersRemoved: onMembersRemovedWhenConfirmed});
        await act(async () => {
            answerSubmitAndRemove({action: ModalActions.CONFIRM});
            await Onyx.set(ONYXKEYS.RAM_ONLY_IS_REMOVING_WORKSPACE_MEMBERS, true);
        });
        await waitForBatchedUpdatesWithAct();
        hook.rerender({currentPolicy: {...POLICY, employeeList: {}}, onMembersRemoved: onMembersRemovedWhenConfirmed});
        await act(async () => {
            await Onyx.set(ONYXKEYS.RAM_ONLY_IS_REMOVING_WORKSPACE_MEMBERS, false);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the member goes to the callback from when the admin confirmed, so the changes don't undo the workflows saved for the other member
        expect(onMembersRemovedWhenConfirmed).toHaveBeenCalledWith([BLOCKED_EMAIL]);
        expect(onMembersRemovedWhenAsked).not.toHaveBeenCalled();
    });

    it.each([
        ['runs onMembersRemoved once the server removes the member', {}, [[[BLOCKED_EMAIL]]]],
        ["doesn't run onMembersRemoved when the server couldn't remove the member", {[BLOCKED_EMAIL]: {email: BLOCKED_EMAIL}}, []],
    ])('%s after Submit and remove', async (_, employeeListAfterSubmit: Policy['employeeList'], expectedCalls: string[][][]) => {
        // Given the server blocked removing a member, and the admin confirmed "Submit and remove"
        const blockedPolicy = {...POLICY, employeeList: {[BLOCKED_EMAIL]: {email: BLOCKED_EMAIL}}};
        const onMembersRemoved = jest.fn();
        const {hook} = await confirmRemoval([BLOCKED_EMAIL], {currentPolicy: blockedPolicy});
        hook.rerender({currentPolicy: blockedPolicy, onMembersRemoved});
        await respondWithBlockedMember();
        expect(onMembersRemoved).not.toHaveBeenCalled();

        // When the server responds to "Submit and remove"
        await act(async () => {
            await Onyx.set(ONYXKEYS.RAM_ONLY_IS_REMOVING_WORKSPACE_MEMBERS, true);
        });
        await waitForBatchedUpdatesWithAct();
        hook.rerender({currentPolicy: {...POLICY, employeeList: employeeListAfterSubmit}, onMembersRemoved});
        await act(async () => {
            await Onyx.set(ONYXKEYS.RAM_ONLY_IS_REMOVING_WORKSPACE_MEMBERS, false);
        });
        await waitForBatchedUpdatesWithAct();

        // Then onMembersRemoved only runs if the member is gone, so a member who stays keeps their place in the workflows
        expect(onMembersRemoved.mock.calls).toEqual(expectedCalls);
    });
});
