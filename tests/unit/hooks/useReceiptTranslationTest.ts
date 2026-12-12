import {renderHook} from '@testing-library/react-native';

import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';

import usePermissions from '@hooks/usePermissions';
import useReceiptTranslation from '@hooks/useReceiptTranslation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction, TranslatedReceiptRow} from '@src/types/onyx';

import type {ValueOf} from 'type-fest';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/usePermissions');

const CURRENT_USER_ACCOUNT_ID = 1;
const OTHER_APPROVER_ACCOUNT_ID = 2;
const EMPLOYEE_ACCOUNT_ID = 3;
const CURRENT_USER_EMAIL = 'approver@test.com';
const EMPLOYEE_EMAIL = 'employee@test.com';
const POLICY_ID = 'ABC123';
const REPORT_ID = '100';

const transaction = createMock<Transaction>({
    transactionID: '200',
    reportID: REPORT_ID,
    receipt: {source: 'https://www.expensify.com/receipts/w_123.jpg', receiptID: 300},
});

const cardTransaction = createMock<Transaction>({
    ...transaction,
    amount: -3340,
    currency: CONST.CURRENCY.USD,
    originalAmount: -500000,
    originalCurrency: 'JPY',
});

const translatedRows: TranslatedReceiptRow[] = [
    {type: CONST.RECEIPT.TRANSLATION_ROW_TYPE.ITEM, left: 'Ramen', right: '¥4,000'},
    {type: CONST.RECEIPT.TRANSLATION_ROW_TYPE.TOTAL, left: 'Subtotal', right: '¥4,546'},
    {type: CONST.RECEIPT.TRANSLATION_ROW_TYPE.TOTAL, left: 'Total', right: '¥5,000'},
    {type: CONST.RECEIPT.TRANSLATION_ROW_TYPE.TOTAL, left: 'Cash', right: '¥6,000'},
    {type: CONST.RECEIPT.TRANSLATION_ROW_TYPE.TOTAL, left: 'Change', right: '¥1,000'},
    {type: CONST.RECEIPT.TRANSLATION_ROW_TYPE.TEXT, text: 'Thank you'},
];

function wrapper({children}: {children: React.ReactNode}) {
    return React.createElement(LocaleContextProvider, null, React.createElement(CurrencyListContextProvider, null, children));
}

async function seedTranslation(currency: string, rows = translatedRows) {
    await Onyx.set(`${ONYXKEYS.COLLECTION.RECEIPT_TRANSLATIONS}${transaction.transactionID}`, {
        [CONST.LOCALES.EN]: {receiptID: 300, state: CONST.RECEIPT.TRANSLATION_STATE.TRANSLATED, rows, currency},
    });
    await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_RECEIPT_TRANSLATION_STATE}${transaction.transactionID}`, {isShowingTranslation: true});
}

async function seedWorkspace({policyType, role, managerID}: {policyType: ValueOf<typeof CONST.POLICY.TYPE>; role: ValueOf<typeof CONST.POLICY.ROLE>; managerID: number}) {
    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {id: POLICY_ID, type: policyType, role});
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, policyID: POLICY_ID, managerID, type: CONST.REPORT.TYPE.EXPENSE});
}

describe('useReceiptTranslation', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.mocked(usePermissions).mockReturnValue(createMock<ReturnType<typeof usePermissions>>({isBetaEnabled: (beta) => beta === CONST.BETAS.RECEIPT_TRANSLATION}));
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_EMAIL});
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('shows Translate to a workspace admin on a paid workspace', async () => {
        // Given a paid workspace where the current user is an admin but not the report's approver
        await seedWorkspace({policyType: CONST.POLICY.TYPE.CORPORATE, role: CONST.POLICY.ROLE.ADMIN, managerID: OTHER_APPROVER_ACCOUNT_ID});

        // When the hook reads the expense's receipt
        const {result} = renderHook(() => useReceiptTranslation(transaction));
        await waitForBatchedUpdatesWithAct();

        // Then admins can translate, because they review receipts on the workspace
        expect(result.current.canTranslate).toBe(true);
    });

    it.each([CONST.POLICY.ROLE.CARD_ADMIN, CONST.POLICY.ROLE.PAYMENTS_ADMIN, CONST.POLICY.ROLE.PEOPLE_ADMIN, CONST.POLICY.ROLE.AUDITOR])(
        'shows Translate to the %s role on a Control workspace',
        async (role) => {
            // Given a Control workspace where the current user has this role but doesn't approve the report
            await seedWorkspace({policyType: CONST.POLICY.TYPE.CORPORATE, role, managerID: OTHER_APPROVER_ACCOUNT_ID});

            // When the hook reads the expense's receipt
            const {result} = renderHook(() => useReceiptTranslation(transaction));
            await waitForBatchedUpdatesWithAct();

            // Then they can translate, because admin roles and auditors review receipts on the workspace
            expect(result.current.canTranslate).toBe(true);
        },
    );

    it.each([CONST.POLICY.ROLE.CARD_ADMIN, CONST.POLICY.ROLE.PEOPLE_ADMIN])('hides Translate from a %s role left over on a Collect workspace', async (role) => {
        // Given a Collect workspace that still has the current user in this role from before a downgrade from Control
        await seedWorkspace({policyType: CONST.POLICY.TYPE.TEAM, role, managerID: OTHER_APPROVER_ACCOUNT_ID});

        // When the hook reads the expense's receipt
        const {result} = renderHook(() => useReceiptTranslation(transaction));
        await waitForBatchedUpdatesWithAct();

        // Then they can't translate, because this role only exists on Control workspaces
        expect(result.current.canTranslate).toBe(false);
    });

    it('shows Translate to an approve-only member who approves the report', async () => {
        // Given a Control workspace where the current user is approve-only and approves this report
        await seedWorkspace({policyType: CONST.POLICY.TYPE.CORPORATE, role: CONST.POLICY.ROLE.APPROVE_ONLY, managerID: CURRENT_USER_ACCOUNT_ID});

        // When the hook reads the expense's receipt
        const {result} = renderHook(() => useReceiptTranslation(transaction));
        await waitForBatchedUpdatesWithAct();

        // Then they can translate as the report's approver
        expect(result.current.canTranslate).toBe(true);
    });

    it("shows Translate to the report's approver on a paid workspace", async () => {
        // Given a paid workspace where the current user is a plain member who approves this report
        await seedWorkspace({policyType: CONST.POLICY.TYPE.TEAM, role: CONST.POLICY.ROLE.USER, managerID: CURRENT_USER_ACCOUNT_ID});

        // When the hook reads the expense's receipt
        const {result} = renderHook(() => useReceiptTranslation(transaction));
        await waitForBatchedUpdatesWithAct();

        // Then the approver can translate, because they review this report's receipts
        expect(result.current.canTranslate).toBe(true);
    });

    it('shows Translate to the approver the workspace routes a draft report to', async () => {
        // Given a draft report that names someone else as approver, while the workspace routes it to the current user
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[EMPLOYEE_ACCOUNT_ID]: {accountID: EMPLOYEE_ACCOUNT_ID, login: EMPLOYEE_EMAIL}});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.USER,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            employeeList: {[EMPLOYEE_EMAIL]: {submitsTo: CURRENT_USER_EMAIL}},
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
            reportID: REPORT_ID,
            policyID: POLICY_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: OTHER_APPROVER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });

        // When the hook reads the expense's receipt
        const {result} = renderHook(() => useReceiptTranslation(transaction));
        await waitForBatchedUpdatesWithAct();

        // Then the current user can translate, because they approve the report once it's submitted
        expect(result.current.canTranslate).toBe(true);
    });

    it('hides Translate from an employee who only submits the report', async () => {
        // Given a paid workspace where the current user is a plain member and someone else approves the report
        await seedWorkspace({policyType: CONST.POLICY.TYPE.CORPORATE, role: CONST.POLICY.ROLE.USER, managerID: OTHER_APPROVER_ACCOUNT_ID});

        // When the hook reads the expense's receipt
        const {result} = renderHook(() => useReceiptTranslation(transaction));
        await waitForBatchedUpdatesWithAct();

        // Then the employee can't translate, since Translate is only for the people who review receipts
        expect(result.current.canTranslate).toBe(false);
    });

    it('hides Translate on a workspace that is not on a paid plan', async () => {
        // Given a workspace on the free Submit plan where the current user is the admin and the report's approver
        await seedWorkspace({policyType: CONST.POLICY.TYPE.SUBMIT, role: CONST.POLICY.ROLE.ADMIN, managerID: CURRENT_USER_ACCOUNT_ID});

        // When the hook reads the expense's receipt
        const {result} = renderHook(() => useReceiptTranslation(transaction));
        await waitForBatchedUpdatesWithAct();

        // Then nobody can translate, because Translate is a paid feature
        expect(result.current.canTranslate).toBe(false);
    });

    it('shows the amount the card was charged next to the grand total of a receipt in another currency', async () => {
        // Given a USD card expense whose receipt was translated from JPY
        await seedWorkspace({policyType: CONST.POLICY.TYPE.CORPORATE, role: CONST.POLICY.ROLE.ADMIN, managerID: CURRENT_USER_ACCOUNT_ID});
        await seedTranslation('JPY');

        // When the hook reads the translated receipt
        const {result} = renderHook(() => useReceiptTranslation(cardTransaction), {wrapper});
        await waitForBatchedUpdatesWithAct();

        // Then only the total row matching the original amount carries the charged amount, so Subtotal, Cash and Change stay as printed
        const rows = result.current.translatedReceiptRows;
        expect(rows?.at(1)?.right).toBe('¥4,546');
        expect(rows?.at(2)?.right).toBe('¥5,000 ($33.40)');
        expect(rows?.slice(3)).toEqual(translatedRows.slice(3));
    });

    it('reads a total printed with a decimal comma and dots between thousands', async () => {
        // Given a USD card expense for €1,234.50 whose receipt prints the total the European way
        await seedWorkspace({policyType: CONST.POLICY.TYPE.CORPORATE, role: CONST.POLICY.ROLE.ADMIN, managerID: CURRENT_USER_ACCOUNT_ID});
        const euroRows: TranslatedReceiptRow[] = [{type: CONST.RECEIPT.TRANSLATION_ROW_TYPE.TOTAL, left: 'Total', right: '€1.234,50'}];
        await seedTranslation('EUR', euroRows);
        const euroCardTransaction = {...cardTransaction, amount: -132900, originalAmount: -123450, originalCurrency: 'EUR'};

        // When the hook reads the translated receipt
        const {result} = renderHook(() => useReceiptTranslation(euroCardTransaction), {wrapper});
        await waitForBatchedUpdatesWithAct();

        // Then the printed total is matched to the original amount and shows the charged amount
        expect(result.current.translatedReceiptRows?.at(0)?.right).toBe('€1.234,50 ($1,329.00)');
    });

    it('shows the charged amount on the total row and not on a later payment row with the same amount', async () => {
        // Given a card receipt that repeats the total on the payment line after a divider, and a subtotal with the same amount
        await seedWorkspace({policyType: CONST.POLICY.TYPE.CORPORATE, role: CONST.POLICY.ROLE.ADMIN, managerID: CURRENT_USER_ACCOUNT_ID});
        const cardPaymentRows: TranslatedReceiptRow[] = [
            {type: CONST.RECEIPT.TRANSLATION_ROW_TYPE.TOTAL, left: 'Subtotal', right: '¥5,000'},
            {type: CONST.RECEIPT.TRANSLATION_ROW_TYPE.TOTAL, left: 'Total', right: '¥5,000'},
            {type: CONST.RECEIPT.TRANSLATION_ROW_TYPE.DIVIDER},
            {type: CONST.RECEIPT.TRANSLATION_ROW_TYPE.TOTAL, left: 'VISA', right: '¥5,000'},
        ];
        await seedTranslation('JPY', cardPaymentRows);

        // When the hook reads the translated receipt
        const {result} = renderHook(() => useReceiptTranslation(cardTransaction), {wrapper});
        await waitForBatchedUpdatesWithAct();

        // Then only Total carries the charged amount, because the payment line after the divider is not the receipt's grand total
        const rows = result.current.translatedReceiptRows;
        expect(rows?.at(0)?.right).toBe('¥5,000');
        expect(rows?.at(1)?.right).toBe('¥5,000 ($33.40)');
        expect(rows?.at(3)?.right).toBe('¥5,000');
    });

    it('shows the receipt total unchanged when no total row matches the original amount', async () => {
        // Given a card expense whose original amount differs from every total printed on the receipt
        await seedWorkspace({policyType: CONST.POLICY.TYPE.CORPORATE, role: CONST.POLICY.ROLE.ADMIN, managerID: CURRENT_USER_ACCOUNT_ID});
        await seedTranslation('JPY');

        // When the hook reads the translated receipt
        const {result} = renderHook(() => useReceiptTranslation({...cardTransaction, originalAmount: -490000}), {wrapper});
        await waitForBatchedUpdatesWithAct();

        // Then the rows match the receipt, because putting the charged amount next to the wrong row would mislead the approver
        expect(result.current.translatedReceiptRows).toEqual(translatedRows);
    });

    it('shows the receipt total unchanged when the receipt is in the expense currency', async () => {
        // Given a USD expense whose receipt is also in USD
        await seedWorkspace({policyType: CONST.POLICY.TYPE.CORPORATE, role: CONST.POLICY.ROLE.ADMIN, managerID: CURRENT_USER_ACCOUNT_ID});
        await seedTranslation(CONST.CURRENCY.USD);

        // When the hook reads the translated receipt
        const {result} = renderHook(() => useReceiptTranslation(cardTransaction), {wrapper});
        await waitForBatchedUpdatesWithAct();

        // Then the rows match the receipt, since the charged amount would repeat the printed total
        expect(result.current.translatedReceiptRows).toEqual(translatedRows);
    });

    it("shows the receipt total unchanged when the receipt's currency could not be confirmed", async () => {
        // Given a translated receipt whose currency the backend could not confirm
        await seedWorkspace({policyType: CONST.POLICY.TYPE.CORPORATE, role: CONST.POLICY.ROLE.ADMIN, managerID: CURRENT_USER_ACCOUNT_ID});
        await seedTranslation('');

        // When the hook reads the translated receipt
        const {result} = renderHook(() => useReceiptTranslation(cardTransaction), {wrapper});
        await waitForBatchedUpdatesWithAct();

        // Then the rows match the receipt, because we can't tell whether the currencies differ
        expect(result.current.translatedReceiptRows).toEqual(translatedRows);
    });
});
