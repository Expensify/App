import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';

import {WRITE_COMMANDS} from '@libs/API/types';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import ActivatePhysicalCardPageBase from '@pages/settings/Wallet/ActivatePhysicalCardPageBase';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Card} from '@src/types/onyx';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@rnmapbox/maps', () => ({
    default: jest.fn(),
    MarkerView: jest.fn(),
    setAccessToken: jest.fn(),
}));

const CARD_ID = 5555;
const WRONG_DIGITS_ERROR = "That didn't match the last four digits on the card. Please try again.";

const card: Card = {
    cardID: CARD_ID,
    state: CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED,
    bank: CONST.EXPENSIFY_CARD.BANK,
    fundID: '1234',
    domainName: 'example.com',
    lastUpdated: '',
    fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
    nameValuePairs: {
        shippingAddress: {
            legalFirstName: 'Test',
            legalLastName: 'Card',
            addressStreet: '123 Pike Street',
            addressCity: 'Seattle',
            addressState: 'WA',
            addressZip: '98101',
            addressCountry: CONST.COUNTRY.US,
        },
    },
};

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

// The card details route the activation screen was opened on. Each test sets it before rendering.
let cardDetailsPath: Route | undefined;

function ActivateScreen() {
    return (
        <ActivatePhysicalCardPageBase
            cardID={String(CARD_ID)}
            cardDetailsPath={cardDetailsPath}
        />
    );
}

function renderPage() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <NavigationContainer ref={navigationRef}>
                    <Stack.Navigator>
                        <Stack.Screen
                            name={SCREENS.SETTINGS.WALLET.DYNAMIC_CARD_ACTIVATE}
                            component={ActivateScreen}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
}

/** A card that activates without the personal details step, because it has no admin shipping address */
async function setCardWithoutShippingAddress(cardData: Partial<Card> = {}) {
    await act(async () => {
        await Onyx.set(ONYXKEYS.CARD_LIST, {[CARD_ID]: {...card, nameValuePairs: {}, ...cardData}});
    });
}

/** Stands in for the server's response to the activation request, which the fetch mock doesn't send */
async function mergeCard(cardData: Partial<Card>) {
    await act(async () => {
        await Onyx.merge(ONYXKEYS.CARD_LIST, {[CARD_ID]: cardData});
    });
    await waitForBatchedUpdatesWithAct();
}

async function enterLastFourDigits() {
    fireEvent.changeText(screen.getByLabelText(`${TestHelper.translateLocal('common.securityCode')}, 4 ${TestHelper.translateLocal('common.digits')}`), '1234');
    await waitForBatchedUpdatesWithAct();
}

describe('ActivatePhysicalCardPageBase', () => {
    const mockFetch = TestHelper.setupGlobalFetchMock();

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        cardDetailsPath = undefined;
        mockFetch.succeed();
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
            await Onyx.set(ONYXKEYS.CARD_LIST, {[CARD_ID]: card});
        });
        await TestHelper.signInWithTestUser();
        await waitForBatchedUpdatesWithAct();
    });

    it('activates right away when the cardholder already has their details on file', async () => {
        // Given a card shipped to an address the admin entered, for a cardholder whose details are already saved
        await act(async () => {
            await Onyx.set(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {
                legalFirstName: 'Test',
                legalLastName: 'Card',
                dob: '1988-05-19',
                phoneNumber: '+13466666666',
                addresses: [{street: '123 Pike Street', city: 'Seattle', state: 'WA', zip: '98101', country: CONST.COUNTRY.US, current: true}],
            });
        });
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When they enter the last four digits
        await enterLastFourDigits();

        // Then the card is activated without asking for details or a magic code, since nothing needs saving
        expect(TestHelper.getFetchMockCalls(WRITE_COMMANDS.ACTIVATE_PHYSICAL_EXPENSIFY_CARD)).toHaveLength(1);
        expect(screen.queryByText(TestHelper.translateLocal('activateCardPage.fillInAllDetails'))).toBeNull();
    });

    it('shows wrong digits on the last four step and waits for Next before trying again', async () => {
        // Given a cardholder with no saved details who entered the last four digits and got to the details step
        renderPage();
        await waitForBatchedUpdatesWithAct();
        await enterLastFourDigits();
        expect(screen.getByText(TestHelper.translateLocal('activateCardPage.fillInAllDetails'))).toBeOnTheScreen();

        // When the request comes back saying the digits didn't match
        await act(async () => {
            await Onyx.merge(ONYXKEYS.CARD_LIST, {[CARD_ID]: {errors: {[Date.now()]: WRONG_DIGITS_ERROR}}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then they are back on the last four step with the error, where the digits are checked
        expect(screen.getByText(WRONG_DIGITS_ERROR)).toBeOnTheScreen();
        expect(screen.queryByText(TestHelper.translateLocal('activateCardPage.fillInAllDetails'))).toBeNull();

        // When they enter the digits again
        await enterLastFourDigits();

        // Then nothing moves on until they press Next, like after a wrong entry without the details step
        expect(screen.queryByText(TestHelper.translateLocal('activateCardPage.fillInAllDetails'))).toBeNull();
        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.next')));
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText(TestHelper.translateLocal('activateCardPage.fillInAllDetails'))).toBeOnTheScreen();
    });

    it('asks for the details when the cardholder has none on file', async () => {
        // Given a card shipped to an address the admin entered, for a cardholder with no saved details
        renderPage();
        await waitForBatchedUpdatesWithAct();
        const activateCallCount = TestHelper.getFetchMockCalls(WRITE_COMMANDS.ACTIVATE_PHYSICAL_EXPENSIFY_CARD).length;

        // When they enter the last four digits
        await enterLastFourDigits();

        // Then they are asked for their details before anything is sent
        expect(screen.getByText(TestHelper.translateLocal('activateCardPage.fillInAllDetails'))).toBeOnTheScreen();
        expect(TestHelper.getFetchMockCalls(WRITE_COMMANDS.ACTIVATE_PHYSICAL_EXPENSIFY_CARD)).toHaveLength(activateCallCount);
    });

    it('activates right away when the card was shipped to an address the cardholder entered', async () => {
        // Given a card with no admin shipping address, for a cardholder with no saved details
        await act(async () => {
            await Onyx.set(ONYXKEYS.CARD_LIST, {[CARD_ID]: {...card, nameValuePairs: {}}});
        });
        renderPage();
        await waitForBatchedUpdatesWithAct();
        const activateCallCount = TestHelper.getFetchMockCalls(WRITE_COMMANDS.ACTIVATE_PHYSICAL_EXPENSIFY_CARD).length;

        // When they enter the last four digits
        await enterLastFourDigits();

        // Then the card is activated without the details step, since the cardholder already gave their details to order it
        expect(TestHelper.getFetchMockCalls(WRITE_COMMANDS.ACTIVATE_PHYSICAL_EXPENSIFY_CARD)).toHaveLength(activateCallCount + 1);
        expect(screen.queryByText(TestHelper.translateLocal('activateCardPage.fillInAllDetails'))).toBeNull();
    });

    describe('activation success screen', () => {
        const walletCardDetailsRoute = createDynamicRoute(DYNAMIC_ROUTES.WALLET_DOMAIN_CARD.getRoute(String(CARD_ID)), ROUTES.SETTINGS_WALLET);
        const homeCardDetailsRoute = createDynamicRoute(DYNAMIC_ROUTES.WALLET_DOMAIN_CARD.getRoute(String(CARD_ID)), ROUTES.HOME);

        // The test navigator only has the activation screen, so leaving it is checked through these calls
        let goBackSpy: jest.SpyInstance;
        let dismissModalSpy: jest.SpyInstance;

        beforeEach(() => {
            goBackSpy = jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
            dismissModalSpy = jest.spyOn(Navigation, 'dismissModal').mockImplementation(() => {});
        });

        afterEach(() => {
            goBackSpy.mockRestore();
            dismissModalSpy.mockRestore();
        });

        it('shows the success screen once the card is activated from this screen', async () => {
            // Given a card waiting to be activated and a cardholder who entered its last four digits
            await setCardWithoutShippingAddress();
            renderPage();
            await waitForBatchedUpdatesWithAct();
            await enterLastFourDigits();

            // When the server confirms the activation by opening the card
            await mergeCard({state: CONST.EXPENSIFY_CARD.STATE.OPEN, isLoading: false});

            // Then the success screen replaces the form without leaving the flow, so the cardholder sees the confirmation
            expect(screen.getByText(TestHelper.translateLocal('activateCardPage.success.title'))).toBeOnTheScreen();
            expect(screen.getByText(TestHelper.translateLocal('activateCardPage.success.description'))).toBeOnTheScreen();
            expect(screen.queryByText(TestHelper.translateLocal('activateCardPage.pleaseEnterLastFour'))).toBeNull();
            expect(goBackSpy).not.toHaveBeenCalled();
        });

        it('shows the success screen when the card is activated through the personal details step', async () => {
            // Given a cardholder with no saved details who entered the last four digits and is on the details step
            renderPage();
            await waitForBatchedUpdatesWithAct();
            await enterLastFourDigits();
            expect(screen.getByText(TestHelper.translateLocal('activateCardPage.fillInAllDetails'))).toBeOnTheScreen();

            // When the request that saves their details also activates the card
            await mergeCard({state: CONST.EXPENSIFY_CARD.STATE.OPEN, isLoading: false});

            // Then the success screen is shown, because both ways of activating a card end the same way
            expect(screen.getByText(TestHelper.translateLocal('activateCardPage.success.title'))).toBeOnTheScreen();
            expect(screen.queryByText(TestHelper.translateLocal('activateCardPage.fillInAllDetails'))).toBeNull();
        });

        it('keeps the error and shows no success screen when the activation fails', async () => {
            // Given a card waiting to be activated and a cardholder who entered its last four digits
            await setCardWithoutShippingAddress();
            renderPage();
            await waitForBatchedUpdatesWithAct();
            await enterLastFourDigits();

            // When the request comes back saying the digits didn't match
            await mergeCard({errors: {[Date.now()]: WRONG_DIGITS_ERROR}, isLoading: false});

            // Then the form stays with the error, since only a confirmed activation is celebrated
            expect(screen.getByText(WRONG_DIGITS_ERROR)).toBeOnTheScreen();
            expect(screen.queryByText(TestHelper.translateLocal('activateCardPage.success.title'))).toBeNull();
        });

        it('goes to the card details without a success screen when the card is already active', async () => {
            // Given a card that was activated before this screen opened, for example from a stale link
            await setCardWithoutShippingAddress({state: CONST.EXPENSIFY_CARD.STATE.OPEN});

            // When the activation screen opens
            renderPage();
            await waitForBatchedUpdatesWithAct();

            // Then it returns to the card details as before, because nothing was activated here
            expect(goBackSpy).toHaveBeenCalledWith(walletCardDetailsRoute, {compareParams: false});
            expect(screen.queryByText(TestHelper.translateLocal('activateCardPage.success.title'))).toBeNull();
        });

        it('returns to Home when the success screen is dismissed in a flow started from Home', async () => {
            // Given a card activated from the Home task, which opens the flow on a card details route over Home
            cardDetailsPath = homeCardDetailsRoute;
            await setCardWithoutShippingAddress();
            renderPage();
            await waitForBatchedUpdatesWithAct();
            await enterLastFourDigits();
            await mergeCard({state: CONST.EXPENSIFY_CARD.STATE.OPEN, isLoading: false});

            // When the cardholder dismisses the success screen
            fireEvent.press(screen.getByText(TestHelper.translateLocal('common.buttonConfirm')));
            await waitForBatchedUpdatesWithAct();

            // Then the whole pane closes to reveal Home, instead of stopping on the card details in between
            expect(dismissModalSpy).toHaveBeenCalledTimes(1);
            expect(goBackSpy).not.toHaveBeenCalled();
        });

        it('returns to the card details when the success screen is dismissed in a flow started from the Wallet', async () => {
            // Given a card activated from its details page in the Wallet
            cardDetailsPath = walletCardDetailsRoute;
            await setCardWithoutShippingAddress();
            renderPage();
            await waitForBatchedUpdatesWithAct();
            await enterLastFourDigits();
            await mergeCard({state: CONST.EXPENSIFY_CARD.STATE.OPEN, isLoading: false});

            // When the cardholder dismisses the success screen
            fireEvent.press(screen.getByText(TestHelper.translateLocal('common.buttonConfirm')));
            await waitForBatchedUpdatesWithAct();

            // Then they land on the details of the card they just activated, where they started
            expect(goBackSpy).toHaveBeenCalledWith(walletCardDetailsRoute, {compareParams: false});
            expect(dismissModalSpy).not.toHaveBeenCalled();
        });
    });
});
