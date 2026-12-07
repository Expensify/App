import {act, fireEvent, render, renderHook, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import AmountInputField from '@components/ReportActionItem/MoneyRequestViewFields/AmountInputField';
import DateInputField from '@components/ReportActionItem/MoneyRequestViewFields/DateInputField';
import DescriptionInputField from '@components/ReportActionItem/MoneyRequestViewFields/DescriptionInputField';
import MerchantInputField from '@components/ReportActionItem/MoneyRequestViewFields/MerchantInputField';
import TaxAmountInputField from '@components/ReportActionItem/MoneyRequestViewFields/TaxAmountInputField';
import TextInput from '@components/TextInput';

import type {DuplicateTransactionsAndViolations} from '@hooks/useDuplicateTransactionsAndViolations';
import useMoneyRequestUpdateParams from '@hooks/useMoneyRequestUpdateParams';
import type {MoneyRequestUpdateParams} from '@hooks/useMoneyRequestUpdateParams';
import useUpdateTransactionDate from '@hooks/useUpdateTransactionDate';

import {
    updateMoneyRequestAmountAndCurrency,
    updateMoneyRequestDate,
    updateMoneyRequestDescription,
    updateMoneyRequestMerchant,
    updateMoneyRequestTaxAmount,
} from '@userActions/IOU/UpdateMoneyRequest';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, Transaction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// Only what each field asks to be saved matters here, so the writes are stubbed to record it.
jest.mock('@userActions/IOU/UpdateMoneyRequest', () => ({
    ...jest.requireActual<Record<string, unknown>>('@userActions/IOU/UpdateMoneyRequest'),
    updateMoneyRequestMerchant: jest.fn(),
    updateMoneyRequestDescription: jest.fn(),
    updateMoneyRequestAmountAndCurrency: jest.fn(),
    updateMoneyRequestDate: jest.fn(),
    updateMoneyRequestTaxAmount: jest.fn(),
}));
// The amount input asks the navigator whether its screen is focused, and these fields render outside one. The fields
// also listen for their screen closing, so the listeners are kept for a test to close the screen with.
const mockBeforeRemoveListeners = new Set<() => void>();
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useIsFocused: jest.fn(() => true),
    useNavigation: jest.fn(() => ({
        addListener: jest.fn((event: string, listener: () => void) => {
            if (event !== 'beforeRemove') {
                return () => {};
            }
            mockBeforeRemoveListeners.add(listener);
            return () => mockBeforeRemoveListeners.delete(listener);
        }),
    })),
}));
// The test renderer counts as a touch device; a test turns this off to stand in for a hardware keyboard.
let mockCanUseTouchScreen = true;
jest.mock('@libs/DeviceCapabilities', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/DeviceCapabilities'),
    canUseTouchScreen: () => mockCanUseTouchScreen,
}));
// The calendar is covered by the DatePicker tests; here only what the date field does with a pick matters.
let mockPickDate: ((date: string) => void) | undefined;
let mockShouldHideDateClearButton: boolean | undefined;
let mockDateSentryLabel: string | undefined;
jest.mock(
    '@components/DatePicker',
    () =>
        ({onInputChange, shouldHideClearButton, sentryLabel}: {onInputChange?: (date: string) => void; shouldHideClearButton?: boolean; sentryLabel?: string}) => {
            mockPickDate = onInputChange;
            mockShouldHideDateClearButton = shouldHideClearButton;
            mockDateSentryLabel = sentryLabel;
            return null;
        },
);
jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListActions: jest.fn(() => ({
        // Yen has no decimals, unlike the dollar the expenses here start in
        getCurrencyDecimals: jest.fn((currency?: string) => (currency === 'JPY' ? 0 : 2)),
        getCurrencySymbol: jest.fn(() => '$'),
        convertToDisplayString: jest.fn((amountInCents = 0) => `USD ${(amountInCents / 100).toFixed(2)}`),
    })),
}));

const TRANSACTION_ID = 'transaction1';
const EXPENSE_REPORT_ID = 'expenseReport1';
const THREAD_REPORT_ID = 'thread1';
const POLICY_ID = 'policy1';
const TAX_CODE = 'id_TAX_10';

const transaction: Transaction = {
    transactionID: TRANSACTION_ID,
    reportID: EXPENSE_REPORT_ID,
    amount: 5000,
    currency: CONST.CURRENCY.USD,
    created: '2025-06-01',
    merchant: 'Coffee Shop',
    comment: {comment: 'Team lunch'},
};
const expenseReport: Report = {reportID: EXPENSE_REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE, policyID: POLICY_ID};
const threadReport: Report = {reportID: THREAD_REPORT_ID, type: CONST.REPORT.TYPE.CHAT, parentReportID: EXPENSE_REPORT_ID, parentReportActionID: 'action1', policyID: POLICY_ID};

// The expense has no duplicates, so a save has none of their violations to recompute.
const NO_DUPLICATES: DuplicateTransactionsAndViolations = {duplicateTransactions: {}, duplicateTransactionViolations: {}};

function Providers({children}: {children: React.ReactNode}) {
    return <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentUserPersonalDetailsProvider]}>{children}</ComposeProviders>;
}

const renderField = (field: React.ReactElement) => render(<Providers>{field}</Providers>);

/** Closes the screen the way navigation does: it announces the removal first, then the screen unmounts */
const closeScreen = (unmount: () => void) => {
    for (const listener of mockBeforeRemoveListeners) {
        listener();
    }
    unmount();
};

describe('saved expense inline fields', () => {
    // What each field saves with, read the way the expense view reads it and hands it down
    let updateParams: MoneyRequestUpdateParams;

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${EXPENSE_REPORT_ID}`, expenseReport);
        await waitForBatchedUpdatesWithAct();
        const {result} = renderHook(() => useMoneyRequestUpdateParams(TRANSACTION_ID, threadReport), {wrapper: Providers});
        await waitForBatchedUpdatesWithAct();
        updateParams = result.current;
    });

    describe('MerchantInputField', () => {
        const merchantField = (errorText?: string, merchant = transaction.merchant) => (
            <Providers>
                <MerchantInputField
                    transaction={{...transaction, merchant}}
                    updateParams={updateParams}
                    errorText={errorText}
                />
            </Providers>
        );
        const renderMerchant = (errorText?: string) => render(merchantField(errorText));

        it('drops the error once a merchant saved elsewhere replaces the refused text', async () => {
            // Given a merchant input left with a merchant the field refused, so it shows an error
            const {rerender} = renderMerchant();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Merchant');
            fireEvent(input, 'focus');
            fireEvent.changeText(input, CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT);
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByText('Please enter a valid merchant')).toBeOnTheScreen();

            // When another device changes the expense's merchant
            rerender(merchantField(undefined, 'Tea House'));
            await waitForBatchedUpdatesWithAct();

            // Then the input shows the new merchant without the error, which was about the text it replaced
            expect(screen.getByLabelText('Merchant').props.value).toBe('Tea House');
            expect(screen.queryByText('Please enter a valid merchant')).not.toBeOnTheScreen();
        });

        it('saves the typed merchant when the input loses focus', async () => {
            // Given a saved expense whose merchant is shown in the input
            renderMerchant();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Merchant');
            expect(input.props.value).toBe('Coffee Shop');

            // When a new merchant is typed with spaces around it and the input is left
            fireEvent(input, 'focus');
            fireEvent.changeText(input, '  Tea House  ');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then the trimmed merchant is saved to that expense, as the merchant page would save it
            expect(updateMoneyRequestMerchant).toHaveBeenCalledTimes(1);
            expect(updateMoneyRequestMerchant).toHaveBeenCalledWith(expect.objectContaining({transactionID: TRANSACTION_ID, value: 'Tea House', transactionThreadReport: threadReport}));
        });

        it('strips invisible characters from the typed merchant before saving it', async () => {
            // Given a saved expense whose merchant is shown in the input
            renderMerchant();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Merchant');

            // When a merchant pasted with zero-width spaces around it is typed and the input is left
            fireEvent(input, 'focus');
            fireEvent.changeText(input, '\u200BTea House\u200B');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then only the visible merchant is saved, as the merchant page would save it
            expect(updateMoneyRequestMerchant).toHaveBeenCalledTimes(1);
            expect(updateMoneyRequestMerchant).toHaveBeenCalledWith(expect.objectContaining({value: 'Tea House'}));
        });

        it('does not save a merchant that did not change', async () => {
            // Given a saved expense whose merchant is shown in the input
            renderMerchant();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Merchant');

            // When only a trailing space is typed and the input is left
            fireEvent(input, 'focus');
            fireEvent.changeText(input, 'Coffee Shop ');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then nothing is sent, so no pointless edit shows up on the expense
            expect(updateMoneyRequestMerchant).not.toHaveBeenCalled();
        });

        it('does not write the old merchant back when it changed while the untouched input was focused', async () => {
            // Given the merchant input focused but not typed in
            const {rerender} = renderMerchant();
            await waitForBatchedUpdatesWithAct();
            fireEvent(screen.getByLabelText('Merchant'), 'focus');

            // When the merchant is changed elsewhere, such as on another device, and the input is then left
            rerender(
                <Providers>
                    <MerchantInputField
                        transaction={{...transaction, merchant: 'Tea House'}}
                        updateParams={updateParams}
                    />
                </Providers>,
            );
            fireEvent(screen.getByLabelText('Merchant'), 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then the input shows the new merchant and saves nothing, rather than overwriting it with the stale one
            expect(screen.getByLabelText('Merchant').props.value).toBe('Tea House');
            expect(updateMoneyRequestMerchant).not.toHaveBeenCalled();
        });

        it('shows an error instead of saving a merchant the merchant page would reject', async () => {
            // Given a saved expense whose merchant is shown in the input
            renderMerchant();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Merchant');

            // When the placeholder for a missing merchant is typed and the input is left
            fireEvent(input, 'focus');
            fireEvent.changeText(input, CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT);
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then the field reports it under the input and the expense keeps its merchant
            expect(screen.getByText('Please enter a valid merchant')).toBeOnTheScreen();
            expect(updateMoneyRequestMerchant).not.toHaveBeenCalled();
        });

        it('shows the violation it is handed while the typed value is fine', async () => {
            // Given a saved expense with a merchant violation
            // When the field renders
            renderMerchant('Merchant is missing');
            await waitForBatchedUpdatesWithAct();

            // Then the violation shows under the input
            expect(screen.getByText('Merchant is missing')).toBeOnTheScreen();
        });
    });

    describe('DescriptionInputField', () => {
        // A hint is rendered as HTML, which needs the HTML engine around the field
        const descriptionField = (hint?: string, comment = 'Team lunch') => (
            <Providers>
                <HTMLEngineProvider>
                    <DescriptionInputField
                        transaction={{...transaction, comment: {comment}}}
                        updateParams={updateParams}
                        isReportInGroupPolicy
                        hint={hint}
                    />
                </HTMLEngineProvider>
            </Providers>
        );
        const renderDescription = (hint?: string) => render(descriptionField(hint));

        it('leaves the input on Enter with a hardware keyboard, so Enter saves and Shift+Enter adds a line', async () => {
            // Given a saved expense's description on a device without a touch screen
            mockCanUseTouchScreen = false;
            renderDescription();
            await waitForBatchedUpdatesWithAct();

            // When the input shows
            // Then Enter blurs it, which saves on blur, the way the description page saves on Enter
            const {submitBehavior} = screen.getByLabelText('Description').props;
            mockCanUseTouchScreen = true;
            expect(submitBehavior).toBe('blurAndSubmit');
        });

        it('drops the error once a description saved elsewhere replaces the refused text', async () => {
            // Given a description input left with a description over the length limit, so it shows an error
            const {rerender} = renderDescription();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Description');
            fireEvent(input, 'focus');
            fireEvent.changeText(input, 'a'.repeat(CONST.DESCRIPTION_LIMIT + 1));
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByText(/This description is too long/)).toBeOnTheScreen();

            // When another device changes the expense's description
            rerender(descriptionField(undefined, 'Client dinner'));
            await waitForBatchedUpdatesWithAct();

            // Then the input shows the new description without the error, which was about the text it replaced
            expect(screen.getByLabelText('Description').props.value).toBe('Client dinner');
            expect(screen.queryByText(/This description is too long/)).not.toBeOnTheScreen();
        });

        it('renders the formatting of a category hint instead of showing its tags', async () => {
            // Given a category whose description hint has bold text, which is stored as HTML
            renderDescription('Include the <strong>client name</strong>');
            await waitForBatchedUpdatesWithAct();

            // When the description field shows
            // Then the hint reads as text, with no HTML tags left in it
            expect(screen.getByText('client name')).toBeOnTheScreen();
            expect(screen.queryByText(/<strong>/)).not.toBeOnTheScreen();
        });

        it('saves the typed description when the input loses focus', async () => {
            // Given a saved expense whose description is shown in the input
            renderDescription();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Description');
            expect(input.props.value).toBe('Team lunch');

            // When a new description is typed with spaces around it and the input is left
            fireEvent(input, 'focus');
            fireEvent.changeText(input, ' Client dinner ');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then the trimmed description is saved to that expense, as the description page would save it
            expect(updateMoneyRequestDescription).toHaveBeenCalledTimes(1);
            expect(updateMoneyRequestDescription).toHaveBeenCalledWith(
                expect.objectContaining({transactionID: TRANSACTION_ID, comment: 'Client dinner', transactionThreadReport: threadReport}),
            );
        });

        it('does not save a description that did not change', async () => {
            // Given a saved expense whose description is shown in the input
            renderDescription();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Description');

            // When the input is focused and left as it was
            fireEvent(input, 'focus');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then nothing is sent
            expect(updateMoneyRequestDescription).not.toHaveBeenCalled();
        });

        it('does not save a description whose saved HTML ends in a line break when the input is only focused', async () => {
            // Given a saved description stored as HTML with a trailing line break, which reads back as markdown with a
            // trailing newline that trimming would turn into a change
            renderField(
                <DescriptionInputField
                    transaction={{...transaction, comment: {comment: 'Team lunch<br />'}}}
                    updateParams={updateParams}
                    isReportInGroupPolicy
                />,
            );
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Description');

            // When the input is focused and left without typing
            fireEvent(input, 'focus');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then nothing is sent, as the user changed nothing
            expect(updateMoneyRequestDescription).not.toHaveBeenCalled();
        });

        it('shows an error instead of saving a description over the length limit', async () => {
            // Given a saved expense whose description is shown in the input
            renderDescription();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Description');

            // When a description longer than the limit is typed and the input is left
            fireEvent(input, 'focus');
            fireEvent.changeText(input, 'a'.repeat(CONST.DESCRIPTION_LIMIT + 1));
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then the field reports it under the input and the expense keeps its description
            expect(screen.getByText(/This description is too long/)).toBeOnTheScreen();
            expect(updateMoneyRequestDescription).not.toHaveBeenCalled();
        });

        it('saves the typed description when its screen closes before the input loses focus', async () => {
            // Given a description input with a new description typed in it
            const {unmount} = renderDescription();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Description');
            fireEvent(input, 'focus');
            fireEvent.changeText(input, 'Client dinner');

            // When the screen closes while the input is still focused, as the back button does on iOS and Android,
            // where the input's blur only arrives after the screen is gone
            closeScreen(unmount);
            await waitForBatchedUpdatesWithAct();

            // Then the typed description is still saved, as it is when the input loses focus
            expect(updateMoneyRequestDescription).toHaveBeenCalledTimes(1);
            expect(updateMoneyRequestDescription).toHaveBeenCalledWith(expect.objectContaining({transactionID: TRANSACTION_ID, comment: 'Client dinner'}));
        });

        it('does not save the typed description when the input goes away while its screen stays open', async () => {
            // Given a description input with a new description typed in it
            const {unmount} = renderDescription();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Description');
            fireEvent(input, 'focus');
            fireEvent.changeText(input, 'Client dinner');

            // When the input unmounts without its screen closing, as it does when the expense is deleted on another device
            unmount();
            await waitForBatchedUpdatesWithAct();

            // Then nothing is sent, since a save would write the old expense back after it was deleted
            expect(updateMoneyRequestDescription).not.toHaveBeenCalled();
        });

        it('saves the typed description once when the input loses focus before its screen closes', async () => {
            // Given a description input with a new description typed in it
            const {unmount} = renderDescription();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Description');
            fireEvent(input, 'focus');
            fireEvent.changeText(input, 'Client dinner');

            // When the input loses focus, as it does on web when the back button is pressed, and the screen then closes
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();
            closeScreen(unmount);
            await waitForBatchedUpdatesWithAct();

            // Then the description is sent only once, by the blur
            expect(updateMoneyRequestDescription).toHaveBeenCalledTimes(1);
        });

        it('saves the typed description once when its screen starts closing before the input loses focus', async () => {
            // Given a description input with a new description typed in it
            renderDescription();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Description');
            fireEvent(input, 'focus');
            fireEvent.changeText(input, 'Client dinner');

            // When the screen starts closing, and the input's blur arrives while the screen is still animating out, as
            // when Escape closes the panel on web
            act(() => {
                for (const listener of mockBeforeRemoveListeners) {
                    listener();
                }
            });
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then the description is sent only once, by the screen closing
            expect(updateMoneyRequestDescription).toHaveBeenCalledTimes(1);
            expect(updateMoneyRequestDescription).toHaveBeenCalledWith(expect.objectContaining({comment: 'Client dinner'}));
        });

        it('does not save a description over the length limit when its screen closes', async () => {
            // Given a description input with a description longer than the limit typed in it
            const {unmount} = renderDescription();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Description');
            fireEvent(input, 'focus');
            fireEvent.changeText(input, 'a'.repeat(CONST.DESCRIPTION_LIMIT + 1));

            // When the screen closes while the input is still focused
            closeScreen(unmount);
            await waitForBatchedUpdatesWithAct();

            // Then nothing is sent, since the description page would refuse that description too
            expect(updateMoneyRequestDescription).not.toHaveBeenCalled();
        });
    });
    describe('AmountInputField', () => {
        const policy: Policy = {
            id: POLICY_ID,
            name: 'Workspace',
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.ADMIN,
            owner: 'owner@test.com',
            outputCurrency: CONST.CURRENCY.USD,
        };
        const amountField = (amount = 5000, currency: string = CONST.CURRENCY.USD, isAmountUnset = false) => (
            <Providers>
                <AmountInputField
                    transaction={transaction}
                    updateParams={updateParams}
                    duplicates={NO_DUPLICATES}
                    policy={policy}
                    policyCategories={undefined}
                    amount={amount}
                    isAmountUnset={isAmountUnset}
                    currency={currency}
                    label="Amount"
                    iouType={CONST.IOU.TYPE.SUBMIT}
                    allowNegative={false}
                    isP2P
                    isCurrencyEditable
                />
            </Providers>
        );
        const renderAmount = (amount?: number) => render(amountField(amount));

        it('does not save when the amount and currency change elsewhere while the untouched input is focused', async () => {
            // Given a saved expense of $10.75 whose amount input is focused, with nothing typed
            const {rerender} = renderAmount(1075);
            await waitForBatchedUpdatesWithAct();
            fireEvent(screen.getByLabelText('Amount'), 'focus');

            // When another tab changes the expense to ¥20, and the input is then left
            rerender(amountField(2000, 'JPY'));
            await waitForBatchedUpdatesWithAct();
            fireEvent(screen.getByLabelText('Amount'), 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then nothing is sent, since cutting the old text to yen's decimals is not an edit, and the input shows the new amount
            expect(updateMoneyRequestAmountAndCurrency).not.toHaveBeenCalled();
            expect(screen.getByLabelText('Amount').props.value).toBe('20');
        });

        it('drops a typed amount when the currency changes elsewhere before the input is left', async () => {
            // Given a saved expense of $10.75 whose amount input is focused with $12.75 typed in it
            const {rerender} = renderAmount(1075);
            await waitForBatchedUpdatesWithAct();
            fireEvent(screen.getByLabelText('Amount'), 'focus');
            fireEvent.changeText(screen.getByLabelText('Amount'), '12.75');

            // When another tab changes the expense to ¥20, and the input is then left
            rerender(amountField(2000, 'JPY'));
            await waitForBatchedUpdatesWithAct();
            fireEvent(screen.getByLabelText('Amount'), 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then nothing is sent, since the typed amount was in dollars and would otherwise be saved as ¥12, and the input shows the new amount
            expect(updateMoneyRequestAmountAndCurrency).not.toHaveBeenCalled();
            expect(screen.getByLabelText('Amount').props.value).toBe('20');
        });

        it('does not save when the input reformats an amount it cannot hold as it mounts', async () => {
            // Given a saved expense of $12,345,678,901.25, which has more digits than the amount input accepts
            renderAmount(1234567890125);

            // When the expense view opens and nobody touches the field
            await waitForBatchedUpdatesWithAct();

            // Then nothing is sent, since the input dropping the cents to fit the amount is not an edit
            expect(updateMoneyRequestAmountAndCurrency).not.toHaveBeenCalled();
        });

        it('keeps the Sentry label of the amount row it took the place of', async () => {
            // Given a saved expense whose amount is edited in place
            renderAmount();
            await waitForBatchedUpdatesWithAct();

            // When the input shows
            // Then it reports under the amount field's own label rather than the one every text input defaults to
            expect(screen.UNSAFE_getByType(TextInput).props.sentryLabel).toBe(CONST.SENTRY_LABEL.MONEY_REQUEST_VIEW.AMOUNT_FIELD);
        });

        it('saves the typed amount when the input loses focus', async () => {
            // Given a saved expense whose amount is shown in the input
            renderAmount();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Amount');
            expect(input.props.value).toBe('50.00');

            // When a new amount is typed and the input is left
            fireEvent(input, 'focus');
            fireEvent.changeText(input, '72.5');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then the amount is saved to that expense in the smallest currency unit, with its currency unchanged
            expect(updateMoneyRequestAmountAndCurrency).toHaveBeenCalledTimes(1);
            expect(updateMoneyRequestAmountAndCurrency).toHaveBeenCalledWith(
                expect.objectContaining({transactionID: TRANSACTION_ID, amount: 7250, currency: CONST.CURRENCY.USD, transactionThreadReport: threadReport}),
            );
        });

        it('does not save an amount that is worth the same as the saved one', async () => {
            // Given a saved expense whose amount is shown in the input
            renderAmount();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Amount');

            // When the same amount is typed without its trailing zeros and the input is left
            fireEvent(input, 'focus');
            fireEvent.changeText(input, '50');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then nothing is sent, and the input goes back to showing the amount the way the expense holds it
            expect(updateMoneyRequestAmountAndCurrency).not.toHaveBeenCalled();
            expect(screen.getByLabelText('Amount').props.value).toBe('50.00');
        });

        it('brings the saved amount back when the input is cleared', async () => {
            // Given a saved expense whose amount is shown in the input
            renderAmount();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Amount');

            // When the amount is deleted and the input is left
            fireEvent(input, 'focus');
            fireEvent.changeText(input, '');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then nothing is sent and the saved amount shows again, since an expense always has an amount
            expect(updateMoneyRequestAmountAndCurrency).not.toHaveBeenCalled();
            expect(screen.getByLabelText('Amount').props.value).toBe('50.00');
        });

        it('shows an error instead of saving an amount the amount page would reject', async () => {
            // Given a saved expense between two people, which cannot be for nothing
            renderAmount();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Amount');

            // When zero is typed and the input is left
            fireEvent(input, 'focus');
            fireEvent.changeText(input, '0');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then the field reports it under the input and the expense keeps its amount
            expect(screen.getByText('Please enter a valid amount before continuing')).toBeOnTheScreen();
            expect(updateMoneyRequestAmountAndCurrency).not.toHaveBeenCalled();
        });

        it('saves the typed amount when its screen closes before the input loses focus', async () => {
            // Given an amount input with a new amount typed in it
            const {unmount} = renderAmount();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Amount');
            fireEvent(input, 'focus');
            fireEvent.changeText(input, '72.5');

            // When the screen closes while the input is still focused, as the back button does on iOS and Android
            closeScreen(unmount);
            await waitForBatchedUpdatesWithAct();

            // Then the typed amount is still saved, as it is when the input loses focus
            expect(updateMoneyRequestAmountAndCurrency).toHaveBeenCalledTimes(1);
            expect(updateMoneyRequestAmountAndCurrency).toHaveBeenCalledWith(expect.objectContaining({transactionID: TRANSACTION_ID, amount: 7250}));
        });

        it('starts empty for an expense with no amount yet and saves the amount typed into it', async () => {
            // Given an expense whose receipt is still scanning, so its amount is only a zero kept until it gets one
            render(amountField(0, CONST.CURRENCY.USD, true));
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Amount');

            // When the input shows
            // Then it is empty, as the amount page is for such an expense, rather than show 0.00 as if that were the amount
            expect(input.props.value).toBe('');

            // When an amount is typed and the input is left
            fireEvent(input, 'focus');
            fireEvent.changeText(input, '12');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then that amount is saved to the expense
            expect(updateMoneyRequestAmountAndCurrency).toHaveBeenCalledTimes(1);
            expect(updateMoneyRequestAmountAndCurrency).toHaveBeenCalledWith(expect.objectContaining({transactionID: TRANSACTION_ID, amount: 1200}));
        });

        it('saves a typed zero for an expense with no amount yet', async () => {
            // Given a workspace expense whose receipt scan failed, so its amount is only a zero kept until it gets one
            renderField(
                <AmountInputField
                    transaction={transaction}
                    updateParams={updateParams}
                    duplicates={NO_DUPLICATES}
                    policy={policy}
                    policyCategories={undefined}
                    amount={0}
                    isAmountUnset
                    currency={CONST.CURRENCY.USD}
                    label="Amount"
                    iouType={CONST.IOU.TYPE.SUBMIT}
                    allowNegative={false}
                    isP2P={false}
                    isCurrencyEditable={false}
                />,
            );
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Amount');

            // When zero is typed and the input is left
            fireEvent(input, 'focus');
            fireEvent.changeText(input, '0');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then the zero is saved, as the amount page saves it for a failed scan, since that is how the user confirms
            // the receipt was for nothing and clears its missing amount error
            expect(updateMoneyRequestAmountAndCurrency).toHaveBeenCalledTimes(1);
            expect(updateMoneyRequestAmountAndCurrency).toHaveBeenCalledWith(expect.objectContaining({transactionID: TRANSACTION_ID, amount: 0}));
        });
    });

    describe('TaxAmountInputField', () => {
        // A 10% tax included in a 55.00 expense works out to 5.00, which is the most the tax amount can be
        const taxPolicy: Policy = {
            id: POLICY_ID,
            name: 'Workspace',
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.ADMIN,
            owner: 'owner@test.com',
            outputCurrency: CONST.CURRENCY.USD,
            taxRates: {name: 'Tax', defaultExternalID: TAX_CODE, defaultValue: '10%', foreignTaxDefault: TAX_CODE, taxes: {[TAX_CODE]: {name: 'VAT', value: '10%'}}},
        };
        const taxedTransaction: Transaction = {...transaction, amount: 5500, taxCode: TAX_CODE, taxAmount: 300};
        const renderTaxAmount = (taxCode: string = TAX_CODE) =>
            renderField(
                <TaxAmountInputField
                    transaction={{...taxedTransaction, taxCode}}
                    updateParams={updateParams}
                    policy={taxPolicy}
                    taxAmount={300}
                    currency={CONST.CURRENCY.USD}
                    label="Tax amount"
                />,
            );

        it('keeps the Sentry label of the tax amount row it took the place of', async () => {
            // Given a saved expense whose tax amount is edited in place
            renderTaxAmount();
            await waitForBatchedUpdatesWithAct();

            // When the input shows
            // Then it reports under the tax amount field's own label rather than the one every text input defaults to
            expect(screen.UNSAFE_getByType(TextInput).props.sentryLabel).toBe(CONST.SENTRY_LABEL.MONEY_REQUEST_VIEW.TAX_AMOUNT_FIELD);
        });

        it('saves the typed tax amount when the input loses focus', async () => {
            // Given a saved expense whose tax amount is shown in the input
            renderTaxAmount();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Tax amount');
            expect(input.props.value).toBe('3.00');

            // When a new tax amount within what the tax rate allows is typed and the input is left
            fireEvent(input, 'focus');
            fireEvent.changeText(input, '4.5');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then it is saved to that expense in the smallest currency unit, as the tax amount page would save it
            expect(updateMoneyRequestTaxAmount).toHaveBeenCalledTimes(1);
            expect(updateMoneyRequestTaxAmount).toHaveBeenCalledWith(expect.objectContaining({transactionID: TRANSACTION_ID, taxAmount: 450, transactionThreadReport: threadReport}));
        });

        it('caps the tax by the workspace default rate when the saved tax code is empty', async () => {
            // Given a saved expense whose tax code is an empty string, for which the rate row shows the workspace's default 10%
            renderTaxAmount('');
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Tax amount');

            // When a tax amount within what the default rate allows is typed and the input is left
            fireEvent(input, 'focus');
            fireEvent.changeText(input, '4.5');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then it is saved, as the tax amount page would, instead of being refused as above a cap of zero
            expect(updateMoneyRequestTaxAmount).toHaveBeenCalledWith(expect.objectContaining({transactionID: TRANSACTION_ID, taxAmount: 450}));
        });

        it('shows an error instead of saving a tax amount above what the tax rate works out to', async () => {
            // Given a saved expense whose tax rate allows at most 5.00 of tax
            renderTaxAmount();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Tax amount');

            // When a larger tax amount is typed and the input is left
            fireEvent(input, 'focus');
            fireEvent.changeText(input, '9');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then the field reports the limit under the input, as the tax amount page does, and nothing is saved
            expect(screen.getByText(/maximum tax amount/i)).toBeOnTheScreen();
            expect(updateMoneyRequestTaxAmount).not.toHaveBeenCalled();
        });

        it('does not save when the input is left without a change', async () => {
            // Given a saved expense whose tax amount is shown in the input
            renderTaxAmount();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Tax amount');

            // When the input is focused and left without typing
            fireEvent(input, 'focus');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then nothing is sent, so no pointless edit shows up on the expense
            expect(updateMoneyRequestTaxAmount).not.toHaveBeenCalled();
        });
    });

    describe('DateInputField', () => {
        it('offers no clear button, since a saved expense always has a date', async () => {
            // Given a saved expense with a date
            renderField(
                <DateInputField
                    transaction={transaction}
                    updateParams={updateParams}
                    duplicates={NO_DUPLICATES}
                    isTrackExpense={false}
                    label="date"
                />,
            );
            await waitForBatchedUpdatesWithAct();

            // When its date field shows
            // Then the picker hides its clear button, which would blank the field without changing the saved date
            expect(mockShouldHideDateClearButton).toBe(true);
            // And it keeps the Sentry label of the date row it took the place of
            expect(mockDateSentryLabel).toBe(CONST.SENTRY_LABEL.MONEY_REQUEST_VIEW.DATE_FIELD);
        });

        it('saves the day already shown when the stored date also has a time', async () => {
            // Given a saved expense whose stored date carries a SmartScan time on the day the field shows
            renderField(
                <DateInputField
                    transaction={{...transaction, created: '2025-06-01 14:30:00'}}
                    updateParams={updateParams}
                    duplicates={NO_DUPLICATES}
                    isTrackExpense={false}
                    label="date"
                />,
            );
            await waitForBatchedUpdatesWithAct();

            // When the user picks that same day
            act(() => mockPickDate?.('2025-06-01'));
            await waitForBatchedUpdatesWithAct();

            // Then the date is saved without the time, the same as on the date page, so a futureDate violation can clear
            expect(updateMoneyRequestDate).toHaveBeenCalledTimes(1);
            expect(updateMoneyRequestDate).toHaveBeenCalledWith(expect.objectContaining({transactionID: TRANSACTION_ID, value: '2025-06-01'}));
        });

        it('sends nothing when the picked day is the stored date', async () => {
            // Given a saved expense whose stored date has no time
            renderField(
                <DateInputField
                    transaction={transaction}
                    updateParams={updateParams}
                    duplicates={NO_DUPLICATES}
                    isTrackExpense={false}
                    label="date"
                />,
            );
            await waitForBatchedUpdatesWithAct();

            // When the user picks the day it already holds
            act(() => mockPickDate?.('2025-06-01'));
            await waitForBatchedUpdatesWithAct();

            // Then nothing is sent, so no pointless edit shows up on the expense
            expect(updateMoneyRequestDate).not.toHaveBeenCalled();
        });
    });

    describe('useUpdateTransactionDate', () => {
        it('saves the picked date to the saved expense', async () => {
            // Given the save hook for a reported expense
            const {result} = renderHook(
                () => useUpdateTransactionDate({transaction, updateParams: useMoneyRequestUpdateParams(TRANSACTION_ID, threadReport), duplicates: NO_DUPLICATES, isTrackExpense: false}),
                {
                    wrapper: Providers,
                },
            );
            await waitForBatchedUpdatesWithAct();

            // When a date is saved through it
            await act(() => result.current.updateDate('2025-07-15'));

            // Then the date is written to that expense with its parent report, which the write needs to recompute violations
            expect(updateMoneyRequestDate).toHaveBeenCalledTimes(1);
            expect(updateMoneyRequestDate).toHaveBeenCalledWith(
                expect.objectContaining({transactionID: TRANSACTION_ID, value: '2025-07-15', transactionThreadReport: threadReport, parentReport: expenseReport}),
            );
        });
    });
});
