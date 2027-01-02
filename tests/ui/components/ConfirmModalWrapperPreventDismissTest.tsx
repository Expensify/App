import {act, render} from '@testing-library/react-native';

import type {ConfirmModalProps} from '@components/ConfirmModal';
import ConfirmModalWrapper from '@components/Modal/Global/ConfirmModalWrapper';

import React from 'react';

let mockConfirmModalProps: ConfirmModalProps | undefined;

jest.mock('@components/ConfirmModal', () => ({
    __esModule: true,
    default: (props: ConfirmModalProps) => {
        mockConfirmModalProps = props;
        return null;
    },
}));

jest.mock('@hooks/useActiveElementRole', () => ({__esModule: true, default: () => null}));
jest.mock('@hooks/useKeyboardShortcut', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@hooks/useNetwork', () => ({__esModule: true, default: () => ({isOffline: false})}));

function renderLoadingConfirmModalWrapper(shouldPreventDismissWhileLoading: boolean) {
    render(
        <ConfirmModalWrapper
            closeModal={jest.fn()}
            resolveModal={jest.fn()}
            title="Remove member"
            prompt="Are you sure you want to remove this member?"
            isConfirmLoading={false}
            shouldShowCancelButton
            shouldPreventDismissWhileLoading={shouldPreventDismissWhileLoading}
        />,
    );
}

describe('ConfirmModalWrapper shouldPreventDismissWhileLoading', () => {
    beforeEach(() => {
        mockConfirmModalProps = undefined;
    });

    it('disables Cancel and ignores dismissing while the modal loads after a confirm', () => {
        // Given a modal that its caller closes once a request finishes
        renderLoadingConfirmModalWrapper(true);

        // When the user confirms
        act(() => {
            mockConfirmModalProps?.onConfirm?.();
        });

        // Then Cancel stays in place but is disabled, so the buttons don't move, and Esc, Back and backdrop taps, which all call onCancel, leave the modal open
        expect(mockConfirmModalProps?.shouldShowCancelButton).toBe(true);
        expect(mockConfirmModalProps?.isCancelDisabled).toBe(true);
        act(() => {
            mockConfirmModalProps?.onCancel?.();
        });
        expect(mockConfirmModalProps?.isVisible).toBe(true);
    });

    it('lets the user dismiss the modal before confirming', () => {
        // Given a modal that prevents dismissing only while it loads
        renderLoadingConfirmModalWrapper(true);

        // When the user cancels before confirming
        expect(mockConfirmModalProps?.isCancelDisabled).toBe(false);
        act(() => {
            mockConfirmModalProps?.onCancel?.();
        });

        // Then the modal closes
        expect(mockConfirmModalProps?.isVisible).toBe(false);
    });

    it('lets the user dismiss a loading modal when the caller does not pass the option', () => {
        // Given a modal that shows a spinner after a confirm without the option
        renderLoadingConfirmModalWrapper(false);

        // When the user confirms and then cancels while it loads
        act(() => {
            mockConfirmModalProps?.onConfirm?.();
        });
        act(() => {
            mockConfirmModalProps?.onCancel?.();
        });

        // Then the modal closes, so other callers that show a spinner keep a working Cancel
        expect(mockConfirmModalProps?.isVisible).toBe(false);
    });
});
