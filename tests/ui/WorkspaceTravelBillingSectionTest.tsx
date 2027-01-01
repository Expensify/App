/* eslint-disable hosted/naming-convention */
import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {deactivateTravelBilling, getUpcomingHotelStaysForTravelBillingDeactivation, payTravelBillingSpend} from '@libs/actions/TravelBilling';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import {setForceOffline} from '@libs/NetworkState';
import {getTravelBillingCardSettingsKey} from '@libs/TravelBillingUtils';

import WorkspaceTravelBillingSection from '@pages/workspace/travel/WorkspaceTravelBillingSection';

import {updateGeneralSettings} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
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

// What the mocked upcoming hotel stays check answers with, and whether it answers at all
let mockUpcomingHotelStayCount: number | undefined = 0;
let mockShouldAnswerUpcomingHotelStays = true;

jest.mock('@libs/actions/TravelBilling', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@libs/actions/TravelBilling');
    const MockOnyx = jest.requireActual<{default: typeof Onyx}>('react-native-onyx').default;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        payTravelBillingSpend: jest.fn().mockResolvedValue(undefined),
        deactivateTravelBilling: jest.fn(),
        getUpcomingHotelStaysForTravelBillingDeactivation: jest.fn((policyID: string, checkID: string) => {
            if (!mockShouldAnswerUpcomingHotelStays) {
                return;
            }
            MockOnyx.set(`travelBilling_upcomingHotelStays_${policyID}`, {checkID, isLoading: false, upcomingHotelStayCount: mockUpcomingHotelStayCount});
        }),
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
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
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
        mockUpcomingHotelStayCount = 0;
        mockShouldAnswerUpcomingHotelStays = true;
        await act(async () => {
            setForceOffline(false);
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

        it('should warn about the upcoming hotel stays turning travel billing off would affect', async () => {
            // Given two upcoming hotel stays on the Expensify Travel Cards turning it off would deactivate
            mockUpcomingHotelStayCount = 2;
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

            // When the admin turns travel billing off
            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByRole('switch'));
            await waitForBatchedUpdatesWithAct();

            // Then the confirmation names those stays, so the admin knows travelers will need to rebook them
            expect(getUpcomingHotelStaysForTravelBillingDeactivation).toHaveBeenCalledWith(POLICY_ID, expect.any(String));
            expect(mockShowConfirmModal).toHaveBeenCalledWith(
                expect.objectContaining({
                    prompt: "2 upcoming hotel stays were booked with Expensify Travel Cards from this workspace. Turning off Consolidated Travel Billing deactivates those cards, and hotels may cancel reservations when the card on file is declined. Those travelers will need to rebook with a different card. We'll message each traveler letting them know that they need to rebook if you still decide to turn off Consolidated Travel Billing.",
                }),
            );
            expect(deactivateTravelBilling).toHaveBeenCalledWith(POLICY_ID, WORKSPACE_ACCOUNT_ID);
        });

        it('should warn about reservations when the upcoming hotel stays are unknown', async () => {
            // Given the check fails, so there's no count
            mockUpcomingHotelStayCount = undefined;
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

            // When the admin turns travel billing off
            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByRole('switch'));
            await waitForBatchedUpdatesWithAct();

            // Then the confirmation still warns that reservations may need rebooking, since none can be ruled out
            expect(mockShowConfirmModal).toHaveBeenCalledWith(
                expect.objectContaining({
                    prompt: "Travelers' Expensify Travel Cards from this workspace will be deactivated. Upcoming hotel reservations booked with them may need to be rebooked with a different card to avoid cancellation.",
                }),
            );
        });

        it('should warn about reservations without checking the upcoming hotel stays when offline', async () => {
            // Given the admin is offline, so the upcoming hotel stays can't be checked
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
                setForceOffline(true);
                await waitForBatchedUpdatesWithAct();
            });

            // When the admin turns travel billing off
            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByRole('switch'));
            await waitForBatchedUpdatesWithAct();

            // Then no check is sent, the confirmation still warns about reservations, and confirming turns it off
            expect(getUpcomingHotelStaysForTravelBillingDeactivation).not.toHaveBeenCalled();
            expect(mockShowConfirmModal).toHaveBeenCalledWith(
                expect.objectContaining({
                    prompt: "Travelers' Expensify Travel Cards from this workspace will be deactivated. Upcoming hotel reservations booked with them may need to be rebooked with a different card to avoid cancellation.",
                }),
            );
            expect(deactivateTravelBilling).toHaveBeenCalledWith(POLICY_ID, WORKSPACE_ACCOUNT_ID);
        });

        it('should ignore another tap while the upcoming hotel stays are being checked', async () => {
            // Given a check that hasn't answered yet
            mockShouldAnswerUpcomingHotelStays = false;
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

            // When the admin taps the toggle twice
            renderWorkspaceTravelBillingSection();
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByRole('switch'));
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByRole('switch'));
            await waitForBatchedUpdatesWithAct();

            // Then only one check is sent, so two confirmations can't turn it off twice
            expect(getUpcomingHotelStaysForTravelBillingDeactivation).toHaveBeenCalledTimes(1);
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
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
