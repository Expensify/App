import {act, renderHook} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalActions} from '@components/Modal/Global/ModalContext';

import useRemoveMembersConfirmation from '@hooks/useRemoveMembersConfirmation';

import {close as closeVisibleModal} from '@libs/actions/Modal';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

type ConfirmModalOptions = {onModalHide?: () => void};

const mockShowConfirmModal = jest.fn<Promise<{action: string}>, [ConfirmModalOptions]>();

jest.mock('@hooks/useConfirmModal', () =>
    jest.fn().mockImplementation(() => ({
        showConfirmModal: mockShowConfirmModal,
        closeModal: jest.fn(),
        closeModalByID: jest.fn(),
    })),
);

jest.mock('@libs/actions/Modal', () => ({
    close: jest.fn().mockImplementation((callback?: () => void) => callback?.()),
}));

jest.mock('@libs/actions/Policy/Member', () => ({
    clearBlockedMemberRemoval: jest.fn(),
    removeMembers: jest.fn(),
}));

const BLOCKED_EMAIL = 'blocked@example.com';
const POLICY: Policy = {...createRandomPolicy(1), areExpensifyCardsEnabled: true};

/** Opens the Remove modal on a workspace with Expensify Cards, confirms it, and returns the modal's options */
async function confirmRemoval() {
    const {result} = renderHook(() => useRemoveMembersConfirmation(POLICY, {[BLOCKED_EMAIL]: 2}), {wrapper: LocaleContextProvider});
    await waitForBatchedUpdatesWithAct();

    await act(async () => {
        await result.current({title: 'Remove member', prompt: 'Remove them?'}, () => {
            Onyx.set(ONYXKEYS.RAM_ONLY_IS_REMOVING_WORKSPACE_MEMBERS, true);
        });
    });
    await waitForBatchedUpdatesWithAct();

    return mockShowConfirmModal.mock.calls.at(0)?.at(0);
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

    it('asks to submit and remove when the server blocks the removal', async () => {
        // Given the admin confirmed removing a member on a workspace with Expensify Cards
        await confirmRemoval();

        // When the server says the member's Expensify Card expenses blocked the removal
        await respondWithBlockedMember();

        // Then the Remove modal is closed and the admin is asked to submit the expenses and remove the member
        expect(closeVisibleModal).toHaveBeenCalledTimes(1);
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(2);
    });

    it("doesn't ask to submit and remove when the admin closed the Remove modal while it was waiting", async () => {
        // Given the admin confirmed removing a member on a workspace with Expensify Cards
        const removeModalOptions = await confirmRemoval();

        // When the admin closes the Remove modal before the server says the removal was blocked
        act(() => removeModalOptions?.onModalHide?.());
        await respondWithBlockedMember();

        // Then no other modal is closed and the admin isn't asked anything else, because they backed out
        expect(closeVisibleModal).not.toHaveBeenCalled();
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
    });
});
