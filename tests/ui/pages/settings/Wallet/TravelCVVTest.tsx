import {act, fireEvent, render, screen} from '@testing-library/react-native';

import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';

import App from '@src/App';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Card} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../../../../utils/createMock';
import {setInitialURL} from '../../../../utils/ReactNativeMockUtils';
import * as TestHelper from '../../../../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../../../../utils/waitForBatchedUpdatesWithAct';

// We need a large timeout here as we are lazy loading React Navigation screens and this test is running against the entire mounted App
jest.setTimeout(240000);

TestHelper.setupApp();
TestHelper.setupGlobalFetchMock();

const TRAVEL_CARD_ID = 1234;

const travelCard = createMock<Card>({
    cardID: TRAVEL_CARD_ID,
    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
    bank: CONST.EXPENSIFY_CARD.BANK,
    lastFourPAN: '1234',
    nameValuePairs: createMock<Card['nameValuePairs']>({feedCountry: CONST.TRAVEL.PROGRAM_TRAVEL_US}),
});

async function signInWithTravelCard() {
    render(<App />);
    await waitForBatchedUpdatesWithAct();
    await act(async () => {
        await TestHelper.signInWithTestUser();
    });
    await act(async () => {
        await Onyx.set(ONYXKEYS.CARD_LIST, {[TRAVEL_CARD_ID]: travelCard});
    });
    await waitForBatchedUpdatesWithAct();
}

async function openAppFromDeepLink(route: Route) {
    screen.unmount();
    setInitialURL(`${CONST.NEW_EXPENSIFY_URL}${route}`);
    render(<App />);
    await waitForBatchedUpdatesWithAct();
}

function getFocusedScreen() {
    return navigationRef.getCurrentRoute()?.name;
}

async function pressBack() {
    fireEvent.press(screen.getByLabelText(TestHelper.translateLocal('common.back')));
    await waitForBatchedUpdatesWithAct();
}

describe('Travel CVV', () => {
    afterEach(async () => {
        screen.unmount();
        setInitialURL('');
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('goes back from the security code page when opened from Wallet', async () => {
        // Given a signed-in user with a Travel card
        await signInWithTravelCard();

        // When the user opens Travel CVV from the Wallet page
        Navigation.navigate(ROUTES.SETTINGS_WALLET);
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText(TestHelper.translateLocal('walletPage.travelCVV.title')), {preventDefault: jest.fn()});
        await waitForBatchedUpdatesWithAct();

        // Then the security code page opens
        expect(getFocusedScreen()).toBe(SCREENS.SETTINGS.WALLET.TRAVEL_CVV_VERIFY_ACCOUNT);

        // When the user goes back
        await pressBack();

        // Then the Travel CVV page shows
        expect(getFocusedScreen()).toBe(SCREENS.SETTINGS.WALLET.TRAVEL_CVV);

        // When the user goes back again
        await pressBack();

        // Then the Travel CVV pages are closed
        expect(getFocusedScreen()).not.toBe(SCREENS.SETTINGS.WALLET.TRAVEL_CVV);
        expect(getFocusedScreen()).not.toBe(SCREENS.SETTINGS.WALLET.TRAVEL_CVV_VERIFY_ACCOUNT);
    });

    it('goes back from the security code page when opened from a link in the app', async () => {
        // Given a signed-in user with a Travel card
        await signInWithTravelCard();

        // When the user opens a link to the Travel CVV page in the app
        Navigation.navigate(ROUTES.SETTINGS_WALLET_TRAVEL_CVV);
        await waitForBatchedUpdatesWithAct();

        // Then the security code page opens
        expect(getFocusedScreen()).toBe(SCREENS.SETTINGS.WALLET.TRAVEL_CVV_VERIFY_ACCOUNT);

        // When the user goes back
        await pressBack();

        // Then the Travel CVV page shows
        expect(getFocusedScreen()).toBe(SCREENS.SETTINGS.WALLET.TRAVEL_CVV);

        // When the user goes back again
        await pressBack();

        // Then the Travel CVV pages are closed
        expect(getFocusedScreen()).not.toBe(SCREENS.SETTINGS.WALLET.TRAVEL_CVV);
        expect(getFocusedScreen()).not.toBe(SCREENS.SETTINGS.WALLET.TRAVEL_CVV_VERIFY_ACCOUNT);
    });

    it('goes back from the security code page when opened from a deep link to the Travel CVV page', async () => {
        // Given a signed-in user with a Travel card
        await signInWithTravelCard();

        // When the app is opened from a deep link to the Travel CVV page
        await openAppFromDeepLink(ROUTES.SETTINGS_WALLET_TRAVEL_CVV);

        // Then the security code page opens
        expect(getFocusedScreen()).toBe(SCREENS.SETTINGS.WALLET.TRAVEL_CVV_VERIFY_ACCOUNT);

        // When the user goes back
        await pressBack();

        // Then the Travel CVV page shows
        expect(getFocusedScreen()).toBe(SCREENS.SETTINGS.WALLET.TRAVEL_CVV);
    });

    it('goes back from the security code page when opened from a deep link to it', async () => {
        // Given a signed-in user with a Travel card
        await signInWithTravelCard();

        // When the app is opened from a deep link to the security code page
        await openAppFromDeepLink(ROUTES.SETTINGS_WALLET_TRAVEL_CVV_VERIFY_ACCOUNT);
        expect(getFocusedScreen()).toBe(SCREENS.SETTINGS.WALLET.TRAVEL_CVV_VERIFY_ACCOUNT);

        // When the user goes back
        await pressBack();

        // Then the Travel CVV page shows
        expect(getFocusedScreen()).toBe(SCREENS.SETTINGS.WALLET.TRAVEL_CVV);

        // When the user goes back again
        await pressBack();

        // Then the Travel CVV pages are closed
        expect(getFocusedScreen()).not.toBe(SCREENS.SETTINGS.WALLET.TRAVEL_CVV);
        expect(getFocusedScreen()).not.toBe(SCREENS.SETTINGS.WALLET.TRAVEL_CVV_VERIFY_ACCOUNT);
    });
});
