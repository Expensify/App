import {act, render} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalActions} from '@components/Modal/Global/ModalContext';

import {getIsOffline} from '@libs/NetworkState';
import type * as NetworkState from '@libs/NetworkState';

import ArchiveWorkspaceFlow from '@pages/workspace/archiveWorkspace/ArchiveWorkspaceFlow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type * as ReactNavigation from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const mockArchivePolicy = jest.fn();
const mockShowConfirmModal = jest.fn();

jest.mock('@libs/actions/Policy/Policy', () => ({
    archivePolicy: (...args: unknown[]) => {
        mockArchivePolicy(...args);
    },
    dismissWorkspaceError: jest.fn(),
}));

jest.mock('@hooks/useConfirmModal', () =>
    jest.fn().mockImplementation(() => ({
        showConfirmModal: mockShowConfirmModal,
        closeModal: jest.fn(),
    })),
);

jest.mock('@libs/NetworkState', () => ({
    ...jest.requireActual<typeof NetworkState>('@libs/NetworkState'),
    getIsOffline: jest.fn(),
}));
const mockGetIsOffline = jest.mocked(getIsOffline);

jest.mock('@libs/actions/Modal', () => ({
    close: jest.fn().mockImplementation((callback?: () => void) => callback?.()),
}));

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigation>('@react-navigation/native'),
    useIsFocused: () => true,
}));

const POLICY_ID = 'ABCDEF1234567890';

const renderFlow = ({onDismiss = jest.fn(), onArchiveComplete = jest.fn(), onConfirm = jest.fn()} = {}) => {
    render(
        <LocaleContextProvider>
            <ArchiveWorkspaceFlow
                policyID={POLICY_ID}
                onDismiss={onDismiss}
                onArchiveComplete={onArchiveComplete}
                onConfirm={onConfirm}
            />
        </LocaleContextProvider>,
    );
    return {onDismiss, onArchiveComplete, onConfirm};
};

describe('ArchiveWorkspaceFlow', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockArchivePolicy.mockReset();
        mockShowConfirmModal.mockReset();
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});
        mockGetIsOffline.mockReturnValue(false);
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {id: POLICY_ID, name: 'Test', role: CONST.POLICY.ROLE.ADMIN});
        });
    });

    it('calls onConfirm as soon as the user confirms, before the online archive finishes', async () => {
        // Given an online user who confirms the archive
        const {onDismiss, onArchiveComplete, onConfirm} = renderFlow();

        // When the confirmation resolves and the request is still pending
        await waitForBatchedUpdatesWithAct();

        // Then the parent hears about the confirmation right away, because the archived row is already hidden from the list,
        // while completion still waits for the server
        expect(mockArchivePolicy).toHaveBeenCalledTimes(1);
        expect(onConfirm).toHaveBeenCalledTimes(1);
        expect(onArchiveComplete).not.toHaveBeenCalled();
        expect(onDismiss).not.toHaveBeenCalled();
    });

    it('calls onArchiveComplete only after the online archive succeeds', async () => {
        // Given an online user who confirmed the archive, so the workspace is optimistically archived and pending
        const {onDismiss, onArchiveComplete, onConfirm} = renderFlow();
        await waitForBatchedUpdatesWithAct();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {archivedDate: '2026-12-16 00:00:00.000', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE});
        });

        // When the server confirms it
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {pendingAction: null});
        });

        // Then completion fires once and the confirmation callback is not repeated
        expect(onArchiveComplete).toHaveBeenCalledTimes(1);
        expect(onDismiss).toHaveBeenCalledTimes(1);
        expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    it('does not call onConfirm when the user cancels', async () => {
        // Given the user cancels the confirmation
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CLOSE});

        // When the flow handles the answer
        const {onDismiss, onArchiveComplete, onConfirm} = renderFlow();
        await waitForBatchedUpdatesWithAct();

        // Then nothing is archived and the parent keeps its state
        expect(mockArchivePolicy).not.toHaveBeenCalled();
        expect(onConfirm).not.toHaveBeenCalled();
        expect(onArchiveComplete).not.toHaveBeenCalled();
        expect(onDismiss).toHaveBeenCalledTimes(1);
    });

    it('calls onConfirm once when archiving offline', async () => {
        // Given an offline user
        mockGetIsOffline.mockReturnValue(true);

        // When they confirm the archive
        const {onDismiss, onArchiveComplete, onConfirm} = renderFlow();
        await waitForBatchedUpdatesWithAct();

        // Then the flow finishes right away and each callback fires once
        expect(onConfirm).toHaveBeenCalledTimes(1);
        expect(onArchiveComplete).toHaveBeenCalledTimes(1);
        expect(onDismiss).toHaveBeenCalledTimes(1);
    });
});
