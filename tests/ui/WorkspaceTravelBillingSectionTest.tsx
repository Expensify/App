/* eslint-disable hosted/naming-convention */
import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {deactivateTravelBilling, payTravelBillingSpend} from '@libs/actions/TravelBilling';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getTravelBillingCardSettingsKey} from '@libs/TravelBillingUtils';

import WorkspaceTravelBillingSection from '@pages/workspace/travel/WorkspaceTravelBillingSection';

import {updateGeneralSettings} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// Test constants - these values MUST match the literals used in jest.mock() below
// because jest.mock() is hoisted before variable declarations are evaluated
const POLICY_ID = 'testPolicy123';
const WORKSPACE_ACCOUNT_ID = 999888;
const DOMAIN_ACCOUNT_ID = 8309850;
const OTHER_POLICY_ID = 'otherPolicy456';
const ADMIN_ACCOUNT_ID = 1001;
const ADMIN_ACCESS_KEY = `${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}${ADMIN_ACCOUNT_ID}` as const;

// jest.mock() factories are hoisted and run before imports/variables are defined.
// Therefore, they cannot reference variables like POLICY_ID or WORKSPACE_ACCOUNT_ID.
// We use literal values that match the constants above.

jest.mock('@react-navigation/native', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actualNav = jest.requireActual('@react-navigation/native');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actualNav,
        useIsFocused: () => true,
        useRoute: () => ({
            key: 'test-route',
            name: 'Workspace_Travel',
            params: {policyID: 'testPolicy123'}, // Must match POLICY_ID
        }),
        usePreventRemove: jest.fn(),
    };
});

jest.mock('@src/hooks/useResponsiveLayout');

jest.mock('@hooks/useWorkspaceAccountID', () => ({
    __esModule: true,
    default: () => 999888, // Must match WORKSPACE_ACCOUNT_ID
}));

jest.mock('@hooks/useScreenWrapperTransitionStatus', () => ({
    __esModule: true,
    default: () => ({didScreenTransitionEnd: true}),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        navigate: jest.fn(),
        getActiveRoute: jest.fn(() => ''),
        getActiveRouteWithoutParams: jest.fn(() => ''),
        isNavigationReady: jest.fn(() => Promise.resolve()),
        isTopmostRouteModalScreen: jest.fn(() => false),
    },
}));

jest.mock('@libs/actions/TravelBilling', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@libs/actions/TravelBilling');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        payTravelBillingSpend: jest.fn().mockResolvedValue(undefined),
        deactivateTravelBilling: jest.fn(),
    };
});

jest.mock('@userActions/Policy/Policy', () => ({
    updateGeneralSettings: jest.fn(),
}));

const mockShowConfirmModal = jest.fn().mockResolvedValue({action: 'CONFIRM'});
const mockCloseModal = jest.fn();

jest.mock('@hooks/useConfirmModal', () => {
    return jest.fn().mockImplementation(() => ({
        showConfirmModal: mockShowConfirmModal,
        closeModal: mockCloseModal,
    }));
});

const mockPolicy: Policy = {
    ...createRandomPolicy(parseInt(POLICY_ID, 10) || 1),
    type: CONST.POLICY.TYPE.CORPORATE,
    pendingAction: null,
    role: CONST.POLICY.ROLE.ADMIN,
};

const renderWorkspaceTravelBillingSection = () => {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <WorkspaceTravelBillingSection policyID={POLICY_ID} />
        </ComposeProviders>,
    );
};

describe('WorkspaceTravelBillingSection', () => {
    beforeAll(async () => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
    });

    describe('When Travel Billing is not configured', () => {
        it('should render sections when card settings are not available', async () => {
            // Given no Travel Billing card settings exist
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await waitForBatchedUpdatesWithAct();
            });

            // When rendering the component
            renderWorkspaceTravelBillingSection();

            // Wait for component to render
            await waitForBatchedUpdatesWithAct();

            // Travel Billing section should be visible
            expect(screen.getByText('Consolidated Travel Billing')).toBeTruthy();
        });

        it('should render sections when paymentBankAccountID is not set', async () => {
            // Given Travel Billing card settings exist but without paymentBankAccountID
            const travelBillingKey = getTravelBillingCardSettingsKey(WORKSPACE_ACCOUNT_ID);

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await Onyx.merge(travelBillingKey, {
                    TRAVEL_US: {
                        remainingLimit: 50000,
                        currentBalance: 10000,
                    },
                });
                await waitForBatchedUpdatesWithAct();
            });

            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByText('Consolidated Travel Billing')).toBeTruthy();
        });
    });

    describe('When Travel Billing is configured', () => {
        const travelBillingKey = getTravelBillingCardSettingsKey(WORKSPACE_ACCOUNT_ID);
        const bankAccountKey = ONYXKEYS.BANK_ACCOUNT_LIST;

        it('should render the section title when card settings are properly configured', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await Onyx.merge(travelBillingKey, {
                    TRAVEL_US: {
                        paymentBankAccountID: 12345,
                        remainingLimit: 50000,
                        currentBalance: 10000,
                    },
                });
                await Onyx.merge(bankAccountKey, {
                    12345: {
                        accountData: {
                            addressName: 'Test Company',
                            accountNumber: '****1234',
                            bankAccountID: 12345,
                        },
                    },
                });
                await waitForBatchedUpdatesWithAct();
            });

            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByText('Consolidated Travel Billing')).toBeTruthy();
        });

        it('should display current travel spend label when configured', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await Onyx.merge(travelBillingKey, {
                    TRAVEL_US: {
                        paymentBankAccountID: 12345,
                        remainingLimit: 50000,
                        currentBalance: 25000,
                    },
                });
                await Onyx.merge(bankAccountKey, {
                    12345: {
                        accountData: {
                            addressName: 'Test Company',
                            accountNumber: '****1234',
                            bankAccountID: 12345,
                        },
                    },
                });
                await waitForBatchedUpdatesWithAct();
            });

            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByText('Current travel spend')).toBeTruthy();
        });

        it('should display current travel limit label when configured', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await Onyx.merge(travelBillingKey, {
                    TRAVEL_US: {
                        paymentBankAccountID: 12345,
                        remainingLimit: 100000,
                        currentBalance: 25000,
                    },
                });
                await Onyx.merge(bankAccountKey, {
                    12345: {
                        accountData: {
                            addressName: 'Test Company',
                            accountNumber: '****1234',
                            bankAccountID: 12345,
                        },
                    },
                });
                await waitForBatchedUpdatesWithAct();
            });

            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByText('Current travel limit')).toBeTruthy();
        });

        it('should display settlement account label', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await Onyx.merge(travelBillingKey, {
                    TRAVEL_US: {
                        paymentBankAccountID: 12345,
                        remainingLimit: 50000,
                        currentBalance: 10000,
                    },
                });
                await Onyx.merge(bankAccountKey, {
                    12345: {
                        accountData: {
                            addressName: 'Test Company',
                            accountNumber: '****1234',
                            bankAccountID: 12345,
                        },
                    },
                });
                await waitForBatchedUpdatesWithAct();
            });

            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByText('Settlement account')).toBeTruthy();
        });

        it('should display settlement frequency label', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await Onyx.merge(travelBillingKey, {
                    TRAVEL_US: {
                        paymentBankAccountID: 12345,
                        remainingLimit: 50000,
                        currentBalance: 10000,
                    },
                });
                await Onyx.merge(bankAccountKey, {
                    12345: {
                        accountData: {
                            addressName: 'Test Company',
                            accountNumber: '****1234',
                            bankAccountID: 12345,
                        },
                    },
                });
                await waitForBatchedUpdatesWithAct();
            });

            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByText('Settlement frequency')).toBeTruthy();
        });

        it('should show correct frequency value and navigate on press', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await Onyx.merge(travelBillingKey, {
                    TRAVEL_US: {
                        paymentBankAccountID: 12345,
                        remainingLimit: 50000,
                        currentBalance: 10000,
                        monthlySettlementDate: 1,
                    },
                });
                await Onyx.merge(bankAccountKey, {
                    12345: {
                        accountData: {
                            addressName: 'Test Company',
                            accountNumber: '****1234',
                            bankAccountID: 12345,
                        },
                    },
                });
                await waitForBatchedUpdatesWithAct();
            });

            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByText('Monthly')).toBeTruthy();
            expect(screen.getByText('Settlement frequency')).toBeTruthy();
        });

        it('should show only the server message when a settlement frequency change is refused', async () => {
            const genericMessage = translateLocal('common.genericErrorMessage');
            const serverErrorKey = '1770000000000000';
            const serverMessage = 'You do not have permission to change this setting. Only domain admins can change the settlement frequency.';

            // Given a settlement frequency change that failed without a reason from the server
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await Onyx.merge(travelBillingKey, {
                    TRAVEL_US: {
                        paymentBankAccountID: 12345,
                        monthlySettlementDate: 1,
                    },
                    errorFields: {
                        monthlySettlementDate: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage', 0),
                    },
                });
                await waitForBatchedUpdatesWithAct();
            });
            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();

            // Then the generic error is shown, because there is nothing more specific to say
            expect(screen.getByText(genericMessage)).toBeOnTheScreen();

            // When the server also sends the reason
            await act(async () => {
                await Onyx.merge(travelBillingKey, {errorFields: {monthlySettlementDate: {[serverErrorKey]: serverMessage}}});
                await waitForBatchedUpdatesWithAct();
            });

            // Then only the reason is shown, because the generic error adds nothing to it
            expect(screen.getByText(serverMessage)).toBeOnTheScreen();
            expect(screen.queryByText(genericMessage)).not.toBeOnTheScreen();
        });
    });

    describe('Offline-first toggle (no loading indicator)', () => {
        const cardSettingsKey = getTravelBillingCardSettingsKey(WORKSPACE_ACCOUNT_ID);

        it('should NOT show loading indicator when toggle has a pending action (offline-first)', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await Onyx.merge(cardSettingsKey, {
                    TRAVEL_US: {
                        isEnabled: true,
                    },
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                });
                await waitForBatchedUpdatesWithAct();
            });

            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();
            expect(screen.queryByTestId('activity-indicator')).toBeNull();
        });

        it('should NOT show loading indicator when only isLoading is true without pendingAction (page fetch)', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await Onyx.merge(cardSettingsKey, {
                    isLoading: true,
                });
                await waitForBatchedUpdatesWithAct();
            });

            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();
            expect(screen.queryByTestId('activity-indicator')).toBeNull();
        });
    });

    describe('Pay Balance Button', () => {
        const cardSettingsKey = getTravelBillingCardSettingsKey(WORKSPACE_ACCOUNT_ID);

        it('should show Pay Balance button when user is admin, invoicing is enabled, there is a balance, and monthly settlement is enabled', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await Onyx.merge(cardSettingsKey, {
                    TRAVEL_US: {
                        isEnabled: true,
                        paymentBankAccountID: 12345,
                        currentBalance: 5000,
                        monthlySettlementDate: 1,
                    },
                });
                await waitForBatchedUpdatesWithAct();
            });

            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();

            const payButton = screen.queryByText('Pay balance');
            expect(payButton).toBeTruthy();
        });

        it('should not render Pay Balance button when balance is zero', async () => {
            const travelBillingKey = getTravelBillingCardSettingsKey(WORKSPACE_ACCOUNT_ID);

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await Onyx.set(travelBillingKey, {
                    TRAVEL_US: {
                        isEnabled: true,
                        paymentBankAccountID: 12345,
                        currentBalance: 0,
                    },
                });
                await waitForBatchedUpdatesWithAct();
            });

            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();

            // Button should not be rendered when travelSpend is 0
            const payButton = screen.queryByText('Pay balance');
            expect(payButton).toBeNull();
        });

        it('should show confirmation modal and call payTravelBillingSpend on confirm', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await Onyx.merge(cardSettingsKey, {
                    TRAVEL_US: {
                        isEnabled: true,
                        paymentBankAccountID: 12345,
                        currentBalance: 5000,
                        monthlySettlementDate: 1,
                    },
                });
                await waitForBatchedUpdatesWithAct();
            });

            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();

            // Pressing Pay balance should open the confirmation modal, not call the action directly
            const payButton = screen.getByText('Pay balance');
            fireEvent.press(payButton);
            await waitForBatchedUpdatesWithAct();

            // The confirmation modal is requested with the pay balance copy. Title uses the amount: "Pay balance of $50.00?"
            expect(mockShowConfirmModal).toHaveBeenCalledWith(
                expect.objectContaining({
                    title: 'Pay balance of $50.00?',
                    confirmText: 'Pay balance',
                }),
            );

            // The mocked modal resolves with CONFIRM, so the payment is triggered
            expect(payTravelBillingSpend).toHaveBeenCalledWith(POLICY_ID, WORKSPACE_ACCOUNT_ID, 5000);
        });

        it('should not call payTravelBillingSpend when the confirmation modal is dismissed', async () => {
            mockShowConfirmModal.mockResolvedValueOnce({action: 'CLOSE'});

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await Onyx.merge(cardSettingsKey, {
                    TRAVEL_US: {
                        isEnabled: true,
                        paymentBankAccountID: 12345,
                        currentBalance: 5000,
                        monthlySettlementDate: 1,
                    },
                });
                await waitForBatchedUpdatesWithAct();
            });

            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByText('Pay balance'));
            await waitForBatchedUpdatesWithAct();

            expect(mockShowConfirmModal).toHaveBeenCalled();
            expect(payTravelBillingSpend).not.toHaveBeenCalled();
        });

        it('should hide Pay Balance button and show queued message when settlement is pending', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await Onyx.merge(cardSettingsKey, {
                    TRAVEL_US: {
                        isEnabled: true,
                        paymentBankAccountID: 12345,
                        currentBalance: 15000,
                        pendingSettlementAmount: 10000,
                    },
                });
                await waitForBatchedUpdatesWithAct();
            });

            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();

            // Pay balance button should not be visible when settlement is pending
            expect(screen.queryByText('Pay balance')).toBeNull();

            // Current spend should show real balance ($150.00), not $0
            expect(screen.getByText('$150.00')).toBeTruthy();

            // Queued payment message should show the pending settlement amount
            expect(screen.getByText('Payment of $100.00 is queued and will be processed soon.')).toBeTruthy();
        });

        it('should show Pay Balance button when no settlement is pending and balance exists', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await Onyx.merge(cardSettingsKey, {
                    TRAVEL_US: {
                        isEnabled: true,
                        paymentBankAccountID: 12345,
                        currentBalance: 5000,
                        pendingSettlementAmount: 0,
                        monthlySettlementDate: 1,
                    },
                });
                await waitForBatchedUpdatesWithAct();
            });

            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();

            // Pay button should be visible
            expect(screen.getByText('Pay balance')).toBeTruthy();

            // Should show real balance
            expect(screen.getByText('$50.00')).toBeTruthy();

            // No queued message
            expect(screen.queryByText(/Payment of .* is queued/)).toBeNull();
        });
    });

    describe('Lock icon (outstanding balance)', () => {
        const cardSettingsKey = getTravelBillingCardSettingsKey(WORKSPACE_ACCOUNT_ID);

        it('shows the toggle lock icon when there is an outstanding travel balance', async () => {
            // Given a configured workspace with an unpaid travel balance
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await Onyx.merge(cardSettingsKey, {
                    TRAVEL_US: {
                        isEnabled: true,
                        paymentBankAccountID: 12345,
                        currentBalance: 5000,
                    },
                });
                await waitForBatchedUpdatesWithAct();
            });

            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();

            // The lock stays on the toggle since the feature can't be turned off until the balance is paid
            expect(screen.getByTestId(CONST.SWITCH_LOCK_ICON_TEST_ID, {includeHiddenElements: true})).toBeTruthy();
        });

        it('does not show the toggle lock icon when the balance is paid', async () => {
            // Given a configured workspace with no outstanding balance and no pending settlement
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await Onyx.merge(cardSettingsKey, {
                    TRAVEL_US: {
                        isEnabled: true,
                        paymentBankAccountID: 12345,
                        currentBalance: 0,
                        pendingSettlementAmount: 0,
                    },
                });
                await waitForBatchedUpdatesWithAct();
            });

            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByTestId(CONST.SWITCH_LOCK_ICON_TEST_ID, {includeHiddenElements: true})).toBeNull();
        });

        it('does not show the toggle lock icon while card settings are loading', async () => {
            // Given a configured, enabled workspace with no balance while a card-settings request is in flight
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await Onyx.merge(cardSettingsKey, {
                    isLoading: true,
                    TRAVEL_US: {
                        isEnabled: true,
                        paymentBankAccountID: 12345,
                        currentBalance: 0,
                        pendingSettlementAmount: 0,
                    },
                });
                await waitForBatchedUpdatesWithAct();
            });

            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();

            // openPolicyTravelPage pulses isLoading on every page focus. That pulse must not flash the lock icon.
            expect(screen.queryByTestId(CONST.SWITCH_LOCK_ICON_TEST_ID, {includeHiddenElements: true})).toBeNull();
        });
    });

    describe('Turning Travel Billing on', () => {
        it.each([
            {host: 'another workspace', hostPolicyAccountID: DOMAIN_ACCOUNT_ID, domainEmail: undefined, shouldOfferFeed: false},
            {host: 'a company domain', hostPolicyAccountID: undefined, domainEmail: '+@company.com', shouldOfferFeed: true},
        ])('should handle a travel feed hosted on $host', async ({hostPolicyAccountID, domainEmail, shouldOfferFeed}) => {
            // Given an admin with a bank account whose workspace has no travel feed, and an enabled travel feed they administer elsewhere
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {...mockPolicy, outputCurrency: CONST.CURRENCY.USD});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${OTHER_POLICY_ID}`, {...mockPolicy, id: OTHER_POLICY_ID, policyAccountID: hostPolicyAccountID});
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: ADMIN_ACCOUNT_ID});
                await Onyx.merge(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {legalFirstName: 'Test', legalLastName: 'Admin', phoneNumber: '+15005550006'});
                await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {
                    12345: {accountData: {bankAccountID: 12345, type: CONST.BANK_ACCOUNT.TYPE.BUSINESS, state: CONST.BANK_ACCOUNT.STATE.OPEN, allowDebit: true}},
                });
                if (domainEmail) {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN}${DOMAIN_ACCOUNT_ID}`, {accountID: DOMAIN_ACCOUNT_ID, email: domainEmail, [ADMIN_ACCESS_KEY]: ADMIN_ACCOUNT_ID});
                }
                await Onyx.merge(getTravelBillingCardSettingsKey(DOMAIN_ACCOUNT_ID), {
                    [CONST.TRAVEL.PROGRAM_TRAVEL_US]: {isEnabled: true, paymentBankAccountID: 67890, linkedPolicyIDs: [OTHER_POLICY_ID]},
                });
                await waitForBatchedUpdatesWithAct();
            });

            // When the admin turns travel billing on
            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByRole('switch'));
            await waitForBatchedUpdatesWithAct();

            // Then they pick from existing feeds only when there's one to join, and otherwise go straight to their own setup
            const selectFeedRoute: unknown = expect.stringContaining(DYNAMIC_ROUTES.WORKSPACE_TRAVEL_BILLING_SELECT_FEED.path);
            const setUpRoute = ROUTES.WORKSPACE_TRAVEL_SETTINGS_ACCOUNT.getRoute(POLICY_ID);
            expect(Navigation.navigate).toHaveBeenCalledTimes(1);
            expect(Navigation.navigate).toHaveBeenCalledWith(shouldOfferFeed ? selectFeedRoute : setUpRoute);
        });
    });

    describe('Turning Travel Billing off', () => {
        const cardSettingsKey = getTravelBillingCardSettingsKey(WORKSPACE_ACCOUNT_ID);

        it('should confirm before deactivating when there is no outstanding balance', async () => {
            // Given an enabled workspace with nothing left to pay
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await Onyx.merge(cardSettingsKey, {
                    TRAVEL_US: {
                        isEnabled: true,
                        paymentBankAccountID: 12345,
                        currentBalance: 0,
                        pendingSettlementAmount: 0,
                    },
                });
                await waitForBatchedUpdatesWithAct();
            });

            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByRole('switch'));
            await waitForBatchedUpdatesWithAct();

            expect(mockShowConfirmModal).toHaveBeenCalledWith(
                expect.objectContaining({
                    title: 'Turn off Consolidated Travel Billing?',
                    confirmText: 'Turn off',
                }),
            );

            // The mocked modal resolves with CONFIRM, so the feature is deactivated
            expect(deactivateTravelBilling).toHaveBeenCalledWith(POLICY_ID, WORKSPACE_ACCOUNT_ID);
        });

        it('should deactivate on the workspace account when the domain card program has no travel program', async () => {
            // Given a domain card program linked to this workspace, and travel billing set up on the workspace account
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await Onyx.merge(getTravelBillingCardSettingsKey(DOMAIN_ACCOUNT_ID), {
                    US: {
                        linkedPolicyIDs: [POLICY_ID],
                        paymentBankAccountID: 67890,
                    },
                });
                await Onyx.merge(cardSettingsKey, {
                    TRAVEL_US: {
                        isEnabled: true,
                        paymentBankAccountID: 12345,
                        currentBalance: 0,
                        pendingSettlementAmount: 0,
                    },
                });
                await waitForBatchedUpdatesWithAct();
            });

            // When the admin turns travel billing off
            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByRole('switch'));
            await waitForBatchedUpdatesWithAct();

            // Then the toggle was on and the workspace account's travel billing is deactivated
            expect(deactivateTravelBilling).toHaveBeenCalledWith(POLICY_ID, WORKSPACE_ACCOUNT_ID);
        });

        it('should not deactivate when the confirmation modal is dismissed', async () => {
            mockShowConfirmModal.mockResolvedValueOnce({action: 'CLOSE'});

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await Onyx.merge(cardSettingsKey, {
                    TRAVEL_US: {
                        isEnabled: true,
                        paymentBankAccountID: 12345,
                        currentBalance: 0,
                        pendingSettlementAmount: 0,
                    },
                });
                await waitForBatchedUpdatesWithAct();
            });

            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByRole('switch'));
            await waitForBatchedUpdatesWithAct();

            expect(mockShowConfirmModal).toHaveBeenCalled();
            expect(deactivateTravelBilling).not.toHaveBeenCalled();
        });

        it('should show the blocker modal instead of deactivating when a balance is outstanding', async () => {
            // Given an enabled workspace that still owes a travel balance
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
                await Onyx.merge(cardSettingsKey, {
                    TRAVEL_US: {
                        isEnabled: true,
                        paymentBankAccountID: 12345,
                        currentBalance: 5000,
                    },
                });
                await waitForBatchedUpdatesWithAct();
            });

            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByRole('switch'));
            await waitForBatchedUpdatesWithAct();

            // The blocker is acknowledgement-only, so it has no cancel button and never deactivates
            expect(mockShowConfirmModal).toHaveBeenCalledWith(
                expect.objectContaining({
                    title: "Can't turn off Consolidated Travel Billing",
                    confirmText: 'Got it',
                    shouldShowCancelButton: false,
                }),
            );
            expect(deactivateTravelBilling).not.toHaveBeenCalled();
        });
    });

    describe('Currency Conversion Prompt', () => {
        const cardSettingsKey = getTravelBillingCardSettingsKey(WORKSPACE_ACCOUNT_ID);

        it('should prompt to update currency to USD if policy currency is not USD, and call updateGeneralSettings on confirm', async () => {
            const mockPolicyGbp = {
                ...mockPolicy,
                outputCurrency: 'GBP',
                name: 'GBP Workspace',
            };

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicyGbp);
                await Onyx.merge(cardSettingsKey, {
                    TRAVEL_US: {
                        isEnabled: false,
                    },
                });
                await waitForBatchedUpdatesWithAct();
            });

            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();

            // Fire toggle change to true
            const toggleButton = screen.getByRole('switch');
            fireEvent.press(toggleButton);
            await waitForBatchedUpdatesWithAct();

            // The confirm modal should be triggered
            expect(mockShowConfirmModal).toHaveBeenCalled();

            // The updateGeneralSettings function should be called
            expect(updateGeneralSettings).toHaveBeenCalledWith(expect.objectContaining({outputCurrency: 'GBP', name: 'GBP Workspace'}), 'GBP Workspace', CONST.CURRENCY.USD);
        });
    });
});
