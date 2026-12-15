import {act, fireEvent, render, renderHook, screen} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import type {OnActiveFieldChange} from '@components/MoneyRequestConfirmationFields/context';
import useSplitParticipants from '@components/MoneyRequestConfirmationList/hooks/useSplitParticipants';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/IOU';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useThemeStyles', () => ({
    __esModule: true,
    default: () =>
        new Proxy(
            {},
            {
                get: () => ({}),
            },
        ),
}));

jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListActions: () => ({
        convertToDisplayString: (amount?: number, currency?: string) => `${currency ?? 'USD'} ${(amount ?? 0).toFixed(2)}`,
        convertToDisplayStringWithoutCurrency: (amount: number) => `${(amount ?? 0).toFixed(2)}`,
        getCurrencySymbol: () => '$',
        getCurrencyDecimals: () => 2,
    }),
}));

type MockShareInputProps = {amount?: number; currency?: string; readOnly?: boolean; onFocus?: () => void};

const mockSplitShareInputHandle = {focus: jest.fn()};
const mockRecordShareInputProps = jest.fn<void, [MockShareInputProps]>();
jest.mock('@components/MoneyRequestAmountInput', () => {
    const {useImperativeHandle} = jest.requireActual<typeof React>('react');
    function MoneyRequestAmountInputMock({ref, ...props}: MockShareInputProps & {ref?: React.Ref<typeof mockSplitShareInputHandle>}) {
        useImperativeHandle(ref, () => mockSplitShareInputHandle);
        mockRecordShareInputProps(props);
        return null;
    }
    MoneyRequestAmountInputMock.displayName = 'MoneyRequestAmountInputMock';
    return {
        __esModule: true,
        default: MoneyRequestAmountInputMock,
    };
});

type Params = Parameters<typeof useSplitParticipants>[0];

const payee = {accountID: 1, login: 'me@test.com'} as CurrentUserPersonalDetails;
const smsPayee = {accountID: 3, login: '+18332403627@expensify.sms'} as CurrentUserPersonalDetails;
const otherParticipant: Participant = {accountID: 2, login: 'other@test.com', keyForList: '2'};

function makeBase(overrides: Partial<Params> = {}): Params {
    return {
        isTypeSplit: false,
        shouldShowReadOnlySplits: false,
        isDiscardModalVisible: false,
        payeePersonalDetails: payee as OnyxTypes.PersonalDetails,
        selectedParticipants: [otherParticipant],
        transaction: createMock<OnyxTypes.Transaction>({transactionID: 'txn1', amount: 1000, comment: {}}),
        iouAmount: 1000,
        iouCurrencyCode: 'USD',
        ...overrides,
        currentUserAccountID: payee.accountID,
    };
}

function collectText(node: unknown): string {
    if (node === null || node === undefined || typeof node === 'boolean') {
        return '';
    }
    if (typeof node === 'string' || typeof node === 'number') {
        return String(node);
    }
    if (Array.isArray(node)) {
        return node.map(collectText).join(' ');
    }
    if (typeof node === 'object' && node !== null && 'props' in node) {
        const props = node.props;
        if (typeof props === 'object' && props !== null && 'children' in props) {
            return collectText(props.children);
        }
    }
    return '';
}

function Wrapper({children}: {children: React.ReactNode}) {
    return <LocaleContextProvider>{children}</LocaleContextProvider>;
}

/** Renders a row's editable share and returns the props its amount input got */
function renderShareInput(row: ReturnType<typeof useSplitParticipants>['splitParticipants'][number] | undefined) {
    mockRecordShareInputProps.mockClear();
    render(row?.rightElement ?? <View />);
    return mockRecordShareInputProps.mock.lastCall?.at(0);
}

describe('useSplitParticipants', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.DEFAULT);
        return waitForBatchedUpdatesWithAct();
    });

    it('returns an empty splitParticipants array when isTypeSplit is false', () => {
        const {result} = renderHook(() => useSplitParticipants(makeBase()), {wrapper: Wrapper});
        expect(result.current.splitParticipants).toEqual([]);
    });

    it('returns payee + selectedParticipants for split', () => {
        const {result} = renderHook(() => useSplitParticipants(makeBase({isTypeSplit: true})), {wrapper: Wrapper});
        expect(result.current.splitParticipants).toHaveLength(2);
        expect(result.current.splitParticipants.at(0)?.accountID).toBe(payee.accountID);
        expect(result.current.splitParticipants.at(1)?.accountID).toBe(otherParticipant.accountID);
    });

    it('formats payee SMS login using the localized phone-number formatter', () => {
        const {result} = renderHook(() => useSplitParticipants(makeBase({isTypeSplit: true, payeePersonalDetails: smsPayee as OnyxTypes.PersonalDetails})), {wrapper: Wrapper});
        expect(result.current.splitParticipants.at(0)?.text).toBe('(833) 240-3627');
    });

    it('marks split rows as non-interactive', () => {
        const {result} = renderHook(() => useSplitParticipants(makeBase({isTypeSplit: true})), {wrapper: Wrapper});
        for (const row of result.current.splitParticipants) {
            expect((row as {isInteractive?: boolean}).isInteractive).toBe(false);
        }
    });

    it('exposes a getSplitSectionHeader callback', () => {
        const {result} = renderHook(() => useSplitParticipants(makeBase({isTypeSplit: true})), {wrapper: Wrapper});
        expect(typeof result.current.getSplitSectionHeader).toBe('function');
    });

    it('uses a read-only Text rightElement that contains the formatted amount when shouldShowReadOnlySplits is true', () => {
        // Given a split whose shares are shown read-only
        // When the rows are built
        const {result} = renderHook(
            () =>
                useSplitParticipants(
                    makeBase({
                        isTypeSplit: true,
                        shouldShowReadOnlySplits: true,
                        iouAmount: 1000,
                    }),
                ),
            {wrapper: Wrapper},
        );
        // Then every row shows its share as text instead of an amount input the user could type in
        const rows = result.current.splitParticipants;
        expect(rows).toHaveLength(2);
        for (const row of rows) {
            expect(renderShareInput(row)).toBeUndefined();
            const text = collectText((row as {rightElement?: React.ReactElement}).rightElement);
            // convertToDisplayString mock returns "USD 5.00" for the calculated split amount
            expect(text).toContain('USD');
        }
    });

    it('renders an empty Text rightElement for read-only splits when iouAmount is zero', () => {
        // Given a read-only split of a zero amount
        // When the rows are built
        const {result} = renderHook(
            () =>
                useSplitParticipants(
                    makeBase({
                        isTypeSplit: true,
                        shouldShowReadOnlySplits: true,
                        iouAmount: 0,
                    }),
                ),
            {wrapper: Wrapper},
        );
        // Then the rows stay read-only and show no amount, since there is nothing to split yet
        const rows = result.current.splitParticipants;
        expect(rows).toHaveLength(2);
        for (const row of rows) {
            expect(renderShareInput(row)).toBeUndefined();
            const text = collectText((row as {rightElement?: React.ReactElement}).rightElement);
            expect(text).not.toContain('USD');
        }
    });

    it('renders an editable amount input for every participant of an editable split', () => {
        // Given a split whose shares the user can edit
        // When the rows are built
        const {result} = renderHook(
            () =>
                useSplitParticipants(
                    makeBase({
                        isTypeSplit: true,
                        shouldShowReadOnlySplits: false,
                        iouAmount: 1000,
                    }),
                ),
            {wrapper: Wrapper},
        );
        // Then each row renders an amount input in the split currency, and the row itself is skipped by Tab so focus goes to the input
        const rows = result.current.splitParticipants;
        expect(rows).toHaveLength(2);
        for (const row of rows) {
            expect(renderShareInput(row)).toEqual(expect.objectContaining({amount: undefined, currency: 'USD'}));
        }
        expect(rows.at(0)).toHaveProperty('tabIndex', -1);
    });

    it.each([true, false])('makes the editable split amounts read-only only while the discard prompt shows: %s', (isDiscardModalVisible) => {
        // Given a split whose amounts the user can edit
        // When the rows render with or without the discard prompt covering the form
        const {result} = renderHook(() => useSplitParticipants(makeBase({isTypeSplit: true, isDiscardModalVisible})), {wrapper: Wrapper});

        // Then the prompt keeps every amount input from taking the focus iOS restores after a cancelled back swipe
        expect(result.current.splitParticipants).toHaveLength(2);
        for (const row of result.current.splitParticipants) {
            expect(renderShareInput(row)?.readOnly).toBe(isDiscardModalVisible);
        }
    });

    it('reports the split amount the user focuses, so cancelling the discard prompt can put the cursor back there', () => {
        // Given a split whose amounts the user can edit, on a screen that tracks the field the user is on
        const onActiveFieldChange = jest.fn<void, Parameters<OnActiveFieldChange>>();
        const {result} = renderHook(() => useSplitParticipants(makeBase({isTypeSplit: true, onActiveFieldChange})), {wrapper: Wrapper});
        const shareInput = renderShareInput(result.current.splitParticipants.at(1));

        // When the user focuses that participant's amount
        act(() => shareInput?.onFocus?.());

        // Then the screen gets the ref of that amount input
        expect(onActiveFieldChange).toHaveBeenCalledTimes(1);
        expect(onActiveFieldChange.mock.lastCall?.at(0)?.current).toBe(mockSplitShareInputHandle);
    });

    it('empties the ref of a focused split amount once the list reuses its row for another participant', () => {
        // Given the user focused the payee's amount
        const onActiveFieldChange = jest.fn<void, Parameters<OnActiveFieldChange>>();
        const {result} = renderHook(() => useSplitParticipants(makeBase({isTypeSplit: true, onActiveFieldChange})), {wrapper: Wrapper});
        const [payeeRow, otherRow] = result.current.splitParticipants;
        mockRecordShareInputProps.mockClear();
        const {rerender} = render(payeeRow?.rightElement ?? <View />);
        act(() => mockRecordShareInputProps.mock.lastCall?.at(0)?.onFocus?.());
        const focusedInputRef = onActiveFieldChange.mock.lastCall?.at(0);
        expect(focusedInputRef?.current).toBe(mockSplitShareInputHandle);

        // When the list scrolls and renders the other participant in that row
        rerender(otherRow?.rightElement ?? <View />);

        // Then the ref holds nothing, so cancelling the discard prompt can't put the cursor in the other participant's amount
        expect(focusedInputRef?.current).toBeNull();
    });

    it('forgets the split amount the user was typing in once they reset the split', () => {
        // Given the user changed a participant's amount, which shows the Reset link
        const onActiveFieldChange = jest.fn<void, Parameters<OnActiveFieldChange>>();
        const transaction = createMock<OnyxTypes.Transaction>({
            transactionID: 'txn1',
            amount: 1000,
            comment: {},
            splitShares: {[otherParticipant.accountID ?? CONST.DEFAULT_NUMBER_ID]: {amount: 600, isModified: true}},
        });
        const {result} = renderHook(() => useSplitParticipants(makeBase({isTypeSplit: true, transaction, onActiveFieldChange})), {wrapper: Wrapper});
        render(result.current.getSplitSectionHeader(), {wrapper: Wrapper});

        // When the user taps Reset, the header's only button
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON));

        // Then the screen forgets the field, because on native the press doesn't move focus for the form to notice, and cancelling the discard prompt would reopen the keyboard
        expect(onActiveFieldChange).toHaveBeenCalledTimes(1);
        expect(onActiveFieldChange).toHaveBeenLastCalledWith();
    });
});
