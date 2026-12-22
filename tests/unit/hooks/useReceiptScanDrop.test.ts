import {act, renderHook} from '@testing-library/react-native';

import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useFilesValidation from '@hooks/useFilesValidation';
import useReceiptScanDrop from '@hooks/useReceiptScanDrop';

import {navigateToParticipantPage} from '@libs/IOUUtils';
import Navigation from '@libs/Navigation/Navigation';

import {initMoneyRequest, setMoneyRequestParticipantsFromReport} from '@userActions/IOU/MoneyRequest';
import {setMoneyRequestReceipt} from '@userActions/IOU/Receipt';
import {buildOptimisticTransactionAndCreateDraft} from '@userActions/TransactionEdit';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useFilesValidation');
jest.mock('@expensify/react-native-hybrid-app', () => ({__esModule: true, default: {isHybridApp: jest.fn(() => false)}}));
jest.mock('@libs/IOUUtils', () => ({navigateToParticipantPage: jest.fn()}));
jest.mock('@libs/Navigation/Navigation');
jest.mock('@userActions/IOU/MoneyRequest', () => ({initMoneyRequest: jest.fn(), setMoneyRequestParticipantsFromReport: jest.fn()}));
jest.mock('@userActions/IOU/Receipt', () => ({setMoneyRequestReceipt: jest.fn()}));
jest.mock('@userActions/TransactionEdit', () => ({buildOptimisticTransactionAndCreateDraft: jest.fn()}));
let mockOnFilesValidated: Parameters<typeof useFilesValidation>[0] = jest.fn();

function UserDataProviders({children}: {children: React.ReactNode}) {
    return React.createElement(OnyxListItemProvider, null, React.createElement(CurrentUserPersonalDetailsProvider, null, children));
}

describe('useReceiptScanDrop', () => {
    beforeEach(async () => {
        await Onyx.clear();
        jest.clearAllMocks();
        jest.mocked(useFilesValidation).mockImplementation((onFilesValidated) => {
            mockOnFilesValidated = onFilesValidated;
            return {validateFiles: jest.fn(), PDFValidationComponent: undefined};
        });
    });
    it('should disable drag for anonymous users', async () => {
        await Onyx.merge(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS});
        const {result} = renderHook(() => useReceiptScanDrop());
        await waitForBatchedUpdatesWithAct();
        expect(result.current.isDragDisabled).toBe(true);
    });
    it('should enable drag for logged-in users', async () => {
        await Onyx.merge(ONYXKEYS.SESSION, {authToken: 'test-token'});
        const {result} = renderHook(() => useReceiptScanDrop());
        await waitForBatchedUpdatesWithAct();
        expect(result.current.isDragDisabled).toBe(false);
    });
    it('keeps one and multiple valid receipts ordered on their intended transactions', async () => {
        // Given no active workspace, so a dropped receipt has no chat to go to yet
        const createObjectURLSpy = jest.spyOn(URL, 'createObjectURL').mockReturnValueOnce('blob:first').mockReturnValueOnce('blob:first').mockReturnValueOnce('blob:second');
        renderHook(() => useReceiptScanDrop());
        await waitForBatchedUpdatesWithAct();
        const [firstFile, secondFile] = [new File(['first'], 'first.png', {type: 'image/png'}), new File(['second'], 'second.png', {type: 'image/png'})];
        jest.mocked(initMoneyRequest).mockReturnValue(createMock<NonNullable<ReturnType<typeof initMoneyRequest>>>({}));

        // When one receipt is dropped
        await act(async () => {
            await mockOnFilesValidated([firstFile], []);
        });

        // Then the receipt is stored on the optimistic transaction and the user is sent to pick participants
        expect(jest.mocked(setMoneyRequestReceipt)).toHaveBeenLastCalledWith(CONST.IOU.OPTIMISTIC_TRANSACTION_ID, 'blob:first', 'first.png', true, 'image/png');
        expect(jest.mocked(navigateToParticipantPage)).toHaveBeenCalledWith(CONST.IOU.TYPE.CREATE, CONST.IOU.OPTIMISTIC_TRANSACTION_ID, expect.any(String));

        // Given an active group workspace, so the receipts can go straight to its chat
        jest.clearAllMocks();
        await act(() => Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, 'policy'));
        await act(() => Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}policy`, {id: 'policy', type: CONST.POLICY.TYPE.TEAM}));
        await waitForBatchedUpdatesWithAct();
        jest.mocked(initMoneyRequest).mockReturnValue(createMock<NonNullable<ReturnType<typeof initMoneyRequest>>>({transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID}));
        jest.mocked(buildOptimisticTransactionAndCreateDraft).mockReturnValue(createMock<ReturnType<typeof buildOptimisticTransactionAndCreateDraft>>({transactionID: 'later'}));

        // When two receipts are dropped at once
        await act(async () => {
            await mockOnFilesValidated([firstFile, secondFile], []);
        });
        await waitForBatchedUpdatesWithAct();

        // Then each receipt lands on its own transaction in drop order, only the second one gets a new draft, both get the
        // workspace's participants, and the confirmation page opens once instead of the participant page
        expect(createObjectURLSpy.mock.calls.slice(-2).map(([file]) => file)).toEqual([firstFile, secondFile]);
        expect(jest.mocked(setMoneyRequestReceipt).mock.calls.map(([transactionID]) => transactionID)).toEqual([CONST.IOU.OPTIMISTIC_TRANSACTION_ID, 'later']);
        expect(jest.mocked(buildOptimisticTransactionAndCreateDraft)).toHaveBeenCalledTimes(1);
        expect(jest.mocked(setMoneyRequestParticipantsFromReport).mock.calls.map(([transactionID]) => transactionID)).toEqual([CONST.IOU.OPTIMISTIC_TRANSACTION_ID, 'later']);
        expect(jest.mocked(Navigation.navigate)).toHaveBeenCalledTimes(1);
        expect(jest.mocked(navigateToParticipantPage)).not.toHaveBeenCalled();
    });
    it('uses the stored date, drafts and billing state when a receipt is dropped', async () => {
        // Given a current date, an existing draft, and a group workspace whose owner is past the billing grace period
        const ownerAccountID = 99;
        const pastGracePeriodEnd = Math.floor(Date.now() / 1000) - CONST.DATE.SECONDS_PER_DAY;
        await act(async () => {
            await Onyx.multiSet({
                [ONYXKEYS.CURRENT_DATE]: '2026-01-15',
                [`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}draft1` as const]: {transactionID: 'draft1'},
                [ONYXKEYS.NVP_ACTIVE_POLICY_ID]: 'policy',
                [`${ONYXKEYS.COLLECTION.POLICY}policy` as const]: {id: 'policy', type: CONST.POLICY.TYPE.TEAM, ownerAccountID},
                [`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}${ownerAccountID}` as const]: {value: pastGracePeriodEnd},
            });
        });
        jest.spyOn(URL, 'createObjectURL').mockReturnValue('blob:first');
        renderHook(() => useReceiptScanDrop());
        await waitForBatchedUpdatesWithAct();
        jest.mocked(initMoneyRequest).mockReturnValue(createMock<NonNullable<ReturnType<typeof initMoneyRequest>>>({transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID}));

        // When a receipt is dropped
        await act(async () => {
            await mockOnFilesValidated([new File(['first'], 'first.png', {type: 'image/png'})], []);
        });

        // Then the money request starts from the stored date and drafts, and the restricted workspace sends the user to pick participants
        expect(jest.mocked(initMoneyRequest)).toHaveBeenCalledWith(expect.objectContaining({currentDate: '2026-01-15', draftTransactionIDs: ['draft1']}));
        expect(jest.mocked(navigateToParticipantPage)).toHaveBeenCalledWith(CONST.IOU.TYPE.CREATE, CONST.IOU.OPTIMISTIC_TRANSACTION_ID, expect.any(String));
        expect(jest.mocked(Navigation.navigate)).not.toHaveBeenCalled();
    });
    it('uses the stored billing state of a workspace owner when a receipt is dropped', async () => {
        // Given a signed-in owner of a group workspace who is past the billing grace period and still owes money
        const ownerAccountID = 99;
        await act(async () => {
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {accountID: ownerAccountID},
                [ONYXKEYS.NVP_ACTIVE_POLICY_ID]: 'policy',
                [`${ONYXKEYS.COLLECTION.POLICY}policy` as const]: {id: 'policy', type: CONST.POLICY.TYPE.TEAM, ownerAccountID},
                [ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: Math.floor(Date.now() / 1000) - CONST.DATE.SECONDS_PER_DAY,
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 100,
            });
        });
        jest.spyOn(URL, 'createObjectURL').mockReturnValue('blob:first');
        renderHook(() => useReceiptScanDrop(), {wrapper: UserDataProviders});
        await waitForBatchedUpdatesWithAct();
        jest.mocked(initMoneyRequest).mockReturnValue(createMock<NonNullable<ReturnType<typeof initMoneyRequest>>>({transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID}));

        // When a receipt is dropped
        await act(async () => {
            await mockOnFilesValidated([new File(['first'], 'first.png', {type: 'image/png'})], []);
        });

        // Then the stored grace period end and amount owed still restrict the workspace, so the user is sent to pick participants
        expect(jest.mocked(navigateToParticipantPage)).toHaveBeenCalledWith(CONST.IOU.TYPE.CREATE, CONST.IOU.OPTIMISTIC_TRANSACTION_ID, expect.any(String));
        expect(jest.mocked(Navigation.navigate)).not.toHaveBeenCalled();
    });
    it('reuses the address the dropped file already has instead of making a second one', async () => {
        // Given a validated file that already carries its object URL, which is the one the upload frees afterwards
        const createObjectURLSpy = jest.spyOn(URL, 'createObjectURL');
        renderHook(() => useReceiptScanDrop());
        await waitForBatchedUpdatesWithAct();
        jest.mocked(initMoneyRequest).mockReturnValue(createMock<NonNullable<ReturnType<typeof initMoneyRequest>>>({}));
        const pickedFile = Object.assign(new File(['picked'], 'picked.png', {type: 'image/png'}), {uri: 'blob:picked'});

        // When it is dropped
        await act(async () => {
            await mockOnFilesValidated([pickedFile], []);
        });

        // Then the receipt uses that same address, so no second URL is left that nothing frees
        expect(jest.mocked(setMoneyRequestReceipt)).toHaveBeenLastCalledWith(CONST.IOU.OPTIMISTIC_TRANSACTION_ID, 'blob:picked', 'picked.png', true, 'image/png');
        expect(createObjectURLSpy).not.toHaveBeenCalled();
    });
});
