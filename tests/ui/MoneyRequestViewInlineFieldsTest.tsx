import {act, fireEvent, render, renderHook, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import type {DatePickerProps} from '@components/DatePicker/types';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import AmountInputField from '@components/ReportActionItem/MoneyRequestViewFields/AmountInputField';
import DateInputField from '@components/ReportActionItem/MoneyRequestViewFields/DateInputField';
import DescriptionInputField from '@components/ReportActionItem/MoneyRequestViewFields/DescriptionInputField';
import MerchantInputField from '@components/ReportActionItem/MoneyRequestViewFields/MerchantInputField';
import TaxAmountInputField from '@components/ReportActionItem/MoneyRequestViewFields/TaxAmountInputField';
import ScrollView from '@components/ScrollView';
import TextInput from '@components/TextInput';

import type UseDiscardChangesConfirmationOptions from '@hooks/useDiscardChangesConfirmation/types';
import type {DuplicateTransactionsAndViolations} from '@hooks/useDuplicateTransactionsAndViolations';
import useMoneyRequestUpdateParams from '@hooks/useMoneyRequestUpdateParams';
import type {MoneyRequestUpdateParams} from '@hooks/useMoneyRequestUpdateParams';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';
import useUpdateTransactionDate from '@hooks/useUpdateTransactionDate';

import variables from '@styles/variables';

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
import {StyleSheet} from 'react-native';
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
// The amount input asks the navigator whether its screen is focused, and these fields render outside one.
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useIsFocused: jest.fn(() => true),
}));
// The prompt itself is covered by the useDiscardChangesConfirmation tests; here only what a field asks it and does with
// the answer matters. The latest field to render is the one a test drives.
let mockDiscardPrompt: UseDiscardChangesConfirmationOptions | undefined;
jest.mock('@hooks/useDiscardChangesConfirmation', () => ({
    __esModule: true,
    default: (options: UseDiscardChangesConfirmationOptions) => {
        mockDiscardPrompt = options;
        return {suppressDiscardPrompt: jest.fn()};
    },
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
let mockShouldEnableMonthYearBackdrop: boolean | undefined;
jest.mock(
    '@components/DatePicker',
    () =>
        ({
            onInputChange,
            shouldHideClearButton,
            sentryLabel,
            shouldEnableMonthYearBackdropInNarrowPane,
        }: Pick<DatePickerProps, 'onInputChange' | 'shouldHideClearButton' | 'sentryLabel' | 'shouldEnableMonthYearBackdropInNarrowPane'>) => {
            mockPickDate = onInputChange;
            mockShouldHideDateClearButton = shouldHideClearButton;
            mockDateSentryLabel = sentryLabel;
            mockShouldEnableMonthYearBackdrop = shouldEnableMonthYearBackdropInNarrowPane;
            return null;
        },
);
// The fields render outside a navigator; a test turns this on to stand in for an expense opened in the RHP.
let mockIsInNarrowPaneModal = false;
jest.mock('@hooks/useResponsiveLayout', () => {
    const actualUseResponsiveLayout = jest.requireActual<{default: () => ResponsiveLayoutResult}>('@hooks/useResponsiveLayout').default;
    return {
        __esModule: true,
        default: () => ({...actualUseResponsiveLayout(), isInNarrowPaneModal: mockIsInNarrowPaneModal}),
    };
});
// The currency list is covered by its own tests; here only what the amount field does with a picked currency matters.
let mockPickCurrency: ((currency: string) => void) | undefined;
jest.mock('@pages/iou/request/step/IOURequestStepCurrencyModal', () => ({onInputChange}: {onInputChange?: (currency: string) => void}) => {
    mockPickCurrency = onInputChange;
    return null;
});
// The test renderer is in portrait; a test turns this on to stand in for a phone held in landscape.
let mockIsInLandscapeMode = false;
jest.mock('@hooks/useIsInLandscapeMode', () => () => mockIsInLandscapeMode);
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

/** The blur event of an input losing focus to the element with the given ID, as on web, where the event names the element taking focus */
const blurEventTo = (elementID: string) => {
    const element = document.createElement('div');
    element.id = elementID;
    return {nativeEvent: {relatedTarget: element}};
};

const openDiscardPrompt = () => act(() => mockDiscardPrompt?.onVisibilityChange?.(true));
const answerDiscardPrompt = async (shouldDiscard: boolean) => {
    await act(async () => {
        mockDiscardPrompt?.onVisibilityChange?.(false);
        await (shouldDiscard ? mockDiscardPrompt?.onConfirm?.() : mockDiscardPrompt?.onCancel?.());
    });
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

    // Reset here rather than in the tests that change them, so a test that fails early can't leave the rest of the file
    // running on a landscape phone or a device without a touch screen
    afterEach(() => {
        mockIsInLandscapeMode = false;
        mockCanUseTouchScreen = true;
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

        it('keeps the error and the refused merchant when the input is focused and left again without typing', async () => {
            // Given a saved expense whose merchant was replaced by one the field refused
            renderMerchant();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Merchant');
            fireEvent(input, 'focus');
            fireEvent.changeText(input, CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT);
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // When the input is focused and left again without typing
            fireEvent(input, 'focus');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then the error and the refused merchant stay until a valid merchant is typed, rather than the saved merchant
            // coming back as if the edit had gone through
            expect(screen.getByText('Please enter a valid merchant')).toBeOnTheScreen();
            expect(screen.getByLabelText('Merchant').props.value).toBe(CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT);
            expect(updateMoneyRequestMerchant).not.toHaveBeenCalled();
        });

        it('asks before the expense is left with a typed merchant, but not with one that would not be saved', async () => {
            // Given a merchant input the user is typing in
            renderMerchant();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Merchant');
            fireEvent(input, 'focus');

            // When only a trailing space is typed
            fireEvent.changeText(input, 'Coffee Shop ');

            // Then there is nothing to ask about, since leaving the input would save nothing
            expect(mockDiscardPrompt?.getHasUnsavedChanges()).toBe(false);

            // When a new merchant is typed
            fireEvent.changeText(input, 'Tea House');

            // Then leaving the expense asks first, since a back press on a phone leaves before the blur that saves it
            expect(mockDiscardPrompt?.getHasUnsavedChanges()).toBe(true);
        });

        it('drops a typed merchant the user discards without saving it on the blur behind the prompt', async () => {
            // Given a merchant input with a new merchant typed in it
            renderMerchant();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Merchant');
            fireEvent(input, 'focus');
            fireEvent.changeText(input, 'Tea House');

            // When the user tries to leave, so the prompt opens and the input loses focus behind it, and then picks Discard
            openDiscardPrompt();
            fireEvent(input, 'blur');
            await answerDiscardPrompt(true);
            await waitForBatchedUpdatesWithAct();

            // Then nothing is saved and the input shows the saved merchant again
            expect(updateMoneyRequestMerchant).not.toHaveBeenCalled();
            expect(screen.getByLabelText('Merchant').props.value).toBe('Coffee Shop');
        });

        it('keeps a typed merchant unsaved when the back button takes focus, so leaving asks about it', async () => {
            // Given a merchant input with a new merchant typed in it
            renderMerchant();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Merchant');
            fireEvent(input, 'focus');
            fireEvent.changeText(input, 'Tea House');

            // When the back button is pressed on web, which takes focus before its press leaves the expense
            fireEvent(input, 'blur', blurEventTo(CONST.BACK_BUTTON_NATIVE_ID));
            await waitForBatchedUpdatesWithAct();

            // Then the merchant is not saved, so the press asks whether to discard it
            expect(updateMoneyRequestMerchant).not.toHaveBeenCalled();
            expect(mockDiscardPrompt?.getHasUnsavedChanges()).toBe(true);

            // When the user cancels and then leaves the input
            openDiscardPrompt();
            await answerDiscardPrompt(false);
            fireEvent(input, 'focus');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then the merchant is saved, the same as if the back button had never been pressed
            expect(updateMoneyRequestMerchant).toHaveBeenCalledTimes(1);
            expect(updateMoneyRequestMerchant).toHaveBeenCalledWith(expect.objectContaining({value: 'Tea House'}));
        });

        it('saves a typed merchant when focus moves anywhere but a control that leaves the expense', async () => {
            // Given a merchant input with a new merchant typed in it
            renderMerchant();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Merchant');
            fireEvent(input, 'focus');
            fireEvent.changeText(input, 'Tea House');

            // When another control on the expense takes focus
            fireEvent(input, 'blur', blurEventTo('someOtherControl'));
            await waitForBatchedUpdatesWithAct();

            // Then the merchant is saved, since the user is staying on the expense
            expect(updateMoneyRequestMerchant).toHaveBeenCalledTimes(1);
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
        const descriptionField = (hint?: string, comment = 'Team lunch', errorText?: string) => (
            <Providers>
                <HTMLEngineProvider>
                    <DescriptionInputField
                        transaction={{...transaction, comment: {comment}}}
                        updateParams={updateParams}
                        isReportInGroupPolicy
                        hint={hint}
                        errorText={errorText}
                    />
                </HTMLEngineProvider>
            </Providers>
        );
        const renderDescription = (hint?: string) => render(descriptionField(hint));
        const editDescription = () => {
            fireEvent.press(screen.getByRole('button', {name: /^Description/}), {nativeEvent: {}});
            return screen.getByLabelText('Description');
        };

        it('focuses the input when the row is pressed in landscape', async () => {
            // Given a saved description on a phone held in landscape, where inputs do not take focus on their own
            mockIsInLandscapeMode = true;
            renderDescription();
            await waitForBatchedUpdatesWithAct();

            // When the row is pressed
            const input = editDescription();

            // Then the input still asks for focus, since the press is the user asking to edit. Left unfocused it would
            // show the description's markdown with no keyboard until the user tapped into it.
            expect(input.props.autoFocus).toBe(true);
        });

        it('shows four lines of a long description and scrolls the rest inside the field', async () => {
            // Given a saved description much longer than four lines
            render(descriptionField(undefined, Array.from({length: 20}, (_, index) => `Line ${index + 1}`).join('<br />')));
            await waitForBatchedUpdatesWithAct();

            // When the row renders
            // Then its value sits in a scroller no taller than four lines, so the rest of the expense stays in view, and the
            // scroller takes part in nested scrolling, which Android needs before a scroller inside the report's list moves
            const scroller = screen.UNSAFE_getByType(ScrollView);
            expect(StyleSheet.flatten(scroller.props.style)).toEqual(expect.objectContaining({maxHeight: 4 * variables.fontSizeNormalHeight}));
            expect(scroller.props.nestedScrollEnabled).toBe(true);
            expect(screen.getByText(/Line 20/)).toBeOnTheScreen();
        });

        it.each([
            ['google.com', '<a href="https://google.com">google.com</a>', '[google.com](https://google.com)'],
            ['https://google.com', '<a href="https://google.com">https://google.com</a>', '[https://google.com](https://google.com)'],
            ['Search', '<strong>Find</strong> <a href="https://google.com">Search</a><br />', '*Find* [Search](https://google.com)\n'],
        ])('renders %s as HTML and exposes Markdown only while editing', async (label, html, markdown) => {
            // Given a saved description with a link and possibly other formatting
            render(descriptionField(undefined, html));
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByText(label)).toBeOnTheScreen();
            expect(screen.queryByLabelText('Description')).not.toBeOnTheScreen();
            expect(screen.queryByText(markdown)).not.toBeOnTheScreen();

            // When the user opens the editor and leaves it without changing the Markdown
            const input = editDescription();
            expect(input.props.value).toBe(markdown);
            fireEvent(input, 'focus');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then the formatted description returns without rewriting its HTML or link destination
            expect(screen.getByText(label)).toBeOnTheScreen();
            expect(screen.queryByLabelText('Description')).not.toBeOnTheScreen();
            expect(updateMoneyRequestDescription).not.toHaveBeenCalled();
        });

        it('asks before the expense is left with a typed description', async () => {
            // Given a description editor
            renderDescription();
            await waitForBatchedUpdatesWithAct();
            const input = editDescription();
            fireEvent(input, 'focus');

            // When only a trailing space is typed
            fireEvent.changeText(input, 'Team lunch ');

            // Then there is nothing to ask about, since leaving the input would save nothing
            expect(mockDiscardPrompt?.getHasUnsavedChanges()).toBe(false);

            // When a new description is typed
            fireEvent.changeText(input, 'Client dinner');

            // Then leaving the expense asks first, since a back press on a phone leaves before the blur that saves it
            expect(mockDiscardPrompt?.getHasUnsavedChanges()).toBe(true);
        });

        it('holds a typed description while the discard prompt is open and saves it once the user stays', async () => {
            // Given a description editor with a new description typed in it
            renderDescription();
            await waitForBatchedUpdatesWithAct();
            const input = editDescription();
            fireEvent(input, 'focus');
            fireEvent.changeText(input, 'Client dinner');

            // When the user tries to leave, so the prompt opens and the input loses focus behind it
            openDiscardPrompt();
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then nothing is saved while the prompt asks whether to throw the edit away, and the editor stays open
            expect(updateMoneyRequestDescription).not.toHaveBeenCalled();
            expect(screen.getByLabelText('Description').props.value).toBe('Client dinner');

            // When the user cancels and then leaves the input
            await answerDiscardPrompt(false);
            fireEvent(screen.getByLabelText('Description'), 'focus');
            fireEvent(screen.getByLabelText('Description'), 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then the description is saved, the same as if the prompt had never opened
            expect(updateMoneyRequestDescription).toHaveBeenCalledTimes(1);
            expect(updateMoneyRequestDescription).toHaveBeenCalledWith(expect.objectContaining({comment: 'Client dinner'}));
        });

        it('drops a typed description the user discards', async () => {
            // Given a description editor with a new description typed in it
            renderDescription();
            await waitForBatchedUpdatesWithAct();
            const input = editDescription();
            fireEvent(input, 'focus');
            fireEvent.changeText(input, 'Client dinner');

            // When the user tries to leave and picks Discard
            openDiscardPrompt();
            fireEvent(input, 'blur');
            await answerDiscardPrompt(true);
            await waitForBatchedUpdatesWithAct();

            // Then nothing is saved and the saved description shows again, so a late blur has no edit left to save
            expect(updateMoneyRequestDescription).not.toHaveBeenCalled();
            expect(screen.queryByLabelText('Description')).not.toBeOnTheScreen();
            expect(screen.getByText('Team lunch')).toBeOnTheScreen();
        });

        it('keeps a typed description unsaved when the overlay takes focus, so closing the panel asks about it', async () => {
            // Given a description editor with a new description typed in it
            renderDescription();
            await waitForBatchedUpdatesWithAct();
            const input = editDescription();
            fireEvent(input, 'focus');
            fireEvent.changeText(input, 'Client dinner');

            // When the overlay beside the panel is clicked on web, which takes focus before its press closes the panel
            fireEvent(input, 'blur', blurEventTo(CONST.OVERLAY.BOTTOM_BUTTON_NATIVE_ID));
            await waitForBatchedUpdatesWithAct();

            // Then the description is not saved and the editor keeps it, so the press asks whether to discard it
            expect(updateMoneyRequestDescription).not.toHaveBeenCalled();
            expect(screen.getByLabelText('Description').props.value).toBe('Client dinner');
            expect(mockDiscardPrompt?.getHasUnsavedChanges()).toBe(true);
        });

        it('lets an empty description be opened and saved', async () => {
            // Given an expense without a description
            render(descriptionField(undefined, ''));
            await waitForBatchedUpdatesWithAct();

            // When the placeholder is activated and a description is entered
            const input = editDescription();
            fireEvent(input, 'focus');
            fireEvent.changeText(input, 'Client dinner');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then the new description is saved and the editor closes
            expect(updateMoneyRequestDescription).toHaveBeenCalledWith(expect.objectContaining({comment: 'Client dinner'}));
            expect(screen.UNSAFE_queryByType(TextInput)).toBeNull();
        });

        it('shows a remotely updated description after an untouched edit without writing the old value back', async () => {
            // Given an editor opened without typing
            const {rerender} = renderDescription();
            await waitForBatchedUpdatesWithAct();
            const input = editDescription();
            fireEvent(input, 'focus');

            // When another device updates the description before the editor loses focus
            rerender(descriptionField(undefined, '<a href="https://google.com">Search</a>'));
            fireEvent(screen.getByLabelText('Description'), 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then the new saved HTML is shown and no stale edit is sent
            expect(screen.getByText('Search')).toBeOnTheScreen();
            expect(updateMoneyRequestDescription).not.toHaveBeenCalled();
        });

        it('leaves the input on Enter with a hardware keyboard, so Enter saves and Shift+Enter adds a line', async () => {
            // Given a saved expense's description on a device without a touch screen
            mockCanUseTouchScreen = false;
            renderDescription();
            await waitForBatchedUpdatesWithAct();

            // When the input shows
            // Then Enter blurs it, which saves on blur, the way the description page saves on Enter
            const {submitBehavior} = editDescription().props;
            expect(submitBehavior).toBe('blurAndSubmit');
        });

        it('drops the error once a description saved elsewhere replaces the refused text', async () => {
            // Given a description input left with a description over the length limit, so it shows an error
            const {rerender} = renderDescription();
            await waitForBatchedUpdatesWithAct();
            const input = editDescription();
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
            const input = editDescription();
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
            const input = editDescription();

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
            render(descriptionField(undefined, 'Team lunch<br />'));
            await waitForBatchedUpdatesWithAct();
            const input = editDescription();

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
            const input = editDescription();

            // When a description longer than the limit is typed and the input is left
            fireEvent(input, 'focus');
            fireEvent.changeText(input, 'a'.repeat(CONST.DESCRIPTION_LIMIT + 1));
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then the field reports it under the input and the expense keeps its description
            expect(screen.getByLabelText('Description').props.value).toBe('a'.repeat(CONST.DESCRIPTION_LIMIT + 1));
            expect(screen.getByText(/This description is too long/)).toBeOnTheScreen();
            expect(updateMoneyRequestDescription).not.toHaveBeenCalled();
        });

        it('keeps the error and the refused description when the input is focused and left again without typing', async () => {
            // Given a saved expense whose description was replaced by one over the length limit, which the field refused
            renderDescription();
            await waitForBatchedUpdatesWithAct();
            const input = editDescription();
            const tooLongDescription = 'a'.repeat(CONST.DESCRIPTION_LIMIT + 1);
            fireEvent(input, 'focus');
            fireEvent.changeText(input, tooLongDescription);
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // When the input is focused and left again without typing
            fireEvent(input, 'focus');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then the error and the refused description stay until a valid one is typed, rather than the saved
            // description coming back as if the edit had gone through
            expect(screen.getByText(/This description is too long/)).toBeOnTheScreen();
            expect(screen.getByLabelText('Description').props.value).toBe(tooLongDescription);
            expect(updateMoneyRequestDescription).not.toHaveBeenCalled();
        });

        it('shows the violation in place of the hint and reads both with the row, as the input does', async () => {
            // Given a saved description with a category hint and a violation
            const hint = 'Add the attendees';
            const violation = 'Description is required';
            const {rerender} = render(descriptionField(hint, undefined, violation));
            await waitForBatchedUpdatesWithAct();

            // Then the row shows only the violation, and its label carries the value, the hint, and the violation
            expect(screen.getByText(violation)).toBeOnTheScreen();
            expect(screen.queryByText(hint)).not.toBeOnTheScreen();
            expect(screen.getByRole('button', {name: `Description, Team lunch, ${hint}, ${violation}`})).toBeOnTheScreen();

            // When the violation is resolved
            rerender(descriptionField(hint));
            await waitForBatchedUpdatesWithAct();

            // Then the hint shows under the row
            expect(screen.getByText(hint)).toBeOnTheScreen();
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
        const amountField = (amount = 5000, currency: string = CONST.CURRENCY.USD, isAmountPlaceholder = false) => (
            <Providers>
                <AmountInputField
                    transaction={transaction}
                    updateParams={updateParams}
                    duplicates={NO_DUPLICATES}
                    policy={policy}
                    policyCategories={undefined}
                    amount={amount}
                    isAmountPlaceholder={isAmountPlaceholder}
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

        it('holds a currency picked for an expense with no amount yet, and saves it with the amount typed after', async () => {
            // Given an expense whose receipt could not be scanned, so it has no amount yet and its input is empty
            render(amountField(0, CONST.CURRENCY.USD, true));
            await waitForBatchedUpdatesWithAct();

            // When another currency is picked before any amount is typed
            act(() => mockPickCurrency?.('JPY'));
            await waitForBatchedUpdatesWithAct();

            // Then nothing is saved, since saving the currency alone would save a zero amount as if the user had typed it
            expect(updateMoneyRequestAmountAndCurrency).not.toHaveBeenCalled();

            // When an amount is then typed and the input is left
            const input = screen.getByLabelText('Amount');
            fireEvent(input, 'focus');
            fireEvent.changeText(input, '500');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then the amount is saved once, in the picked currency, so a receipt in another currency takes one write
            expect(updateMoneyRequestAmountAndCurrency).toHaveBeenCalledTimes(1);
            expect(updateMoneyRequestAmountAndCurrency).toHaveBeenCalledWith(expect.objectContaining({transactionID: TRANSACTION_ID, amount: 50000, currency: 'JPY'}));
        });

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

        it('asks before the expense is left with a typed amount, but not with one worth the saved amount', async () => {
            // Given an amount input the user is typing in
            renderAmount();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Amount');
            fireEvent(input, 'focus');

            // When the saved amount is typed without its trailing zeros
            fireEvent.changeText(input, '50');

            // Then there is nothing to ask about, since leaving the input would save nothing
            expect(mockDiscardPrompt?.getHasUnsavedChanges()).toBe(false);

            // When a new amount is typed
            fireEvent.changeText(input, '72.5');

            // Then leaving the expense asks first, since a back press on a phone leaves before the blur that saves it
            expect(mockDiscardPrompt?.getHasUnsavedChanges()).toBe(true);
        });

        it('drops a typed amount the user discards without saving it on the blur behind the prompt', async () => {
            // Given an amount input with a new amount typed in it
            renderAmount();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Amount');
            fireEvent(input, 'focus');
            fireEvent.changeText(input, '72.5');

            // When the user tries to leave, so the prompt opens and the input loses focus behind it, and then picks Discard
            openDiscardPrompt();
            fireEvent(input, 'blur');
            await answerDiscardPrompt(true);
            await waitForBatchedUpdatesWithAct();

            // Then nothing is saved and the input shows the saved amount again
            expect(updateMoneyRequestAmountAndCurrency).not.toHaveBeenCalled();
            expect(screen.getByLabelText('Amount').props.value).toBe('50.00');
        });

        it('keeps a typed amount unsaved when the back button takes focus, so leaving asks about it', async () => {
            // Given an amount input with a new amount typed in it
            renderAmount();
            await waitForBatchedUpdatesWithAct();
            const input = screen.getByLabelText('Amount');
            fireEvent(input, 'focus');
            fireEvent.changeText(input, '72.5');

            // When the back button is pressed on web, which takes focus before its press leaves the expense
            fireEvent(input, 'blur', blurEventTo(CONST.BACK_BUTTON_NATIVE_ID));
            await waitForBatchedUpdatesWithAct();

            // Then the amount is not saved, so the press asks whether to discard it
            expect(updateMoneyRequestAmountAndCurrency).not.toHaveBeenCalled();
            expect(mockDiscardPrompt?.getHasUnsavedChanges()).toBe(true);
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

            // When the input is focused and left again without typing
            fireEvent(input, 'focus');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then the error stays until a valid amount is typed
            expect(screen.getByText('Please enter a valid amount before continuing')).toBeOnTheScreen();
            expect(updateMoneyRequestAmountAndCurrency).not.toHaveBeenCalled();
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

        it.each([true, false])('keeps the backdrop of the month and year pickers only inside the RHP (in RHP: %s)', async (isInRHP) => {
            // Given a saved expense that is, or is not, opened in the RHP
            mockIsInNarrowPaneModal = isInRHP;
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
            mockIsInNarrowPaneModal = false;

            // When its date field shows
            // Then the month and year pickers keep their backdrop only in the RHP, where a right-docked modal drops it by
            // default and would leave the expense behind them undimmed
            expect(mockShouldEnableMonthYearBackdrop).toBe(isInRHP);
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
