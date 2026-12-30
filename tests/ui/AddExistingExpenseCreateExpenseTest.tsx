import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import Navigation from '@libs/Navigation/Navigation';
import type {AddExistingExpensesParamList} from '@libs/Navigation/types';

import type {PlatformStackScreenProps} from '@navigation/PlatformStackNavigation/types';

import AddExistingExpense from '@pages/AddExistingExpense';

import {startMoneyRequest} from '@userActions/IOU/MoneyRequest';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {Policy, Report, Session, Transaction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

type AddExistingExpenseProps = PlatformStackScreenProps<AddExistingExpensesParamList, typeof SCREENS.ADD_EXISTING_EXPENSES_ROOT>;

// Mocked so the request's optimistic loading flag never reaches Onyx and the empty state stays visible.
jest.mock('@libs/actions/UnreportedExpenses', () => ({
    fetchUnreportedExpenses: jest.fn(),
}));
jest.mock('@userActions/IOU/MoneyRequest', () => ({
    startMoneyRequest: jest.fn(),
}));
jest.mock('@libs/interceptAnonymousUser', () => jest.fn((callback: () => void) => callback()));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn()}));
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);

const ACCOUNT_ID = 12345;
const EMAIL = 'test@example.com';
const OWNER_ACCOUNT_ID = 67890;
const POLICY_ID = 'policy-1';
const REPORT_ID = 'report-1';
const BACK_TO_REPORT = 'back-to-report-1';
const SESSION: Session = {accountID: ACCOUNT_ID, email: EMAIL, authToken: 'token'};
const DRAFT_ID = 'draft-1';
const OTHER_DRAFT_ID = 'draft-2';
const PAST_GRACE_PERIOD_END = 1700000000;
const AMOUNT_OWED = 1500;

const props = createMock<AddExistingExpenseProps>({route: {params: {reportID: REPORT_ID, backToReport: BACK_TO_REPORT}}});

function renderPage() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
            <AddExistingExpense {...props} />
        </ComposeProviders>,
    );
}

async function seedReport(ownerAccountID: number) {
    await Onyx.multiSet({
        [ONYXKEYS.SESSION]: SESSION,
        [ONYXKEYS.IS_LOADING_UNREPORTED_TRANSACTIONS]: false,
        [`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}` as const]: createMock<Policy>({id: POLICY_ID, type: CONST.POLICY.TYPE.TEAM, ownerAccountID}),
        [`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}` as const]: createMock<Report>({reportID: REPORT_ID, policyID: POLICY_ID, type: CONST.REPORT.TYPE.EXPENSE}),
    });
}

/** Presses the button the empty state shows when the user has no expense to add to the report. */
async function pressEmptyStateCreateExpense() {
    renderPage();
    await waitForBatchedUpdatesWithAct();
    fireEvent.press(await screen.findByText('Create expense'));
    await waitForBatchedUpdatesWithAct();
}

describe('AddExistingExpense empty state Create expense', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
        jest.clearAllMocks();
    });

    it('starts a submit expense on the report with the stored drafts and session', async () => {
        // Given a report in a workspace without billing restrictions, a signed-in session and draft expenses left from an earlier flow
        await act(async () => {
            await seedReport(ACCOUNT_ID);
            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${DRAFT_ID}` as const]: createMock<Transaction>({transactionID: DRAFT_ID}),
                [`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${OTHER_DRAFT_ID}` as const]: createMock<Transaction>({transactionID: OTHER_DRAFT_ID}),
            });
        });
        await waitForBatchedUpdatesWithAct();

        // When the user has no expense to add and creates a new one from the empty state
        await pressEmptyStateCreateExpense();

        // Then the stored session still reaches interceptAnonymousUser, so only anonymous users are asked to sign in
        expect(interceptAnonymousUser).toHaveBeenCalledWith(expect.any(Function), SESSION);
        // And the stored draft IDs still reach startMoneyRequest, so the new flow clears the stale drafts
        expect(startMoneyRequest).toHaveBeenCalledWith(CONST.IOU.TYPE.SUBMIT, REPORT_ID, [DRAFT_ID, OTHER_DRAFT_ID], undefined, false, BACK_TO_REPORT);
    });

    it.each([
        {
            name: 'the current user owns the workspace and owes an amount past the grace period',
            ownerAccountID: ACCOUNT_ID,
            seedBilling: () =>
                Onyx.multiSet({
                    [ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: PAST_GRACE_PERIOD_END,
                    [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: AMOUNT_OWED,
                }),
        },
        {
            name: 'the workspace owner is past their billing grace period',
            ownerAccountID: OWNER_ACCOUNT_ID,
            seedBilling: () => Onyx.set(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}${OWNER_ACCOUNT_ID}`, {value: PAST_GRACE_PERIOD_END}),
        },
    ])('opens the restricted action page instead of starting an expense when $name', async ({ownerAccountID, seedBilling}) => {
        // Given a report in a workspace whose billing blocks billable actions
        await act(async () => {
            await seedReport(ownerAccountID);
            await seedBilling();
        });
        await waitForBatchedUpdatesWithAct();

        // When the user tries to create an expense from the empty state
        await pressEmptyStateCreateExpense();

        // Then the stored billing state still reaches the restriction check, so the user is sent to the restricted action page
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(POLICY_ID));
        // And no expense is started in a workspace that cannot take billable actions
        expect(startMoneyRequest).not.toHaveBeenCalled();
    });
});
