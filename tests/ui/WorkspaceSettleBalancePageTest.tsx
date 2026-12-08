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
import {SIDE_EFFECT_REQUEST_COMMANDS} from '@src/libs/API/types';
import Navigation from '@src/libs/Navigation/Navigation';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import type * as NativeNavigation from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

import currencyList from '../unit/currencyList.json';
import getOnyxValue from '../utils/getOnyxValue';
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
        mockFetch.succeed();
        await act(async () => {
            await Onyx.set(ONYXKEYS.CURRENCY_LIST, currencyList);
            await waitForBatchedUpdatesWithAct();
        });
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
    });

    it('offers the full balance by default and moves straight to the confirmation', async () => {
        // Given a workspace on monthly settlement
        await act(async () => {
            await Onyx.merge(cardSettingsKey, monthlyCardSettings);
            await waitForBatchedUpdatesWithAct();
        });

        // When the page opens and Next is pressed without touching anything
        renderPage();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText('Settle current balance')).toBeTruthy();
        expect(screen.getByText('This will settle your current balance in the next business day. Once successful, the amount will be added back to your remaining limit.')).toBeTruthy();
        expect(screen.queryByLabelText('Amount')).toBeNull();
        fireEvent.press(screen.getByText('Next'));
        await waitForBatchedUpdatesWithAct();

        // Then the full balance is what the confirmation page will show, and no request was needed to get there
        await expect(getOnyxValue(ONYXKEYS.RAM_ONLY_EXPENSIFY_CARD_SETTLEMENT_PREVIEW)).resolves.toEqual({
            settlementType: CONST.EXPENSIFY_CARD.SETTLEMENT_TYPE.FULL,
            domainAccountID: WORKSPACE_ACCOUNT_ID,
            feedCountry: programKey,
        });
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_EXPENSIFY_CARD_SETTLE_BALANCE_CONFIRMATION.getRoute(POLICY_ID));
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
        fireEvent.press(screen.getByText('Next'));
        await waitForBatchedUpdatesWithAct();

        // Then the admin is told the amount has to be above zero
        expect(screen.getByText('Partial amount must be greater than $0.00')).toBeTruthy();

        // When more than the balance is entered
        fireEvent.changeText(amountInput, '50');
        fireEvent.press(screen.getByText('Next'));
        await waitForBatchedUpdatesWithAct();

        // Then the admin is told it cannot exceed the balance, and the backend is not asked for a preview
        expect(screen.getByText('Partial amount cannot exceed current balance')).toBeTruthy();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('drops the backend maximum error once the amount is changed', async () => {
        // Given a workspace on monthly settlement whose backend can settle less than the balance shown
        await act(async () => {
            await Onyx.merge(cardSettingsKey, monthlyCardSettings);
            await waitForBatchedUpdatesWithAct();
        });
        mockFetch.mockAPICommand(SIDE_EFFECT_REQUEST_COMMANDS.CALCULATE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, () => ({
            jsonCode: CONST.JSON_CODE.SUCCESS,
            requestedAmount: 1500,
            roundedAmount: 0,
            maximumAmount: 1200,
            isAboveMaximum: true,
            isEverythingEligible: false,
        }));
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When a partial amount within the balance is previewed and the backend answers with a lower maximum
        fireEvent.press(screen.getByText('Settle partial balance'));
        await waitForBatchedUpdatesWithAct();
        const amountInput = screen.getByLabelText('Amount');
        fireEvent.changeText(amountInput, '15');
        fireEvent.press(screen.getByText('Next'));
        await waitForBatchedUpdatesWithAct();

        // Then the backend maximum is shown under the amount
        expect(screen.getByText('Enter an amount up to $12.00')).toBeTruthy();
        expect(Navigation.navigate).not.toHaveBeenCalled();

        // When the amount is cleared and Next is pressed again
        fireEvent.changeText(amountInput, '');
        fireEvent.press(screen.getByText('Next'));
        await waitForBatchedUpdatesWithAct();

        // Then only the required-field error is left, the maximum answered for the old amount is gone
        expect(screen.getByText('This field is required')).toBeTruthy();
        expect(screen.queryByText('Enter an amount up to $12.00')).toBeNull();
    });

    it('explains why the backend refused to preview the amount and lets the admin try again with the same amount', async () => {
        // Given a workspace on monthly settlement with a failed settlement outstanding, which the backend answers with 402
        await act(async () => {
            await Onyx.merge(cardSettingsKey, monthlyCardSettings);
            await waitForBatchedUpdatesWithAct();
        });
        mockFetch.mockAPICommand(SIDE_EFFECT_REQUEST_COMMANDS.CALCULATE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, () => ({jsonCode: CONST.JSON_CODE.PAYMENT_REQUIRED}));
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When a partial amount is previewed
        fireEvent.press(screen.getByText('Settle partial balance'));
        await waitForBatchedUpdatesWithAct();
        fireEvent.changeText(screen.getByLabelText('Amount'), '4');
        fireEvent.press(screen.getByText('Next'));
        await waitForBatchedUpdatesWithAct();

        // Then the admin stays on the page and sees the reason
        expect(screen.getByText('You can’t settle a partial balance while a previous settlement has failed.')).toBeTruthy();
        expect(Navigation.navigate).not.toHaveBeenCalled();

        // When the failed settlement is resolved and Next is pressed again without changing the amount, after FormProvider's one second
        // submit debounce, which would otherwise drop the press on its own
        await act(async () => {
            await new Promise((resolve) => {
                setTimeout(resolve, 1100);
            });
        });
        mockFetch.mockAPICommand(SIDE_EFFECT_REQUEST_COMMANDS.CALCULATE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, () => ({
            jsonCode: CONST.JSON_CODE.SUCCESS,
            requestedAmount: 400,
            roundedAmount: 400,
            maximumAmount: 1700,
            isAboveMaximum: false,
            isEverythingEligible: false,
        }));
        fireEvent.press(screen.getByText('Next'));
        await waitForBatchedUpdatesWithAct();

        // Then the amount is previewed again and the confirmation page opens, since the refusal does not block Next until an input changes
        TestHelper.expectAPICommandToHaveBeenCalled(SIDE_EFFECT_REQUEST_COMMANDS.CALCULATE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, 2);
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_EXPENSIFY_CARD_SETTLE_BALANCE_CONFIRMATION.getRoute(POLICY_ID));
    });

    it('shows a generic error under the amount when the connection drops during the preview', async () => {
        // Given a workspace on monthly settlement and a partial amount entered
        await act(async () => {
            await Onyx.merge(cardSettingsKey, monthlyCardSettings);
            await waitForBatchedUpdatesWithAct();
        });
        renderPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText('Settle partial balance'));
        await waitForBatchedUpdatesWithAct();
        fireEvent.changeText(screen.getByLabelText('Amount'), '4');

        // When Next is pressed and the connection drops before the backend answers
        mockFetch.mockImplementationOnce(() => Promise.reject(new TypeError('Network request failed')));
        fireEvent.press(screen.getByText('Next'));
        await waitForBatchedUpdatesWithAct();

        // Then the admin stays on the page with a generic error under the amount, and Next is ready for another try
        expect(screen.getByText('Oops... something went wrong and your request could not be completed. Please try again later.')).toBeTruthy();
        expect(screen.getByRole('button', {name: 'Next'})).toBeEnabled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('drops the preview when the page closes, even one still waiting for the backend', async () => {
        // Given a workspace on monthly settlement and a partial amount whose preview is still waiting for its answer
        await act(async () => {
            await Onyx.merge(cardSettingsKey, monthlyCardSettings);
            await waitForBatchedUpdatesWithAct();
        });
        mockFetch.mockAPICommand(SIDE_EFFECT_REQUEST_COMMANDS.CALCULATE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, () => ({
            jsonCode: CONST.JSON_CODE.SUCCESS,
            requestedAmount: 400,
            roundedAmount: 400,
            maximumAmount: 1700,
            isAboveMaximum: false,
            isEverythingEligible: false,
        }));
        const {unmount} = renderPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText('Settle partial balance'));
        await waitForBatchedUpdatesWithAct();
        fireEvent.changeText(screen.getByLabelText('Amount'), '4');
        mockFetch.pause();
        fireEvent.press(screen.getByText('Next'));
        await waitForBatchedUpdatesWithAct();

        // When the admin closes the pane before the answer arrives
        unmount();
        await act(async () => {
            await mockFetch.resume();
            await waitForBatchedUpdatesWithAct();
        });

        // Then the late answer does not reopen the pane on the confirmation page, and no preview is left for browser history to bring it back on
        expect(Navigation.navigate).not.toHaveBeenCalled();
        await expect(getOnyxValue(ONYXKEYS.RAM_ONLY_EXPENSIFY_CARD_SETTLEMENT_PREVIEW)).resolves.toBeFalsy();
    });

    it('starts clean when an earlier visit left an error or an unfinished request on the saved form', async () => {
        // Given a workspace on monthly settlement and a saved form with a backend error, a maximum error under the amount and a
        // preview that never finished, as a closed pane or a reload can leave behind
        await act(async () => {
            await Onyx.merge(cardSettingsKey, monthlyCardSettings);
            await Onyx.set(ONYXKEYS.FORMS.SETTLE_EXPENSIFY_CARD_BALANCE_FORM, {
                isLoading: true,
                errors: getMicroSecondOnyxErrorWithMessage('A settlement is already queued for this workspace.'),
                errorFields: {amount: getMicroSecondOnyxErrorWithMessage('Enter an amount up to $12.00')},
            });
            await waitForBatchedUpdatesWithAct();
        });

        // When the page opens and partial is picked
        renderPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText('Settle partial balance'));
        await waitForBatchedUpdatesWithAct();

        // Then none of the old errors show under the empty amount, and Next is no longer loading
        expect(screen.queryByText('A settlement is already queued for this workspace.')).toBeNull();
        expect(screen.queryByText('Enter an amount up to $12.00')).toBeNull();
        const form = await getOnyxValue(ONYXKEYS.FORMS.SETTLE_EXPENSIFY_CARD_BALANCE_FORM);
        expect(form?.isLoading).toBe(false);
        expect(screen.getByRole('button', {name: 'Next'})).toBeEnabled();
    });

    it('does not let a partial settlement be previewed offline, since the rounded amount comes from the backend', async () => {
        // Given an admin who is offline on a workspace on monthly settlement
        await act(async () => {
            await Onyx.merge(cardSettingsKey, monthlyCardSettings);
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
            await waitForBatchedUpdatesWithAct();
        });
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When partial is picked and an amount is entered
        fireEvent.press(screen.getByText('Settle partial balance'));
        await waitForBatchedUpdatesWithAct();
        fireEvent.changeText(screen.getByLabelText('Amount'), '4');
        await waitForBatchedUpdatesWithAct();

        // Then Next stays disabled, as forms do offline, instead of leaving a preview request waiting for the connection
        expect(screen.getByRole('button', {name: 'Next'})).toBeDisabled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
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
