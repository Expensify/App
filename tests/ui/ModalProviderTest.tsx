import {act, fireEvent, renderHook, screen} from '@testing-library/react-native';

import ConfirmModalWrapper from '@components/Modal/Global/ConfirmModalWrapper';
import type {ModalProps} from '@components/Modal/Global/ModalContext';
import {ModalActions, ModalProvider, useModal} from '@components/Modal/Global/ModalContext';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

function renderModalProvider() {
    const {result} = renderHook(() => useModal(), {
        wrapper: ({children}: {children: React.ReactNode}) => <ModalProvider>{children}</ModalProvider>,
    });
    return result;
}

describe('ModalProvider', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    it('should answer the dialog the user pressed when another one opens while it is closing', async () => {
        // Given a dialog the user has just confirmed, which stays in the stack until its exit animation ends
        const answers: string[] = [];
        const modalContext = renderModalProvider();
        await act(async () => {
            modalContext.current
                .showModal({component: ConfirmModalWrapper, props: {title: 'Discard changes?', confirmText: 'Discard', prompt: ''}})
                .then(({action}) => answers.push(`discard: ${action}`));
            await waitForBatchedUpdates();
        });
        fireEvent.press(screen.getByText('Discard'));
        await act(waitForBatchedUpdates);
        expect(answers).toEqual([]);

        // When a second dialog opens before that animation ends, which hides the first one early
        await act(async () => {
            modalContext.current
                .showModal({component: ConfirmModalWrapper, props: {title: 'Remove member?', confirmText: 'Remove', prompt: ''}})
                .then(({action}) => answers.push(`remove: ${action}`));
            await waitForBatchedUpdates();
        });

        // Then only the pressed dialog is answered, because nobody has pressed anything in the second one
        expect(answers).toEqual([`discard: ${ModalActions.CONFIRM}`]);

        // Then only the second dialog is left, because closing the first one must not remove the dialog that opened above it
        expect(screen.getByText('Remove member?', {includeHiddenElements: true})).toBeTruthy();
        expect(screen.queryByText('Discard changes?', {includeHiddenElements: true})).toBeNull();
    });

    it.each(['closeModal', 'resolveModal'] as const)('should settle the modal that calls %s when it is no longer the last one', async (settle) => {
        // Given a modal that keeps the callbacks it was rendered with, and another modal opened after it
        const settled: string[] = [];
        let firstModalProps: ModalProps | undefined;
        function FirstModal(props: ModalProps) {
            firstModalProps = props;
            return null;
        }
        function SecondModal() {
            return null;
        }
        const modalContext = renderModalProvider();
        await act(async () => {
            modalContext.current.showModal({component: FirstModal}).then(() => settled.push('first'));
            await waitForBatchedUpdates();
        });
        await act(async () => {
            modalContext.current.showModal({component: SecondModal}).then(() => settled.push('second'));
            await waitForBatchedUpdates();
        });

        // When the first modal reports its answer late
        await act(async () => {
            firstModalProps?.[settle]();
            await waitForBatchedUpdates();
        });

        // Then the answer goes to the first modal, because the second one has its own caller waiting
        expect(settled).toEqual(['first']);
    });
});
