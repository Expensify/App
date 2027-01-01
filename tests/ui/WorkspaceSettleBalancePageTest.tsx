import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {getMicroSecondOnyxErrorWithMessage} from '@libs/ErrorUtils';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';

import type {SettingsNavigatorParamList} from '@navigation/types';

import WorkspaceSettleBalancePage from '@pages/workspace/expensifyCard/WorkspaceSettleBalancePage';

import CONST from '@src/CONST';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import {SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@src/libs/API/types';
import Navigation from '@src/libs/Navigation/Navigation';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import type * as NativeNavigation from '@react-navigation/native';
import type ReactNative from 'react-native';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import type * as ConfirmModalMock from '../utils/mockUseConfirmModal';

import currencyList from '../unit/currencyList.json';
import getOnyxValue from '../utils/getOnyxValue';
import {getShowConfirmModalOption, mockShowConfirmModal, MockModalActions, resetMockConfirmModal, resolveShowConfirmModal} from '../utils/mockUseConfirmModal';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// These values MUST match the literals used in jest.mock() below, because jest.mock() is hoisted before variable declarations are evaluated
const POLICY_ID = 'policy123';
const WORKSPACE_ACCOUNT_ID = 424242;
const NOT_FOUND_TEXT = 'Mocked not found page';

jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof NativeNavigation>('@react-navigation/native');
    return {
        ...actualNav,
        useIsFocused: () => true,
        useRoute: () => ({
            key: 'test-route',
            name: 'Workspace_ExpensifyCard_Settle_Balance',
            // Must match POLICY_ID
            params: {policyID: 'policy123'},
        }),
        usePreventRemove: jest.fn(),
    };
});

jest.mock('@src/hooks/useResponsiveLayout');

jest.mock('@hooks/useConfirmModal', () => jest.requireActual<typeof ConfirmModalMock>('../utils/mockUseConfirmModal').default);

// Renders the HTML as plain text, so the modal prompt can be read without the HTML engine
jest.mock('@components/RenderHTML', () => {
    const ReactMock = jest.requireActual<typeof React>('react');
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');

    return ({html}: {html: string}) => ReactMock.createElement(Text, null, html.replaceAll(/<[^>]*>/g, ''));
});

// The default fund ID falls back to the workspace account ID when there is no last-selected feed.
jest.mock('@hooks/useWorkspaceAccountID', () => ({
    __esModule: true,
    // Must match WORKSPACE_ACCOUNT_ID
    default: () => 424242,
}));

jest.mock('@hooks/useScreenWrapperTransitionStatus', () => ({
    __esModule: true,
    default: () => ({didScreenTransitionEnd: true}),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        goBack: jest.fn(),
        navigate: jest.fn(),
        // Runs the callback right away, as if the pane had finished closing
        dismissModal: jest.fn(({afterTransition}: {afterTransition?: () => void} = {}) => afterTransition?.()),
        getActiveRoute: jest.fn(() => ''),
        getActiveRouteWithoutParams: jest.fn(() => ''),
        isNavigationReady: jest.fn(() => Promise.resolve()),
        isTopmostRouteModalScreen: jest.fn(() => false),
    },
}));

// Stand in for the real access gate so the test can see whether the page blocks itself
jest.mock('@pages/workspace/AccessOrNotFoundWrapper', () => {
    // A jest.mock factory can't use the imported React or Text, and require() returns an untyped module, so both are cast to their types
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    const ReactMock = require('react') as typeof React;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    const {Text} = require('react-native') as {Text: React.ComponentType<{children?: React.ReactNode}>};

    // The text must match NOT_FOUND_TEXT
    return ({children, shouldBeBlocked}: {children: React.ReactNode; shouldBeBlocked?: boolean}) =>
        shouldBeBlocked ? ReactMock.createElement(Text, null, 'Mocked not found page') : children;
});

const cardSettingsKey = `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${WORKSPACE_ACCOUNT_ID}` as const;
const manualBillingKey = `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_MANUAL_BILLING}${WORKSPACE_ACCOUNT_ID}` as const;
const programKey = CONST.COUNTRY.US;

const route: PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.EXPENSIFY_CARD_SETTLE_BALANCE>['route'] = {
    key: 'workspace-expensify-card-settle-balance',
    name: SCREENS.WORKSPACE.EXPENSIFY_CARD_SETTLE_BALANCE,
    params: {policyID: POLICY_ID},
};
// The screen does not read navigation. This inert test double only satisfies the navigator-provided prop.
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
const navigation = {} as PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.EXPENSIFY_CARD_SETTLE_BALANCE>['navigation'];

const renderPage = () =>
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <WorkspaceSettleBalancePage
                route={route}
                navigation={navigation}
            />
        </ComposeProviders>,
    );

// A workspace on monthly settlement with $17.00 outstanding
const monthlyCardSettings = {[programKey]: {monthlySettlementDate: 10, currentBalance: 1700, currency: 'USD'}};

OnyxUpdateManager();
describe('WorkspaceSettleBalancePage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    const mockFetch = TestHelper.setupGlobalFetchMock();

    beforeEach(async () => {
        resetMockConfirmModal();
        mockFetch.succeed();
        await act(async () => {
            await Onyx.set(ONYXKEYS.CURRENCY_LIST, currencyList);
            await waitForBatchedUpdatesWithAct();
        });
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            // Clearing Onyx does not bring the connection back for the next test
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: false});
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
    });

    // Picks a partial settlement and enters the amount, on a workspace on monthly settlement with $17.00 outstanding
    const openPageWithPartialAmount = async (amount: string) => {
        await act(async () => {
            await Onyx.merge(cardSettingsKey, monthlyCardSettings);
            await waitForBatchedUpdatesWithAct();
        });
        const page = renderPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText('Settle partial balance'));
        await waitForBatchedUpdatesWithAct();
        fireEvent.changeText(screen.getByLabelText('Amount'), amount);
        return page;
    };

    // The modal prompt is built by the page but shown by the global modal, so it is rendered on its own to be read
    const renderConfirmPrompt = () => render(<View>{getShowConfirmModalOption('prompt')}</View>);

    it('queues the full balance as soon as Settle balance is pressed and closes the pane', async () => {
        // Given a workspace on monthly settlement
        await act(async () => {
            await Onyx.merge(cardSettingsKey, monthlyCardSettings);
            await waitForBatchedUpdatesWithAct();
        });

        // When the page opens and Settle balance is pressed without touching anything
        renderPage();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText('Settle current balance')).toBeTruthy();
        expect(screen.getByText('This will settle your current balance in the next business day. Once successful, the amount will be added back to your remaining limit.')).toBeTruthy();
        expect(screen.queryByLabelText('Amount')).toBeNull();
        fireEvent.press(screen.getByRole('button', {name: 'Settle balance'}));
        await waitForBatchedUpdatesWithAct();

        // Then the full balance is queued without a preview or a confirmation, and the pane closes
        await expect(getOnyxValue(manualBillingKey)).resolves.toBe('true');
        TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.QUEUE_EXPENSIFY_CARD_FOR_BILLING, 0, {feedCountry: programKey, domainAccountID: WORKSPACE_ACCOUNT_ID});
        TestHelper.expectAPICommandToHaveBeenCalled(SIDE_EFFECT_REQUEST_COMMANDS.CALCULATE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, 0);
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        expect(Navigation.dismissModal).toHaveBeenCalled();
    });

    it('still queues the full balance offline, since nothing about it depends on the backend', async () => {
        // Given an admin who is offline on a workspace on monthly settlement
        await act(async () => {
            await Onyx.merge(cardSettingsKey, monthlyCardSettings);
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
            await waitForBatchedUpdatesWithAct();
        });

        // When Settle balance is pressed with the current balance picked
        renderPage();
        await waitForBatchedUpdatesWithAct();
        const settleButton = screen.getByRole('button', {name: 'Settle balance'});
        expect(settleButton).toBeEnabled();
        fireEvent.press(settleButton);
        await waitForBatchedUpdatesWithAct();

        // Then the full settlement is queued optimistically, like any other write made offline
        await expect(getOnyxValue(manualBillingKey)).resolves.toBe('true');
        expect(Navigation.dismissModal).toHaveBeenCalled();
    });

    it('reveals the amount input for a partial settlement and refuses a zero amount or one above the balance', async () => {
        // Given a workspace on monthly settlement with $17.00 outstanding
        await act(async () => {
            await Onyx.merge(cardSettingsKey, monthlyCardSettings);
            await waitForBatchedUpdatesWithAct();
        });
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When partial is picked, which reveals the amount input with the rounding hint and the partial explanation
        fireEvent.press(screen.getByText('Settle partial balance'));
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText('Partial amount will be rounded up to the nearest amount that matches a whole number of settled transactions.')).toBeTruthy();
        expect(
            screen.getByText('This will settle a portion of your current balance in the next business day. Once successful, the amount will be added back to your remaining limit.'),
        ).toBeTruthy();

        // When zero is entered
        const amountInput = screen.getByLabelText('Amount');
        fireEvent.changeText(amountInput, '0');
        fireEvent.press(screen.getByRole('button', {name: 'Settle balance'}));
        await waitForBatchedUpdatesWithAct();

        // Then the admin is told the amount has to be above zero
        expect(screen.getByText('Partial amount must be greater than $0.00')).toBeTruthy();

        // When more than the balance is entered
        fireEvent.changeText(amountInput, '50');
        fireEvent.press(screen.getByRole('button', {name: 'Settle balance'}));
        await waitForBatchedUpdatesWithAct();

        // Then the admin is told it cannot exceed the balance, and the backend is not asked for a preview
        expect(screen.getByText('Partial amount cannot exceed current balance')).toBeTruthy();
        TestHelper.expectAPICommandToHaveBeenCalled(SIDE_EFFECT_REQUEST_COMMANDS.CALCULATE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, 0);
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
    });

    it('asks to confirm the rounded amount, explaining the rounding, and queues it once confirmed', async () => {
        // Given a backend that rounds the $3.50 the admin enters up to $4.00
        mockFetch.mockAPICommand(SIDE_EFFECT_REQUEST_COMMANDS.CALCULATE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, () => ({
            jsonCode: CONST.JSON_CODE.SUCCESS,
            roundedAmount: 400,
            maximumAmount: 1700,
            isAboveMaximum: false,
        }));
        await openPageWithPartialAmount('3.50');

        // When Settle balance is pressed
        fireEvent.press(screen.getByRole('button', {name: 'Settle balance'}));
        await waitForBatchedUpdatesWithAct();

        // Then the Confirm amount modal asks about the rounded amount, and nothing is queued or closed yet
        expect(getShowConfirmModalOption('title')).toBe('Confirm amount');
        expect(getShowConfirmModalOption('confirmText')).toBe('Confirm');
        expect(getShowConfirmModalOption('cancelText')).toBe('Cancel');
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.QUEUE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, 0);
        expect(Navigation.dismissModal).not.toHaveBeenCalled();

        // Then the prompt explains the rounding of what was entered and states the amount that will be settled
        renderConfirmPrompt();
        expect(screen.getByText('Your entered amount of $3.50 was rounded up to match a whole number of settled transactions.')).toBeTruthy();
        expect(screen.getByText('Your partial settlement amount will be $4.00.')).toBeTruthy();

        // When the settlement is confirmed
        await act(async () => {
            resolveShowConfirmModal({action: MockModalActions.CONFIRM});
            await waitForBatchedUpdatesWithAct();
        });

        // Then both amounts are sent so the backend can refuse a stale preview, the rounded amount shows as queued and the pane closes
        TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.QUEUE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, 0, {
            feedCountry: programKey,
            domainAccountID: WORKSPACE_ACCOUNT_ID,
            amount: 350,
            roundedAmount: 400,
        });
        await expect(getOnyxValue(manualBillingKey)).resolves.toEqual({type: CONST.EXPENSIFY_CARD.SETTLEMENT_TYPE.PARTIAL, amount: 400});
        expect(Navigation.dismissModal).toHaveBeenCalled();
    });

    it('does not mention rounding when the entered amount already matches whole transactions', async () => {
        // Given a backend that settles the $4.00 the admin enters as it is
        mockFetch.mockAPICommand(SIDE_EFFECT_REQUEST_COMMANDS.CALCULATE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, () => ({
            jsonCode: CONST.JSON_CODE.SUCCESS,
            roundedAmount: 400,
            maximumAmount: 1700,
            isAboveMaximum: false,
        }));
        await openPageWithPartialAmount('4');

        // When Settle balance is pressed
        fireEvent.press(screen.getByRole('button', {name: 'Settle balance'}));
        await waitForBatchedUpdatesWithAct();

        // Then the modal only states the amount that will be settled
        renderConfirmPrompt();
        expect(screen.getByText('Your partial settlement amount will be $4.00.')).toBeTruthy();
        expect(screen.queryByText(/rounded up/)).toBeNull();
    });

    it('goes back to the page with the entered amount when the confirmation is cancelled', async () => {
        // Given a backend that rounds the $3.50 the admin enters up to $4.00
        mockFetch.mockAPICommand(SIDE_EFFECT_REQUEST_COMMANDS.CALCULATE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, () => ({
            jsonCode: CONST.JSON_CODE.SUCCESS,
            roundedAmount: 400,
            maximumAmount: 1700,
            isAboveMaximum: false,
        }));
        await openPageWithPartialAmount('3.50');
        fireEvent.press(screen.getByRole('button', {name: 'Settle balance'}));
        await waitForBatchedUpdatesWithAct();

        // When the Confirm amount modal is cancelled
        await act(async () => {
            resolveShowConfirmModal({action: MockModalActions.CLOSE});
            await waitForBatchedUpdatesWithAct();
        });

        // Then nothing is queued, the pane stays open and the amount is still there to change or settle again
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.QUEUE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, 0);
        await expect(getOnyxValue(manualBillingKey)).resolves.toBeFalsy();
        expect(Navigation.dismissModal).not.toHaveBeenCalled();
        expect(screen.getByDisplayValue('3.50')).toBeTruthy();
        expect(screen.getByRole('button', {name: 'Settle balance'})).toBeEnabled();
    });

    it('drops the backend maximum error once the amount is changed', async () => {
        // Given a workspace on monthly settlement whose backend can settle less than the balance shown
        mockFetch.mockAPICommand(SIDE_EFFECT_REQUEST_COMMANDS.CALCULATE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, () => ({
            jsonCode: CONST.JSON_CODE.SUCCESS,
            roundedAmount: 0,
            maximumAmount: 1200,
            isAboveMaximum: true,
        }));

        // When a partial amount within the balance is previewed and the backend answers with a lower maximum
        await openPageWithPartialAmount('15');
        fireEvent.press(screen.getByRole('button', {name: 'Settle balance'}));
        await waitForBatchedUpdatesWithAct();

        // Then the backend maximum is shown under the amount, with nothing to confirm
        expect(screen.getByText('Enter an amount up to $12.00')).toBeTruthy();
        expect(mockShowConfirmModal).not.toHaveBeenCalled();

        // When the amount is cleared and Settle balance is pressed again
        fireEvent.changeText(screen.getByLabelText('Amount'), '');
        fireEvent.press(screen.getByRole('button', {name: 'Settle balance'}));
        await waitForBatchedUpdatesWithAct();

        // Then only the required-field error is left, the maximum answered for the old amount is gone
        expect(screen.getByText('This field is required')).toBeTruthy();
        expect(screen.queryByText('Enter an amount up to $12.00')).toBeNull();
    });

    it.each([
        ['nothing has posted yet', 0],
        ['refunds exceed purchases', -500],
    ])('says there is nothing to settle instead of offering a maximum when %s', async (_reason, maximumAmount) => {
        // Given a balance that the backend can't settle any part of, since it only counts posted transactions that no settlement picked up
        mockFetch.mockAPICommand(SIDE_EFFECT_REQUEST_COMMANDS.CALCULATE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, () => ({
            jsonCode: CONST.JSON_CODE.SUCCESS,
            roundedAmount: 0,
            maximumAmount,
            isAboveMaximum: true,
        }));

        // When a partial amount within the balance is previewed
        await openPageWithPartialAmount('4');
        fireEvent.press(screen.getByRole('button', {name: 'Settle balance'}));
        await waitForBatchedUpdatesWithAct();

        // Then the admin is told why, since no amount they could enter would work
        expect(screen.getByText('There are no posted transactions to settle yet.')).toBeTruthy();
        expect(screen.queryByText(/Enter an amount up to/)).toBeNull();
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
    });

    it('explains why the backend refused to preview the amount and lets the admin try again with the same amount', async () => {
        // Given a workspace on monthly settlement with a failed settlement outstanding, which the backend answers with 402
        mockFetch.mockAPICommand(SIDE_EFFECT_REQUEST_COMMANDS.CALCULATE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, () => ({jsonCode: CONST.JSON_CODE.PAYMENT_REQUIRED}));

        // When a partial amount is previewed
        await openPageWithPartialAmount('4');
        fireEvent.press(screen.getByRole('button', {name: 'Settle balance'}));
        await waitForBatchedUpdatesWithAct();

        // Then the admin stays on the page and sees the reason
        expect(screen.getByText('You can’t settle a partial balance while a previous settlement has failed.')).toBeTruthy();
        expect(mockShowConfirmModal).not.toHaveBeenCalled();

        // When the failed settlement is resolved and Settle balance is pressed again without changing the amount, after FormProvider's
        // one second submit debounce, which would otherwise drop the press on its own
        await act(async () => {
            await new Promise((resolve) => {
                setTimeout(resolve, 1100);
            });
        });
        mockFetch.mockAPICommand(SIDE_EFFECT_REQUEST_COMMANDS.CALCULATE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, () => ({
            jsonCode: CONST.JSON_CODE.SUCCESS,
            roundedAmount: 400,
            maximumAmount: 1700,
            isAboveMaximum: false,
        }));
        fireEvent.press(screen.getByRole('button', {name: 'Settle balance'}));
        await waitForBatchedUpdatesWithAct();

        // Then the amount is previewed again and the confirmation opens, since the refusal does not block the button until an input changes
        TestHelper.expectAPICommandToHaveBeenCalled(SIDE_EFFECT_REQUEST_COMMANDS.CALCULATE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, 2);
        expect(getShowConfirmModalOption('title')).toBe('Confirm amount');
    });

    it('shows a generic error under the amount when the connection drops during the preview', async () => {
        // Given a workspace on monthly settlement and a partial amount entered
        await openPageWithPartialAmount('4');

        // When Settle balance is pressed and the connection drops before the backend answers
        mockFetch.mockImplementationOnce(() => Promise.reject(new TypeError('Network request failed')));
        fireEvent.press(screen.getByRole('button', {name: 'Settle balance'}));
        await waitForBatchedUpdatesWithAct();

        // Then the admin stays on the page with a generic error under the amount, and the button stops loading for another try once the connection is back
        expect(screen.getByText('Oops... something went wrong and your request could not be completed. Please try again later.')).toBeTruthy();
        const form = await getOnyxValue(ONYXKEYS.FORMS.SETTLE_EXPENSIFY_CARD_BALANCE_FORM);
        expect(form?.isLoading).toBe(false);
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
    });

    it('does not ask to confirm a preview that answers after the page closed', async () => {
        // Given a partial amount whose preview is still waiting for its answer
        mockFetch.mockAPICommand(SIDE_EFFECT_REQUEST_COMMANDS.CALCULATE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, () => ({
            jsonCode: CONST.JSON_CODE.SUCCESS,
            roundedAmount: 400,
            maximumAmount: 1700,
            isAboveMaximum: false,
        }));
        const {unmount} = await openPageWithPartialAmount('4');
        mockFetch.pause();
        fireEvent.press(screen.getByRole('button', {name: 'Settle balance'}));
        await waitForBatchedUpdatesWithAct();

        // When the admin closes the pane before the answer arrives
        unmount();
        await act(async () => {
            await mockFetch.resume();
            await waitForBatchedUpdatesWithAct();
        });

        // Then the late answer does not open the Confirm amount modal over whatever the admin went to
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
    });

    it('starts clean when an earlier visit left an error or an unfinished request on the saved form', async () => {
        // Given a workspace on monthly settlement and a saved form with a backend error under the amount and a preview that never
        // finished, as a closed pane or a reload can leave behind
        await act(async () => {
            await Onyx.merge(cardSettingsKey, monthlyCardSettings);
            await Onyx.set(ONYXKEYS.FORMS.SETTLE_EXPENSIFY_CARD_BALANCE_FORM, {
                isLoading: true,
                errorFields: {amount: getMicroSecondOnyxErrorWithMessage('A settlement is already queued for this workspace.')},
            });
            await waitForBatchedUpdatesWithAct();
        });

        // When the page opens and partial is picked
        renderPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText('Settle partial balance'));
        await waitForBatchedUpdatesWithAct();

        // Then the old error doesn't show under the empty amount, and the button is no longer loading
        expect(screen.queryByText('A settlement is already queued for this workspace.')).toBeNull();
        const form = await getOnyxValue(ONYXKEYS.FORMS.SETTLE_EXPENSIFY_CARD_BALANCE_FORM);
        expect(form?.isLoading).toBe(false);
        expect(screen.getByRole('button', {name: 'Settle balance'})).toBeEnabled();
    });

    it('does not let a partial settlement be previewed offline, since the rounded amount comes from the backend', async () => {
        // Given an admin who is offline on a workspace on monthly settlement
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
            await waitForBatchedUpdatesWithAct();
        });

        // When partial is picked and an amount is entered
        await openPageWithPartialAmount('4');
        await waitForBatchedUpdatesWithAct();

        // Then the button stays disabled, as forms do offline, instead of leaving a preview request waiting for the connection
        expect(screen.getByRole('button', {name: 'Settle balance'})).toBeDisabled();
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
    });

    it('is not available while a settlement is already queued', async () => {
        // Given a workspace with a partial settlement already queued, which cannot be changed until it is processed
        await act(async () => {
            await Onyx.merge(cardSettingsKey, monthlyCardSettings);
            await Onyx.set(manualBillingKey, {type: 'partial', amount: 400});
            await waitForBatchedUpdatesWithAct();
        });

        // When the page is opened, for example through its link
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then it blocks itself
        expect(screen.getByText(NOT_FOUND_TEXT)).toBeTruthy();
    });
});
