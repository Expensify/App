import {act, cleanup, render} from '@testing-library/react-native';

import SearchMoneyRequestReportEmptyState from '@components/MoneyRequestReportView/SearchMoneyRequestReportEmptyState';

import Navigation from '@libs/Navigation/Navigation';

import {startDistanceRequest, startMoneyRequest} from '@userActions/IOU/MoneyRequest';
import type * as MoneyRequestActions from '@userActions/IOU/MoneyRequest';
import {openUnreportedExpense} from '@userActions/Report';
import type * as ReportActions from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy, Report, Transaction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import {createRandomReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const SESSION_ACCOUNT_ID = 7;
const OTHER_OWNER_ACCOUNT_ID = 9;
const POLICY_ID = 'A1';
const REPORT_ID = '101';
const DRAFT_TRANSACTION_ID = '55';

const report: Report = {...createRandomReport(1), reportID: REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE};
const draftTransaction: Transaction = {...createRandomTransaction(2), transactionID: DRAFT_TRANSACTION_ID, amount: 100, currency: CONST.CURRENCY.USD};

type CapturedDropdownOption = {value: string; shouldPassMenuHidden?: boolean; onSelected?: (menuHidden?: Promise<void>) => void | Promise<void>};

let mockCapturedDropdownOptions: CapturedDropdownOption[] = [];

jest.mock('@components/ButtonWithDropdownMenu', () => ({
    __esModule: true,
    default: (props: {options: CapturedDropdownOption[]}) => {
        mockCapturedDropdownOptions = props.options;
        return null;
    },
}));

jest.mock('@libs/ReportUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/ReportUtils'),
    canAddTransaction: () => true,
}));

jest.mock('@userActions/IOU/MoneyRequest', () => ({
    ...jest.requireActual<typeof MoneyRequestActions>('@userActions/IOU/MoneyRequest'),
    startMoneyRequest: jest.fn(),
    startDistanceRequest: jest.fn(),
}));

jest.mock('@userActions/Report', () => ({
    ...jest.requireActual<typeof ReportActions>('@userActions/Report'),
    openUnreportedExpense: jest.fn(),
}));

jest.mock('@hooks/useBlockDistanceRequest', () => () => () => false);
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));

function renderEmptyState(ownerAccountID: number = SESSION_ACCOUNT_ID) {
    const policy: Policy = {...createRandomPolicy(1), id: POLICY_ID, ownerAccountID};
    return render(
        <SearchMoneyRequestReportEmptyState
            report={report}
            policy={policy}
        />,
    );
}

async function selectAddExpenseOption(value: string) {
    const option = mockCapturedDropdownOptions.find((dropdownOption) => dropdownOption.value === value);
    expect(option).toBeDefined();
    await act(async () => {
        await option?.onSelected?.();
    });
}

describe('SearchMoneyRequestReportEmptyState', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        mockCapturedDropdownOptions = [];
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.SESSION, {accountID: SESSION_ACCOUNT_ID});
        jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
    });

    afterEach(async () => {
        cleanup();
        jest.restoreAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it('starts a new expense with the stored draft IDs when Create expense is picked', async () => {
        // Given a draft expense left over from an earlier flow
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${DRAFT_TRANSACTION_ID}`, draftTransaction);
        renderEmptyState();
        await waitForBatchedUpdatesWithAct();

        // When Create expense is picked from the add expense menu
        await selectAddExpenseOption(CONST.REPORT.ADD_EXPENSE_OPTIONS.CREATE_NEW_EXPENSE);

        // Then the stored draft ID still reaches the new expense flow, so the leftover draft is cleared
        expect(startMoneyRequest).toHaveBeenCalledWith(CONST.IOU.TYPE.SUBMIT, REPORT_ID, [DRAFT_TRANSACTION_ID]);
    });

    it.each([
        {optionName: 'Create expense', value: CONST.REPORT.ADD_EXPENSE_OPTIONS.CREATE_NEW_EXPENSE, action: startMoneyRequest},
        {optionName: 'Track distance', value: CONST.REPORT.ADD_EXPENSE_OPTIONS.TRACK_DISTANCE_EXPENSE, action: startDistanceRequest},
        {optionName: 'Add existing expense', value: CONST.REPORT.ADD_EXPENSE_OPTIONS.ADD_EXISTING_EXPENSE, action: openUnreportedExpense},
    ])('waits for the add expense menu to finish closing before $optionName opens its flow', async ({value, action}) => {
        // Given the add expense menu is still closing, so its menuHidden promise has not resolved yet
        let resolveMenuHidden: () => void = () => {};
        const menuHidden = new Promise<void>((resolve) => {
            resolveMenuHidden = resolve;
        });
        renderEmptyState();
        await waitForBatchedUpdatesWithAct();
        const option = mockCapturedDropdownOptions.find((dropdownOption) => dropdownOption.value === value);
        expect(option).toBeDefined();

        // When the option is picked, and the menu runs it at the press with its hide promise
        expect(option?.shouldPassMenuHidden).toBe(true);
        let selection: Promise<void> | void;
        await act(async () => {
            selection = option?.onSelected?.(menuHidden);
            await waitForBatchedUpdatesWithAct();
        });

        // Then its flow doesn't open yet, because opening a page during the close animation is what menuHidden guards against
        expect(action).not.toHaveBeenCalled();

        // When the menu finishes closing
        await act(async () => {
            resolveMenuHidden();
            await selection;
            await waitForBatchedUpdatesWithAct();
        });

        // Then the flow opens
        expect(action).toHaveBeenCalledTimes(1);
    });

    it('starts a distance expense with the stored draft IDs and last distance type when Track distance is picked', async () => {
        // Given a leftover draft expense and a stored last distance expense type
        await Onyx.multiSet({
            [`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${DRAFT_TRANSACTION_ID}` as const]: draftTransaction,
            [ONYXKEYS.NVP_LAST_DISTANCE_EXPENSE_TYPE]: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
        });
        renderEmptyState();
        await waitForBatchedUpdatesWithAct();

        // When Track distance is picked from the add expense menu
        await selectAddExpenseOption(CONST.REPORT.ADD_EXPENSE_OPTIONS.TRACK_DISTANCE_EXPENSE);

        // Then the stored draft ID and the stored distance type still reach the distance flow
        expect(startDistanceRequest).toHaveBeenCalledWith(CONST.IOU.TYPE.SUBMIT, REPORT_ID, [DRAFT_TRANSACTION_ID], CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL);
    });

    it('sends a workspace owner who owes past the grace period to the restricted action page when Add existing expense is picked', async () => {
        // Given the signed-in user owns the workspace and owes an amount past the grace period
        await Onyx.multiSet({
            [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 500,
            [ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: 1,
        });
        renderEmptyState(SESSION_ACCOUNT_ID);
        await waitForBatchedUpdatesWithAct();

        // When Add existing expense is picked from the add expense menu
        await selectAddExpenseOption(CONST.REPORT.ADD_EXPENSE_OPTIONS.ADD_EXISTING_EXPENSE);

        // Then the stored session account still decides that the user is the owner, so the restricted action page opens instead of the unreported expenses
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(POLICY_ID));
        expect(openUnreportedExpense).not.toHaveBeenCalled();
    });

    it('sends a member of a workspace whose owner is past the grace period to the restricted action page when Create expense is picked', async () => {
        // Given the workspace is owned by someone else whose billing grace period already ended
        await Onyx.set(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}${OTHER_OWNER_ACCOUNT_ID}`, {value: 1});
        renderEmptyState(OTHER_OWNER_ACCOUNT_ID);
        await waitForBatchedUpdatesWithAct();

        // When Create expense is picked from the add expense menu
        await selectAddExpenseOption(CONST.REPORT.ADD_EXPENSE_OPTIONS.CREATE_NEW_EXPENSE);

        // Then the stored grace period of the owner still restricts the member, so the restricted action page opens instead of a new expense
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(POLICY_ID));
        expect(startMoneyRequest).not.toHaveBeenCalled();
    });
});
