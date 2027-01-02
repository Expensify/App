import {renderHook} from '@testing-library/react-native';

import {ModalActions} from '@components/Modal/Global/ModalContext';

import useBulkDeleteOption from '@hooks/useBulkDeleteOption';

import CONST from '@src/CONST';

const mockShowConfirmModal = jest.fn();

jest.mock('@hooks/useConfirmModal', () => ({
    __esModule: true,
    default: () => ({showConfirmModal: mockShowConfirmModal}),
}));
jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: () => ({Trashcan: 'Trashcan'}),
}));
jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string) => key}),
}));

function renderDeleteOption(onConfirm: () => void) {
    return renderHook(() =>
        useBulkDeleteOption({
            text: 'Delete rates',
            title: 'Delete rate',
            prompt: 'Are you sure you want to delete these rates?',
            onConfirm,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.TAXES.BULK_ACTIONS_DELETE,
        }),
    ).result.current;
}

describe('useBulkDeleteOption', () => {
    beforeEach(() => {
        mockShowConfirmModal.mockReset();
    });

    it('deletes the selected rows once the user confirms', async () => {
        // Given the user will confirm the deletion
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});
        const onConfirm = jest.fn();
        const option = renderDeleteOption(onConfirm);

        // When the Delete option is picked
        await option.onSelected?.();

        // Then the page is asked to confirm with a danger button, and the rows are deleted
        expect(mockShowConfirmModal).toHaveBeenCalledWith(
            expect.objectContaining({title: 'Delete rate', prompt: 'Are you sure you want to delete these rates?', buttonVariant: CONST.BUTTON_VARIANT.DANGER}),
        );
        expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    it('keeps the rows when the user cancels', async () => {
        // Given the user will cancel the deletion
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CLOSE});
        const onConfirm = jest.fn();
        const option = renderDeleteOption(onConfirm);

        // When the Delete option is picked
        await option.onSelected?.();

        // Then nothing is deleted
        expect(onConfirm).not.toHaveBeenCalled();
    });

    it('does not give the focus back to the menu button, which would take it from the confirmation', () => {
        // Given the Delete option
        const option = renderDeleteOption(jest.fn());

        // Then it skips the focus restore and carries the delete value the bulk menus expect
        expect(option.shouldSkipFocusRestore).toBe(true);
        expect(option.value).toBe(CONST.POLICY.BULK_ACTION_TYPES.DELETE);
    });
});
