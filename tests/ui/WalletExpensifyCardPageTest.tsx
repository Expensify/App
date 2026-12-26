import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import type NativeAddToWalletButton from '@components/AddToWalletButton/index.native';
import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {MultifactorAuthenticationContextProviders} from '@components/MultifactorAuthentication/Context';
import type * as MultifactorAuthenticationContext from '@components/MultifactorAuthentication/Context';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import * as useResponsiveLayoutModule from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import Navigation from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import {clearRevealedVirtualCardDetails, setRevealedVirtualCardDetails} from '@libs/RevealedCardSecretsStore';
import {handleAddCardToWallet, isCardInWallet} from '@libs/Wallet';

import type {SettingsNavigatorParamList} from '@navigation/types';

import ExpensifyCardPage from '@pages/settings/Wallet/ExpensifyCardPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import type ReactNative from 'react-native';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import currencyList from '../unit/currencyList.json';
import createMock from '../utils/createMock';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@components/AddToWalletButton/index', () => jest.requireActual<{default: typeof NativeAddToWalletButton}>('@components/AddToWalletButton/index.native'));
jest.mock('@libs/Wallet', () => ({
    checkIfWalletIsAvailable: jest.fn(() => Promise.resolve(true)),
    isCardInWallet: jest.fn(() => Promise.resolve(false)),
    handleAddCardToWallet: jest.fn(() => Promise.resolve('canceled')),
}));
jest.mock('@expensify/react-native-wallet', () => {
    const {Pressable, Text} = jest.requireActual<typeof ReactNative>('react-native');
    return {
        AddToWalletButton: ({onPress}: {onPress: () => void}) => (
            <Pressable
                accessibilityRole="button"
                onPress={onPress}
            >
                <Text>Add to wallet</Text>
            </Pressable>
        ),
    };
});

const mockExecuteScenario = jest.fn();
jest.mock('@components/MultifactorAuthentication/Context', () => ({
    ...jest.requireActual<typeof MultifactorAuthenticationContext>('@components/MultifactorAuthentication/Context'),
    useMultifactorAuthentication: () => ({executeScenario: mockExecuteScenario}),
}));

// Set up a global fetch mock for API requests in tests.
TestHelper.setupGlobalFetchMock();

// Create a stack navigator for the settings pages.
const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

const userCardID = '1234';
const virtualCardID = '5678';

// Renders the ExpensifyCardPage inside a navigation container with necessary providers.
const renderPage = (initialRouteName: typeof SCREENS.SETTINGS.WALLET.DYNAMIC_DOMAIN_CARD, initialParams: SettingsNavigatorParamList[typeof SCREENS.SETTINGS.WALLET.DYNAMIC_DOMAIN_CARD]) => {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider, CurrencyListContextProvider, MultifactorAuthenticationContextProviders]}>
            <PortalProvider>
                <NavigationContainer>
                    <Stack.Navigator initialRouteName={initialRouteName}>
                        <Stack.Screen
                            name={SCREENS.SETTINGS.WALLET.DYNAMIC_DOMAIN_CARD}
                            component={ExpensifyCardPage}
                            initialParams={initialParams}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
};

const anyBoolean: unknown = expect.any(Boolean);

describe('ExpensifyCardPage', () => {
    beforeEach(async () => {
        // Initialize Onyx with required keys before running any test.
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.CURRENCY_LIST]: currencyList,
            },
        });
        await waitForBatchedUpdatesWithAct();

        // Mock the useResponsiveLayout hook to control layout behavior in tests.
        jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue(
            createMock<ResponsiveLayoutResult>({
                isSmallScreenWidth: false,
                shouldUseNarrowLayout: false,
            }),
        );
    });

    afterEach(async () => {
        // Clear Onyx data and reset all mocks after each test to ensure a clean state.
        await act(async () => {
            await Onyx.clear();
            // Clear the in-memory revealed card secrets so state doesn't leak between tests.
            clearRevealedVirtualCardDetails();
        });
        jest.clearAllMocks();
    });

    it('should show the Report Fraud and Reveal options on screen', async () => {
        // Sign in as a test user before running the test.
        await TestHelper.signInWithTestUser();

        // Add a mock card to Onyx storage to simulate a valid card being loaded.
        await act(async () => {
            await Onyx.merge(ONYXKEYS.CARD_LIST, {
                [userCardID]: {
                    cardID: 1234,
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    fundID: '12345',
                    domainName: 'xyz',
                    nameValuePairs: {
                        isVirtual: true,
                        cardTitle: 'Test Virtual Card',
                    },
                    availableSpend: 50000,
                    fraud: null,
                },
            });
        });

        // Render the page with the specified card ID.
        const {unmount} = renderPage(SCREENS.SETTINGS.WALLET.DYNAMIC_DOMAIN_CARD, {cardID: '1234'});

        await waitForBatchedUpdatesWithAct();

        // Verify that the "Report Fraud" option is displayed on the screen.
        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('cardPage.reportFraud'))).toBeOnTheScreen();
        });

        // Verify that the "Reveal" option is displayed on the screen.
        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('cardPage.cardDetails.reveal'))).toBeOnTheScreen();
        });

        // Unmount the component after assertions to clean up.
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should not show the Report Fraud and Reveal options on screen', async () => {
        // Sign in as a test user before running the test.
        await TestHelper.signInWithTestUser();

        // Add a mock card to Onyx storage with additional delegated access data.
        await act(async () => {
            await Onyx.merge(ONYXKEYS.CARD_LIST, {
                [userCardID]: {
                    cardID: 1234,
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    fundID: '12345',
                    domainName: 'xyz',
                    nameValuePairs: {
                        isVirtual: true,
                        cardTitle: 'Test Virtual Card',
                    },
                    availableSpend: 50000,
                    fraud: null,
                },
            });

            // Add delegated access data to simulate a user without fraud reporting permissions.
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                delegatedAccess: {
                    delegate: 'test@test.com',
                },
            });
        });

        // Render the page with the specified card ID.
        const {unmount} = renderPage(SCREENS.SETTINGS.WALLET.DYNAMIC_DOMAIN_CARD, {cardID: '1234'});

        await waitForBatchedUpdatesWithAct();

        // Verify that the "Report Fraud" option is NOT displayed on the screen.
        await waitFor(() => {
            expect(screen.queryByText(TestHelper.translateLocal('cardPage.reportFraud'))).not.toBeOnTheScreen();
        });

        // Verify that the "Reveal" option is NOT displayed on the screen.
        await waitFor(() => {
            expect(screen.queryByText(TestHelper.translateLocal('cardPage.cardDetails.reveal'))).not.toBeOnTheScreen();
        });

        // Unmount the component after assertions to clean up.
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should not show the PIN option on screen', async () => {
        // Sign in as a test user before running the test.
        await TestHelper.signInWithTestUser();

        // Add a mock card to Onyx storage to simulate a valid card being loaded.
        await act(async () => {
            await Onyx.merge(ONYXKEYS.CARD_LIST, {
                [userCardID]: {
                    cardID: 1234,
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    domainName: 'xyz',
                    fundID: '12345',
                    nameValuePairs: {
                        isVirtual: false,
                        cardTitle: 'Test Card',
                        feedCountry: CONST.COUNTRY.US,
                        currency: 'USD',
                    },
                    availableSpend: 50000,
                    fraud: null,
                },
            });
        });

        // Render the page with the specified card ID.
        const {unmount} = renderPage(SCREENS.SETTINGS.WALLET.DYNAMIC_DOMAIN_CARD, {cardID: '1234'});

        await waitForBatchedUpdatesWithAct();

        // Verify that the "PIN" option is not displayed on the screen.
        await waitFor(() => {
            expect(screen.queryByText(TestHelper.translateLocal('cardPage.physicalCardPin'))).not.toBeOnTheScreen();
        });

        // Unmount the component after assertions to clean up.
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should show the PIN option on screen', async () => {
        // Sign in as a test user before running the test.
        await TestHelper.signInWithTestUser();

        // Add a mock card to Onyx storage to simulate a valid card being loaded.
        await act(async () => {
            await Onyx.merge(ONYXKEYS.CARD_LIST, {
                [userCardID]: {
                    cardID: 1234,
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    domainName: 'xyz',
                    fundID: '12345',
                    nameValuePairs: {
                        isVirtual: false,
                        cardTitle: 'Test Card',
                        feedCountry: CONST.COUNTRY.GB,
                        currency: 'GBP',
                    },
                    availableSpend: 50000,
                    fraud: null,
                },
            });
        });

        // Render the page with the specified card ID.
        const {unmount} = renderPage(SCREENS.SETTINGS.WALLET.DYNAMIC_DOMAIN_CARD, {cardID: '1234'});

        await waitForBatchedUpdatesWithAct();

        // Verify that the "PIN" option is displayed on the screen.
        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('cardPage.physicalCardPin'))).toBeOnTheScreen();
        });

        // Unmount the component after assertions to clean up.
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('shows the wallet button for an open physical card and adds that card', async () => {
        // Given an open physical card without a virtual companion, so it is the only card available for the wallet.
        await TestHelper.signInWithTestUser();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.CARD_LIST, {
                [userCardID]: {
                    cardID: 1234,
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    fundID: '12345',
                    domainName: 'physical-domain',
                    nameValuePairs: {isVirtual: false, cardTitle: 'Physical Card'},
                    availableSpend: 50000,
                    fraud: null,
                },
            });
        });

        // When the physical card's wallet button is pressed.
        const {unmount} = renderPage(SCREENS.SETTINGS.WALLET.DYNAMIC_DOMAIN_CARD, {cardID: userCardID});
        const walletButton = await screen.findByText('Add to wallet');
        fireEvent.press(walletButton);

        // Then the card selected for wallet provisioning is the physical card.
        expect(isCardInWallet).toHaveBeenCalledWith(expect.objectContaining({cardID: 1234}));
        expect(handleAddCardToWallet).toHaveBeenCalledWith(expect.objectContaining({cardID: 1234}), expect.any(String), expect.any(String), {
            isUnifiedPushProvisioningEnabled: anyBoolean,
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it.each([
        {cardType: 'virtual', isVirtual: true},
        {cardType: 'physical', isVirtual: false},
    ])('only shows the wallet button for a $cardType card when signed in directly', async ({isVirtual}) => {
        // Given an eligible card viewed by a copilot, not its directly signed-in owner.
        await TestHelper.signInWithTestUser();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.CARD_LIST, {
                [userCardID]: {
                    cardID: 1234,
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    fundID: '12345',
                    domainName: 'wallet-domain',
                    nameValuePairs: {isVirtual, cardTitle: 'Test Card'},
                    availableSpend: 50000,
                    fraud: null,
                },
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                delegatedAccess: {
                    delegate: 'copilot@example.com',
                    delegates: [{email: 'copilot@example.com', role: CONST.DELEGATE_ROLE.ALL}],
                },
            });
        });

        // When the copilot opens the card details and wallet eligibility checks settle.
        const {unmount} = renderPage(SCREENS.SETTINGS.WALLET.DYNAMIC_DOMAIN_CARD, {cardID: userCardID});
        await waitForBatchedUpdatesWithAct();

        // Then the unsupported wallet action is hidden even though the card itself is eligible.
        expect(screen.getByText(TestHelper.translateLocal(isVirtual ? 'cardPage.virtualCardNumber' : 'cardPage.physicalCardNumber'))).toBeOnTheScreen();
        expect(screen.queryByText('Add to wallet')).not.toBeOnTheScreen();

        // When the owner signs in directly, having assigned a copilot must not prevent enrollment.
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: null}});
        });
        const walletButton = await screen.findByText('Add to wallet');
        fireEvent.press(walletButton);

        // Then the owner can still enroll the eligible card.
        expect(handleAddCardToWallet).toHaveBeenCalledWith(expect.objectContaining({cardID: 1234}), expect.any(String), expect.any(String), {
            isUnifiedPushProvisioningEnabled: anyBoolean,
        });

        // When the same mounted page switches back into copilot mode, the action must disappear again.
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: 'copilot@example.com'}});
        });

        // Then a previously visible wallet button cannot remain available to the copilot.
        expect(screen.queryByText('Add to wallet')).not.toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('does not show the wallet button for a physical card that is not activated', async () => {
        // Given a physical card that is not activated, so it is not eligible for wallet provisioning.
        await TestHelper.signInWithTestUser();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.CARD_LIST, {
                [userCardID]: {
                    cardID: 1234,
                    state: CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED,
                    fundID: '12345',
                    domainName: 'physical-domain',
                    nameValuePairs: {isVirtual: false, cardTitle: 'Physical Card'},
                    availableSpend: 50000,
                    fraud: null,
                },
            });
        });

        // When the physical card page finishes rendering.
        const {unmount} = renderPage(SCREENS.SETTINGS.WALLET.DYNAMIC_DOMAIN_CARD, {cardID: userCardID});
        await screen.findByText(TestHelper.translateLocal('activateCardPage.activatePhysicalCard'));

        // Then the existing OPEN-only wallet eligibility check prevents a button from appearing.
        expect(screen.queryByText('Add to wallet')).not.toBeOnTheScreen();
        expect(isCardInWallet).not.toHaveBeenCalled();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('prefers the virtual card for the wallet when a physical and virtual card share a domain', async () => {
        // Given an open physical card and an open virtual companion in the same domain.
        await TestHelper.signInWithTestUser();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.CARD_LIST, {
                [userCardID]: {
                    cardID: 1234,
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    fundID: '12345',
                    domainName: 'combo-domain',
                    nameValuePairs: {isVirtual: false, cardTitle: 'Combo Physical Card'},
                    availableSpend: 50000,
                    fraud: null,
                },
                [virtualCardID]: {
                    cardID: 5678,
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    fundID: '12345',
                    domainName: 'combo-domain',
                    nameValuePairs: {isVirtual: true, cardTitle: 'Combo Virtual Card'},
                    availableSpend: 50000,
                    fraud: null,
                },
            });
        });

        // When the wallet button is pressed on the combo card page opened from its physical card.
        const {unmount} = renderPage(SCREENS.SETTINGS.WALLET.DYNAMIC_DOMAIN_CARD, {cardID: userCardID});
        const walletButton = await screen.findByText('Add to wallet');
        fireEvent.press(walletButton);

        // Then wallet provisioning uses the virtual card rather than the physical card.
        expect(isCardInWallet).toHaveBeenCalledWith(expect.objectContaining({cardID: 5678}));
        expect(isCardInWallet).not.toHaveBeenCalledWith(expect.objectContaining({cardID: 1234}));
        expect(handleAddCardToWallet).toHaveBeenCalledWith(expect.objectContaining({cardID: 5678}), expect.any(String), expect.any(String), {
            isUnifiedPushProvisioningEnabled: anyBoolean,
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should still show physical card details when opening a combo card page via the virtual card ID', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.CARD_LIST, {
                // eslint-disable-next-line @typescript-eslint/naming-convention
                1234: {
                    cardID: 1234,
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    domainName: 'combo-domain',
                    fundID: '12345',
                    nameValuePairs: {
                        isVirtual: false,
                        cardTitle: 'Combo Physical Card',
                        feedCountry: CONST.COUNTRY.GB,
                        currency: 'GBP',
                    },
                    availableSpend: 50000,
                    fraud: null,
                    lastFourPAN: '1234',
                },
                // eslint-disable-next-line @typescript-eslint/naming-convention
                5678: {
                    cardID: 5678,
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    domainName: 'combo-domain',
                    fundID: '12345',
                    nameValuePairs: {
                        isVirtual: true,
                        cardTitle: 'Combo Virtual Card',
                    },
                    availableSpend: 50000,
                    fraud: null,
                    lastFourPAN: '5678',
                },
            });
        });

        const {unmount} = renderPage(SCREENS.SETTINGS.WALLET.DYNAMIC_DOMAIN_CARD, {cardID: '5678'});

        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('cardPage.virtualCardNumber'))).toBeOnTheScreen();
            expect(screen.getByText(TestHelper.translateLocal('cardPage.physicalCardNumber'))).toBeOnTheScreen();
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should activate the physical card when opening a combo card page via the virtual card ID', async () => {
        // Given a combo card whose physical card still needs activating, opened from the virtual card's row
        await TestHelper.signInWithTestUser();
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});

        await act(async () => {
            await Onyx.merge(ONYXKEYS.CARD_LIST, {
                // eslint-disable-next-line @typescript-eslint/naming-convention
                1234: {
                    cardID: 1234,
                    state: CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED,
                    domainName: 'combo-domain',
                    fundID: '12345',
                    nameValuePairs: {isVirtual: false, cardTitle: 'Combo Physical Card'},
                    availableSpend: 50000,
                    fraud: null,
                    lastFourPAN: '1234',
                },
                // eslint-disable-next-line @typescript-eslint/naming-convention
                5678: {
                    cardID: 5678,
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    domainName: 'combo-domain',
                    fundID: '12345',
                    nameValuePairs: {isVirtual: true, cardTitle: 'Combo Virtual Card'},
                    availableSpend: 50000,
                    fraud: null,
                    lastFourPAN: '5678',
                },
            });
        });

        const {unmount} = renderPage(SCREENS.SETTINGS.WALLET.DYNAMIC_DOMAIN_CARD, {cardID: '5678'});
        await waitForBatchedUpdatesWithAct();

        // When the activate button is pressed
        const activateButton = await screen.findByText(TestHelper.translateLocal('activateCardPage.activatePhysicalCard'));
        fireEvent.press(activateButton);

        // Then the activate route carries the physical card, not the virtual card the page was opened with
        expect(navigateSpy).toHaveBeenCalledWith(expect.stringMatching(/activate\/1234$/));

        navigateSpy.mockRestore();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should show the Get Physical Card button when card state is STATE_NOT_ISSUED', async () => {
        // Sign in as a test user before running the test.
        await TestHelper.signInWithTestUser();

        // Add a mock card to Onyx storage with STATE_NOT_ISSUED state.
        await act(async () => {
            await Onyx.merge(ONYXKEYS.CARD_LIST, {
                [userCardID]: {
                    cardID: 1234,
                    state: CONST.EXPENSIFY_CARD.STATE.STATE_NOT_ISSUED,
                    domainName: 'xyz',
                    fundID: '12345',
                    nameValuePairs: {
                        isVirtual: false,
                        cardTitle: 'Test Physical Card',
                    },
                    availableSpend: 50000,
                    fraud: null,
                },
            });
        });

        // Render the page with the specified card ID.
        const {unmount} = renderPage(SCREENS.SETTINGS.WALLET.DYNAMIC_DOMAIN_CARD, {cardID: '1234'});

        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('cardPage.getPhysicalCard'))).toBeOnTheScreen();
        });

        // Unmount the component after assertions to clean up.
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should show the Limit type row only once after revealing a single virtual card', async () => {
        // Sign in as a test user before running the test.
        await TestHelper.signInWithTestUser();

        // Add a single virtual card with a limit type set. The page renders a canonical top-level
        // "Limit type" row for the current card; before this fix the revealed details section also
        // rendered its own "Limit type" row, duplicating it for a single card.
        await act(async () => {
            await Onyx.merge(ONYXKEYS.CARD_LIST, {
                [userCardID]: {
                    cardID: 1234,
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    fundID: '12345',
                    domainName: 'xyz',
                    nameValuePairs: {
                        isVirtual: true,
                        cardTitle: 'Test Virtual Card',
                        limitType: CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART,
                    },
                    availableSpend: 50000,
                    fraud: null,
                },
            });
        });

        // Render the page with the specified card ID.
        const {unmount} = renderPage(SCREENS.SETTINGS.WALLET.DYNAMIC_DOMAIN_CARD, {cardID: '1234'});

        await waitForBatchedUpdatesWithAct();

        // Simulate the card details being revealed, as the SCA reveal flow would, which mounts the
        // revealed card details section (CardDetails).
        act(() => {
            setRevealedVirtualCardDetails(userCardID, {
                pan: '4111111111111111',
                expiration: '1225',
                cvv: '123',
            });
        });

        await waitForBatchedUpdatesWithAct();

        // The revealed card number row confirms the details section is now rendered.
        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('cardPage.cardDetails.cardNumber'))).toBeOnTheScreen();
        });

        // The "Limit type" row should appear exactly once — only the canonical top-level row — and
        // not be duplicated by the revealed card details section for a single card.
        expect(screen.getAllByText(TestHelper.translateLocal('workspace.card.issueNewCard.limitType'))).toHaveLength(1);

        // Unmount the component after assertions to clean up.
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should send the stored personal details and country code when revealing a UK/EU card', async () => {
        // Given a UK/EU virtual card, personal details saved on the account and a non-default country code, none of which the page renders
        await TestHelper.signInWithTestUser();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.COUNTRY_CODE, 44);
            await Onyx.merge(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {
                legalFirstName: 'Jane',
                legalLastName: 'Doe',
                dob: '1990-01-01',
                phoneNumber: '07911123456',
                addresses: [{street: '1 Test Street', city: 'London', state: '', zip: 'SW1A 1AA', country: CONST.COUNTRY.GB, current: true}],
            });
            await Onyx.merge(ONYXKEYS.CARD_LIST, {
                [userCardID]: {
                    cardID: 1234,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    fundID: '12345',
                    domainName: 'xyz',
                    nameValuePairs: {
                        isVirtual: true,
                        cardTitle: 'Test Virtual Card',
                        feedCountry: CONST.COUNTRY.GB,
                    },
                    availableSpend: 50000,
                    fraud: null,
                },
            });
        });
        const {unmount} = renderPage(SCREENS.SETTINGS.WALLET.DYNAMIC_DOMAIN_CARD, {cardID: userCardID});
        await waitForBatchedUpdatesWithAct();

        // When the user presses Reveal
        fireEvent.press(await screen.findByText(TestHelper.translateLocal('cardPage.cardDetails.reveal')));
        await waitForBatchedUpdatesWithAct();

        // Then the stored details and the stored country code (+44 formats the local phone number) reach the reveal scenario
        expect(mockExecuteScenario).toHaveBeenCalledWith(
            CONST.MULTIFACTOR_AUTHENTICATION.SCENARIO.SET_PERSONAL_DETAILS_AND_REVEAL_CARD_DETAILS,
            expect.objectContaining({legalFirstName: 'Jane', legalLastName: 'Doe', phoneNumber: '+447911123456', addressCity: 'London', cardID: userCardID}),
        );

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it.each([
        {action: 'show', description: 'active', archivedDate: undefined, shouldShowEditSpendRules: true},
        {action: 'hide', description: 'archived', archivedDate: '2026-10-28 00:00:00.000', shouldShowEditSpendRules: false},
    ])('should $action Edit spend rules for a workspace admin when the workspace is $description', async ({archivedDate, shouldShowEditSpendRules}) => {
        // Given an admin whose card is issued by a workspace, which is archived in one case. Archived workspaces are
        // read-only, so the spend rules page blocks every member there, admins included.
        await TestHelper.signInWithTestUser();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}workspace-id`, {
                id: 'workspace-id',
                name: 'Workspace',
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.ADMIN,
                policyAccountID: 12345,
                archivedDate,
            });
            await Onyx.merge(ONYXKEYS.CARD_LIST, {
                [userCardID]: {
                    cardID: 1234,
                    accountID: 1,
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    fundID: '12345',
                    domainName: 'xyz',
                    nameValuePairs: {
                        isVirtual: true,
                        cardTitle: 'Test Virtual Card',
                    },
                    availableSpend: 50000,
                    fraud: null,
                },
            });
        });

        // When the admin opens the card in their Wallet
        const {unmount} = renderPage(SCREENS.SETTINGS.WALLET.DYNAMIC_DOMAIN_CARD, {cardID: userCardID});

        await waitForBatchedUpdatesWithAct();

        // Then Edit spend rules is offered only for the active workspace, so it never leads to the "Not here" page
        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('cardPage.reportFraud'))).toBeOnTheScreen();
        });
        if (shouldShowEditSpendRules) {
            expect(screen.getByText(TestHelper.translateLocal('cardPage.editSpendRules'))).toBeOnTheScreen();
        } else {
            expect(screen.queryByText(TestHelper.translateLocal('cardPage.editSpendRules'))).not.toBeOnTheScreen();
        }

        unmount();
        await waitForBatchedUpdatesWithAct();
    });
});
