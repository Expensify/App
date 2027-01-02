import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import Navigation from '@navigation/Navigation';

import WorkspaceCardsListLabel from '@pages/workspace/expensifyCard/WorkspaceCardsListLabel';

import {updateSettlementFrequency} from '@userActions/Card';
import type * as PolicyActions from '@userActions/Policy/Policy';
import type * as ReportActions from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import type {OnyxMultiSetInput} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import React from 'react';
import Onyx from 'react-native-onyx';

import type * as ConfirmModalMock from '../utils/mockUseConfirmModal';

import currencyList from '../unit/currencyList.json';
import createRandomPolicy from '../utils/collections/policies';
import getOnyxValue from '../utils/getOnyxValue';
import {getShowConfirmModalOption, mockShowConfirmModal, resetMockConfirmModal} from '../utils/mockUseConfirmModal';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'policy123';
const WORKSPACE_ACCOUNT_ID = 424242;

// jest.mock() factories are hoisted above the constants, so they repeat the literals
jest.mock('@react-navigation/native', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actualNav = jest.requireActual('@react-navigation/native');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actualNav,
        useRoute: () => ({
            key: 'test-route',
            name: 'Workspace_ExpensifyCard',
            params: {policyID: 'policy123'},
        }),
    };
});

jest.mock('@src/hooks/useResponsiveLayout');

jest.mock('@hooks/useConfirmModal', () => jest.requireActual<typeof ConfirmModalMock>('../utils/mockUseConfirmModal').default);

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        navigate: jest.fn(),
        isTopmostRouteModalScreen: jest.fn(() => false),
    },
}));

const mockOpenReport = jest.fn();
const mockNavigateToConciergeChat = jest.fn<Promise<void>, unknown[]>(() => Promise.resolve());
jest.mock('@userActions/Report', () => {
    return {
        ...jest.requireActual<typeof ReportActions>('@userActions/Report'),
        openReport: (...args: unknown[]): void => {
            mockOpenReport(...args);
        },
        navigateToConciergeChat: (...args: unknown[]) => mockNavigateToConciergeChat(...args),
    };
});

const mockRequestExpensifyCardLimitIncrease = jest.fn();
jest.mock('@userActions/Policy/Policy', () => {
    return {
        ...jest.requireActual<typeof PolicyActions>('@userActions/Policy/Policy'),
        requestExpensifyCardLimitIncrease: (...args: unknown[]): void => {
            mockRequestExpensifyCardLimitIncrease(...args);
        },
    };
});

// The default fund ID falls back to the workspace account ID when there is no last selected feed
jest.mock('@hooks/useWorkspaceAccountID', () => ({
    __esModule: true,
    default: () => 424242,
}));

const conciergeChatKey = `${ONYXKEYS.COLLECTION.REPORT}999` as const;
const SIGNED_IN_ACCOUNT_ID = 7;
const SIGNED_IN_LOGIN = 'member@example.com';
const INTRO_SELECTED = {choice: CONST.ONBOARDING_CHOICES.ADMIN};

const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}` as const;
const cardSettingsKey = `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${WORKSPACE_ACCOUNT_ID}` as const;
const manualBillingKey = `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_MANUAL_BILLING}${WORKSPACE_ACCOUNT_ID}` as const;

describe('WorkspaceCardsListLabel', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        mockOpenReport.mockClear();
        mockNavigateToConciergeChat.mockClear();
        mockRequestExpensifyCardLimitIncrease.mockClear();
        jest.mocked(Navigation.navigate).mockClear();
        resetMockConfirmModal();
        await act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
    });

    it('shows a failed settlement error even when the card program has its own errors, and lets the admin dismiss it', async () => {
        // Given a failed settlement, stored with the card settings, next to an error the program keeps for its settlement account
        await act(async () => {
            await Onyx.merge(cardSettingsKey, {
                errorFields: {settleBalance: {failedSettlement: 'We couldn’t queue the settlement. Please try again.'}},
                [CONST.COUNTRY.GB]: {monthlySettlementDate: 5, errorFields: {paymentBankAccountID: {settlementAccount: 'Settlement account error'}}},
            });
            await waitForBatchedUpdatesWithAct();
        });

        // When the admin opens the Expensify Card page
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <WorkspaceCardsListLabel
                    type={CONST.WORKSPACE_CARDS_LIST_LABEL_TYPE.CURRENT_BALANCE}
                    value={100000}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the settlement error shows, since the program's errors must not replace it
        expect(screen.getByText('We couldn’t queue the settlement. Please try again.')).toBeTruthy();

        // When the admin dismisses it
        fireEvent.press(screen.getByLabelText('Dismiss'));
        await waitForBatchedUpdatesWithAct();

        // Then it is gone, and it stays gone after a reload because the stored error is cleared too
        expect(screen.queryByText('We couldn’t queue the settlement. Please try again.')).toBeNull();
        const cardSettings = await getOnyxValue(cardSettingsKey);
        expect(cardSettings?.errorFields?.settleBalance).toBeUndefined();
    });

    const pressSettleBalanceAs = async (role: ValueOf<typeof CONST.POLICY.ROLE>) => {
        await act(async () => {
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {accountID: SIGNED_IN_ACCOUNT_ID, email: SIGNED_IN_LOGIN},
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[SIGNED_IN_ACCOUNT_ID]: {accountID: SIGNED_IN_ACCOUNT_ID, login: SIGNED_IN_LOGIN}},
                [policyKey]: {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                    id: POLICY_ID,
                    role,
                    employeeList: {[SIGNED_IN_LOGIN]: {email: SIGNED_IN_LOGIN, role}},
                },
                [cardSettingsKey]: {US: {monthlySettlementDate: 5}},
            });
            await waitForBatchedUpdatesWithAct();
        });
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <WorkspaceCardsListLabel
                    type={CONST.WORKSPACE_CARDS_LIST_LABEL_TYPE.CURRENT_BALANCE}
                    value={100000}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText('Settle balance'));
        await waitForBatchedUpdatesWithAct();
    };

    it('shows the read-only modal instead of opening the Settle balance page for an auditor', async () => {
        // Given an auditor on a workspace that settles monthly
        // When they press Settle balance
        await pressSettleBalanceAs(CONST.POLICY.ROLE.AUDITOR);

        // Then the read-only modal explains why, since the page would only show them not found
        expect(getShowConfirmModalOption('title')).toBe('Not so fast...');
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('opens the Settle balance page for an admin', async () => {
        // Given an admin on a workspace that settles monthly
        // When they press Settle balance
        await pressSettleBalanceAs(CONST.POLICY.ROLE.ADMIN);

        // Then the page opens without the read-only modal
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_EXPENSIFY_CARD_SETTLE_BALANCE.getRoute(POLICY_ID));
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
    });

    it('stops showing the partial amount once the workspace switches to daily settlement', async () => {
        // Given a workspace on monthly settlement with a $40.00 partial settlement queued
        await act(async () => {
            await Onyx.multiSet({
                [ONYXKEYS.CURRENCY_LIST]: currencyList,
                [cardSettingsKey]: {[CONST.COUNTRY.US]: {monthlySettlementDate: 5, currency: 'USD'}},
                [manualBillingKey]: {type: CONST.EXPENSIFY_CARD.SETTLEMENT_TYPE.PARTIAL, amount: 4000},
            });
            await waitForBatchedUpdatesWithAct();
        });
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
                <WorkspaceCardsListLabel
                    type={CONST.WORKSPACE_CARDS_LIST_LABEL_TYPE.CURRENT_BALANCE}
                    value={100000}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText(/^\$40\.00 will be settled on/)).toBeTruthy();

        // When the workspace switches to daily settlement, which leaves the queued value in place
        await act(async () => {
            updateSettlementFrequency(WORKSPACE_ACCOUNT_ID, CONST.COUNTRY.US, CONST.EXPENSIFY_CARD.FREQUENCY_SETTING.DAILY, 5);
            await waitForBatchedUpdatesWithAct();
        });

        // Then the label says the balance will be settled, since daily settlement settles all of it instead of the partial amount
        expect(screen.getByText(/^Balance will be settled on/)).toBeTruthy();
        expect(screen.queryByText(/\$40\.00/)).toBeNull();
    });

    it('hides Request limit increase from an admin who is not shared on the Plaid settlement account', async () => {
        // Given a Plaid settlement account that is not in the admin's bank account list
        await act(async () => {
            await Onyx.merge(cardSettingsKey, {US: {paymentBankAccountID: 1234, isPaymentBankAccountConnectedWithPlaid: true}});
            await waitForBatchedUpdatesWithAct();
        });

        // When the admin opens the remaining limit info
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <WorkspaceCardsListLabel
                    type={CONST.WORKSPACE_CARDS_LIST_LABEL_TYPE.REMAINING_LIMIT}
                    value={100000}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByLabelText('Remaining limit'));
        await waitForBatchedUpdatesWithAct();

        // Then there is no Request limit increase button
        expect(screen.getByText(/available cash in your business bank account/)).toBeTruthy();
        expect(screen.queryByText('Request limit increase')).toBeNull();
    });

    it('shows Request limit increase when the settlement account is not connected with Plaid', async () => {
        // Given a settlement account that is not connected with Plaid
        await act(async () => {
            await Onyx.merge(cardSettingsKey, {US: {paymentBankAccountID: 1234, isPaymentBankAccountConnectedWithPlaid: false}});
            await waitForBatchedUpdatesWithAct();
        });

        // When the admin opens the remaining limit info
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <WorkspaceCardsListLabel
                    type={CONST.WORKSPACE_CARDS_LIST_LABEL_TYPE.REMAINING_LIMIT}
                    value={100000}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByLabelText('Remaining limit'));
        await waitForBatchedUpdatesWithAct();

        // Then the Request limit increase button is there
        expect(screen.getByText('Request limit increase')).toBeTruthy();
    });

    const requestLimitIncreaseWithPendingOnboarding = async (onyxData: OnyxMultiSetInput) => {
        await act(async () => {
            await Onyx.merge(cardSettingsKey, {US: {paymentBankAccountID: 1234, isPaymentBankAccountConnectedWithPlaid: false}});
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {accountID: SIGNED_IN_ACCOUNT_ID},
                [ONYXKEYS.NVP_INTRO_SELECTED]: INTRO_SELECTED,
                [ONYXKEYS.NVP_ONBOARDING]: {hasCompletedGuidedSetupFlow: false, selfTourViewed: true},
                ...onyxData,
            });
            await waitForBatchedUpdatesWithAct();
        });
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <WorkspaceCardsListLabel
                    type={CONST.WORKSPACE_CARDS_LIST_LABEL_TYPE.REMAINING_LIMIT}
                    value={100000}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByLabelText('Remaining limit'));
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText('Request limit increase'));
        await waitForBatchedUpdatesWithAct();
    };

    it('sends the existing Concierge chat to OpenReport before requesting the limit increase', async () => {
        // Given pending onboarding and an existing Concierge chat
        // When the admin requests a limit increase
        await requestLimitIncreaseWithPendingOnboarding({
            [ONYXKEYS.CONCIERGE_REPORT_ID]: '999',
            [conciergeChatKey]: {reportID: '999'},
        });

        // Then OpenReport gets the stored chat and onboarding data and is enqueued first, so Concierge replies last
        expect(mockOpenReport).toHaveBeenCalledWith(
            expect.objectContaining({
                reportID: '999',
                conciergeChat: expect.objectContaining({reportID: '999'}),
                introSelected: INTRO_SELECTED,
                currentUserAccountID: SIGNED_IN_ACCOUNT_ID,
                isSelfTourViewed: true,
                hasCompletedGuidedSetupFlow: false,
            }),
        );
        expect(mockOpenReport.mock.invocationCallOrder.at(0)).toBeLessThan(mockRequestExpensifyCardLimitIncrease.mock.invocationCallOrder.at(0) ?? 0);
    });

    it('creates the Concierge chat instead of calling OpenReport when none exists yet', async () => {
        // Given pending onboarding, no Concierge chat, and a chat creation that has not finished yet
        let finishCreatingChat = () => {};
        mockNavigateToConciergeChat.mockImplementationOnce(
            () =>
                new Promise<void>((resolve) => {
                    finishCreatingChat = resolve;
                }),
        );

        // When the admin requests a limit increase
        await requestLimitIncreaseWithPendingOnboarding({});

        // Then the chat is created with the onboarding data, and the limit increase waits for it
        expect(mockNavigateToConciergeChat).toHaveBeenCalledWith(
            expect.objectContaining({
                introSelected: INTRO_SELECTED,
                currentUserAccountID: SIGNED_IN_ACCOUNT_ID,
                isSelfTourViewed: true,
                hasCompletedGuidedSetupFlow: false,
            }),
        );
        expect(mockOpenReport).not.toHaveBeenCalled();
        expect(mockRequestExpensifyCardLimitIncrease).not.toHaveBeenCalled();

        await act(async () => {
            finishCreatingChat();
            await waitForBatchedUpdatesWithAct();
        });
        expect(mockRequestExpensifyCardLimitIncrease).toHaveBeenCalledTimes(1);
    });

    it('skips OpenReport but still requests the limit increase while the app is loading', async () => {
        // Given pending onboarding, an existing Concierge chat and an app that is still loading
        // When the admin requests a limit increase
        await requestLimitIncreaseWithPendingOnboarding({
            [ONYXKEYS.CONCIERGE_REPORT_ID]: '999',
            [conciergeChatKey]: {reportID: '999'},
            [ONYXKEYS.IS_LOADING_APP]: true,
        });

        // Then OpenReport is left to ReportFetchHandler, and the limit increase is still requested
        expect(mockOpenReport).not.toHaveBeenCalled();
        expect(mockRequestExpensifyCardLimitIncrease).toHaveBeenCalledTimes(1);
    });
});
