import {renderHook, waitFor} from '@testing-library/react-native';

import useCardFeedsForActivePolicies from '@hooks/useCardFeedsForActivePolicies';
import useNavigateToAddPersonalCard from '@hooks/useNavigateToAddPersonalCard';
import useShouldSuppressPromotionalUI from '@hooks/useShouldSuppressPromotionalUI';

import Navigation from '@libs/Navigation/Navigation';

import {buildRecentlyAddedQueryJSON} from '@pages/home/RecentlyAddedSection/useRecentlyAddedData';
import {buildNonReimbursableCashQueryJSON} from '@pages/home/SuggestedSection/useHasManyNonReimbursableExpenses';
import useSuggestedItems from '@pages/home/SuggestedSection/useSuggestedItems';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {OnboardingPurpose, Policy, Transaction} from '@src/types/onyx';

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
    default: jest.fn(),
}));
jest.mock('@hooks/useCardFeedsForActivePolicies', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@hooks/useTabFocusedRefresh', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@libs/actions/Search');
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: jest.fn(() => ({accountID: ACCOUNT_ID, login: EMAIL})),
}));
jest.mock('@hooks/useShouldSuppressPromotionalUI', () => ({
    __esModule: true,
    default: jest.fn(() => false),
}));

const mockUseNavigateToAddPersonalCard = jest.mocked(useNavigateToAddPersonalCard);
const mockUseCardFeedsForActivePolicies = jest.mocked(useCardFeedsForActivePolicies);
const mockUseShouldSuppressPromotionalUI = jest.mocked(useShouldSuppressPromotionalUI);
const SNAPSHOT_KEY = `${ONYXKEYS.COLLECTION.SNAPSHOT}${buildRecentlyAddedQueryJSON(ACCOUNT_ID)?.hash}` as const;

type ExpenseOptions = {
    hasReceipt?: boolean;
    hasEReceipt?: boolean;
};

function buildExpense(index: number, {hasReceipt = false, hasEReceipt = false}: ExpenseOptions): Transaction {
    return {
        transactionID: String(index),
        reportID: '1',
        amount: 1000,
        currency: CONST.CURRENCY.USD,
        merchant: 'Merchant',
        created: '2026-12-01',
        comment: {},
        hasEReceipt,
        ...(hasReceipt ? {receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE, source: 'receipt.jpg'}} : {}),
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

/** Makes the user an admin of a paid default workspace, with cards loaded. */
async function setAdminWorkspace(overrides: Partial<Policy> = {}) {
    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy({role: CONST.POLICY.ROLE.ADMIN, areCompanyCardsEnabled: true, ...overrides}));
    await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, POLICY_ID);
    await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true});
    await Onyx.set(ONYXKEYS.IS_SEARCH_FILTERS_CARD_DATA_LOADED, true);
    await waitForBatchedUpdates();
}

/** Writes the search snapshot of the workspace's non-reimbursable cash expenses. */
async function setWorkspaceExpenses(count: number) {
    const data: Record<`${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}`, Transaction> = {};
    for (let index = 1; index <= count; index++) {
        data[`${ONYXKEYS.COLLECTION.TRANSACTION}${index}`] = buildExpense(index, {});
    }
    await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${buildNonReimbursableCashQueryJSON(POLICY_ID)?.hash}`, {data});
    await waitForBatchedUpdates();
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
        mockUseNavigateToAddPersonalCard.mockReturnValue({navigateToAddPersonalCard: mockNavigateToAddPersonalCard, isUpgradeRequired: false});
        mockUseCardFeedsForActivePolicies.mockReturnValue({cardFeedsByPolicy: {}});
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

    describe('add a card for Track users', () => {
        async function setTrackUser(choice: OnboardingPurpose) {
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {choice});
            await Onyx.set(ONYXKEYS.NVP_LAST_IPHONE_LOGIN, '2026-11-01 10:00:00');
            await waitForBatchedUpdates();
        }

        it('suggests adding a personal card after more than ten receipts', async () => {
            // Given a personal Track user with eleven receipts and no card
            await setTrackUser(CONST.ONBOARDING_CHOICES.TRACK_PERSONAL);
            await setSnapshotExpenses(11, {hasReceipt: true});
            const {result} = renderHook(() => useSuggestedItems());
            await waitFor(() => expect(getKeys(result.current)).toEqual(['addCard']));

            // When the user acts on the suggestion
            result.current.at(0)?.onPress();

            // Then it goes through the same checks as Wallet's Add personal card button
            expect(mockNavigateToAddPersonalCard).toHaveBeenCalledTimes(1);
        });

        it('opens Company cards for a business Track user', async () => {
            // Given a business Track user who is an admin of a paid workspace
            await setTrackUser(CONST.ONBOARDING_CHOICES.TRACK_BUSINESS);
            await setAdminWorkspace();
            await setSnapshotExpenses(11, {hasReceipt: true});
            const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
            const {result} = renderHook(() => useSuggestedItems());
            await waitFor(() => expect(getKeys(result.current)).toEqual(['addCard']));

            // When the user acts on the suggestion
            result.current.at(0)?.onPress();

            // Then the add cards flow of that workspace opens
            expect(navigateSpy).toHaveBeenCalledWith(`${ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(POLICY_ID)}/${DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARDS_ADD_NEW.path}`);
        });

        it.each([
            ['exactly ten receipts', CONST.ONBOARDING_CHOICES.TRACK_PERSONAL, 10],
            ['another onboarding intent', CONST.ONBOARDING_CHOICES.SUBMIT, 11],
            ['a business Track user without a paid workspace', CONST.ONBOARDING_CHOICES.TRACK_BUSINESS, 11],
        ])('does not suggest it for %s', async (_label, choice, receiptCount) => {
            // Given a user who misses one of the criteria
            await setTrackUser(choice);
            await setSnapshotExpenses(receiptCount, {hasReceipt: true});

            // When the suggestions are built
            const {result} = renderHook(() => useSuggestedItems());
            await waitForBatchedUpdates();

            // Then nothing is suggested
            expect(result.current).toEqual([]);
        });

        it('does not suggest it when adding a card needs an upgrade', async () => {
            // Given a Track user past the free card limit
            mockUseNavigateToAddPersonalCard.mockReturnValue({navigateToAddPersonalCard: mockNavigateToAddPersonalCard, isUpgradeRequired: true});
            await setTrackUser(CONST.ONBOARDING_CHOICES.TRACK_PERSONAL);
            await setSnapshotExpenses(11, {hasReceipt: true});

            // When the suggestions are built
            const {result} = renderHook(() => useSuggestedItems());
            await waitForBatchedUpdates();

            // Then nothing is suggested
            expect(result.current).toEqual([]);
        });

        it('does not suggest it when the user already has an active card', async () => {
            // Given a Track user with an open card
            await setTrackUser(CONST.ONBOARDING_CHOICES.TRACK_PERSONAL);
            await setSnapshotExpenses(11, {hasReceipt: true});
            await Onyx.set(ONYXKEYS.CARD_LIST, {[CARD_ID]: createRandomCard(CARD_ID, {bank: CONST.EXPENSIFY_CARD.BANK, state: CONST.EXPENSIFY_CARD.STATE.OPEN})});
            await waitForBatchedUpdates();

            // When the suggestions are built
            const {result} = renderHook(() => useSuggestedItems());
            await waitForBatchedUpdates();

            // Then nothing is suggested
            expect(result.current).toEqual([]);
        });
    });

    describe('add company cards for admins', () => {
        it('suggests it after members have more than ten non-reimbursable expenses', async () => {
            // Given an admin whose workspace has eleven matching expenses and no cards
            await setAdminWorkspace();
            await setWorkspaceExpenses(11);

            // When the suggestions are built
            const {result} = renderHook(() => useSuggestedItems());

            // Then company cards are suggested
            await waitFor(() => expect(getKeys(result.current)).toEqual(['addCompanyCards']));
        });

        it.each([
            ['exactly ten expenses', 10, {}],
            ['a member', 11, {role: CONST.POLICY.ROLE.USER}],
            ['a plan without company cards', 11, {type: CONST.POLICY.TYPE.SUBMIT}],
        ])('does not suggest it for %s', async (_label, expenseCount, policyOverrides) => {
            // Given a user who misses one of the criteria
            await setAdminWorkspace(policyOverrides);
            await setWorkspaceExpenses(expenseCount);

            // When the suggestions are built
            const {result} = renderHook(() => useSuggestedItems());
            await waitForBatchedUpdates();

            // Then nothing is suggested
            expect(result.current).toEqual([]);
        });

        it('does not suggest it when the workspace has an assigned company card', async () => {
            // Given a workspace whose company card feed has a card assigned
            mockUseCardFeedsForActivePolicies.mockReturnValue({cardFeedsByPolicy: {[POLICY_ID]: [{id: '123_vcf', feed: 'vcf', fundID: '123', name: 'Visa', country: ''}]}});
            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}123_vcf`, {[CARD_ID]: createRandomCard(CARD_ID)});
            await setAdminWorkspace();
            await setWorkspaceExpenses(11);

            // When the suggestions are built
            const {result} = renderHook(() => useSuggestedItems());
            await waitForBatchedUpdates();

            // Then nothing is suggested
            expect(result.current).toEqual([]);
        });

        it('waits until the cards load', async () => {
            // Given a qualifying admin whose cards have not loaded
            await setAdminWorkspace();
            await setWorkspaceExpenses(11);
            await Onyx.set(ONYXKEYS.IS_SEARCH_FILTERS_CARD_DATA_LOADED, false);
            await waitForBatchedUpdates();

            // When the suggestions are built
            const {result} = renderHook(() => useSuggestedItems());
            await waitForBatchedUpdates();

            // Then nothing flashes in before the assigned cards are known
            expect(result.current).toEqual([]);
        });

        it.each([
            ['the add cards flow', true, true, `${ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(POLICY_ID)}/${DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARDS_ADD_NEW.path}`],
            ['Company cards when the feature is off', false, true, ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(POLICY_ID)],
            ['Company cards when the account is not validated', true, false, ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(POLICY_ID)],
        ])('opens %s', async (_label, areCompanyCardsEnabled, isValidated, expectedRoute) => {
            // Given the company cards suggestion
            await setAdminWorkspace({areCompanyCardsEnabled});
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: isValidated});
            await setWorkspaceExpenses(11);
            const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
            const {result} = renderHook(() => useSuggestedItems());
            await waitFor(() => expect(result.current).toHaveLength(1));

            // When the admin acts on it
            result.current.at(0)?.onPress();

            // Then the expected page opens
            expect(navigateSpy).toHaveBeenCalledWith(expectedRoute);
        });
    });

    it('puts workspace suggestions first and profile ones last', async () => {
        // Given a user who qualifies for every web suggestion
        await setFirstName('');
        await setSnapshotExpenses(6, {hasReceipt: true});
        await setAdminWorkspace();
        await setWorkspaceExpenses(11);

        // When the suggestions are built
        const {result} = renderHook(() => useSuggestedItems());

        // Then they follow the agreed order
        await waitFor(() => expect(getKeys(result.current)).toEqual(['addCompanyCards', 'downloadApp', 'addDisplayName']));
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
