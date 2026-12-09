import {renderHook, waitFor} from '@testing-library/react-native';

import useShouldSuppressPromotionalUI from '@hooks/useShouldSuppressPromotionalUI';

import Navigation from '@libs/Navigation/Navigation';

import {buildRecentlyAddedQueryJSON} from '@pages/home/RecentlyAddedSection/useRecentlyAddedData';
import useSuggestedItems from '@pages/home/SuggestedSection/useSuggestedItems';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy, Transaction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createRandomCard from '../../../../utils/collections/card';
import createRandomPolicy from '../../../../utils/collections/policies';
import waitForBatchedUpdates from '../../../../utils/waitForBatchedUpdates';

const ACCOUNT_ID = 12345;
const EMAIL = 'member@test.com';
const POLICY_ID = 'ABC123';
const COWORKER_EMAIL = 'coworker@test.com';
const CARD_ID = 1;

jest.mock('@libs/getPlatform', () => ({
    __esModule: true,
    default: jest.fn(() => 'web'),
}));
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: jest.fn((key: string) => key),
    })),
);
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
const mockNavigateToAddPersonalCard = jest.fn();
jest.mock('@hooks/useNavigateToAddPersonalCard', () => ({
    __esModule: true,
    default: jest.fn(() => mockNavigateToAddPersonalCard),
}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: jest.fn(() => ({accountID: ACCOUNT_ID, login: EMAIL})),
}));
jest.mock('@hooks/useShouldSuppressPromotionalUI', () => ({
    __esModule: true,
    default: jest.fn(() => false),
}));

const mockUseShouldSuppressPromotionalUI = jest.mocked(useShouldSuppressPromotionalUI);
const SNAPSHOT_KEY = `${ONYXKEYS.COLLECTION.SNAPSHOT}${buildRecentlyAddedQueryJSON(ACCOUNT_ID)?.hash}` as const;

type ExpenseOptions = {
    hasReceipt?: boolean;
    hasEReceipt?: boolean;
    isReimbursable?: boolean;
    isCardExpense?: boolean;
};

function buildExpense(index: number, {hasReceipt = false, hasEReceipt = false, isReimbursable = true, isCardExpense = false}: ExpenseOptions): Transaction {
    return {
        transactionID: String(index),
        reportID: '1',
        amount: 1000,
        currency: CONST.CURRENCY.USD,
        merchant: 'Merchant',
        created: '2026-12-01',
        comment: {},
        reimbursable: isReimbursable,
        hasEReceipt,
        ...(hasReceipt ? {receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE, source: 'receipt.jpg'}} : {}),
        ...(isCardExpense ? {managedCard: true, cardName: 'Visa - 1234'} : {}),
    };
}

/** Writes the Recently added snapshot the suggestions count from. */
async function setSnapshotExpenses(count: number, options: ExpenseOptions) {
    const data: Record<`${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}`, Transaction> = {};
    for (let index = 1; index <= count; index++) {
        data[`${ONYXKEYS.COLLECTION.TRANSACTION}${index}`] = buildExpense(index, options);
    }
    await Onyx.merge(SNAPSHOT_KEY, {data});
    await waitForBatchedUpdates();
}

async function setFirstName(firstName: string) {
    await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ACCOUNT_ID]: {accountID: ACCOUNT_ID, login: EMAIL, firstName}});
    await waitForBatchedUpdates();
}

function buildPolicy(overrides: Partial<Policy> = {}): Policy {
    return {
        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM, 'Workspace'),
        id: POLICY_ID,
        role: CONST.POLICY.ROLE.USER,
        ownerAccountID: ACCOUNT_ID + 1,
        approver: undefined,
        employeeList: {},
        pendingAction: undefined,
        ...overrides,
    };
}

function getKeys(items: ReturnType<typeof useSuggestedItems>) {
    return items.map((item) => item.key);
}

describe('useSuggestedItems', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockUseShouldSuppressPromotionalUI.mockReturnValue(false);
        mockNavigateToAddPersonalCard.mockClear();
        await Onyx.clear();
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID, email: EMAIL});
        await setFirstName('Ada');
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    describe('display name', () => {
        it('suggests adding a display name when the user has no first name', async () => {
            // Given a user without a first name
            await setFirstName('');

            // When the suggestions are built
            const {result} = renderHook(() => useSuggestedItems());

            // Then the display name suggestion shows
            await waitFor(() => expect(getKeys(result.current)).toEqual(['addDisplayName']));
        });

        it('does not suggest it once the user has a first name', async () => {
            // Given a user with a first name
            // When the suggestions are built
            const {result} = renderHook(() => useSuggestedItems());
            await waitForBatchedUpdates();

            // Then nothing is suggested
            expect(result.current).toEqual([]);
        });

        it('does not suggest it while personal details are still loading', async () => {
            // Given personal details that have not loaded
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, null);
            await waitForBatchedUpdates();

            // When the suggestions are built
            const {result} = renderHook(() => useSuggestedItems());
            await waitForBatchedUpdates();

            // Then nothing flashes in before the name is known
            expect(result.current).toEqual([]);
        });

        it('opens the display name page', async () => {
            // Given the display name suggestion
            await setFirstName('');
            const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
            const {result} = renderHook(() => useSuggestedItems());
            await waitFor(() => expect(result.current).toHaveLength(1));

            // When the user acts on it
            result.current.at(0)?.onPress();

            // Then the display name page opens
            expect(navigateSpy).toHaveBeenCalledWith(ROUTES.SETTINGS_DISPLAY_NAME);
        });
    });

    describe('download the app', () => {
        it('suggests the app after more than five receipts when the user has never signed in to it', async () => {
            // Given six receipts and no mobile app sign-in
            await setSnapshotExpenses(6, {hasReceipt: true});

            // When the suggestions are built
            const {result} = renderHook(() => useSuggestedItems());

            // Then the app suggestion shows with the member copy
            await waitFor(() => expect(getKeys(result.current)).toEqual(['downloadApp']));
            expect(result.current.at(0)?.subtitle).toBe('homePage.suggestedSection.downloadApp.memberSubtitle');
        });

        it('does not suggest it at exactly five receipts', async () => {
            // Given five receipts
            await setSnapshotExpenses(5, {hasReceipt: true});

            // When the suggestions are built
            const {result} = renderHook(() => useSuggestedItems());
            await waitForBatchedUpdates();

            // Then nothing is suggested
            expect(result.current).toEqual([]);
        });

        it('does not count eReceipts the card feed created', async () => {
            // Given six expenses whose only receipts are eReceipts
            await setSnapshotExpenses(6, {hasEReceipt: true});

            // When the suggestions are built
            const {result} = renderHook(() => useSuggestedItems());
            await waitForBatchedUpdates();

            // Then nothing is suggested, because the user added none of them
            expect(result.current).toEqual([]);
        });

        it('does not suggest it once the user has signed in to the mobile app', async () => {
            // Given six receipts and a past iPhone sign-in
            await setSnapshotExpenses(6, {hasReceipt: true});
            await Onyx.set(ONYXKEYS.NVP_LAST_IPHONE_LOGIN, '2026-11-01 10:00:00');
            await waitForBatchedUpdates();

            // When the suggestions are built
            const {result} = renderHook(() => useSuggestedItems());
            await waitForBatchedUpdates();

            // Then nothing is suggested
            expect(result.current).toEqual([]);
        });

        it('mentions approving reports for a workspace admin', async () => {
            // Given an admin with six receipts
            await setSnapshotExpenses(6, {hasReceipt: true});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy({role: CONST.POLICY.ROLE.ADMIN}));
            await waitForBatchedUpdates();

            // When the suggestions are built
            const {result} = renderHook(() => useSuggestedItems());

            // Then the copy covers approving reports too
            await waitFor(() => expect(result.current.at(0)?.subtitle).toBe('homePage.suggestedSection.downloadApp.subtitle'));
        });

        it.each([CONST.POLICY.ROLE.EDITOR, CONST.POLICY.ROLE.CARD_ADMIN, CONST.POLICY.ROLE.APPROVE_ONLY])('mentions approving reports for the %s role', async (role) => {
            // Given a user with a workspace role other than member
            await setSnapshotExpenses(6, {hasReceipt: true});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy({role}));
            await waitForBatchedUpdates();

            // When the suggestions are built
            const {result} = renderHook(() => useSuggestedItems());

            // Then the copy covers approving reports too
            await waitFor(() => expect(result.current.at(0)?.subtitle).toBe('homePage.suggestedSection.downloadApp.subtitle'));
        });

        it('mentions approving reports for an approver without an admin role', async () => {
            // Given a member whom a coworker submits to
            await setSnapshotExpenses(6, {hasReceipt: true});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy({employeeList: {[COWORKER_EMAIL]: {email: COWORKER_EMAIL, submitsTo: EMAIL}}}));
            await waitForBatchedUpdates();

            // When the suggestions are built
            const {result} = renderHook(() => useSuggestedItems());

            // Then the copy covers approving reports too
            await waitFor(() => expect(result.current.at(0)?.subtitle).toBe('homePage.suggestedSection.downloadApp.subtitle'));
        });
    });

    describe('connect a card', () => {
        it('suggests connecting a card after more than five non-reimbursable cash expenses', async () => {
            // Given six non-reimbursable cash expenses and no card
            await setSnapshotExpenses(6, {isReimbursable: false});

            // When the suggestions are built
            const {result} = renderHook(() => useSuggestedItems());

            // Then the card suggestion shows
            await waitFor(() => expect(getKeys(result.current)).toEqual(['connectCard']));
        });

        it('does not suggest it at exactly five non-reimbursable cash expenses', async () => {
            // Given five non-reimbursable cash expenses and no card
            await setSnapshotExpenses(5, {isReimbursable: false});

            // When the suggestions are built
            const {result} = renderHook(() => useSuggestedItems());
            await waitForBatchedUpdates();

            // Then nothing is suggested, because the copy says "over 5"
            expect(result.current).toEqual([]);
        });

        it('does not suggest it at exactly five non-reimbursable cash expenses', async () => {
            // Given five non-reimbursable cash expenses and no card
            await setSnapshotExpenses(5, {isReimbursable: false});

            // When the suggestions are built
            const {result} = renderHook(() => useSuggestedItems());
            await waitForBatchedUpdates();

            // Then nothing is suggested, because the copy says "over 5"
            expect(result.current).toEqual([]);
        });

        it('does not count card expenses or reimbursable ones', async () => {
            // Given six non-reimbursable card expenses
            await setSnapshotExpenses(6, {isReimbursable: false, isCardExpense: true});

            // When the suggestions are built
            const {result} = renderHook(() => useSuggestedItems());
            await waitForBatchedUpdates();

            // Then nothing is suggested
            expect(result.current).toEqual([]);
        });

        it('does not suggest it when the user already has an active card', async () => {
            // Given six matching expenses and an open assigned card
            await setSnapshotExpenses(6, {isReimbursable: false});
            await Onyx.set(ONYXKEYS.CARD_LIST, {[CARD_ID]: createRandomCard(CARD_ID, {bank: CONST.EXPENSIFY_CARD.BANK, state: CONST.EXPENSIFY_CARD.STATE.OPEN})});
            await waitForBatchedUpdates();

            // When the suggestions are built
            const {result} = renderHook(() => useSuggestedItems());
            await waitForBatchedUpdates();

            // Then nothing is suggested
            expect(result.current).toEqual([]);
        });

        it.each([
            ['the cash placeholder', {...createRandomCard(CARD_ID, {state: CONST.EXPENSIFY_CARD.STATE.OPEN, domainName: 'company.com'}), cardName: CONST.COMPANY_CARDS.CARD_NAME.CASH}],
            [
                'an expired Expensify Card',
                (() => {
                    const card = createRandomCard(CARD_ID, {bank: CONST.EXPENSIFY_CARD.BANK, state: CONST.EXPENSIFY_CARD.STATE.OPEN});
                    return {...card, nameValuePairs: {...card.nameValuePairs, validThru: '2020-01-01 00:00:00'}};
                })(),
            ],
        ])('still suggests it when the only card is %s', async (_label, card) => {
            // Given six matching expenses and a card Wallet doesn't list
            await setSnapshotExpenses(6, {isReimbursable: false});
            await Onyx.set(ONYXKEYS.CARD_LIST, {[CARD_ID]: card});
            await waitForBatchedUpdates();

            // When the suggestions are built
            const {result} = renderHook(() => useSuggestedItems());

            // Then the card suggestion shows
            await waitFor(() => expect(getKeys(result.current)).toEqual(['connectCard']));
        });

        it('starts adding a personal card the way Wallet does for a user who is not a workspace admin', async () => {
            // Given the card suggestion for a member
            await setSnapshotExpenses(6, {isReimbursable: false});
            const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
            const {result} = renderHook(() => useSuggestedItems());
            await waitFor(() => expect(result.current).toHaveLength(1));

            // When the user acts on it
            result.current.at(0)?.onPress();

            // Then it goes through the same checks as Wallet's Add personal card button
            expect(mockNavigateToAddPersonalCard).toHaveBeenCalledTimes(1);
            expect(navigateSpy).not.toHaveBeenCalled();
        });

        it.each([true, false])('opens Company cards of the default workspace for its admin when company cards enabled is %s', async (areCompanyCardsEnabled) => {
            // Given the card suggestion for an admin of a default workspace, whose Company cards page turns the feature on when it's off
            await setSnapshotExpenses(6, {isReimbursable: false});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy({role: CONST.POLICY.ROLE.ADMIN, areCompanyCardsEnabled}));
            await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, POLICY_ID);
            await waitForBatchedUpdates();
            const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
            const {result} = renderHook(() => useSuggestedItems());
            await waitFor(() => expect(result.current).toHaveLength(1));

            // When the user acts on it
            result.current.at(0)?.onPress();

            // Then the workspace's Company cards page opens
            expect(navigateSpy).toHaveBeenCalledWith(ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(POLICY_ID));
        });
    });

    it('orders the suggestions as the issue lists them', async () => {
        // Given a user who qualifies for every web suggestion
        await setFirstName('');
        await setSnapshotExpenses(6, {hasReceipt: true, isReimbursable: false});

        // When the suggestions are built
        const {result} = renderHook(() => useSuggestedItems());

        // Then they follow the agreed order
        await waitFor(() => expect(getKeys(result.current)).toEqual(['downloadApp', 'addDisplayName', 'connectCard']));
    });

    it('shows nothing in a support or copilot session', async () => {
        // Given a session acting for someone else
        mockUseShouldSuppressPromotionalUI.mockReturnValue(true);
        await setFirstName('');

        // When the suggestions are built
        const {result} = renderHook(() => useSuggestedItems());
        await waitForBatchedUpdates();

        // Then nothing is suggested
        expect(result.current).toEqual([]);
    });

    it('does not suggest Apple Wallet outside the iOS app', async () => {
        // Given an open Expensify Card on web
        await Onyx.set(ONYXKEYS.CARD_LIST, {[CARD_ID]: createRandomCard(CARD_ID, {bank: CONST.EXPENSIFY_CARD.BANK, state: CONST.EXPENSIFY_CARD.STATE.OPEN})});
        await waitForBatchedUpdates();

        // When the suggestions are built
        const {result} = renderHook(() => useSuggestedItems());
        await waitForBatchedUpdates();

        // Then there is no wallet suggestion
        expect(getKeys(result.current)).not.toContain('addToWallet');
    });
});
