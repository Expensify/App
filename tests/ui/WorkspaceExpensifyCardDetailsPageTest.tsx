import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';

import getPlatform from '@libs/getPlatform';
import Navigation from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import type {SettingsNavigatorParamList} from '@navigation/types';

import DynamicWorkspaceExpensifyCardDetailsPage from '@pages/workspace/expensifyCard/DynamicWorkspaceExpensifyCardDetailsPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Card} from '@src/types/onyx';

/** Covers the read-only cardholder contact on both admin card-details routes. */
import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import currencyList from '../unit/currencyList.json';
import {getFakePolicy} from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

TestHelper.setupGlobalFetchMock();

jest.mock('@libs/getPlatform', () => jest.fn());

const mockShowConfirmModal = jest.fn(() => Promise.resolve({action: ModalActions.CONFIRM}));
jest.mock('@hooks/useConfirmModal', () =>
    jest.fn().mockImplementation(() => ({
        showConfirmModal: mockShowConfirmModal,
        closeModal: jest.fn(),
    })),
);

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();
const policyID = 'ABC123';
const fundID = 12345;
const cardID = '5678';
const adminAccountID = 1;
const adminEmail = 'admin@example.com';
const cardholderAccountID = 2;
const cardholderEmail = 'cardholder@example.com';
const cardName = 'Travel card';
const workspaceCardsKey = `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${fundID}_${CONST.EXPENSIFY_CARD.BANK}` as const;

type DetailsScreen = typeof SCREENS.WORKSPACE.DYNAMIC_EXPENSIFY_CARD_DETAILS | typeof SCREENS.EXPENSIFY_CARD.DYNAMIC_EXPENSIFY_CARD_DETAILS;

function renderPage(routeName: DetailsScreen = SCREENS.WORKSPACE.DYNAMIC_EXPENSIFY_CARD_DETAILS) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider, CurrencyListContextProvider, CurrentUserPersonalDetailsProvider]}>
            <PortalProvider>
                <NavigationContainer>
                    <Stack.Navigator initialRouteName={routeName}>
                        <Stack.Screen
                            name={routeName}
                            component={DynamicWorkspaceExpensifyCardDetailsPage}
                            initialParams={{policyID, cardID}}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
}

function buildCard(isVirtual = false): Card {
    return {
        cardID: Number(cardID),
        accountID: cardholderAccountID,
        fundID: String(fundID),
        bank: CONST.EXPENSIFY_CARD.BANK,
        domainName: 'example.com',
        lastUpdated: '2026-11-30',
        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
        state: CONST.EXPENSIFY_CARD.STATE.OPEN,
        lastFourPAN: '1234',
        availableSpend: 10000,
        nameValuePairs: {cardTitle: cardName, isVirtual},
    };
}

describe('Workspace Expensify Card details cardholder contact', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.WEB);
        await TestHelper.signInWithTestUser(adminAccountID, adminEmail);
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
            await Onyx.set(ONYXKEYS.CURRENCY_LIST, currencyList);
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [adminAccountID]: TestHelper.buildPersonalDetails(adminEmail, adminAccountID, 'Admin'),
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
                ...getFakePolicy(),
                id: policyID,
                policyAccountID: fundID,
                role: CONST.POLICY.ROLE.ADMIN,
                type: CONST.POLICY.TYPE.CORPORATE,
                areExpensifyCardsEnabled: true,
                employeeList: {[adminEmail]: {email: adminEmail, role: CONST.POLICY.ROLE.ADMIN}},
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${fundID}`, {hasOnceLoaded: true});
        });
    });

    afterEach(async () => {
        cleanup();
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    it.each([
        {isVirtual: false, displayName: 'Card Holder'},
        {isVirtual: false, displayName: ''},
        {isVirtual: true, displayName: 'Card Holder'},
        {isVirtual: true, displayName: ''},
    ])('shows the selected cardholder email with isVirtual=$isVirtual and displayName="$displayName"', async ({isVirtual, displayName}) => {
        // Given display names can be unrelated to the contact, neither should replace the other.
        await act(async () => {
            await Onyx.set(workspaceCardsKey, {[cardID]: buildCard(isVirtual)});
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [cardholderAccountID]: {accountID: cardholderAccountID, login: cardholderEmail, displayName},
            });
        });

        // When an admin opens an assigned card, the shared layout must identify either card type.
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the contact is read-only and placed between the unchanged nickname and card number.
        const contactLabel = TestHelper.translateLocal('workspace.card.issueNewCard.cardholderContact');
        const cardNameLabel = TestHelper.translateLocal('workspace.card.issueNewCard.cardName');
        const numberLabel = TestHelper.translateLocal(isVirtual ? 'cardPage.virtualCardNumber' : 'cardPage.physicalCardNumber');
        expect(screen.getByLabelText(`${contactLabel}, ${cardholderEmail}`)).toBeOnTheScreen();
        expect(screen.queryByRole('button', {name: `${contactLabel}, ${cardholderEmail}`})).toBeNull();
        expect(screen.getByText(cardName)).toBeOnTheScreen();
        const labels = screen.getAllByText(new RegExp(`^(${cardNameLabel}|${contactLabel}|${numberLabel})$`));
        expect(labels).toHaveLength(3);
        expect(labels[0]).toHaveTextContent(cardNameLabel);
        expect(labels[1]).toHaveTextContent(contactLabel);
        expect(labels[2]).toHaveTextContent(numberLabel);
        if (displayName) {
            expect(screen.getByText(displayName)).toBeOnTheScreen();
        }
    });

    it.each([
        {isVirtual: false, countryCode: 1, login: '+15857527441@expensify.sms', expected: '+1 585-752-7441'},
        {isVirtual: true, countryCode: 1, login: '+15857527441@expensify.sms', expected: '+1 585-752-7441'},
        {isVirtual: true, countryCode: 44, login: '+442079460018@expensify.sms', expected: '+44 20 7946 0018'},
        {isVirtual: false, countryCode: 1, login: '+442079460018@expensify.sms', expected: '+44 20 7946 0018'},
    ])('keeps the country code for $login with viewer country $countryCode and isVirtual=$isVirtual', async ({isVirtual, countryCode, login, expected}) => {
        // Given the contact must include its country code even for viewers in the same country.
        await act(async () => {
            await Onyx.set(ONYXKEYS.COUNTRY_CODE, countryCode);
            await Onyx.set(workspaceCardsKey, {[cardID]: buildCard(isVirtual)});
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [cardholderAccountID]: {accountID: cardholderAccountID, login, displayName: 'Card Holder'},
            });
        });

        // When an admin opens either card type, phone logins use international formatting.
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the contact has a country code and no internal SMS domain or email label.
        const contactLabel = TestHelper.translateLocal('workspace.card.issueNewCard.cardholderContact');
        expect(screen.getByLabelText(`${contactLabel}, ${expected}`)).toBeOnTheScreen();
        expect(screen.queryByText(login)).toBeNull();
        expect(screen.queryByText('Cardholder email')).toBeNull();
    });

    it.each([SCREENS.WORKSPACE.DYNAMIC_EXPENSIFY_CARD_DETAILS, SCREENS.EXPENSIFY_CARD.DYNAMIC_EXPENSIFY_CARD_DETAILS])(
        'updates missing personal details without using the admin identity on direct route %s',
        async (routeName) => {
            // Given a direct entry can have a cached card before the cardholder profile arrives.
            await act(async () => {
                await Onyx.set(ONYXKEYS.CARD_LIST, {[cardID]: buildCard()});
            });

            // When either details route mounts without first opening the card list.
            renderPage(routeName);
            await waitForBatchedUpdatesWithAct();

            // Then an unavailable contact must not become an empty row or the viewing admin's email.
            const contactLabel = TestHelper.translateLocal('workspace.card.issueNewCard.cardholderContact');
            expect(screen.queryByText(contactLabel)).toBeNull();
            expect(screen.queryByText(adminEmail)).toBeNull();

            // When only a display name arrives, it still cannot stand in for the contact.
            await act(async () => {
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[cardholderAccountID]: {accountID: cardholderAccountID, displayName: 'Card Holder'}});
            });
            expect(screen.queryByText(contactLabel)).toBeNull();

            // Then a subsequent profile update supplies the selected contact without a remount.
            await act(async () => {
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[cardholderAccountID]: {login: cardholderEmail}});
            });
            expect(await screen.findByLabelText(`${contactLabel}, ${cardholderEmail}`)).toBeOnTheScreen();
        },
    );

    it('allows long contacts to wrap and be selected without making the row editable', async () => {
        // Given an email can exceed the available width, its value must not be limited to one line.
        const longEmail = 'a.very.long.cardholder.email.address.for.narrow.layouts@example.com';
        await act(async () => {
            await Onyx.set(workspaceCardsKey, {[cardID]: buildCard()});
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[cardholderAccountID]: {accountID: cardholderAccountID, login: longEmail, displayName: 'Card Holder'}});
        });

        // When the contact row is rendered and pressed, it must remain a read-only value.
        renderPage();
        await waitForBatchedUpdatesWithAct();
        const contactRow = screen.getByLabelText(`${TestHelper.translateLocal('workspace.card.issueNewCard.cardholderContact')}, ${longEmail}`);
        fireEvent.press(contactRow);

        // Then the selectable value remains visible with no single-line cap or button role.
        expect(screen.getByText(longEmail)).toHaveProp('numberOfLines', 0);
        expect(screen.getByText(longEmail)).toHaveStyle({userSelect: 'text'});
        expect(contactRow).not.toHaveProp('accessibilityRole', 'button');
        expect(screen.getByText(cardName)).toBeOnTheScreen();
    });

    it('opens the card deactivated page on the workspace after deactivating a card opened from a chat', async () => {
        // Given a card opened from its link in a workspace chat
        const dismissModalSpy = jest.spyOn(Navigation, 'dismissModal').mockImplementation(({afterTransition} = {}) => {
            afterTransition?.();
        });
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        await act(async () => {
            await Onyx.set(ONYXKEYS.CARD_LIST, {[cardID]: buildCard(true)});
        });
        renderPage(SCREENS.EXPENSIFY_CARD.DYNAMIC_EXPENSIFY_CARD_DETAILS);
        await waitForBatchedUpdatesWithAct();

        // When the admin deactivates it
        fireEvent.press(screen.getByRole('button', {name: TestHelper.translateLocal('workspace.expensifyCard.deactivate')}), {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();

        // Then the card details close and the card deactivated page opens over the workspace's Expensify Card page, the only place the issue card flow opens
        await waitFor(() => expect(dismissModalSpy).toHaveBeenCalled());
        expect(navigateSpy).toHaveBeenCalledWith(`${ROUTES.WORKSPACE_EXPENSIFY_CARD.getRoute(policyID)}/${DYNAMIC_ROUTES.WORKSPACE_EXPENSIFY_CARD_DEACTIVATED.path}`, expect.anything());
        dismissModalSpy.mockRestore();
        navigateSpy.mockRestore();
    });
});
