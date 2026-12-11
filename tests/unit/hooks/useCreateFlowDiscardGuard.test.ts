import {act, renderHook, waitFor} from '@testing-library/react-native';

import useCreateFlowDiscardGuard from '@hooks/useCreateFlowDiscardGuard';
import type {UseCreateFlowDiscardGuardParams} from '@hooks/useCreateFlowDiscardGuard';
import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@hooks/useDiscardChangesConfirmation', () => jest.fn(() => ({suppressDiscardPrompt: jest.fn()})));

const getGuardOptions = () => jest.mocked(useDiscardChangesConfirmation).mock.calls.at(-1)?.[0];

const untouchedManualFlow: UseCreateFlowDiscardGuardParams = {isEnabled: true, requestType: CONST.IOU.REQUEST_TYPE.MANUAL};

describe('useCreateFlowDiscardGuard', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('keeps an untouched flow clean', async () => {
        // Given a create flow whose draft only holds the values the flow seeds itself
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, {
            transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
            iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
            amount: 0,
            category: 'Travel',
            billable: true,
            comment: {},
            reportID: '1',
            merchant: CONST.TRANSACTION.DEFAULT_MERCHANT,
        });

        // When the flow's first screen sets up its guard
        const {result} = renderHook(() => useCreateFlowDiscardGuard(untouchedManualFlow));
        await waitForBatchedUpdates();

        // Then leaving the flow doesn't ask, and the guard keeps prompting while later steps cover the first screen
        expect(result.current.isFlowDirty).toBe(false);
        expect(getGuardOptions()?.getHasUnsavedChanges()).toBe(false);
        expect(getGuardOptions()?.shouldPromptWhenUnfocused).toBe(true);
    });

    it('asks for user input in any of the flow drafts', async () => {
        // Given a multi-scan flow where only the second draft holds a scanned receipt
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, {
            transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
            iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
            amount: 0,
            comment: {},
            reportID: '1',
            merchant: '',
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}2`, {
            transactionID: '2',
            iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
            amount: 0,
            comment: {},
            reportID: '1',
            merchant: '',
            receipt: {source: 'blob:second'},
        });

        // When the flow's first screen sets up its guard
        const {result} = renderHook(() => useCreateFlowDiscardGuard({...untouchedManualFlow, requestType: CONST.IOU.REQUEST_TYPE.SCAN}));
        await waitFor(() => expect(result.current.isFlowDirty).toBe(true));

        // Then leaving the flow asks first, since the receipt would be lost
        expect(getGuardOptions()?.getHasUnsavedChanges()).toBe(true);
    });

    it('asks for input the first screen holds that the drafts do not', () => {
        // Given an untouched create flow
        const {result} = renderHook(() => useCreateFlowDiscardGuard(untouchedManualFlow));

        // When the inline amount field reports input of its own, such as a minus sign typed without digits
        act(() => result.current.setHasUnsavedInput(true));

        // Then leaving the flow asks first, since that input would be lost
        expect(result.current.isFlowDirty).toBe(true);
        expect(getGuardOptions()?.getHasUnsavedChanges()).toBe(true);

        // When the user removes that input again
        act(() => result.current.setHasUnsavedInput(false));

        // Then there is nothing left to discard
        expect(result.current.isFlowDirty).toBe(false);
    });

    it('forgets the reported input once a tab switch replaces the draft', () => {
        // Given an untouched Manual flow where the amount field reported a minus sign typed without digits
        const {result, rerender} = renderHook((params: UseCreateFlowDiscardGuardParams) => useCreateFlowDiscardGuard(params), {initialProps: untouchedManualFlow});
        act(() => result.current.setHasUnsavedInput(true));

        // When the user switches to the Time tab and back, which replaces the draft while the Manual form stays mounted under the hidden tab
        rerender({...untouchedManualFlow, requestType: CONST.IOU.REQUEST_TYPE.TIME});
        rerender(untouchedManualFlow);

        // Then the sign went away with the old draft, so leaving the fresh flow doesn't ask
        expect(result.current.isFlowDirty).toBe(false);
        expect(getGuardOptions()?.getHasUnsavedChanges()).toBe(false);
    });

    it('reports whether the discard prompt covers the first screen', () => {
        // Given a create flow with input the user would lose
        const {result} = renderHook(() => useCreateFlowDiscardGuard(untouchedManualFlow));
        act(() => result.current.setHasUnsavedInput(true));
        expect(result.current.isDiscardModalVisible).toBe(false);

        // When the user swipes back and the discard prompt opens
        act(() => getGuardOptions()?.onVisibilityChange?.(true));

        // Then the first screen knows to keep its inputs from taking focus while the prompt shows
        expect(result.current.isDiscardModalVisible).toBe(true);

        // When the user cancels the prompt
        act(() => getGuardOptions()?.onVisibilityChange?.(false));

        // Then the inputs can take focus again
        expect(result.current.isDiscardModalVisible).toBe(false);
    });

    it('runs the cleanup the first screen passes only once the user picks Discard', async () => {
        // Given a first screen that cleans up before the flow closes
        const onBeforeClose = jest.fn();
        renderHook(() => useCreateFlowDiscardGuard({...untouchedManualFlow, onBeforeClose}));

        // When the guard is set up
        await waitForBatchedUpdates();

        // Then the cleanup is handed to the prompt as its Discard action, so Cancel leaves everything as it was
        expect(getGuardOptions()?.onConfirm).toBe(onBeforeClose);
        expect(onBeforeClose).not.toHaveBeenCalled();
    });

    it('stays clean when disabled', async () => {
        // Given a dirty flow whose first screen isn't guarded by this hook, like Send invoice
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, {
            transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
            iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
            amount: 100,
            isAmountSet: true,
            comment: {},
            reportID: '1',
            merchant: '',
        });

        // When the screen sets up a disabled guard
        const {result} = renderHook(() => useCreateFlowDiscardGuard({...untouchedManualFlow, isEnabled: false}));
        await waitForBatchedUpdates();

        // Then it never asks, and doesn't keep prompting while other screens cover it
        expect(result.current.isFlowDirty).toBe(false);
        expect(getGuardOptions()?.getHasUnsavedChanges()).toBe(false);
        expect(getGuardOptions()?.shouldPromptWhenUnfocused).toBe(false);
    });
});
