import {act, render, screen} from '@testing-library/react-native';

import MenuItemSectionRoot from '@components/MenuItem/presets/MenuItemSectionRoot';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import type {OfflineWithFeedbackProps} from '@components/OfflineWithFeedback';

import Navigation from '@navigation/Navigation';

import PaymentMethodList from '@pages/settings/Wallet/PaymentMethodList';
import WalletPage from '@pages/settings/Wallet/WalletPage';

import {deletePaymentBankAccount, pressLockedBankAccount} from '@userActions/BankAccounts';
import type * as BankAccountsModule from '@userActions/BankAccounts';
import {deletePersonalCard} from '@userActions/Card';
import type * as CardModule from '@userActions/Card';
import {makeDefaultPaymentMethod} from '@userActions/PaymentMethods';
import type * as PaymentMethodsModule from '@userActions/PaymentMethods';
import {navigateToConciergeChat} from '@userActions/Report';
import type * as ReportModule from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {AccountData, BankAccountList, Card, LastPaymentMethod, Policy, PolicyMemberBankAccounts, Report, Transaction} from '@src/types/onyx';
import type {SavedCSVColumnLayoutData} from '@src/types/onyx/SavedCSVColumnLayout';

import type {GestureResponderEvent} from 'react-native';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@components/Header/composed/HeaderCentralPane', () => jest.fn(() => null));
jest.mock('@components/KYCWall', () =>
    jest.fn(({children}: {children: (triggerKYCFlow: () => void, buttonRef: {current: null}) => React.ReactNode}) => children(jest.fn(), {current: null})),
);
jest.mock('@components/MenuItem', () => ({Row: jest.fn(() => null), Icon: jest.fn(() => null), Content: jest.fn(() => null), Title: jest.fn(() => null)}));
jest.mock('@components/MenuItem/presets/MenuItemSectionRoot', () => jest.fn(() => null));
jest.mock('@components/ScreenWrapper', () => jest.fn(({children}: {children: React.ReactNode}) => children));
jest.mock('@components/Section', () => jest.fn(({children}: {children: React.ReactNode}) => children));
jest.mock('@components/ScrollView', () => jest.fn(({children}: {children: React.ReactNode}) => children));
const mockShowConfirmModal = jest.fn();
jest.mock('@hooks/useConfirmModal', () => () => ({showConfirmModal: mockShowConfirmModal}));
jest.mock('@hooks/useRefreshPendingDigitalWalletApproval', () => jest.fn());
jest.mock('@pages/settings/Wallet/PaymentMethodList', () => jest.fn(() => null));
jest.mock('@pages/settings/Wallet/WalletWiseGlobalReimbursementsBanner', () => jest.fn(() => null));
jest.mock('@userActions/Modal', () => ({close: jest.fn((callback?: () => void) => callback?.())}));
jest.mock('@userActions/BankAccounts', () => ({
    ...jest.requireActual<typeof BankAccountsModule>('@userActions/BankAccounts'),
    deletePaymentBankAccount: jest.fn(),
    pressLockedBankAccount: jest.fn(),
}));
jest.mock('@userActions/Card', () => ({...jest.requireActual<typeof CardModule>('@userActions/Card'), deletePersonalCard: jest.fn()}));
jest.mock('@userActions/PaymentMethods', () => ({
    ...jest.requireActual<typeof PaymentMethodsModule>('@userActions/PaymentMethods'),
    getPaymentMethods: jest.fn(),
    makeDefaultPaymentMethod: jest.fn(),
}));
jest.mock('@userActions/Report', () => ({...jest.requireActual<typeof ReportModule>('@userActions/Report'), navigateToConciergeChat: jest.fn()}));

const LOCKED_BANK_ACCOUNT_ID = 111;
const OTHER_LOCKED_BANK_ACCOUNT_ID = 222;
const DEFAULT_BANK_ACCOUNT_ID = 333;
const SECOND_BANK_ACCOUNT_ID = 444;
const CARD_ID = 555;
const ERROR_TIMESTAMP = 1700000000000;
const PERSONAL_CARD_ID = 556;
const OTHER_PERSONAL_CARD_ID = 557;
const CONCIERGE_REPORT_ID = '8765';
const PERSONAL_POLICY_ID = 'personalPolicy42';
const INTRO_SELECTED = {choice: CONST.ONBOARDING_CHOICES.PERSONAL_SPEND};
const ONBOARDING = {hasCompletedGuidedSetupFlow: false, selfTourViewed: true};
const INITIATING_BANK_ACCOUNT_UNLOCK = {isLoading: false, bankAccountIDToUnlock: OTHER_LOCKED_BANK_ACCOUNT_ID};
const LAST_PAYMENT_METHOD: LastPaymentMethod = {[PERSONAL_POLICY_ID]: 'Expensify'};
const POLICY_MEMBER_BANK_ACCOUNTS_KEY = `${ONYXKEYS.COLLECTION.POLICY_MEMBER_BANK_ACCOUNTS}policy1` as const;
const CURRENT_MEMBER_ID = 'member1';
const POLICY_MEMBER_BANK_ACCOUNTS: PolicyMemberBankAccounts = {[CURRENT_MEMBER_ID]: {hasBankAccount: true, bankAccountLastFour: '4321'}};
const SAVED_COLUMN_LAYOUT = createMock<SavedCSVColumnLayoutData>({name: 'Original upload', flipAmountSign: true});
const TRANSACTION_ID = '777';
const REPORT_ID = '888';
const VBA_UNLOCK_REQUESTED_KEY = `${ONYXKEYS.COLLECTION.NVP_LOCKED_VBA_UNLOCK_REQUESTED}${LOCKED_BANK_ACCOUNT_ID}` as const;

function createBankAccountData(bankAccountID: number, state: AccountData['state']): AccountData {
    return createMock<AccountData>({bankAccountID, state, type: CONST.BANK_ACCOUNT.TYPE.PERSONAL, addressName: `Account ${bankAccountID}`, accountNumber: `****${bankAccountID}`});
}

function getBankAccountListProps() {
    return jest.mocked(PaymentMethodList).mock.calls.findLast(([props]) => props.shouldShowBankAccountSections)?.[0];
}

function getAssignedCardListProps() {
    return jest.mocked(PaymentMethodList).mock.calls.findLast(([props]) => props.shouldShowAssignedCards)?.[0];
}

function selectMenuItem(menuItems: ReturnType<typeof getBankAccountListProps>, sentryLabel: string) {
    return menuItems?.threeDotsMenuItems?.find((item) => item.sentryLabel === sentryLabel);
}

async function renderWalletPage() {
    render(<WalletPage />);
    await waitForBatchedUpdatesWithAct();
}

async function pressLockedBankAccountThreeDots() {
    await renderWalletPage();
    await act(async () => {
        await getBankAccountListProps()?.onThreeDotsMenuPress?.({accountData: createBankAccountData(LOCKED_BANK_ACCOUNT_ID, CONST.BANK_ACCOUNT.STATE.LOCKED)});
    });
}

async function openPersonalBankAccountMenu() {
    await renderWalletPage();
    await act(async () => {
        await getBankAccountListProps()?.onThreeDotsMenuPress?.({
            accountData: createBankAccountData(SECOND_BANK_ACCOUNT_ID, CONST.BANK_ACCOUNT.STATE.OPEN),
            accountType: CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT,
            methodID: SECOND_BANK_ACCOUNT_ID,
        });
    });
}

async function selectBankAccountMenuItem(sentryLabel: string) {
    await act(async () => {
        selectMenuItem(getBankAccountListProps(), sentryLabel)?.onSelected?.();
    });
    await waitForBatchedUpdatesWithAct();
}

async function deleteImportedCardAfterConfirming() {
    await renderWalletPage();
    await act(async () => {
        getAssignedCardListProps()?.onPress?.({
            cardData: createMock<Card>({cardID: CARD_ID, domainName: 'expensify-policy1.exfy', bank: CONST.COMPANY_CARD.FEED_BANK_NAME.UPLOAD}),
            cardID: CARD_ID,
        });
    });
    await act(async () => {
        selectMenuItem(getAssignedCardListProps(), CONST.SENTRY_LABEL.SETTINGS_WALLET.CARD_MENU_DELETE)?.onSelected?.();
    });
    await waitForBatchedUpdatesWithAct();
}

describe('WalletPage event handlers', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});
        await Onyx.multiSet({
            [ONYXKEYS.BANK_ACCOUNT_LIST]: {
                [DEFAULT_BANK_ACCOUNT_ID]: createMock<BankAccountList[number]>({
                    bankCurrency: 'USD',
                    accountData: createBankAccountData(DEFAULT_BANK_ACCOUNT_ID, CONST.BANK_ACCOUNT.STATE.OPEN),
                }),
                [SECOND_BANK_ACCOUNT_ID]: createMock<BankAccountList[number]>({
                    bankCurrency: 'USD',
                    accountData: createBankAccountData(SECOND_BANK_ACCOUNT_ID, CONST.BANK_ACCOUNT.STATE.OPEN),
                }),
            },
            [ONYXKEYS.USER_WALLET]: {walletLinkedAccountID: DEFAULT_BANK_ACCOUNT_ID},
        });
    });

    describe('locked bank account press', () => {
        it('shows the already requested modal and nothing else when the stored unlock request exists for that account', async () => {
            // Given the user already asked to unlock this account, and a Concierge report is stored so the chat could still open if the request check failed
            await Onyx.multiSet({
                [VBA_UNLOCK_REQUESTED_KEY]: 'requested',
                [ONYXKEYS.CONCIERGE_REPORT_ID]: CONCIERGE_REPORT_ID,
            });

            // When the user presses the three dots of the locked account
            await pressLockedBankAccountThreeDots();

            // Then only the already requested modal opens, so the user is not sent to Concierge a second time
            expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
            expect(pressLockedBankAccount).not.toHaveBeenCalled();
            expect(navigateToConciergeChat).not.toHaveBeenCalled();
        });

        it('sends the stored Concierge report, unlock state, intro and onboarding status to the unlock request and the chat', async () => {
            // Given a locked account without an unlock request, and a Concierge report, an unlock flow for another account,
            // an intro selection and an onboarding with the tour viewed but the guided setup not completed
            await Onyx.multiSet({
                [ONYXKEYS.CONCIERGE_REPORT_ID]: CONCIERGE_REPORT_ID,
                [ONYXKEYS.INITIATING_BANK_ACCOUNT_UNLOCK]: INITIATING_BANK_ACCOUNT_UNLOCK,
                [ONYXKEYS.NVP_INTRO_SELECTED]: INTRO_SELECTED,
                [ONYXKEYS.NVP_ONBOARDING]: ONBOARDING,
            });

            // When the user presses the three dots of the locked account
            await pressLockedBankAccountThreeDots();

            // Then the stored Concierge report and unlock state still reach the unlock request
            expect(pressLockedBankAccount).toHaveBeenCalledWith(LOCKED_BANK_ACCOUNT_ID, expect.any(Function), CONCIERGE_REPORT_ID, undefined, INITIATING_BANK_ACCOUNT_UNLOCK);

            // And the stored Concierge report, intro and onboarding status still reach the Concierge chat
            expect(navigateToConciergeChat).toHaveBeenCalledWith(
                expect.objectContaining({
                    conciergeReportID: CONCIERGE_REPORT_ID,
                    introSelected: INTRO_SELECTED,
                    isSelfTourViewed: true,
                    hasCompletedGuidedSetupFlow: false,
                }),
            );
        });
    });

    describe('personal bank account with missing info', () => {
        it('leaves the address empty in the update drafts, so the address step fills in the whole profile address', async () => {
            // Given a bank account that has an owner name but no address
            await renderWalletPage();

            // When the user presses it to add the missing info
            await act(async () => {
                getBankAccountListProps()?.onPress?.({
                    accountData: createMock<AccountData>({
                        bankAccountID: DEFAULT_BANK_ACCOUNT_ID,
                        type: CONST.BANK_ACCOUNT.TYPE.PERSONAL,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        additionalData: {firstName: 'Jane', lastName: 'Doe'},
                    }),
                });
            });
            await waitForBatchedUpdatesWithAct();

            // Then no draft holds an empty second line, which would hide the profile's one, and the discard guard gets the same starting values
            const [bankAccount, bankDraft, addressDraft] = await Onyx.multiGet([
                ONYXKEYS.PERSONAL_BANK_ACCOUNT,
                ONYXKEYS.FORMS.PERSONAL_BANK_ACCOUNT_FORM_DRAFT,
                ONYXKEYS.FORMS.HOME_ADDRESS_FORM_DRAFT,
            ]);
            expect(bankAccount?.bankAccountID).toBe(DEFAULT_BANK_ACCOUNT_ID);
            expect(bankAccount?.initialPersonalInfo).toEqual(bankDraft);
            expect(bankDraft?.legalFirstName).toBe('Jane');
            expect(bankDraft?.addressStreet2).toBeUndefined();
            expect(addressDraft?.addressLine2).toBeUndefined();
        });
    });

    describe('personal bank account menu', () => {
        it('sends the stored member bank accounts to the make default action', async () => {
            // Given stored policy member bank accounts, and a second personal bank account that is not the wallet default
            await Onyx.set(POLICY_MEMBER_BANK_ACCOUNTS_KEY, POLICY_MEMBER_BANK_ACCOUNTS);
            await openPersonalBankAccountMenu();

            // When the user picks "make default" in the three dots menu
            await selectBankAccountMenuItem(CONST.SENTRY_LABEL.SETTINGS_WALLET.BANK_ACCOUNT_MENU_MAKE_DEFAULT);

            // Then the stored member bank accounts still reach the action, so it can update the policies that use the account
            // The sixth argument is policyMemberBankAccounts
            expect(jest.mocked(makeDefaultPaymentMethod).mock.lastCall?.[5]).toEqual({[POLICY_MEMBER_BANK_ACCOUNTS_KEY]: POLICY_MEMBER_BANK_ACCOUNTS});
        });

        it('sends the stored personal policy and last payment methods to the delete action after the confirmation', async () => {
            // Given a stored personal policy ID and last used payment methods
            await Onyx.multiSet({
                [ONYXKEYS.PERSONAL_POLICY_ID]: PERSONAL_POLICY_ID,
                [ONYXKEYS.NVP_LAST_PAYMENT_METHOD]: LAST_PAYMENT_METHOD,
            });
            await openPersonalBankAccountMenu();

            // When the user picks "delete" in the three dots menu and confirms
            await selectBankAccountMenuItem(CONST.SENTRY_LABEL.SETTINGS_WALLET.BANK_ACCOUNT_MENU_DELETE);

            // Then the stored personal policy ID and last payment methods still reach the delete action
            expect(deletePaymentBankAccount).toHaveBeenCalledWith(SECOND_BANK_ACCOUNT_ID, PERSONAL_POLICY_ID, LAST_PAYMENT_METHOD, expect.anything(), undefined);
        });
    });

    describe('imported card menu', () => {
        it('sends the stored layout, transactions and reports to the card delete after the confirmation', async () => {
            // Given a CSV imported card with a stored saved column layout and an expense on an open report
            await Onyx.set(ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST, {[CARD_ID]: SAVED_COLUMN_LAYOUT});
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, createMock<Transaction>({transactionID: TRANSACTION_ID, cardID: CARD_ID, reportID: REPORT_ID}));
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, createMock<Report>({reportID: REPORT_ID}));

            // When the user picks "delete" in the card menu and confirms
            await deleteImportedCardAfterConfirming();

            // Then the delete gets the stored layout, transactions and reports, so it can remove the card's expenses and put them back if the delete fails
            expect(deletePersonalCard).toHaveBeenCalledWith(
                expect.objectContaining({
                    cardID: CARD_ID,
                    savedColumnLayout: SAVED_COLUMN_LAYOUT,
                    allTransactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`]: expect.objectContaining({transactionID: TRANSACTION_ID})},
                    allReports: {[`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`]: expect.objectContaining({reportID: REPORT_ID})},
                }),
            );
        });
    });

    describe('enable wallet', () => {
        it('opens the enable payments flow when the stored account is validated', async () => {
            // Given a validated account whose wallet is not enabled yet, with the payment methods already loaded
            const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
            await Onyx.multiSet({[ONYXKEYS.ACCOUNT]: {validated: true}, [ONYXKEYS.IS_LOADING_PAYMENT_METHODS]: false});
            await renderWalletPage();

            // When the user presses "Enable wallet"
            const enableWalletButton = jest.mocked(MenuItemSectionRoot).mock.calls.findLast(([props]) => props.sentryLabel === CONST.SENTRY_LABEL.SETTINGS_WALLET.ENABLE_WALLET)?.[0];
            await act(async () => {
                await enableWalletButton?.onPress?.(createMock<GestureResponderEvent>({}));
            });

            // Then the enable payments flow opens instead of the account verification
            expect(navigate).toHaveBeenCalledWith(ROUTES.SETTINGS_ENABLE_PAYMENTS.getRoute());
            navigate.mockRestore();
        });
    });

    describe('add personal card', () => {
        it.each<{description: string; policies: Array<Partial<Policy>>; cardCount: number; shouldUpgrade: boolean}>([
            {description: 'no paid workspace', policies: [], cardCount: 2, shouldUpgrade: true},
            {description: 'only an archived paid workspace', policies: [{archivedDate: '2026-12-11'}], cardCount: 2, shouldUpgrade: true},
            {description: 'only a paid workspace pending deletion', policies: [{pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}], cardCount: 2, shouldUpgrade: true},
            {description: 'an active Collect workspace', policies: [{}], cardCount: 2, shouldUpgrade: false},
            {description: 'an active Control workspace', policies: [{type: CONST.POLICY.TYPE.CORPORATE}], cardCount: 2, shouldUpgrade: false},
            {description: 'an archived and an active paid workspace', policies: [{archivedDate: '2026-12-11'}, {}], cardCount: 2, shouldUpgrade: false},
            {description: 'an archived paid workspace below the card limit', policies: [{archivedDate: '2026-12-11'}], cardCount: 1, shouldUpgrade: false},
        ])('checks the personal card limit with $description', async ({policies, cardCount, shouldUpgrade}) => {
            // Given linked personal cards and workspaces whose lifecycle determines whether the free plan limit applies
            const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
            await Promise.all(
                policies.map((policy, index) => {
                    const id = `paidPolicy${index}`;
                    return Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${id}`, createMock<Policy>({id, type: CONST.POLICY.TYPE.TEAM, ...policy}));
                }),
            );
            await Onyx.set(ONYXKEYS.CARD_LIST, {
                [PERSONAL_CARD_ID]: createMock<Card>({cardID: PERSONAL_CARD_ID, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE, cardName: 'Personal 1'}),
                ...(cardCount === 2 && {
                    [OTHER_PERSONAL_CARD_ID]: createMock<Card>({cardID: OTHER_PERSONAL_CARD_ID, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE, cardName: 'Personal 2'}),
                }),
            });
            await renderWalletPage();

            // When the user presses "Add personal card"
            const addPersonalCardButton = jest.mocked(MenuItemSectionRoot).mock.calls.findLast(([props]) => props.sentryLabel === CONST.SENTRY_LABEL.SETTINGS_WALLET.ADD_PERSONAL_CARD)?.[0];
            await act(async () => {
                await addPersonalCardButton?.onPress?.(createMock<GestureResponderEvent>({}));
            });

            // Then only an active paid workspace bypasses the upgrade once the free plan limit is reached
            expect(navigate).toHaveBeenCalledWith(shouldUpgrade ? ROUTES.SETTINGS_WALLET_PERSONAL_CARD_UPGRADE : ROUTES.SETTINGS_WALLET_PERSONAL_CARD_ADD_NEW);
            expect(navigate).not.toHaveBeenCalledWith(shouldUpgrade ? ROUTES.SETTINGS_WALLET_PERSONAL_CARD_ADD_NEW : ROUTES.SETTINGS_WALLET_PERSONAL_CARD_UPGRADE);
            navigate.mockRestore();
        });

        it.each<Partial<Policy>>([{pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}, {archivedDate: '2026-12-11'}])(
            'updates the upgrade gate when a workspace becomes inactive and is restored: %j',
            async (inactivePolicy) => {
                // Given two linked cards and an active paid workspace on an already mounted Wallet page
                const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
                const policyKey = `${ONYXKEYS.COLLECTION.POLICY}paidPolicy` as const;
                await Onyx.set(policyKey, createMock<Policy>({id: 'paidPolicy', type: CONST.POLICY.TYPE.TEAM}));
                await Onyx.set(ONYXKEYS.CARD_LIST, {
                    [PERSONAL_CARD_ID]: createMock<Card>({cardID: PERSONAL_CARD_ID, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE, cardName: 'Personal 1'}),
                    [OTHER_PERSONAL_CARD_ID]: createMock<Card>({cardID: OTHER_PERSONAL_CARD_ID, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE, cardName: 'Personal 2'}),
                });
                await renderWalletPage();
                const pressAddPersonalCard = async () => {
                    const button = jest.mocked(MenuItemSectionRoot).mock.calls.findLast(([props]) => props.sentryLabel === CONST.SENTRY_LABEL.SETTINGS_WALLET.ADD_PERSONAL_CARD)?.[0];
                    await act(async () => {
                        await button?.onPress?.(createMock<GestureResponderEvent>({}));
                    });
                };
                await pressAddPersonalCard();
                expect(navigate).toHaveBeenLastCalledWith(ROUTES.SETTINGS_WALLET_PERSONAL_CARD_ADD_NEW);

                // When the workspace is archived or optimistically deleted, the limit must apply without reloading Wallet
                await Onyx.merge(policyKey, inactivePolicy);
                await waitForBatchedUpdatesWithAct();
                await pressAddPersonalCard();
                expect(navigate).toHaveBeenLastCalledWith(ROUTES.SETTINGS_WALLET_PERSONAL_CARD_UPGRADE);

                // Then unarchiving or rolling back a failed archive restores the paid entitlement on the same page
                await Onyx.merge(policyKey, {archivedDate: null, pendingAction: null});
                await waitForBatchedUpdatesWithAct();
                await pressAddPersonalCard();
                expect(navigate).toHaveBeenLastCalledWith(ROUTES.SETTINGS_WALLET_PERSONAL_CARD_ADD_NEW);
                navigate.mockRestore();
            },
        );
    });

    describe('wallet terms errors', () => {
        it('shows the stored wallet terms errors on the activated wallet row', async () => {
            // Given an activated wallet whose terms acceptance failed
            const errors = {[ERROR_TIMESTAMP]: 'Could not accept the terms'};
            await Onyx.multiSet({
                [ONYXKEYS.USER_WALLET]: {walletLinkedAccountID: DEFAULT_BANK_ACCOUNT_ID, tierName: CONST.WALLET.TIER_NAME.GOLD},
                [ONYXKEYS.WALLET_TERMS]: {errors},
                [ONYXKEYS.IS_LOADING_PAYMENT_METHODS]: false,
            });

            // When the Wallet page renders
            await renderWalletPage();

            // Then the wallet row shows those errors so the user knows the terms were not accepted
            const walletRowErrors = screen.UNSAFE_queryAllByType(OfflineWithFeedback).map(({props}: {props: OfflineWithFeedbackProps}) => props.errors);
            expect(walletRowErrors).toContainEqual(errors);
        });
    });

    describe('assigned cards', () => {
        it('hides the add company cards row once a card is assigned', async () => {
            // Given a Wallet with no assigned card, which offers to add company cards
            const hasAddCompanyCardsRow = () =>
                screen
                    .UNSAFE_queryAllByType(MenuItemSectionRoot)
                    .some(({props}: {props: Parameters<typeof MenuItemSectionRoot>[0]}) =>
                        Object.values(CONST.SENTRY_LABEL.SETTINGS_WALLET.ADD_COMPANY_CARDS).some((label) => label === props.sentryLabel),
                    );
            await renderWalletPage();
            expect(hasAddCompanyCardsRow()).toBe(true);

            // When an open company card is assigned
            await Onyx.set(ONYXKEYS.CARD_LIST, {
                [CARD_ID]: createMock<Card>({cardID: CARD_ID, state: CONST.EXPENSIFY_CARD.STATE.OPEN, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA, domainName: 'expensify-policy1.exfy'}),
            });
            await waitForBatchedUpdatesWithAct();

            // Then the Wallet re-renders without the add company cards row, because it now lists that card
            expect(hasAddCompanyCardsRow()).toBe(false);
        });
    });
});
