import {act, render} from '@testing-library/react-native';

import {ModalActions} from '@components/Modal/Global/ModalContext';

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
import type {AccountData, BankAccountList, Card, LastPaymentMethod, PolicyMemberBankAccounts} from '@src/types/onyx';
import type {SavedCSVColumnLayoutData} from '@src/types/onyx/SavedCSVColumnLayout';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@components/Header/composed/HeaderCentralPane', () => jest.fn(() => null));
jest.mock('@components/KYCWall', () => jest.fn(() => null));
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
        it('sends the stored saved column layout to the card delete after the confirmation', async () => {
            // Given a CSV imported card with a stored saved column layout
            await Onyx.set(ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST, {[CARD_ID]: SAVED_COLUMN_LAYOUT});

            // When the user picks "delete" in the card menu and confirms
            await deleteImportedCardAfterConfirming();

            // Then the stored layout still reaches the delete, so a failed delete can put the layout back
            expect(deletePersonalCard).toHaveBeenCalledWith(expect.objectContaining({cardID: CARD_ID, savedColumnLayout: SAVED_COLUMN_LAYOUT}));
        });
    });
});
