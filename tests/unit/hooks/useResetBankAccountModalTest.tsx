import {act, renderHook} from '@testing-library/react-native';

import {ModalActions} from '@components/Modal/Global/ModalContext';
import type {ModalStateChangePayload} from '@components/Modal/Global/ModalContext';

import useResetBankAccountModal from '@hooks/useResetBankAccountModal';

import Navigation from '@libs/Navigation/Navigation';

import {cancelResetBankAccount, resetNonUSDBankAccount, resetUSDBankAccount} from '@userActions/BankAccounts';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {ReimbursementAccount} from '@src/types/onyx';

import createMock from '../../utils/createMock';

jest.mock('@components/RenderHTML', () => () => null);
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => ({})));
jest.mock('@hooks/useOnyx', () => jest.fn(() => [undefined]));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn()}));
jest.mock('@userActions/BankAccounts', () => ({
    cancelResetBankAccount: jest.fn(),
    resetNonUSDBankAccount: jest.fn(),
    resetUSDBankAccount: jest.fn(),
}));

const mockShowConfirmModal = jest.fn<Promise<ModalStateChangePayload>, [unknown]>();
jest.mock('@hooks/useConfirmModal', () => jest.fn(() => ({showConfirmModal: mockShowConfirmModal})));

const reimbursementAccount = createMock<ReimbursementAccount>({
    achData: {bankAccountID: 123, policyID: '456', state: CONST.BANK_ACCOUNT.STATE.OPEN},
    shouldShowResetModal: false,
});

describe('useResetBankAccountModal', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockShowConfirmModal.mockReset();
    });

    it.each([false, true])('only opens and resets from the clicked consumer (non-USD: %s)', async (isNonUSDWorkspace) => {
        // Given retained setup screens share the same account and a confirmation is waiting for an answer
        const confirmation = Promise.withResolvers<ModalStateChangePayload>();
        mockShowConfirmModal.mockReturnValue(confirmation.promise);
        const backgroundReset = jest.fn();
        const activeReset = jest.fn();
        const {result, rerender} = renderHook(
            ({account}) => ({
                background: useResetBankAccountModal({reimbursementAccount: account, isNonUSDWorkspace, navigateAfterReset: backgroundReset}),
                active: useResetBankAccountModal({reimbursementAccount: account, isNonUSDWorkspace, navigateAfterReset: activeReset}),
            }),
            {initialProps: {account: reimbursementAccount}},
        );

        // When shared state still contains a reset request, neither screen should replay it
        const staleAccount = {...reimbursementAccount, shouldShowResetModal: true};
        rerender({account: staleAccount});
        expect(mockShowConfirmModal).not.toHaveBeenCalled();

        // When only the active screen requests confirmation, including an accidental repeated press
        let pendingConfirmation: Promise<void> | undefined;
        act(() => {
            pendingConfirmation = result.current.active();
            result.current.active();
        });

        // Then there is only one confirmation, and no reset happens before Yes
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        expect(resetUSDBankAccount).not.toHaveBeenCalled();
        expect(resetNonUSDBankAccount).not.toHaveBeenCalled();

        await act(async () => {
            confirmation.resolve({action: ModalActions.CONFIRM});
            await pendingConfirmation;
        });

        // Then only the clicked consumer resets and navigates, even while shared state is stale
        expect(activeReset).toHaveBeenCalledTimes(1);
        expect(backgroundReset).not.toHaveBeenCalled();
        if (isNonUSDWorkspace) {
            expect(resetNonUSDBankAccount).toHaveBeenCalledTimes(1);
            expect(resetNonUSDBankAccount).toHaveBeenCalledWith('456', undefined, 123, undefined, undefined);
            expect(resetUSDBankAccount).not.toHaveBeenCalled();
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID: '456', page: CONST.NON_USD_BANK_ACCOUNT.PAGE_NAME.CURRENCY_AND_COUNTRY}));
        } else {
            expect(resetUSDBankAccount).toHaveBeenCalledTimes(1);
            expect(resetUSDBankAccount).toHaveBeenCalledWith(123, undefined, '456', undefined, undefined, undefined);
            expect(resetNonUSDBankAccount).not.toHaveBeenCalled();
        }

        // When a replacement entry screen mounts before the shared account update arrives
        renderHook(() => useResetBankAccountModal({reimbursementAccount: staleAccount, isNonUSDWorkspace}));

        // Then it does not open another confirmation
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
    });

    it.each([ModalActions.CLOSE, ModalActions.DISMISS])('does not reset on %s and allows a later Start over', async (action) => {
        // Given a partially completed setup rather than an open bank account
        mockShowConfirmModal.mockResolvedValueOnce({action}).mockResolvedValueOnce({action: ModalActions.CONFIRM});
        const setShouldShowContinueSetupButton = jest.fn();
        const {result} = renderHook(() =>
            useResetBankAccountModal({
                reimbursementAccount: createMock<ReimbursementAccount>({...reimbursementAccount, achData: {...reimbursementAccount.achData, state: CONST.BANK_ACCOUNT.STATE.SETUP}}),
                isNonUSDWorkspace: false,
                setShouldShowContinueSetupButton,
            }),
        );

        // When Start over is requested but the confirmation is cancelled or dismissed
        await act(async () => result.current());

        // Then no destructive action or parent-state change occurs
        expect(mockShowConfirmModal).toHaveBeenCalledWith(expect.objectContaining({confirmText: 'workspace.bankAccount.yesStartOver'}));
        expect(cancelResetBankAccount).toHaveBeenCalledTimes(1);
        expect(resetUSDBankAccount).not.toHaveBeenCalled();
        expect(resetNonUSDBankAccount).not.toHaveBeenCalled();
        expect(setShouldShowContinueSetupButton).not.toHaveBeenCalled();

        // When the user requests Start over again and confirms
        await act(async () => result.current());

        // Then the guard allows that new request to reset exactly once
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(2);
        expect(resetUSDBankAccount).toHaveBeenCalledTimes(1);
        expect(setShouldShowContinueSetupButton).toHaveBeenCalledWith(false);
    });

    it('does not reset or navigate after its consumer unmounts', async () => {
        // Given the caller owns a pending disconnect confirmation
        const confirmation = Promise.withResolvers<ModalStateChangePayload>();
        mockShowConfirmModal.mockReturnValueOnce(confirmation.promise);
        const navigateAfterReset = jest.fn();
        const setShouldShowConnectedVerifiedBankAccount = jest.fn();
        const {result, unmount} = renderHook(() => useResetBankAccountModal({reimbursementAccount, isNonUSDWorkspace: true, navigateAfterReset, setShouldShowConnectedVerifiedBankAccount}));
        let pendingConfirmation: Promise<void> | undefined;
        act(() => {
            pendingConfirmation = result.current();
        });

        // When the screen leaves before the user confirms
        unmount();
        await act(async () => {
            confirmation.resolve({action: ModalActions.CONFIRM});
            await pendingConfirmation;
        });

        // Then the old confirmation cannot reset banking data or navigate away from the new screen
        expect(resetUSDBankAccount).not.toHaveBeenCalled();
        expect(resetNonUSDBankAccount).not.toHaveBeenCalled();
        expect(navigateAfterReset).not.toHaveBeenCalled();
        expect(setShouldShowConnectedVerifiedBankAccount).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });
});
