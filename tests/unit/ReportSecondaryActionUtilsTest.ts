import type * as PolicyUtils from '@libs/PolicyUtils';
import {
    getReportAccountingExportActions,
    getSecondaryReportActions,
    getSecondaryTransactionThreadActions,
    isChangeWorkspaceAction,
    isMergeActionForSelectedTransactions,
    isSplitAction,
} from '@libs/ReportSecondaryActionUtils';

import CONST from '@src/CONST';
import {getValidConnectedIntegration, isPolicyAdmin, isPreferredExporter} from '@src/libs/PolicyUtils';
import * as ReportActionsUtils from '@src/libs/ReportActionsUtils';
import * as ReportTransactions from '@src/libs/ReportTransactions';
import * as ReportUtils from '@src/libs/ReportUtils';
import * as TransactionUtils from '@src/libs/TransactionUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import type {BankAccountList, Policy, Report, ReportAction, ReportNameValuePairs, Rule, Transaction, TransactionViolation} from '@src/types/onyx';
import type {Connections} from '@src/types/onyx/Policy';

import type {OnyxCollection} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import Onyx from 'react-native-onyx';

import {actionR14932, originalMessageR14932} from '../../__mocks__/reportData/actions';
import {chatReportR14932 as chatReport} from '../../__mocks__/reportData/reports';
import createRandomPolicy from '../utils/collections/policies';
import {createExpenseReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const EMPLOYEE_ACCOUNT_ID = 1;
const EMPLOYEE_EMAIL = 'employee@mail.com';
const MANAGER_ACCOUNT_ID = 2;
const MANAGER_EMAIL = 'manager@mail.com';
const APPROVER_ACCOUNT_ID = 3;
const APPROVER_EMAIL = 'approver@mail.com';
const ADMIN_ACCOUNT_ID = 4;
const ADMIN_EMAIL = 'admin@mail.com';

// For the P2P wallet "send money" cases below, the sender is the payer (managerID) and the receiver is the owner.
const SENDER_ACCOUNT_ID = EMPLOYEE_ACCOUNT_ID;
const SENDER_EMAIL = EMPLOYEE_EMAIL;
const RECEIVER_ACCOUNT_ID = MANAGER_ACCOUNT_ID;
const RECEIVER_EMAIL = MANAGER_EMAIL;

const SESSION = {
    email: EMPLOYEE_EMAIL,
    accountID: EMPLOYEE_ACCOUNT_ID,
};

const PERSONAL_DETAILS = {
    accountID: EMPLOYEE_ACCOUNT_ID,
    login: EMPLOYEE_EMAIL,
};

const REPORT_ID = '1';
const POLICY_ID = 'POLICY_ID';
const OLD_POLICY_ID = 'OLD_POLICY_ID';
const ORIGINAL_TRANSACTION_ID = 'ORIGINAL_TRANSACTION_ID';
const SPLIT_TRANSACTION_ID = 'SPLIT_TRANSACTION_ID';
type QBOConfig = Connections[typeof CONST.POLICY.CONNECTIONS.NAME.QBO]['config'];

const createQBOConfig = (autoSyncEnabled: boolean, exporter = EMPLOYEE_EMAIL): QBOConfig => ({
    realmId: 'realm-id',
    companyName: 'QBO Company',
    autoSync: {
        jobID: '',
        enabled: autoSyncEnabled,
    },
    syncPeople: false,
    syncItems: false,
    markChecksToBePrinted: false,
    reimbursableExpensesExportDestination: CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL,
    nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD,
    nonReimbursableBillDefaultVendor: '',
    autoCreateVendor: false,
    hasChosenAutoSyncOption: true,
    syncClasses: CONST.INTEGRATION_ENTITY_MAP_TYPES.DEFAULT,
    syncCustomers: CONST.INTEGRATION_ENTITY_MAP_TYPES.DEFAULT,
    syncLocations: CONST.INTEGRATION_ENTITY_MAP_TYPES.DEFAULT,
    lastConfigurationTime: 0,
    syncTax: false,
    enableNewCategories: false,
    exportDate: CONST.QUICKBOOKS_EXPORT_DATE.REPORT_EXPORTED,
    export: {
        exporter,
    },
    credentials: {
        companyID: 'company-id',
        companyName: 'QBO Company',
        scope: '',
    },
});

const createQBOConnections = (autoSyncEnabled: boolean, exporter = EMPLOYEE_EMAIL) => ({
    [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
        config: createQBOConfig(autoSyncEnabled, exporter),
    },
});

const createQBOPolicy = (role: Policy['role'], autoSyncEnabled: boolean, exporter = EMPLOYEE_EMAIL): Policy => ({
    id: POLICY_ID,
    name: 'QBO Policy',
    role,
    type: CONST.POLICY.TYPE.TEAM,
    owner: ADMIN_EMAIL,
    outputCurrency: CONST.CURRENCY.USD,
    connections: createQBOConnections(autoSyncEnabled, exporter),
});

jest.mock('@libs/PolicyUtils', () => ({
    ...jest.requireActual<typeof PolicyUtils>('@libs/PolicyUtils'),
    // This factory runs while PolicyUtils is still loading inside an import cycle, so the barrel's `export *` helpers
    // aren't on it yet. Spread them from their own modules, which load fully.
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils/policyType'),
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils/permissions'),
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils/workflows'),
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils/approvals'),
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils/payments'),
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils/members'),
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils/expensifyTeam'),
    isPreferredExporter: jest.fn().mockReturnValue(true),
    hasAccountingConnections: jest.fn().mockReturnValue(true),
    isPolicyAdmin: jest.fn().mockReturnValue(true),
    isPolicyApprover: (...args: Parameters<typeof PolicyUtils.isPolicyApprover>) => jest.requireActual<typeof PolicyUtils>('@libs/PolicyUtils').isPolicyApprover(...args),
    isPolicyAuditor: (...args: Parameters<typeof PolicyUtils.isPolicyAuditor>) => jest.requireActual<typeof PolicyUtils>('@libs/PolicyUtils').isPolicyAuditor(...args),
    getValidConnectedIntegration: jest.fn().mockReturnValue('netsuite'),
    isPaidGroupPolicy: jest.fn().mockReturnValue(true),
    // Answer from the policy type so tests can opt out with a personal policy, even when getTransactionDetails also reaches this mock
    isGroupPolicy: jest.fn((policy?: Policy) => policy?.type !== 'personal'),
}));

describe('getSecondaryAction', () => {
    it.each([
        {beta: true, count: 1, type: CONST.REPORT.TYPE.EXPENSE, expected: true},
        {beta: false, count: 1, type: CONST.REPORT.TYPE.EXPENSE, expected: false},
        {beta: true, count: 2, type: CONST.REPORT.TYPE.EXPENSE, expected: false},
        {beta: true, count: 1, type: CONST.REPORT.TYPE.INVOICE, expected: false},
    ])('single-expense view toggle: $beta beta, $count expenses, $type report', ({beta, count, type, expected}) => {
        // Given the report type, expense count and rollout access
        const report = createMock<Report>({reportID: REPORT_ID, type});
        const reportTransactions = Array.from({length: count}, () => createMock<Transaction>({reportID: REPORT_ID}));

        // When the More menu actions are computed
        const actions = getSecondaryReportActions({
            currentUserLogin: MANAGER_EMAIL,
            currentUserAccountID: MANAGER_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions,
            originalTransaction: undefined,
            violations: {},
            bankAccountList: {},
            rules: undefined,
            cardList: undefined,
            isSingleExpenseTableViewEnabled: beta,
            policyApprovalRules: undefined,
        });

        // Then the toggle appears only for an eligible single-expense report with beta access
        expect(actions.includes(CONST.REPORT.SECONDARY_ACTIONS.TOGGLE_SINGLE_EXPENSE_VIEW)).toBe(expected);
    });

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.SESSION]: SESSION,
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[EMPLOYEE_ACCOUNT_ID]: PERSONAL_DETAILS, [APPROVER_ACCOUNT_ID]: {accountID: APPROVER_ACCOUNT_ID, login: APPROVER_EMAIL}},
            },
        });
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.mocked(getValidConnectedIntegration).mockReturnValue('netsuite');
        jest.mocked(jest.requireMock<typeof PolicyUtils>('@libs/PolicyUtils').isPaidGroupPolicy).mockReturnValue(true);
        jest.mocked(isPreferredExporter).mockReturnValue(true);
        Onyx.clear();
    });

    it.each([
        [false, false, MANAGER_ACCOUNT_ID, true],
        [false, true, MANAGER_ACCOUNT_ID, false],
        [false, false, APPROVER_ACCOUNT_ID, false],
        [true, true, APPROVER_ACCOUNT_ID, true],
    ])('change approver visibility: admin=%s, enforcement=%s, manager=%s', (isAdmin, areStrictPolicyRulesEnabled, managerID, expected) => {
        // Given an outstanding report and the caller's workspace enforcement setting.
        jest.mocked(jest.requireMock<typeof PolicyUtils>('@libs/PolicyUtils').isPolicyAdmin).mockReturnValue(isAdmin);
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID,
        });
        const policy = createMock<Policy>({
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
        });

        // When the caller opens the report menu.
        const actions = getSecondaryReportActions({
            currentUserLogin: MANAGER_EMAIL,
            currentUserAccountID: MANAGER_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: undefined,
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
            areStrictPolicyRulesEnabled,
        });

        // Then only admins and eligible current approvers can change the approver.
        expect(actions.includes(CONST.REPORT.SECONDARY_ACTIONS.CHANGE_APPROVER)).toBe(expected);
        jest.mocked(jest.requireMock<typeof PolicyUtils>('@libs/PolicyUtils').isPolicyAdmin).mockReturnValue(true);
    });

    it.each([
        [true, false, true],
        [false, false, false],
        [true, true, false],
    ])('change approver visibility on a dynamic external workflow: admin=%s, own report with self-approval prevented=%s', (isAdmin, isOwnReportWithSelfApprovalPrevented, expected) => {
        // Given an outstanding report on a dynamic external workflow, where the caller is the current approver and may also be the submitter
        jest.mocked(jest.requireMock<typeof PolicyUtils>('@libs/PolicyUtils').isPolicyAdmin).mockReturnValue(isAdmin);
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: MANAGER_ACCOUNT_ID,
            ownerAccountID: isOwnReportWithSelfApprovalPrevented ? MANAGER_ACCOUNT_ID : EMPLOYEE_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({
            approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
            preventSelfApproval: isOwnReportWithSelfApprovalPrevented,
        });

        // When the caller opens the report menu
        const actions = getSecondaryReportActions({
            currentUserLogin: MANAGER_EMAIL,
            currentUserAccountID: MANAGER_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: undefined,
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
            areStrictPolicyRulesEnabled: false,
        });

        // Then only admins who may approve the report keep the action, because the workflow picks the approver and bypassing is the only change left
        expect(actions.includes(CONST.REPORT.SECONDARY_ACTIONS.CHANGE_APPROVER)).toBe(expected);
        jest.mocked(jest.requireMock<typeof PolicyUtils>('@libs/PolicyUtils').isPolicyAdmin).mockReturnValue(true);
    });

    it('should always return default options', () => {
        const report = createMock<Report>({});
        const policy = createMock<Policy>({});

        const result = [
            CONST.REPORT.SECONDARY_ACTIONS.EXPORT,
            CONST.REPORT.SECONDARY_ACTIONS.DOWNLOAD_PDF,
            CONST.REPORT.SECONDARY_ACTIONS.SHARE,
            CONST.REPORT.SECONDARY_ACTIONS.PRINT,
            CONST.REPORT.SECONDARY_ACTIONS.VIEW_DETAILS,
        ];
        expect(
            getSecondaryReportActions({
                currentUserLogin: EMPLOYEE_EMAIL,
                currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
                submitterLogin: '',
                managerLogin: undefined,
                report,
                chatReport,
                reportTransactions: [],
                originalTransaction: createMock<Transaction>({}),
                violations: {},
                bankAccountList: {},
                policy,
                rules: undefined,
                policyApprovalRules: undefined,
                cardList: undefined,
            }),
        ).toEqual(result);
    });

    it.each([
        [CONST.REPORT.TYPE.EXPENSE, CONST.POLICY.TYPE.TEAM, true],
        [CONST.REPORT.TYPE.EXPENSE, CONST.POLICY.TYPE.SUBMIT, true],
        [CONST.REPORT.TYPE.BILL, CONST.POLICY.TYPE.CORPORATE, true],
        [CONST.REPORT.TYPE.EXPENSE, CONST.POLICY.TYPE.PERSONAL, false],
        [CONST.REPORT.TYPE.IOU, CONST.POLICY.TYPE.TEAM, false],
    ])('offers REPORT_HISTORY for a %s report on a %s policy: %s', (reportType, policyType, expected) => {
        // Given a report of that type on a policy of that type
        const report = createMock<Report>({reportID: REPORT_ID, policyID: POLICY_ID, type: reportType});
        const policy = createMock<Policy>({id: POLICY_ID, type: policyType});

        // When the More menu actions are computed
        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        // Then Report history is offered only on the reports whose Next steps status bar also opens it
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.REPORT_HISTORY)).toBe(expected);
    });

    it('includes DOWNLOAD_RECEIPTS when at least one transaction has a receipt', () => {
        const report = createMock<Report>({});
        const policy = createMock<Policy>({});
        const transactionWithReceipt = createMock<Transaction>({
            receipt: {state: CONST.IOU.RECEIPT_STATE.OPEN},
        });
        const transactionWithoutReceipt = createMock<Transaction>({});

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transactionWithoutReceipt, transactionWithReceipt],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DOWNLOAD_RECEIPTS)).toBe(true);
    });

    it('does not include DOWNLOAD_RECEIPTS when no transactions have receipts', () => {
        const report = createMock<Report>({});
        const policy = createMock<Policy>({});

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [createMock<Transaction>({})],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DOWNLOAD_RECEIPTS)).toBe(false);
    });

    it('does not include DOWNLOAD_RECEIPTS when there are no transactions', () => {
        const report = createMock<Report>({});
        const policy = createMock<Policy>({});

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DOWNLOAD_RECEIPTS)).toBe(false);
    });

    it('includes PAY in secondary actions for non-payer admin when export failed', () => {
        const designatedPayerEmail = 'owner@manual-test.com';
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID: POLICY_ID,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            total: -10000,
            hasExportError: true,
            isWaitingOnBankAccount: false,
        });
        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.ADMIN,
            owner: designatedPayerEmail,
            approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            reimburser: designatedPayerEmail,
            outputCurrency: CONST.CURRENCY.USD,
            employeeList: {
                [ADMIN_EMAIL]: {role: CONST.POLICY.ROLE.ADMIN},
                [designatedPayerEmail]: {role: CONST.POLICY.ROLE.ADMIN},
            },
            connections: createQBOConnections(false, ADMIN_EMAIL),
        });
        const transaction = createMock<Transaction>({
            reportID: REPORT_ID,
            amount: 10000,
        });

        const result = getSecondaryReportActions({
            currentUserLogin: ADMIN_EMAIL,
            currentUserAccountID: ADMIN_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions: [],
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.PAY)).toBe(true);
    });

    it('does not run the pay check when no expense is held and the export did not fail', () => {
        // Given a payable report for an admin with no held expense and no failed export, where Pay can only be a primary action
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID: POLICY_ID,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            total: -10000,
            isWaitingOnBankAccount: false,
        });
        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.ADMIN,
            approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            outputCurrency: CONST.CURRENCY.USD,
        });
        const transaction = createMock<Transaction>({
            reportID: REPORT_ID,
            amount: 10000,
        });
        const isPrimaryPayActionSpy = jest.spyOn(require('@libs/ReportPrimaryActionUtils'), 'isPrimaryPayAction');

        // When the admin opens the report menu
        const result = getSecondaryReportActions({
            currentUserLogin: ADMIN_EMAIL,
            currentUserAccountID: ADMIN_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions: [],
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        // Then Pay is left out without running the full pay check, because its result could not add Pay to the menu
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.PAY)).toBe(false);
        expect(isPrimaryPayActionSpy).not.toHaveBeenCalled();
        isPrimaryPayActionSpy.mockRestore();
    });

    it('includes CANCEL_PAYMENT for a non-reimburser admin who could pay on a manual-reimbursement workspace', async () => {
        // beforeEach's Onyx.clear isn't awaited; explicit clear guarantees a clean policy collection for this seed.
        await Onyx.clear();

        // Seed the policy into Onyx so isPayer narrows to the reimburser; only the WORKFLOWS_PAYMENTS branch admits this admin.
        const designatedPayerEmail = 'owner@manual-test.com';
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID: POLICY_ID,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            // Marked as paid elsewhere: APPROVED/REIMBURSED with no bank pay action.
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            total: -10000,
            isWaitingOnBankAccount: false,
        });
        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.ADMIN,
            owner: designatedPayerEmail,
            approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            reimburser: designatedPayerEmail,
            outputCurrency: CONST.CURRENCY.USD,
            employeeList: {
                [ADMIN_EMAIL]: {role: CONST.POLICY.ROLE.ADMIN},
                [designatedPayerEmail]: {role: CONST.POLICY.ROLE.ADMIN},
            },
        });
        const transaction = createMock<Transaction>({
            reportID: REPORT_ID,
            amount: 10000,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await waitForBatchedUpdates();

        const result = getSecondaryReportActions({
            currentUserLogin: ADMIN_EMAIL,
            currentUserAccountID: ADMIN_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions: [],
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(true);
    });

    it('includes CANCEL_PAYMENT for a non-admin payments admin who could pay on a manual-reimbursement workspace', async () => {
        // beforeEach's Onyx.clear isn't awaited; explicit clear + seeding the policy keeps this on the same path as the test above.
        await Onyx.clear();

        // A non-admin with WORKFLOWS_PAYMENTS access can pay on a manual workspace, so they can cancel too.
        const paymentsAdminEmail = 'payments-admin@manual-test.com';
        const paymentsAdminAccountID = 55;
        const ownerEmail = 'owner@manual-test.com';
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID: POLICY_ID,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            total: -10000,
            isWaitingOnBankAccount: false,
        });
        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.CORPORATE,
            // The current user is a payments admin, NOT a workspace admin.
            role: CONST.POLICY.ROLE.PAYMENTS_ADMIN,
            owner: ownerEmail,
            approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            // Designated reimburser is someone else, so isPayer is false and only the WORKFLOWS_PAYMENTS branch can pass.
            reimburser: ownerEmail,
            outputCurrency: CONST.CURRENCY.USD,
            employeeList: {
                [paymentsAdminEmail]: {role: CONST.POLICY.ROLE.PAYMENTS_ADMIN},
                [ownerEmail]: {role: CONST.POLICY.ROLE.ADMIN},
            },
        });
        const transaction = createMock<Transaction>({
            reportID: REPORT_ID,
            amount: 10000,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await waitForBatchedUpdates();

        const result = getSecondaryReportActions({
            currentUserLogin: paymentsAdminEmail,
            currentUserAccountID: paymentsAdminAccountID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions: [],
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(true);
    });

    it('does not include CANCEL_PAYMENT for a plain workspace member on a manual-reimbursement workspace', async () => {
        // beforeEach's Onyx.clear isn't awaited; explicit clear + reset guarantees state.
        await Onyx.clear();

        const memberEmail = 'member@manual-test.com';
        const memberAccountID = 77;
        const reimburserEmail = 'owner@manual-test.com';
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID: POLICY_ID,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            total: -10000,
            isWaitingOnBankAccount: false,
        });
        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.CORPORATE,
            // A regular member: not an admin, not the reimburser, no payments access.
            role: CONST.POLICY.ROLE.USER,
            owner: reimburserEmail,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            reimburser: reimburserEmail,
            outputCurrency: CONST.CURRENCY.USD,
            employeeList: {
                [memberEmail]: {role: CONST.POLICY.ROLE.USER},
                [reimburserEmail]: {role: CONST.POLICY.ROLE.ADMIN},
            },
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await waitForBatchedUpdates();

        const result = getSecondaryReportActions({
            currentUserLogin: memberEmail,
            currentUserAccountID: memberAccountID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [createMock<Transaction>({reportID: REPORT_ID, amount: 10000})],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions: [],
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(false);
    });

    it('does not include CANCEL_PAYMENT for a report manager who is not the payer on a manual-reimbursement workspace', async () => {
        // beforeEach's Onyx.clear isn't awaited; explicit clear + reset guarantees state.
        await Onyx.clear();

        const managerEmail = 'manager@manual-test.com';
        const managerAccountID = 88;
        const reimburserEmail = 'owner@manual-test.com';
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID: POLICY_ID,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            // Current user is the report manager but not the payer.
            managerID: managerAccountID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            total: -10000,
            isWaitingOnBankAccount: false,
        });
        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.USER,
            owner: reimburserEmail,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            reimburser: reimburserEmail,
            outputCurrency: CONST.CURRENCY.USD,
            employeeList: {
                [managerEmail]: {role: CONST.POLICY.ROLE.USER},
                [reimburserEmail]: {role: CONST.POLICY.ROLE.ADMIN},
            },
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await waitForBatchedUpdates();

        const result = getSecondaryReportActions({
            currentUserLogin: managerEmail,
            currentUserAccountID: managerAccountID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [createMock<Transaction>({reportID: REPORT_ID, amount: 10000})],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions: [],
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(false);
    });

    describe('CANCEL_PAYMENT for a non-payer admin on a workspace with a connected bank account', () => {
        const DESIGNATED_PAYER_EMAIL = 'payer@vba-test.com';
        const WORKSPACE_BANK_ACCOUNT_ID = 1111;
        const ADMIN_OWN_BANK_ACCOUNT_ID = 2222;
        const PAY_ACTION_ID = 'pay_action_id';

        // Reimbursement is configured (reimburseYes) and someone else is the reimburser, so `isPayer` is false for
        // ADMIN_EMAIL and Cancel can only come from the non-payer admin path.
        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.ADMIN,
            owner: DESIGNATED_PAYER_EMAIL,
            approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
            reimburser: DESIGNATED_PAYER_EMAIL,
            outputCurrency: CONST.CURRENCY.USD,
            achAccount: {reimburser: DESIGNATED_PAYER_EMAIL, bankAccountID: WORKSPACE_BANK_ACCOUNT_ID},
            employeeList: {
                [ADMIN_EMAIL]: {role: CONST.POLICY.ROLE.ADMIN},
                [DESIGNATED_PAYER_EMAIL]: {role: CONST.POLICY.ROLE.ADMIN},
            },
        });
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID: POLICY_ID,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            total: -10000,
            isWaitingOnBankAccount: false,
            // Auth reports whether this viewer can cancel the bank reimbursement.
            canCancelReimbursement: true,
        });
        const transaction = createMock<Transaction>({reportID: REPORT_ID, amount: 10000});

        function buildPayAction(paymentType: ValueOf<typeof CONST.IOU.PAYMENT_TYPE>, bankAccountID?: number): ReportAction {
            return createMock<ReportAction>({
                reportActionID: PAY_ACTION_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                actorAccountID: ADMIN_ACCOUNT_ID,
                message: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, paymentType, bankAccountID, accountNumber: 'XXXX1234'},
                created: '2020-01-01 00:00:00.000',
            });
        }

        async function getActionsForAdmin(payAction: ReportAction, bankAccountList: BankAccountList, reportOverrides: Partial<Report> = {}) {
            const viewerReport = {...report, ...reportOverrides};
            // beforeEach's Onyx.clear isn't awaited; explicit clear guarantees a clean policy collection for this seed.
            await Onyx.clear();
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, viewerReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[PAY_ACTION_ID]: payAction});
            await waitForBatchedUpdates();

            return getSecondaryReportActions({
                currentUserLogin: ADMIN_EMAIL,
                currentUserAccountID: ADMIN_ACCOUNT_ID,
                submitterLogin: EMPLOYEE_EMAIL,
                managerLogin: undefined,
                report: viewerReport,
                chatReport,
                reportTransactions: [transaction],
                originalTransaction: createMock<Transaction>({}),
                violations: {},
                bankAccountList,
                policy,
                reportActions: [payAction],
                rules: undefined,
                policyApprovalRules: undefined,
                cardList: undefined,
            });
        }

        it('includes CANCEL_PAYMENT for a paid-elsewhere payment without server cancellation permission', async () => {
            // Given a non-payer admin whose report was marked as paid elsewhere.
            // When Auth does not mark a bank reimbursement as cancellable.
            const result = await getActionsForAdmin(buildPayAction(CONST.IOU.PAYMENT_TYPE.ELSEWHERE), {}, {canCancelReimbursement: false});

            // Then the admin can still undo the manual payment.
            expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(true);
        });

        it('includes CANCEL_PAYMENT when Auth permits cancellation with a matching bank account ID', async () => {
            // Given a non-payer admin with the bank account recorded on an optimistic pay action.
            // When Auth permits cancellation for this viewer.
            const result = await getActionsForAdmin(buildPayAction(CONST.IOU.PAYMENT_TYPE.VBBA, ADMIN_OWN_BANK_ACCOUNT_ID), {
                [ADMIN_OWN_BANK_ACCOUNT_ID]: {methodID: ADMIN_OWN_BANK_ACCOUNT_ID, bankCurrency: CONST.CURRENCY.USD, bankCountry: CONST.COUNTRY.US},
            });

            // Then cancellation remains available before the pay action is reloaded.
            expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(true);
        });

        it('includes CANCEL_PAYMENT when Auth permits cancellation with different shared bank account IDs', async () => {
            // Given a payment whose funding account ID differs from the viewer's shared account ID.
            // When Auth permits cancellation for this viewer.
            const result = await getActionsForAdmin(buildPayAction(CONST.IOU.PAYMENT_TYPE.VBBA, ADMIN_OWN_BANK_ACCOUNT_ID), {
                [WORKSPACE_BANK_ACCOUNT_ID]: {methodID: WORKSPACE_BANK_ACCOUNT_ID, bankCurrency: CONST.CURRENCY.USD, bankCountry: CONST.COUNTRY.US},
            });

            // Then the per-viewer account IDs do not hide cancellation.
            expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(true);
        });

        it('includes CANCEL_PAYMENT after reloading a pay action without a bank account ID', async () => {
            // Given a persisted pay action with accountNumber but no bankAccountID and no loaded bank accounts.
            const payAction = buildPayAction(CONST.IOU.PAYMENT_TYPE.VBBA);

            // When Auth permits cancellation for this viewer after a cold load.
            const result = await getActionsForAdmin(payAction, {});

            // Then cancellation does not depend on optimistic payment metadata or locally loaded accounts.
            expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(true);
        });

        it.each([false, undefined])('excludes CANCEL_PAYMENT when server cancellation permission is %s despite a matching bank account', async (canCancelReimbursement) => {
            // Given a non-payer admin with the funding account in their bank account list.
            // When Auth does not grant cancellation permission for this viewer.
            const result = await getActionsForAdmin(
                buildPayAction(CONST.IOU.PAYMENT_TYPE.VBBA, ADMIN_OWN_BANK_ACCOUNT_ID),
                {[ADMIN_OWN_BANK_ACCOUNT_ID]: {methodID: ADMIN_OWN_BANK_ACCOUNT_ID, bankCurrency: CONST.CURRENCY.USD, bankCountry: CONST.COUNTRY.US}},
                {canCancelReimbursement},
            );

            // Then local access cannot enable cancellation of a bank reimbursement.
            expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(false);
        });
    });

    it('does not include CANCEL_PAYMENT past the NACHA cutoff after a paid-elsewhere payment was cancelled and re-paid via bank', async () => {
        // Cancelling doesn't remove the original pay action, so the report keeps a stale ELSEWHERE action next to the
        // newer bank one. Cancel eligibility must follow the latest (bank) payment and respect its cutoff, not fall back
        // to the paid-elsewhere branch because of the leftover action.
        await Onyx.clear();

        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.TEAM,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const elsewherePayAction = createMock<ReportAction>({
            reportActionID: 'elsewhere_pay_action',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            message: {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
            },
            created: '2020-01-01 00:00:00.000',
        });
        const bankPayAction = createMock<ReportAction>({
            reportActionID: 'bank_pay_action',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            message: {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
            },
            // Newer than the elsewhere action, and well past the daily NACHA cutoff.
            created: '2020-06-01 12:00:00.000',
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
            [elsewherePayAction.reportActionID]: elsewherePayAction,
            [bankPayAction.reportActionID]: bankPayAction,
        });
        await waitForBatchedUpdates();

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(false);
    });

    it('does not include PRINT option when the report is in OPEN state', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        const policy = createMock<Policy>({});

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.PRINT)).toBe(false);

        // The report owner can still export their own draft, so DOWNLOAD_PDF stays
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DOWNLOAD_PDF)).toBe(true);
    });

    it('does not include DOWNLOAD_PDF option when the report is in OPEN state and the current user is not the owner', () => {
        // A report rejected back to the submitter returns to the OPEN state and is owned by the submitter again, so the
        // approver who rejected it (or their vacation delegate) can no longer export it on the backend.
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        const policy = createMock<Policy>({});

        const result = getSecondaryReportActions({
            currentUserLogin: APPROVER_EMAIL,
            currentUserAccountID: APPROVER_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DOWNLOAD_PDF)).toBe(false);
    });

    it('includes DOWNLOAD_PDF option when the report is not in OPEN state and the current user is not the owner', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });
        const policy = createMock<Policy>({});

        const result = getSecondaryReportActions({
            currentUserLogin: APPROVER_EMAIL,
            currentUserAccountID: APPROVER_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DOWNLOAD_PDF)).toBe(true);
    });

    it('includes PRINT option when the report is submitted', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });
        const policy = createMock<Policy>({});

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.PRINT)).toBe(true);
    });

    it('includes ADD_EXPENSE option for empty report', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        const policy = createMock<Policy>({
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {
                enabled: true,
            },
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.USER,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const TRANSACTION_ID = 'TRANSACTION_ID';

        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.ADD_EXPENSE)).toBe(true);
    });

    it('includes SUBMIT option', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: 10,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {
                enabled: true,
            },
            type: CONST.POLICY.TYPE.CORPORATE,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(true);
    });

    it('excludes SUBMIT option when prevent self-approval is on and the report submits to its owner', async () => {
        // Given an open expense report whose owner submits to themselves on a policy that prevents self-approval
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: 10,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {
                enabled: true,
            },
            type: CONST.POLICY.TYPE.CORPORATE,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            preventSelfApproval: true,
            employeeList: {
                [EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, submitsTo: EMPLOYEE_EMAIL},
            },
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        // When the secondary actions are resolved
        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        // Then SUBMIT is excluded, because submitting would make the owner approve their own report
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(false);
    });

    it('includes SUBMIT option when prevent self-approval is on and the report submits to another approver', async () => {
        // Given an open expense report whose owner submits to the manager on a policy that prevents self-approval
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: 10,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {
                enabled: true,
            },
            type: CONST.POLICY.TYPE.CORPORATE,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            preventSelfApproval: true,
            employeeList: {
                [EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, submitsTo: MANAGER_EMAIL},
                [MANAGER_EMAIL]: {email: MANAGER_EMAIL, submitsTo: ''},
            },
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        // When the secondary actions are resolved
        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        // Then SUBMIT is included, because the report goes to someone other than its owner
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(true);
    });

    it.each([
        {
            description: 'an admin who does not own the report',
            ownerAccountID: MANAGER_ACCOUNT_ID,
            ownerLogin: MANAGER_EMAIL,
            currentUserAccountID: ADMIN_ACCOUNT_ID,
            currentUserLogin: ADMIN_EMAIL,
            role: CONST.POLICY.ROLE.ADMIN,
        },
        {
            description: 'the submitter',
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            ownerLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            currentUserLogin: EMPLOYEE_EMAIL,
            role: CONST.POLICY.ROLE.USER,
        },
    ])(
        'includes SUBMIT option for $description without scanning approval rules when self-approval is allowed',
        async ({ownerAccountID, ownerLogin, currentUserAccountID, currentUserLogin, role}) => {
            // Given an open report that submits to its owner on a workspace that allows self-approval, so neither the approver nor the self-approval check can hide SUBMIT
            const report = createMock<Report>({
                reportID: REPORT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                total: 10,
            });
            const policy = createMock<Policy>({
                id: POLICY_ID,
                role,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
                harvesting: {
                    enabled: true,
                },
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                preventSelfApproval: false,
                employeeList: {
                    [ownerLogin]: {email: ownerLogin, submitsTo: ownerLogin},
                },
            });
            const rules = new Proxy<NonNullable<OnyxCollection<Rule>>>(
                {},
                {
                    ownKeys: () => {
                        throw new Error('Approval rules should not be scanned');
                    },
                },
            );
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

            // When the secondary actions are resolved, enumerating the approval rules would fail the test
            const result = getSecondaryReportActions({
                currentUserLogin,
                currentUserAccountID,
                submitterLogin: ownerLogin,
                managerLogin: undefined,
                report,
                chatReport,
                reportTransactions: [],
                originalTransaction: createMock<Transaction>({}),
                violations: {},
                bankAccountList: {},
                policy,
                rules,
                policyApprovalRules: rules,
                cardList: undefined,
            });

            // Then SUBMIT is included without scanning the approval rules, because neither the admin nor the submitter needs the approver check, and self-approval is allowed
            expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(true);
        },
    );

    it('excludes SUBMIT option for an approved report without scanning approval rules', async () => {
        // Given an approved expense report that someone else owns, viewed by a member who is not an admin, so only the approver check could allow SUBMIT
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: MANAGER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            total: 10,
        });
        const policy = createMock<Policy>({
            id: POLICY_ID,
            role: CONST.POLICY.ROLE.USER,
            type: CONST.POLICY.TYPE.CORPORATE,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            employeeList: {
                [MANAGER_EMAIL]: {email: MANAGER_EMAIL, submitsTo: EMPLOYEE_EMAIL},
            },
        });
        const rules: OnyxCollection<Rule> = {};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        // And spies on the two approval rules scans that the Submit check runs. Other actions may read the rules too, so
        // the test checks these two scans instead of failing on any read of the rules.
        const policyUtils = jest.requireMock<typeof PolicyUtils>('@libs/PolicyUtils');
        const isWorkflowApproverSpy = jest.spyOn(policyUtils, 'isWorkflowApprover');
        const isSubmittingToSelfSpy = jest.spyOn(policyUtils, 'isSubmittingToSelf');

        try {
            // When the secondary actions are resolved
            const result = getSecondaryReportActions({
                currentUserLogin: EMPLOYEE_EMAIL,
                currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
                submitterLogin: MANAGER_EMAIL,
                managerLogin: undefined,
                report,
                chatReport,
                reportTransactions: [],
                originalTransaction: createMock<Transaction>({}),
                violations: {},
                bankAccountList: {},
                policy,
                rules,
                policyApprovalRules: rules,
                cardList: undefined,
            });

            // Then SUBMIT is excluded without scanning the approval rules, because only an open report can be submitted
            expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(false);
            expect(isWorkflowApproverSpy).not.toHaveBeenCalled();
            expect(isSubmittingToSelfSpy).not.toHaveBeenCalled();
        } finally {
            isWorkflowApproverSpy.mockRestore();
            isSubmittingToSelfSpy.mockRestore();
        }
    });

    it('includes SUBMIT option for the next approver of an open report after scanning approval rules', async () => {
        // Given an open expense report that someone else owns, and that submits to the current member, who is not an admin
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: MANAGER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: 10,
        });
        const policy = createMock<Policy>({
            id: POLICY_ID,
            role: CONST.POLICY.ROLE.USER,
            type: CONST.POLICY.TYPE.CORPORATE,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            employeeList: {
                [MANAGER_EMAIL]: {email: MANAGER_EMAIL, submitsTo: EMPLOYEE_EMAIL},
            },
        });
        let ruleScans = 0;
        const rules = new Proxy<NonNullable<OnyxCollection<Rule>>>(
            {},
            {
                ownKeys: (target) => {
                    ruleScans++;
                    return Reflect.ownKeys(target);
                },
            },
        );
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        // When the secondary actions are resolved
        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: MANAGER_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules,
            policyApprovalRules: rules,
            cardList: undefined,
        });

        // Then the approval rules are still scanned to find the approver of an open report, and SUBMIT is included for them
        expect(ruleScans).toBeGreaterThan(0);
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(true);
    });

    it('excludes SUBMIT option for an approve-only member', async () => {
        // Given an open expense report owned by the current user, who has the approve-only role on the policy
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: 10,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.APPROVE_ONLY,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {
                enabled: true,
            },
            type: CONST.POLICY.TYPE.CORPORATE,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        // When the secondary actions are resolved
        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        // Then SUBMIT is excluded
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(false);
    });

    it('includes SUBMIT option for an admin when the report owner has the approve-only role', async () => {
        // Given an open expense report owned by an approve-only member, viewed by the current admin
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: APPROVER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: 10,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {
                enabled: true,
            },
            type: CONST.POLICY.TYPE.CORPORATE,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        // When the secondary actions are resolved
        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        // Then SUBMIT is included
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(true);
    });

    it('excludes SUBMIT option on a policy pending deletion', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: 10,
        });
        const policy = createMock<Policy>({
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {
                enabled: true,
            },
            type: CONST.POLICY.TYPE.CORPORATE,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(false);
    });

    it('includes SUBMIT option when every transaction is on hold', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: 10,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {
                enabled: true,
            },
            type: CONST.POLICY.TYPE.CORPORATE,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const transaction = createMock<Transaction>({
            transactionID: 'held',
            reportID: REPORT_ID,
            comment: {hold: 'holdID'},
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(true);
    });

    it('includes SUBMIT option when only some transactions are on hold', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: 10,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {
                enabled: true,
            },
            type: CONST.POLICY.TYPE.CORPORATE,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const heldTransaction = createMock<Transaction>({
            transactionID: 'held',
            reportID: REPORT_ID,
            comment: {hold: 'holdID'},
        });
        const unheldTransaction = createMock<Transaction>({
            transactionID: 'unheld',
            reportID: REPORT_ID,
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [heldTransaction, unheldTransaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(true);
    });

    it('includes SUBMIT option for workflow approver on OPEN expense report with stale managerID', async () => {
        const SUBMITTER_ACCOUNT_ID = 5;
        const SUBMITTER_EMAIL = 'submitter@mail.com';
        const OWNER_EMAIL = 'owner@mail.com';
        // beforeEach's Onyx.clear isn't awaited; explicit clear + reset guarantees state.
        await Onyx.clear();
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: SUBMITTER_ACCOUNT_ID,
            managerID: 999, // stale — not the workflow approver
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: 10,
        });
        const policy = createMock<Policy>({
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.USER,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            approver: OWNER_EMAIL,
            employeeList: {
                [SUBMITTER_EMAIL]: {email: SUBMITTER_EMAIL, submitsTo: EMPLOYEE_EMAIL},
            },
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {enabled: true},
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: SUBMITTER_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(true);
    });

    it('excludes SUBMIT option for workflow approver on Submit & Close policy', async () => {
        const SUBMITTER_ACCOUNT_ID = 5;
        const SUBMITTER_EMAIL = 'submitter@mail.com';
        await Onyx.clear();
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: SUBMITTER_ACCOUNT_ID,
            managerID: 0,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: 10,
        });
        const policy = createMock<Policy>({
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.USER,
            approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL, // Submit & Close
            approver: EMPLOYEE_EMAIL,
            employeeList: {
                [SUBMITTER_EMAIL]: {email: SUBMITTER_EMAIL, submitsTo: EMPLOYEE_EMAIL},
            },
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {enabled: true},
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: SUBMITTER_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(false);
    });

    it('excludes SUBMIT option for rule-only approver', async () => {
        const SUBMITTER_ACCOUNT_ID = 5;
        const SUBMITTER_EMAIL = 'submitter@mail.com';
        const OTHER_WORKFLOW_APPROVER_EMAIL = 'other-approver@mail.com';
        await Onyx.clear();
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: SUBMITTER_ACCOUNT_ID,
            managerID: 0,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: 10,
        });
        const policy = createMock<Policy>({
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.USER,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            approver: OTHER_WORKFLOW_APPROVER_EMAIL,
            employeeList: {
                [SUBMITTER_EMAIL]: {email: SUBMITTER_EMAIL, submitsTo: OTHER_WORKFLOW_APPROVER_EMAIL},
            },
            rules: {
                approvalRules: [
                    {
                        approver: EMPLOYEE_EMAIL,
                        applyWhen: [{condition: 'matches', field: 'category', value: 'Travel'}],
                        id: 'rule-1',
                    },
                ],
            },
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {enabled: true},
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: SUBMITTER_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [createMock<Transaction>({reportID: REPORT_ID, category: 'Travel'})],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(false);
    });

    it('excludes SUBMIT option when the report only has pending card transactions', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: 10,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {
                enabled: true,
            },
            type: CONST.POLICY.TYPE.CORPORATE,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const pendingCardTransaction = createMock<Transaction>({
            reportID: REPORT_ID,
            status: CONST.TRANSACTION.STATUS.PENDING,
            bank: CONST.EXPENSIFY_CARD.BANK,
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [pendingCardTransaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(false);
    });

    it('includes SUBMIT option while a retract update is pending', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            pendingFields: {
                hasReportBeenRetracted: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            },
            total: 10,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {
                enabled: true,
            },
            type: CONST.POLICY.TYPE.CORPORATE,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(true);
    });

    it('includes SUBMIT option while only nextStep is pending', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            pendingFields: {
                nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            },
            total: 10,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {
                enabled: true,
            },
            type: CONST.POLICY.TYPE.CORPORATE,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(true);
    });

    it('includes SUBMIT option for admin', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: 10,
        });
        const policy = createMock<Policy>({
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {
                enabled: true,
            },
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.CORPORATE,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(true);
    });

    it('include SUBMIT option for zero amount transaction', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: 0,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {
                enabled: true,
            },
            type: CONST.POLICY.TYPE.CORPORATE,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const transaction = createMock<Transaction>({
            transactionID: 'TRANSACTION_ID_1',
            amount: 0,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(true);
    });

    it('includes SUBMIT option when report total is 0 but there are transactions', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: 0,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {
                enabled: true,
            },
            type: CONST.POLICY.TYPE.CORPORATE,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const transaction1 = createMock<Transaction>({
            transactionID: 'TRANSACTION_ID_1',
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        const transaction2 = createMock<Transaction>({
            transactionID: 'TRANSACTION_ID_2',
            amount: -10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction1, transaction2],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(true);
    });

    it('should not include SUBMIT option when report total is 0 and there are no transactions', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: 0,
        });
        const policy = createMock<Policy>({
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {
                enabled: true,
            },
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(false);
    });

    it('include SUBMIT option if the report is retracted', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: 10,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            hasReportBeenReopened: true,
        });
        const policy = createMock<Policy>({
            harvesting: {
                enabled: true,
            },
            role: CONST.POLICY.ROLE.USER,
            type: CONST.POLICY.TYPE.CORPORATE,
        });

        const transaction = createMock<Transaction>({
            transactionID: 'TRANSACTION_ID',
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
            comment: {
                hold: 'hold',
            },
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        jest.spyOn(ReportActionsUtils, 'getOneTransactionThreadReportID').mockReturnValue('12345');
        jest.spyOn(ReportUtils, 'isHoldCreator').mockReturnValue(true);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(true);
    });

    it('should not include SUBMIT option for the user who is not submitter/admin/manager', async () => {
        const report: Report = {
            reportID: '1',
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: 10,
            ownerAccountID: APPROVER_ACCOUNT_ID,
            managerID: 0,
        };
        const policy = createMock<Policy>({
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {
                enabled: true,
            },
            role: CONST.POLICY.ROLE.AUDITOR,
            type: CONST.POLICY.TYPE.CORPORATE,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(false);
    });

    it('should not include SUBMIT option for admin with only pending transactions', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: 10,
        });
        const policy = createMock<Policy>({
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {
                enabled: true,
            },
            role: CONST.POLICY.ROLE.ADMIN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const transaction = createMock<Transaction>({
            transactionID: 'TRANSACTION_ID',
            status: CONST.TRANSACTION.STATUS.PENDING,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(false);
    });

    it('should not include SUBMIT option when transaction has smartscan failed violation', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: 10,
        });
        const policy = createMock<Policy>({
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {
                enabled: true,
            },
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const TRANSACTION_ID = 'TRANSACTION_ID';
        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        const violation = createMock<TransactionViolation>({
            name: CONST.VIOLATIONS.SMARTSCAN_FAILED,
            type: CONST.VIOLATION_TYPES.WARNING,
            showInReview: true,
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`]: [violation]},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(false);
    });

    it('should not include SUBMIT option when smartscan failed with missing fields before violation is written', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: 10,
        });
        const policy = createMock<Policy>({
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {
                enabled: true,
            },
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const TRANSACTION_ID = 'TRANSACTION_ID';
        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            reportID: `${REPORT_ID}`,
            iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
            receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
            merchant: '',
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT)).toBe(false);
    });

    it('includes APPROVE option for approver and report with duplicates', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: EMPLOYEE_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({
            approver: EMPLOYEE_EMAIL,
        });
        const TRANSACTION_ID = 'TRANSACTION_ID';
        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);

        const violation = createMock<TransactionViolation>({
            name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`]: [violation]},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.APPROVE)).toBe(true);
    });

    it.each([false, true])('only includes APPROVE for a scan-failed duplicate report when it also has a complete expense: %s', async (hasCompleteExpense) => {
        // Given a duplicate expense whose failed scan has no amount, optionally alongside a complete expense
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: EMPLOYEE_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({
            approver: EMPLOYEE_EMAIL,
        });
        const transaction = createMock<Transaction>({
            transactionID: 'SCAN_FAILED_TRANSACTION_ID',
            reportID: REPORT_ID,
            iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
            receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
            amount: 0,
            merchant: 'Merchant',
            created: '2025-01-01',
        });
        const completeTransaction = createMock<Transaction>({
            transactionID: 'COMPLETE_TRANSACTION_ID',
            reportID: REPORT_ID,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });
        const reportTransactions = hasCompleteExpense ? [transaction, completeTransaction] : [transaction];
        const violation = createMock<TransactionViolation>({
            name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Promise.all(reportTransactions.map((reportTransaction) => Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${reportTransaction.transactionID}`, reportTransaction)));

        // When the approver opens the report's secondary actions
        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions,
            originalTransaction: createMock<Transaction>({}),
            violations: {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`]: [violation]},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        // Then a duplicate cannot bypass the missing-amount check, but a complete expense still allows approval
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.APPROVE)).toBe(hasCompleteExpense);
    });

    it('does not include APPROVE option for approver and report with only pending transactions', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: EMPLOYEE_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({
            approver: EMPLOYEE_EMAIL,
        });
        const TRANSACTION_ID = 'TRANSACTION_ID';
        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            status: CONST.TRANSACTION.STATUS.PENDING,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.APPROVE)).toBe(false);
    });

    it('includes APPROVE option for DEW policy report without pending approval', async () => {
        // Given a submitted expense report on a DEW policy without any pending approval action
        const TRANSACTION_ID = 'TRANSACTION_ID_DEW';
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });
        const policy = createMock<Policy>({
            approver: EMPLOYEE_EMAIL,
            approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
        });
        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
        });
        const violation = createMock<TransactionViolation>({
            name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const violations = {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`]: [violation]};

        // When getting secondary report actions
        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations,
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        // Then APPROVE should be included because DEW approval is not in progress
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.APPROVE)).toBe(true);
    });

    it('does not include APPROVE option for DEW policy report with pending approval', async () => {
        // Given a submitted expense report on a DEW policy with a pending approval action
        const TRANSACTION_ID = 'TRANSACTION_ID_DEW_PENDING';
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });
        const policy = createMock<Policy>({
            approver: EMPLOYEE_EMAIL,
            approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
        });
        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
        });
        const violation = createMock<TransactionViolation>({
            name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const violations = {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`]: [violation]};

        // When getting secondary report actions while DEW approval is pending
        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations,
            bankAccountList: {},
            policy,
            reportMetadata: {pendingExpenseAction: CONST.EXPENSE_PENDING_ACTION.APPROVE},
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        // Then APPROVE should not be included because DEW is already processing an approval
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.APPROVE)).toBe(false);
    });

    it('does not include APPROVE option when submitter is the manager on a Submit workspace even with duplicate violations', async () => {
        const TRANSACTION_ID = 'TRANSACTION_ID_SUBMIT_WORKSPACE_SUBMITTER';
        const report = {
            ...createExpenseReport(Number(REPORT_ID)),
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };
        const policy = {
            ...createRandomPolicy(0, CONST.POLICY.TYPE.SUBMIT),
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            preventSelfApproval: false,
            approver: EMPLOYEE_EMAIL,
        };
        const transaction = {
            ...createRandomTransaction(0),
            transactionID: TRANSACTION_ID,
        };
        const violation: TransactionViolation = {
            name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
            type: CONST.VIOLATION_TYPES.VIOLATION,
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createRandomTransaction(0),
            violations: {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`]: [violation]},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.APPROVE)).toBe(false);
    });

    it('includes APPROVE option when a different user is the manager on a Submit workspace with duplicate violations', async () => {
        // Given a different approver and a posted duplicate expense, not a randomly pending card charge
        const TRANSACTION_ID = 'TRANSACTION_ID_SUBMIT_WORKSPACE_APPROVER';
        const report = {
            ...createExpenseReport(Number(REPORT_ID)),
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: APPROVER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };
        const policy = {
            ...createRandomPolicy(1, CONST.POLICY.TYPE.SUBMIT),
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            preventSelfApproval: false,
            approver: APPROVER_EMAIL,
        };
        const transaction = {
            ...createRandomTransaction(1),
            transactionID: TRANSACTION_ID,
            status: CONST.TRANSACTION.STATUS.POSTED,
        };
        const violation: TransactionViolation = {
            name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
            type: CONST.VIOLATION_TYPES.VIOLATION,
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        // When the assigned approver opens the secondary actions
        const result = getSecondaryReportActions({
            currentUserLogin: APPROVER_EMAIL,
            currentUserAccountID: APPROVER_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createRandomTransaction(1),
            violations: {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`]: [violation]},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        // Then the duplicate shortcut still allows another user to approve the report
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.APPROVE)).toBe(true);
    });

    it('includes APPROVE option for report with RTER violations when it is submitted', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });
        const policy = createMock<Policy>({
            approver: EMPLOYEE_EMAIL,
        });
        const TRANSACTION_ID = 'TRANSACTION_ID';

        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
        });

        const violation = createMock<TransactionViolation>({
            name: CONST.VIOLATIONS.RTER,
            data: {
                pendingPattern: true,
                rterType: CONST.RTER_VIOLATION_TYPES.SEVEN_DAY_HOLD,
            },
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`]: [violation]},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.APPROVE)).toBe(true);
    });

    it('does not include APPROVE option for report with RTER violations when it is not submitted', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        const policy = createMock<Policy>({
            approver: EMPLOYEE_EMAIL,
        });
        const TRANSACTION_ID = 'TRANSACTION_ID';

        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
        });

        const violation = createMock<TransactionViolation>({
            name: CONST.VIOLATIONS.RTER,
            data: {
                pendingPattern: true,
                rterType: CONST.RTER_VIOLATION_TYPES.SEVEN_DAY_HOLD,
            },
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`]: [violation]},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.APPROVE)).toBe(false);
    });

    it('includes APPROVE option for admin with report having broken connection when it is submitted', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: EMPLOYEE_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({role: CONST.POLICY.ROLE.ADMIN, autoReporting: true, autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT});
        const TRANSACTION_ID = 'TRANSACTION_ID';

        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
        });

        const violation = createMock<TransactionViolation>({
            name: CONST.VIOLATIONS.RTER,
            data: {
                rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION,
            },
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`]: [violation]},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.APPROVE)).toBe(true);
    });

    it('does not include APPROVE option for admin with report having broken connection that is not submitted', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            managerID: EMPLOYEE_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({role: CONST.POLICY.ROLE.ADMIN});
        const TRANSACTION_ID = 'TRANSACTION_ID';

        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
        });

        const violation = createMock<TransactionViolation>({
            name: CONST.VIOLATIONS.RTER,
            data: {
                rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION,
            },
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`]: [violation]},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.APPROVE)).toBe(false);
    });

    it('does not include APPROVE option for report with transactions that are being scanned', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: EMPLOYEE_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({
            approver: EMPLOYEE_EMAIL,
        });
        const TRANSACTION_ID = 'TRANSACTION_ID';
        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            receipt: {
                state: CONST.IOU.RECEIPT_STATE.SCANNING,
            },
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.APPROVE)).toBe(false);
    });

    it('does not include APPROVE option when policy approval mode is OPTIONAL even with duplicate violations', async () => {
        // Given a submitted expense report with a duplicate violation on a policy that has approvals turned off
        const TRANSACTION_ID = 'TRANSACTION_ID_OPTIONAL_APPROVAL';
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });
        const policy = createMock<Policy>({
            type: CONST.POLICY.TYPE.CORPORATE,
            approver: EMPLOYEE_EMAIL,
            approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
        });
        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
        });
        const violation = createMock<TransactionViolation>({
            name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        // When the manager opens the More menu
        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`]: [violation]},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        // Then Approve is not shown because the policy does not use approvals
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.APPROVE)).toBe(false);
    });

    it('includes UNAPPROVE option', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            managerID: EMPLOYEE_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({approver: EMPLOYEE_EMAIL});

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE)).toBe(true);
    });

    it('includes UNAPPROVE option for admin on finally approved report', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            managerID: MANAGER_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({
            approver: APPROVER_EMAIL,
            role: CONST.POLICY.ROLE.ADMIN,
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE)).toBe(true);
    });

    it('includes UNAPPROVE option for manager on finally approved report', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            managerID: EMPLOYEE_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({
            approver: APPROVER_EMAIL,
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE)).toBe(true);
    });

    it('does not include UNAPPROVE option for non-admin, non-manager on finally approved report', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            managerID: MANAGER_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({
            approver: APPROVER_EMAIL,
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE)).toBe(false);
    });

    it('does not include UNAPPROVE option for non-approved report', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: EMPLOYEE_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({
            approver: EMPLOYEE_EMAIL,
            role: CONST.POLICY.ROLE.ADMIN,
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE)).toBe(false);
    });

    it('does not include UNAPPROVE option for settled report', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            managerID: EMPLOYEE_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({
            approver: EMPLOYEE_EMAIL,
            role: CONST.POLICY.ROLE.ADMIN,
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE)).toBe(false);
    });

    it('does not include UNAPPROVE option for payment processing report', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            managerID: EMPLOYEE_ACCOUNT_ID,
            isWaitingOnBankAccount: true,
        });
        const policy = createMock<Policy>({
            approver: EMPLOYEE_EMAIL,
            role: CONST.POLICY.ROLE.ADMIN,
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE)).toBe(false);
    });

    it('does not include UNAPPROVE option while the cancelled payment is processing', () => {
        // Given an approved expense report whose cancelled payment is still being sent back to the payer
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            managerID: EMPLOYEE_ACCOUNT_ID,
            isWaitingForCancelledReimbursement: true,
        });
        const policy = createMock<Policy>({
            approver: EMPLOYEE_EMAIL,
            role: CONST.POLICY.ROLE.ADMIN,
        });

        // When the secondary actions are calculated for the manager
        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        // Then UNAPPROVE is not offered because the backend rejects unapproving until that money posts
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE)).toBe(false);
    });

    it('does not include UNAPPROVE option for non-admin on DEW policy', () => {
        // Given an approved expense report on a DEW policy where the current user is the manager but not an admin
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            managerID: EMPLOYEE_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({
            approver: EMPLOYEE_EMAIL,
            approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
        });

        // When getting secondary report actions
        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        // Then UNAPPROVE should not be included because DEW policies restrict unapprove to admins only
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE)).toBe(false);
    });

    it('includes UNAPPROVE option for admin on DEW policy', () => {
        // Given an approved expense report on a DEW policy where the current user is an admin
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            managerID: MANAGER_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({
            approver: APPROVER_EMAIL,
            role: CONST.POLICY.ROLE.ADMIN,
            approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
        });

        // When getting secondary report actions
        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        // Then UNAPPROVE should be included because admins can unapprove on DEW policies
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE)).toBe(true);
    });

    it('includes CANCEL_PAYMENT option for report paid elsewhere', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            managerID: EMPLOYEE_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.TEAM,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(true);
    });

    // Each workflow action requires a different eligible report state, so every case carries its own report and
    // policy data. Each case first asserts the action is available without archivedDate and then asserts the action
    // is not available with archivedDate.
    it.each<{action: ValueOf<typeof CONST.REPORT.SECONDARY_ACTIONS>; reportData: Partial<Report>; policyData: Partial<Policy>; hasDuplicateViolation?: boolean}>([
        {
            action: CONST.REPORT.SECONDARY_ACTIONS.SUBMIT,
            reportData: {stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN, total: 10},
            policyData: {
                role: CONST.POLICY.ROLE.USER,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
                harvesting: {enabled: true},
                type: CONST.POLICY.TYPE.CORPORATE,
            },
        },
        {
            action: CONST.REPORT.SECONDARY_ACTIONS.APPROVE,
            reportData: {stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED, managerID: EMPLOYEE_ACCOUNT_ID},
            policyData: {approver: EMPLOYEE_EMAIL},

            // Approve action is present in secondary actions only when the report has a duplicate violation.
            hasDuplicateViolation: true,
        },
        {
            action: CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE,
            reportData: {stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED, managerID: EMPLOYEE_ACCOUNT_ID},
            policyData: {approver: EMPLOYEE_EMAIL},
        },
        {
            action: CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT,
            reportData: {stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED, managerID: EMPLOYEE_ACCOUNT_ID},
            policyData: {role: CONST.POLICY.ROLE.ADMIN, type: CONST.POLICY.TYPE.TEAM, reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL},
        },
        {
            action: CONST.REPORT.SECONDARY_ACTIONS.RETRACT,
            reportData: {stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED},
            policyData: {},
        },
        {
            action: CONST.REPORT.SECONDARY_ACTIONS.REOPEN,
            reportData: {stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.CLOSED},
            policyData: {role: CONST.POLICY.ROLE.ADMIN},
        },
    ])('excludes $action option on an archived policy', async ({action, reportData, policyData, hasDuplicateViolation}) => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            ...reportData,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const TRANSACTION_ID = 'TRANSACTION_ID';
        const transaction = createMock<Transaction>({transactionID: TRANSACTION_ID});
        if (hasDuplicateViolation) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
        }
        const violation = createMock<TransactionViolation>({name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION});

        const baseArgs = {
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: hasDuplicateViolation ? [transaction] : [],
            originalTransaction: createMock<Transaction>({}),
            violations: hasDuplicateViolation ? {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`]: [violation]} : {},
            bankAccountList: {},
        };

        const resultWithoutArchive = getSecondaryReportActions({
            ...baseArgs,
            policy: createMock<Policy>(policyData),
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(resultWithoutArchive.includes(action)).toBe(true);

        const resultWithArchive = getSecondaryReportActions({
            ...baseArgs,
            policy: createMock<Policy>({...policyData, archivedDate: '2026-08-01 00:00:00'}),
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(resultWithArchive.includes(action)).toBe(false);
    });

    it.each<{action: ValueOf<typeof CONST.REPORT.SECONDARY_ACTIONS>; reportData: Partial<Report>; policyData: Partial<Policy>}>([
        {
            action: CONST.REPORT.SECONDARY_ACTIONS.SUBMIT,
            reportData: {stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN, total: 10},
            policyData: {
                role: CONST.POLICY.ROLE.USER,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
                harvesting: {enabled: true},
                type: CONST.POLICY.TYPE.CORPORATE,
            },
        },
        {
            action: CONST.REPORT.SECONDARY_ACTIONS.RETRACT,
            reportData: {stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED},
            policyData: {},
        },
        {
            action: CONST.REPORT.SECONDARY_ACTIONS.REOPEN,
            reportData: {stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.CLOSED},
            policyData: {role: CONST.POLICY.ROLE.ADMIN},
        },
    ])('includes $action option when the report is archived but the policy is not', async ({action, reportData, policyData}) => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            ...reportData,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy: createMock<Policy>(policyData),
            moveExpenseReportNameValuePairs: {
                [`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${REPORT_ID}`]: {private_isArchived: new Date().toString()},
            },
            isChatReportArchived: true,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(action)).toBe(true);
    });

    it('includes CANCEL_PAYMENT option for a queued payment the backend reports as cancellable', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.BILLING,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            isWaitingOnBankAccount: true,
            canCancelReimbursement: true,
            managerID: EMPLOYEE_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.TEAM,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
        });
        const TRANSACTION_ID = 'transaction_id';
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        // Use tomorrow's date to ensure we're always before the NACHA cutoff (23:45 UTC)
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const ACTION_ID = 'action_id';
        const reportAction = createMock<ReportAction>({
            reportActionID: ACTION_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            message: {
                IOUTransactionID: TRANSACTION_ID,
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
            },
            created: tomorrow.toISOString(),
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[ACTION_ID]: reportAction});

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [
                createMock<Transaction>({
                    transactionID: TRANSACTION_ID,
                }),
            ],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(true);
    });

    it('includes CANCEL_PAYMENT option for bank payment in BILLING state', async () => {
        const report = createMock<Report>({
            canCancelReimbursement: true,
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.BILLING,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            managerID: EMPLOYEE_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.TEAM,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
        });
        const TRANSACTION_ID = 'transaction_id';
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        // Use tomorrow's date to ensure we're always before the NACHA cutoff (23:45 UTC)
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const ACTION_ID = 'action_id';
        const reportAction = createMock<ReportAction>({
            reportActionID: ACTION_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            message: {
                IOUTransactionID: TRANSACTION_ID,
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
            },
            created: tomorrow.toISOString(),
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[ACTION_ID]: reportAction});

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [
                createMock<Transaction>({
                    transactionID: TRANSACTION_ID,
                }),
            ],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(true);
    });

    it('does not include CANCEL_PAYMENT option for a bank payment the backend has not marked cancellable', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            managerID: EMPLOYEE_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.TEAM,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
        });
        const TRANSACTION_ID = 'transaction_id';
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        // Use tomorrow's date to ensure we're always before the NACHA cutoff (23:45 UTC)
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const ACTION_ID = 'action_id';
        const reportAction = createMock<ReportAction>({
            reportActionID: ACTION_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            message: {
                IOUTransactionID: TRANSACTION_ID,
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
            },
            created: tomorrow.toISOString(),
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[ACTION_ID]: reportAction});

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [
                createMock<Transaction>({
                    transactionID: TRANSACTION_ID,
                }),
            ],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(false);
    });

    it('does not include CANCEL_PAYMENT option for an auto-reimbursed payment', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.AUTOREIMBURSED,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            managerID: EMPLOYEE_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.TEAM,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
        });
        const TRANSACTION_ID = 'transaction_id';
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        // Use tomorrow's date to ensure we're always before the NACHA cutoff (23:45 UTC)
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const ACTION_ID = 'action_id';
        const reportAction = createMock<ReportAction>({
            reportActionID: ACTION_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            message: {
                IOUTransactionID: TRANSACTION_ID,
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
            },
            created: tomorrow.toISOString(),
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[ACTION_ID]: reportAction});

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [
                createMock<Transaction>({
                    transactionID: TRANSACTION_ID,
                }),
            ],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(false);
    });

    it('does not include CANCEL_PAYMENT option for bank payment when the cancellable status is not loaded', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.BILLING,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            managerID: EMPLOYEE_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.TEAM,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
        });
        const ACTION_ID = 'action_id';
        const reportAction = createMock<ReportAction>({
            reportActionID: ACTION_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            message: {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
            },
            created: '2026-01-01 12:00:00.000',
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[ACTION_ID]: reportAction});

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(false);
    });

    it('includes CANCEL_PAYMENT option for report waiting on the payer bank account', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.BILLING,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            isWaitingOnBankAccount: true,
            canCancelReimbursement: true,
            managerID: EMPLOYEE_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.TEAM,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
        });
        const TRANSACTION_ID = 'transaction_id';
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        // Tomorrow's date, so the 23:45 UTC cutoff has not passed
        const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
        const ACTION_ID = 'action_id';
        const reportAction = createMock<ReportAction>({
            reportActionID: ACTION_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            message: {
                IOUTransactionID: TRANSACTION_ID,
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
            },
            created: `${tomorrow.toISOString().slice(0, 10)} 12:00:00.000`,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[ACTION_ID]: reportAction});

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [
                createMock<Transaction>({
                    transactionID: TRANSACTION_ID,
                }),
            ],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(true);
    });

    it('includes CANCEL_PAYMENT option for bank payment the backend reports as cancellable', async () => {
        const report = createMock<Report>({
            canCancelReimbursement: true,
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.BILLING,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            managerID: EMPLOYEE_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.TEAM,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
        });
        const TRANSACTION_ID = 'transaction_id';
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        // Tomorrow in the DB datetime format (UTC, no timezone suffix), so the cutoff is always still ahead
        const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
        const ACTION_ID = 'action_id';
        const reportAction = createMock<ReportAction>({
            reportActionID: ACTION_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            message: {
                IOUTransactionID: TRANSACTION_ID,
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
            },
            created: `${tomorrow.toISOString().slice(0, 10)} 12:00:00.000`,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[ACTION_ID]: reportAction});

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [
                createMock<Transaction>({
                    transactionID: TRANSACTION_ID,
                }),
            ],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(true);
    });

    it('does not include CANCEL_PAYMENT option for bank payment the backend reports as not cancellable', async () => {
        const report = createMock<Report>({
            canCancelReimbursement: false,
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.BILLING,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            managerID: EMPLOYEE_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.TEAM,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
        });
        const TRANSACTION_ID = 'transaction_id';
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const ACTION_ID = 'action_id';
        const reportAction = createMock<ReportAction>({
            reportActionID: ACTION_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            message: {
                IOUTransactionID: TRANSACTION_ID,
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
            },
            created: '2026-01-01 12:00:00.000',
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[ACTION_ID]: reportAction});

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [
                createMock<Transaction>({
                    transactionID: TRANSACTION_ID,
                }),
            ],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(false);
    });

    it('includes CANCEL_PAYMENT option for the sender of a P2P wallet payment waiting on the receiver wallet', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.IOU,
            ownerAccountID: RECEIVER_ACCOUNT_ID,
            managerID: SENDER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            isWaitingOnBankAccount: true,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const ACTION_ID = 'action_id';
        const reportAction = createMock<ReportAction>({
            reportActionID: ACTION_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            message: {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
            },
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[ACTION_ID]: reportAction});

        const result = getSecondaryReportActions({
            currentUserLogin: SENDER_EMAIL,
            currentUserAccountID: SENDER_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy: undefined,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(true);
    });

    it('excludes CANCEL_PAYMENT option for the receiver of a P2P wallet payment waiting on the receiver wallet', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.IOU,
            ownerAccountID: RECEIVER_ACCOUNT_ID,
            managerID: SENDER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            isWaitingOnBankAccount: true,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const ACTION_ID = 'action_id';
        const reportAction = createMock<ReportAction>({
            reportActionID: ACTION_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            message: {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
            },
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[ACTION_ID]: reportAction});

        const result = getSecondaryReportActions({
            currentUserLogin: RECEIVER_EMAIL,
            currentUserAccountID: RECEIVER_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy: undefined,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(false);
    });

    it('excludes CANCEL_PAYMENT option for a P2P payment sent elsewhere (not via wallet)', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.IOU,
            ownerAccountID: RECEIVER_ACCOUNT_ID,
            managerID: SENDER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            isWaitingOnBankAccount: true,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const ACTION_ID = 'action_id';
        const reportAction = createMock<ReportAction>({
            reportActionID: ACTION_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            message: {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
            },
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[ACTION_ID]: reportAction});

        const result = getSecondaryReportActions({
            currentUserLogin: SENDER_EMAIL,
            currentUserAccountID: SENDER_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy: undefined,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(false);
    });

    it('excludes CANCEL_PAYMENT option for a P2P wallet payment no longer waiting on the receiver wallet', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.IOU,
            ownerAccountID: RECEIVER_ACCOUNT_ID,
            managerID: SENDER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            isWaitingOnBankAccount: false,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const ACTION_ID = 'action_id';
        const reportAction = createMock<ReportAction>({
            reportActionID: ACTION_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            message: {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
            },
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[ACTION_ID]: reportAction});

        const result = getSecondaryReportActions({
            currentUserLogin: SENDER_EMAIL,
            currentUserAccountID: SENDER_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy: undefined,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(false);
    });

    it('includes RECEIVED_PAYMENT option for approved expense report submitter with reimbursable spend', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            total: -100,
            nonReimbursableTotal: 0,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: undefined,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions: [],
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.RECEIVED_PAYMENT)).toBe(true);
    });

    it('includes RECEIVED_PAYMENT option for negative expense report even when non-reimbursable total matches total', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            total: -100,
            nonReimbursableTotal: -100,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: undefined,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions: [],
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.RECEIVED_PAYMENT)).toBe(true);
    });

    it('does not include RECEIVED_PAYMENT option for admin', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            total: -100,
            nonReimbursableTotal: 0,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: undefined,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions: [],
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.RECEIVED_PAYMENT)).toBe(false);
    });

    it('include RECEIVED_PAYMENT option when payments are disabled', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            total: -100,
            nonReimbursableTotal: 0,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: undefined,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions: [],
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.RECEIVED_PAYMENT)).toBe(true);
    });

    it('does not include RECEIVED_PAYMENT option when a bank payment action exists', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            total: -100,
            nonReimbursableTotal: 0,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
        });
        const reportAction = createMock<ReportAction>({
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            originalMessage: {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
            },
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: undefined,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions: [reportAction],
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.RECEIVED_PAYMENT)).toBe(false);
    });

    it('does not include RECEIVED_PAYMENT option when the report has held expenses', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            total: -100,
            nonReimbursableTotal: 0,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
        });
        const heldTransaction = createMock<Transaction>({
            comment: {
                hold: '2026-05-09 00:00:00',
            },
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: undefined,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [heldTransaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions: [],
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.RECEIVED_PAYMENT)).toBe(false);
    });

    it('includes RECEIVED_PAYMENT option when only pay-elsewhere action exists', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            total: -100,
            nonReimbursableTotal: 0,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
        });
        const reportAction = createMock<ReportAction>({
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            originalMessage: {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
            },
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: undefined,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions: [reportAction],
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.RECEIVED_PAYMENT)).toBe(true);
    });

    it('includes RECEIVED_PAYMENT for submitter on Outstanding (Processing) report in Submit workspace', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            total: -100,
            nonReimbursableTotal: 0,
        });
        const policy = createMock<Policy>({
            type: CONST.POLICY.TYPE.SUBMIT,
            role: CONST.POLICY.ROLE.EDITOR,
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions: [],
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.RECEIVED_PAYMENT)).toBe(true);
    });

    it('does not include RECEIVED_PAYMENT when current user did not submit the report (Submit workspace)', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: MANAGER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            total: -100,
            nonReimbursableTotal: 0,
        });
        const policy = createMock<Policy>({
            type: CONST.POLICY.TYPE.SUBMIT,
            role: CONST.POLICY.ROLE.EDITOR,
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions: [],
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.RECEIVED_PAYMENT)).toBe(false);
    });

    it('does not include RECEIVED_PAYMENT for submitter on Submit workspace report waiting on bank account', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            total: -100,
            nonReimbursableTotal: 0,
            isWaitingOnBankAccount: true,
        });
        const policy = createMock<Policy>({
            type: CONST.POLICY.TYPE.SUBMIT,
            role: CONST.POLICY.ROLE.EDITOR,
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions: [],
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.RECEIVED_PAYMENT)).toBe(false);
    });

    it('does not include RECEIVED_PAYMENT for submitter on Submit workspace report with held expenses', () => {
        const heldTransaction = createMock<Transaction>({
            transactionID: '1',
            comment: {hold: 'hold-id'},
        });
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            total: -100,
            nonReimbursableTotal: 0,
        });
        const policy = createMock<Policy>({
            type: CONST.POLICY.TYPE.SUBMIT,
            role: CONST.POLICY.ROLE.EDITOR,
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [heldTransaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions: [],
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.RECEIVED_PAYMENT)).toBe(false);
    });

    it('does not include RECEIVED_PAYMENT for submitter on Outstanding report in non-Submit workspace', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            total: -100,
            nonReimbursableTotal: 0,
        });
        const policy = createMock<Policy>({
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.USER,
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions: [],
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.RECEIVED_PAYMENT)).toBe(false);
    });

    describe('CANCEL_PAYMENT for undoing a Received payment confirmation on a Submit workspace', () => {
        const PAY_ACTION_ID = 'received_payment_action_id';

        // Submit workspaces are created with payments turned off, so nobody passes the payer checks there.
        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.SUBMIT,
            role: CONST.POLICY.ROLE.EDITOR,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
        });
        const paidReport = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID: POLICY_ID,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: MANAGER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
        });

        function buildPayAction(isSubmitterMarkedPaymentReceived: boolean): ReportAction {
            return createMock<ReportAction>({
                reportActionID: PAY_ACTION_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                actorAccountID: EMPLOYEE_ACCOUNT_ID,
                message: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE, isSubmitterMarkedPaymentReceived},
                created: '2026-01-01 00:00:00.000',
            });
        }

        // Another member paying the report elsewhere, an hour before the submitter's confirmation
        const otherMemberPayAction = createMock<ReportAction>({
            reportActionID: 'other_member_pay_action_id',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            actorAccountID: MANAGER_ACCOUNT_ID,
            message: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE},
            created: '2025-12-31 22:00:00.000',
        });

        async function getActions(report: Report, payAction: ReportAction, viewerPolicy: Policy = policy, earlierActions: ReportAction[] = []) {
            // beforeEach's Onyx.clear isn't awaited, so clear again before seeding the actions read from Onyx.
            await Onyx.clear();
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                ...Object.fromEntries(earlierActions.map((action) => [action.reportActionID, action])),
                [PAY_ACTION_ID]: payAction,
            });
            await waitForBatchedUpdates();

            return getSecondaryReportActions({
                currentUserLogin: EMPLOYEE_EMAIL,
                currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
                submitterLogin: EMPLOYEE_EMAIL,
                managerLogin: undefined,
                report,
                chatReport,
                reportTransactions: [],
                originalTransaction: createMock<Transaction>({}),
                violations: {},
                bankAccountList: {},
                policy: viewerPolicy,
                reportActions: [...earlierActions, payAction],
                rules: undefined,
                cardList: undefined,
                policyApprovalRules: undefined,
            });
        }

        it('includes CANCEL_PAYMENT for the submitter whose own confirmation paid the report', async () => {
            // Given a Submit workspace report the submitter marked paid with Received payment
            // When the submitter opens the More menu
            const result = await getActions(paidReport, buildPayAction(true));

            // Then they can undo the confirmation, since nobody else can cancel a payment on a Submit workspace
            expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(true);
        });

        it('does not include CANCEL_PAYMENT when the latest payment is not a Received payment confirmation', async () => {
            // Given a Submit workspace report whose latest payment was not the submitter's confirmation
            // When the submitter opens the More menu
            const result = await getActions(paidReport, buildPayAction(false));

            // Then Cancel is hidden, because Auth only lets the submitter undo their own confirmation
            expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(false);
        });

        it('does not include CANCEL_PAYMENT when someone else paid the report before the submitter confirmed it', async () => {
            // Given a report another member paid, which the submitter then also confirmed with Received payment
            // When the submitter opens the More menu
            const result = await getActions(paidReport, buildPayAction(true), policy, [otherMemberPayAction]);

            // Then Cancel is hidden, because undoing the report would leave the other member's payment in place
            expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(false);
        });

        it('includes CANCEL_PAYMENT when the other payment was canceled before the submitter confirmed', async () => {
            // Given a report whose earlier payment by another member was canceled before the submitter's confirmation
            const cancellationAction = createMock<ReportAction>({
                reportActionID: 'cancellation_action_id',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED,
                created: '2025-12-31 23:00:00.000',
            });

            // When the submitter opens the More menu
            const result = await getActions(paidReport, buildPayAction(true), policy, [otherMemberPayAction, cancellationAction]);

            // Then they can undo the confirmation, because the canceled payment no longer counts
            expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(true);
        });

        it('does not include CANCEL_PAYMENT when another member marked the report reimbursed without a pay action', async () => {
            // Given a report an admin marked reimbursed in Expensify Classic, which writes no pay action, before the submitter confirmed it
            const markedReimbursedAction = createMock<ReportAction>({
                reportActionID: 'marked_reimbursed_action_id',
                actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
                actorAccountID: MANAGER_ACCOUNT_ID,
                created: '2025-12-31 22:00:00.000',
            });

            // When the submitter opens the More menu
            const result = await getActions(paidReport, buildPayAction(true), policy, [markedReimbursedAction]);

            // Then Cancel is hidden, because Auth counts that as another member's payment
            expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(false);
        });

        it('keeps CANCEL_PAYMENT after an undo that failed', async () => {
            // Given a report whose undo failed, leaving the failed cancellation in the history after the confirmation
            const failedCancellationAction = createMock<ReportAction>({
                reportActionID: 'failed_cancellation_action_id',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED,
                created: '2026-01-01 01:00:00.000',
                errors: {cancelFailed: 'Cancel failed'},
            });

            // When the submitter opens the More menu
            const result = await getActions(paidReport, buildPayAction(true), policy, [failedCancellationAction]);

            // Then they can try again, because Auth never saved the failed cancellation
            expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(true);
        });

        it('does not include CANCEL_PAYMENT for someone other than the submitter', async () => {
            // Given a Submit workspace report that another member submitted and confirmed as paid
            // When the current user, who isn't the submitter, opens the More menu
            const result = await getActions({...paidReport, ownerAccountID: MANAGER_ACCOUNT_ID}, buildPayAction(true));

            // Then Cancel is hidden, because only the submitter can undo their confirmation
            expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(false);
        });

        it('does not include CANCEL_PAYMENT for the approver the report was submitted to', async () => {
            // Given a Submit workspace report another member submitted to the current user and then confirmed as paid
            const reportSubmittedToViewer = {...paidReport, ownerAccountID: MANAGER_ACCOUNT_ID, managerID: EMPLOYEE_ACCOUNT_ID};

            // When the approver opens the More menu
            const result = await getActions(reportSubmittedToViewer, {...buildPayAction(true), actorAccountID: MANAGER_ACCOUNT_ID});

            // Then Cancel is hidden, because Submit workspaces have payments turned off and Auth rejects anyone but the submitter
            expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(false);
        });

        it('does not include RECEIVED_PAYMENT once the submitter confirmed it', async () => {
            // Given a Submit workspace report the submitter already marked paid with Received payment
            // When the submitter opens the More menu
            const result = await getActions(paidReport, buildPayAction(true));

            // Then Received payment is hidden, because the report doesn't need confirming again
            expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.RECEIVED_PAYMENT)).toBe(false);
        });

        it('includes RECEIVED_PAYMENT when another member marked the report paid', async () => {
            // Given a report another member paid elsewhere, which the submitter hasn't confirmed
            // When the submitter opens the More menu
            const result = await getActions(paidReport, otherMemberPayAction);

            // Then they can still confirm they received the payment
            expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.RECEIVED_PAYMENT)).toBe(true);
        });

        it('includes RECEIVED_PAYMENT again once the confirmation was undone', async () => {
            // Given a report approved on another workspace whose confirmation was undone, returning it to Approved
            const cancellationAction = createMock<ReportAction>({
                reportActionID: 'cancellation_action_id',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED,
                created: '2026-01-01 01:00:00.000',
            });
            const approvedReport = {...paidReport, statusNum: CONST.REPORT.STATUS_NUM.APPROVED};

            // When the submitter opens the More menu
            const result = await getActions(approvedReport, buildPayAction(true), policy, [cancellationAction]);

            // Then they can confirm it again, because the undo canceled the earlier confirmation
            expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.RECEIVED_PAYMENT)).toBe(true);
        });

        it('does not include CANCEL_PAYMENT once the confirmation has been undone', async () => {
            // Given a Submit workspace report that is Outstanding again after its confirmation was undone
            // When the submitter opens the More menu
            const result = await getActions({...paidReport, stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED}, buildPayAction(true));

            // Then Cancel is hidden, because the old pay action stays in the history after the cancellation
            expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(false);
        });

        it('does not include CANCEL_PAYMENT for a submitter on an archived Submit workspace', async () => {
            // Given a Submit workspace that has been deleted
            // When the submitter opens the More menu on a report they confirmed as paid
            const result = await getActions(paidReport, buildPayAction(true), {...policy, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});

            // Then Cancel is hidden, because Auth rejects the undo on archived workspaces
            expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT)).toBe(false);
        });
    });

    it('does not include RECEIVED_PAYMENT when report has only non-reimbursable expenses and policy prevents paying non reimbursable reports ', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            total: -100,
            nonReimbursableTotal: -100,
        });
        const transaction = createMock<Transaction>({
            transactionID: 'TRANSACTION_ID_932',
            comment: {},
            reimbursable: false,
        });
        const policy = createMock<Policy>({
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.USER,
            preventPayoutNonReimbursableReports: true,
        });

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions: [],
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.RECEIVED_PAYMENT)).toBe(false);
    });

    it('includes HOLD option ', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });

        const transaction = createMock<Transaction>({
            transactionID: 'TRANSACTION_ID_R14932',
            comment: {},
        });
        const policy = createMock<Policy>({});

        jest.spyOn(ReportUtils, 'canHoldUnholdReportAction').mockReturnValueOnce({canHoldRequest: true, canUnholdRequest: true});
        jest.spyOn(ReportUtils, 'isAwaitingFirstLevelApproval').mockReturnValueOnce(true);
        jest.spyOn(ReportActionsUtils, 'getOneTransactionThreadReportID').mockReturnValueOnce(originalMessageR14932.IOUTransactionID);
        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions: [actionR14932],
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.HOLD)).toBe(true);
    });

    it('passes the report actions to the hold check, so it reads the forward since the last submit from them', () => {
        // Given a submitted expense report with one expense, and the report actions the caller already holds
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });
        const transaction = createMock<Transaction>({transactionID: 'TRANSACTION_ID_R14932', comment: {}});
        const policy = createMock<Policy>({});
        const reportActions = [actionR14932];
        const canHoldSpy = jest.spyOn(ReportUtils, 'canHoldUnholdReportAction').mockReturnValueOnce({canHoldRequest: true, canUnholdRequest: true});
        jest.spyOn(ReportActionsUtils, 'getOneTransactionThreadReportID').mockReturnValueOnce(originalMessageR14932.IOUTransactionID);

        // When the secondary actions are built
        getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: MANAGER_EMAIL,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        // Then the hold check gets those same actions instead of reading the report's actions from Onyx
        expect(canHoldSpy).toHaveBeenCalledWith(report, actionR14932, undefined, transaction, policy, EMPLOYEE_ACCOUNT_ID, undefined, EMPLOYEE_EMAIL, MANAGER_EMAIL, reportActions);
    });

    it('does not include HOLD option for submitter after first approval', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });

        const transaction = createMock<Transaction>({
            transactionID: 'TRANSACTION_ID_R14932',
            comment: {},
        });
        const policy = createMock<Policy>({});

        jest.spyOn(ReportUtils, 'canHoldUnholdReportAction').mockReturnValueOnce({canHoldRequest: false, canUnholdRequest: false});
        jest.spyOn(ReportActionsUtils, 'getOneTransactionThreadReportID').mockReturnValueOnce(originalMessageR14932.IOUTransactionID);
        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions: [actionR14932],
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.HOLD)).toBe(false);
    });

    it('includes HOLD option for a non-admin expense creator while the report awaits its first approver', async () => {
        // Given a submitted expense report whose first approver is its manager, a member whose personal details aren't stored
        const TRANSACTION_ID = 'TRANSACTION_ID';
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: MANAGER_ACCOUNT_ID,
            policyID: POLICY_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });
        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.USER,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            approver: MANAGER_EMAIL,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);

        // And a single expense the current user created, without admin rights on the workspace
        const transaction = createMock<Transaction>({transactionID: TRANSACTION_ID, reportID: REPORT_ID, comment: {}});
        const iouAction = createMock<ReportAction>({
            reportActionID: 'IOU_ACTION_ID',
            reportID: REPORT_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            actorAccountID: EMPLOYEE_ACCOUNT_ID,
            childReportID: 'TRANSACTION_THREAD_REPORT_ID',
            childType: CONST.REPORT.TYPE.CHAT,
            message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: '$1.00 expense', text: '$1.00 expense'}],
            originalMessage: {
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                IOUTransactionID: TRANSACTION_ID,
                amount: 100,
                currency: CONST.CURRENCY.USD,
            },
        });
        const isPolicyAdminMock = jest.mocked(jest.requireMock<typeof PolicyUtils>('@libs/PolicyUtils').isPolicyAdmin);
        isPolicyAdminMock.mockReturnValue(false);

        // When building the report's secondary actions with the manager login
        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: MANAGER_EMAIL,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions: [iouAction],
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        isPolicyAdminMock.mockReturnValue(true);

        // Then Hold is offered, because the passed manager login matches the first approver
        expect(result).toContain(CONST.REPORT.SECONDARY_ACTIONS.HOLD);
    });

    it('does not include HOLD option for action owner on open expense report when expense is already on hold', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });

        const transaction = createMock<Transaction>({
            transactionID: 'TRANSACTION_ID_R14932',
            comment: {
                hold: 'REPORT_ACTION_ID',
            },
        });
        const policy = createMock<Policy>({});

        jest.spyOn(ReportUtils, 'canHoldUnholdReportAction').mockReturnValueOnce({canHoldRequest: false, canUnholdRequest: true});
        jest.spyOn(ReportUtils, 'isActionCreator').mockReturnValue(true);
        jest.spyOn(ReportActionsUtils, 'getOneTransactionThreadReportID').mockReturnValueOnce(originalMessageR14932.IOUTransactionID);
        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: undefined,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions: [actionR14932],
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.HOLD)).toBe(false);
    });

    it('does not include CHANGE_WORKSPACE option for submitted IOU report and manager being the payer of the new policy', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.IOU,
            ownerAccountID: MANAGER_ACCOUNT_ID,
            managerID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });
        const personalDetails = {
            [EMPLOYEE_ACCOUNT_ID]: {login: EMPLOYEE_EMAIL},
            [MANAGER_ACCOUNT_ID]: {login: MANAGER_EMAIL},
        };
        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.TEAM,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            employeeList: {
                [EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
                [MANAGER_EMAIL]: {email: MANAGER_EMAIL, role: CONST.POLICY.ROLE.USER},
            },
        });
        const policies = {[`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`]: policy};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.merge(ONYXKEYS.SESSION, {email: EMPLOYEE_EMAIL, accountID: EMPLOYEE_ACCOUNT_ID});
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            policies,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CHANGE_WORKSPACE)).toBe(false);
    });

    it('includes CHANGE_WORKSPACE option for open expense report submitter', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
        });

        const personalDetails = {
            [ADMIN_ACCOUNT_ID]: {login: ADMIN_EMAIL},
            [MANAGER_ACCOUNT_ID]: {login: MANAGER_EMAIL},
        };

        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.ADMIN,
            employeeList: {
                [ADMIN_EMAIL]: {email: ADMIN_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
                [EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.USER},
            },
        });
        const policies = {[`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`]: policy};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.merge(ONYXKEYS.SESSION, {email: EMPLOYEE_EMAIL, accountID: EMPLOYEE_ACCOUNT_ID});
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            policies,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CHANGE_WORKSPACE)).toBe(true);
    });

    it('includes CHANGE_WORKSPACE option for submitter, submitted report without approvals', async () => {
        const oldPolicy = createMock<Policy>({
            id: OLD_POLICY_ID,
            type: CONST.POLICY.TYPE.TEAM,
            approver: MANAGER_EMAIL,
            role: CONST.POLICY.ROLE.USER,
            employeeList: {
                [MANAGER_EMAIL]: {email: MANAGER_EMAIL, role: CONST.POLICY.ROLE.USER},
                [EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.USER},
            },
        });

        const newPolicy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.USER,
            employeeList: {
                [MANAGER_EMAIL]: {email: MANAGER_EMAIL, role: CONST.POLICY.ROLE.USER},
                [EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.USER},
            },
        });

        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: MANAGER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            policyID: oldPolicy.id,
        });

        const personalDetails = {
            [EMPLOYEE_ACCOUNT_ID]: {login: EMPLOYEE_EMAIL},
            [MANAGER_ACCOUNT_ID]: {login: MANAGER_EMAIL, accountID: MANAGER_ACCOUNT_ID},
        };

        const policies = {[`${ONYXKEYS.COLLECTION.POLICY}${OLD_POLICY_ID}`]: oldPolicy, [`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`]: newPolicy};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${OLD_POLICY_ID}`, oldPolicy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, newPolicy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.merge(ONYXKEYS.SESSION, {email: EMPLOYEE_EMAIL, accountID: EMPLOYEE_ACCOUNT_ID});
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy: oldPolicy,
            policies,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CHANGE_WORKSPACE)).toBe(true);
    });

    it('includes CHANGE_WORKSPACE option for approver', async () => {
        const oldPolicy = createMock<Policy>({
            id: OLD_POLICY_ID,
            type: CONST.POLICY.TYPE.TEAM,
            approver: APPROVER_EMAIL,
            role: CONST.POLICY.ROLE.USER,
            employeeList: {
                [APPROVER_EMAIL]: {email: APPROVER_EMAIL, role: CONST.POLICY.ROLE.USER},
                [EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.USER},
            },
        });

        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: APPROVER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            policyID: oldPolicy.id,
        });

        const personalDetails = {
            [EMPLOYEE_ACCOUNT_ID]: {login: EMPLOYEE_EMAIL},
            [APPROVER_ACCOUNT_ID]: {login: APPROVER_EMAIL, accountID: APPROVER_ACCOUNT_ID},
        };

        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.TEAM,
            approver: APPROVER_EMAIL,
            role: CONST.POLICY.ROLE.USER,
            employeeList: {
                [APPROVER_EMAIL]: {email: APPROVER_EMAIL, role: CONST.POLICY.ROLE.USER},
                [EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.USER},
            },
        });
        const policies = {[`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`]: policy, [`${ONYXKEYS.COLLECTION.POLICY}${OLD_POLICY_ID}`]: oldPolicy};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${OLD_POLICY_ID}`, oldPolicy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.merge(ONYXKEYS.SESSION, {email: APPROVER_EMAIL, accountID: APPROVER_ACCOUNT_ID});
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            policies,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CHANGE_WORKSPACE)).toBe(true);
    });

    it('includes CHANGE_WORKSPACE option for admin', async () => {
        const oldPolicy = createMock<Policy>({
            id: OLD_POLICY_ID,
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.ADMIN,
            employeeList: {
                [ADMIN_EMAIL]: {email: ADMIN_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
                [EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.USER},
            },
        });

        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: MANAGER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            policyID: oldPolicy.id,
        });

        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.ADMIN,
            employeeList: {
                [ADMIN_EMAIL]: {email: ADMIN_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
                [EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.USER},
            },
        });
        const policies = {[`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`]: policy, [`${ONYXKEYS.COLLECTION.POLICY}${OLD_POLICY_ID}`]: oldPolicy};

        const personalDetails = {
            [EMPLOYEE_ACCOUNT_ID]: {login: EMPLOYEE_EMAIL},
            [ADMIN_ACCOUNT_ID]: {login: ADMIN_EMAIL},
            [MANAGER_ACCOUNT_ID]: {login: MANAGER_EMAIL},
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${OLD_POLICY_ID}`, oldPolicy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.merge(ONYXKEYS.SESSION, {email: ADMIN_EMAIL, accountID: ADMIN_ACCOUNT_ID});
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            policies,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CHANGE_WORKSPACE)).toBe(true);
    });

    it('includes DELETE option for expense report submitter', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
        });
        const policy = createMock<Policy>({});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [createMock<Transaction>({})],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DELETE)).toBe(true);
    });

    it('replaces SPLIT with DELETE for per diem split expenses in the more menu', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            policyID: POLICY_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: EMPLOYEE_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
        });
        const transaction = createMock<Transaction>({
            transactionID: SPLIT_TRANSACTION_ID,
            reportID: REPORT_ID,
            status: CONST.TRANSACTION.STATUS.POSTED,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
            comment: {
                originalTransactionID: ORIGINAL_TRANSACTION_ID,
                source: CONST.IOU.TYPE.SPLIT,
            },
        });
        const originalTransaction = createMock<Transaction>({
            transactionID: ORIGINAL_TRANSACTION_ID,
            amount: 20,
            merchant: 'Merchant',
            created: '2025-01-01',
            iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
            comment: {
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                },
            },
        });
        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.TEAM,
            employeeList: {
                [EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.USER},
            },
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: undefined,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction,
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SPLIT)).toBe(false);
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DELETE)).toBe(true);
    });

    it("keeps SPLIT and DELETE separate when an admin can delete another submitter's draft report", async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            policyID: POLICY_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: EMPLOYEE_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
        });
        const transaction = createMock<Transaction>({
            transactionID: SPLIT_TRANSACTION_ID,
            reportID: REPORT_ID,
            status: CONST.TRANSACTION.STATUS.POSTED,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
            comment: {
                originalTransactionID: ORIGINAL_TRANSACTION_ID,
                source: CONST.IOU.TYPE.SPLIT,
            },
        });
        const originalTransaction = createMock<Transaction>({
            transactionID: ORIGINAL_TRANSACTION_ID,
            amount: 20,
            merchant: 'Merchant',
            created: '2025-01-01',
            iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
            comment: {
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                },
            },
        });
        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.ADMIN,
            employeeList: {
                [ADMIN_EMAIL]: {email: ADMIN_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
                [EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.USER},
            },
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryReportActions({
            currentUserLogin: ADMIN_EMAIL,
            currentUserAccountID: ADMIN_ACCOUNT_ID,
            submitterLogin: EMPLOYEE_EMAIL,
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction,
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SPLIT)).toBe(true);
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DELETE)).toBe(true);
    });

    it('includes DELETE option for invoice report submitter when total is zero', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.INVOICE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            total: 0,
        });

        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryTransactionThreadActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            parentReport: report,
            parentReportOwnerLogin: undefined,
            parentReportManagerLogin: undefined,
            parentReportActions: undefined,
            parentReportTransactions: [],
            reportTransaction: createMock<Transaction>({}),
            reportAction: undefined,
            originalTransaction: createMock<Transaction>({}),
            policy,
            isChatReportArchived: false,
            rules: undefined,
            cardList: undefined,
        });

        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DELETE)).toBe(true);
    });

    it('includes DELETE option for owner of unreported transaction', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
        });

        const TRANSACTION_ID = 'TRANSACTION_ID';

        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
        });

        const reportActions = createMock<ReportAction[]>([
            {
                reportActionID: '1',
                reportID: String(REPORT_ID),
                actorAccountID: EMPLOYEE_ACCOUNT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {
                    IOUTransactionID: TRANSACTION_ID,
                },
            },
        ]);

        const policy = createMock<Policy>({});

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DELETE)).toBe(true);
    });

    it('includes DELETE option for owner of single processing IOU transaction', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.IOU,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
        });

        const TRANSACTION_ID = 'TRANSACTION_ID';

        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            reportID: REPORT_ID,
        });

        const reportActions = createMock<ReportAction[]>([
            {
                reportActionID: '1',
                reportID: REPORT_ID,
                actorAccountID: EMPLOYEE_ACCOUNT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {
                    IOUTransactionID: TRANSACTION_ID,
                },
            },
        ]);

        const policy = createMock<Policy>({});

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DELETE)).toBe(true);
    });

    it('does not include DELETE option for IOU report', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.IOU,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
        });

        const TRANSACTION_ID = 'TRANSACTION_ID';
        const TRANSACTION_ID_2 = 'TRANSACTION_ID_2';

        const transaction1 = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            reportID: REPORT_ID,
        });

        const transaction2 = createMock<Transaction>({
            transactionID: TRANSACTION_ID_2,
            reportID: REPORT_ID,
        });

        const reportActions = createMock<ReportAction[]>([
            {
                reportActionID: '1',
                reportID: REPORT_ID,
                actorAccountID: EMPLOYEE_ACCOUNT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {
                    IOUTransactionID: TRANSACTION_ID,
                },
            },
            {
                reportActionID: '2',
                reportID: REPORT_ID,
                actorAccountID: EMPLOYEE_ACCOUNT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {
                    IOUTransactionID: TRANSACTION_ID_2,
                },
            },
        ]);

        const policy = createMock<Policy>({});

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction1, transaction2],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DELETE)).toBe(false);
    });

    it('includes DELETE option for owner of single processing expense transaction which is not forwarded', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: APPROVER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            policyID: POLICY_ID,
        });

        const TRANSACTION_ID = 'TRANSACTION_ID';

        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            reportID: REPORT_ID,
        });

        const policy = createMock<Policy>({
            id: POLICY_ID,
            employeeList: {
                [EMPLOYEE_EMAIL]: {
                    email: EMPLOYEE_EMAIL,
                    submitsTo: APPROVER_EMAIL,
                },
            },
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: APPROVER_EMAIL,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DELETE)).toBe(true);
    });

    it('includes DELETE option for owner of processing expense report which is not forwarded', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: APPROVER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            policyID: POLICY_ID,
        });

        const TRANSACTION_ID = 'TRANSACTION_ID';
        const TRANSACTION_ID_2 = 'TRANSACTION_ID_2';

        const transaction1 = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            reportID: REPORT_ID,
        });

        const transaction2 = createMock<Transaction>({
            transactionID: TRANSACTION_ID_2,
            reportID: REPORT_ID,
        });

        const policy = createMock<Policy>({
            id: POLICY_ID,
            employeeList: {
                [EMPLOYEE_EMAIL]: {
                    email: EMPLOYEE_EMAIL,
                    submitsTo: APPROVER_EMAIL,
                },
            },
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: APPROVER_EMAIL,
            report,
            chatReport,
            reportTransactions: [transaction1, transaction2],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DELETE)).toBe(true);
    });

    it('does not includes DELETE option for report that has been forwarded', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: MANAGER_ACCOUNT_ID,
            policyID: POLICY_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
        });

        const TRANSACTION_ID = 'TRANSACTION_ID';

        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            reportID: REPORT_ID,
        });

        const policy = createMock<Policy>({
            id: POLICY_ID,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            approver: APPROVER_EMAIL,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: MANAGER_EMAIL,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DELETE)).toBe(false);
    });

    it('does not include DELETE option for corporate liability card transaction', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
        });

        const TRANSACTION_ID = 'TRANSACTION_ID';

        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            reportID: REPORT_ID,
            managedCard: true,
            comment: {
                liabilityType: CONST.TRANSACTION.LIABILITY_TYPE.RESTRICT,
            },
        });

        const policy = createMock<Policy>({});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DELETE)).toBe(false);
    });

    it('does not include DELETE option for unreported card expense imported with deleting disabled', async () => {
        // Given the unreported card expense imported with deleting disabled
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
        });

        const TRANSACTION_ID = 'TRANSACTION_ID';

        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            managedCard: true,
            comment: {
                liabilityType: CONST.TRANSACTION.LIABILITY_TYPE.RESTRICT,
            },
        });

        const reportActions = createMock<ReportAction[]>([
            {
                reportActionID: '1',
                reportID: String(REPORT_ID),
                actorAccountID: EMPLOYEE_ACCOUNT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {
                    IOUTransactionID: TRANSACTION_ID,
                },
            },
        ]);

        const policy = createMock<Policy>({});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        // Then it should return false since the unreported card expense is imported with deleting disabled
        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DELETE)).toBe(false);
    });

    it('include DELETE option for demo transaction', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
        });

        const TRANSACTION_ID = 'TRANSACTION_ID';

        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            reportID: REPORT_ID,
            comment: {
                isDemoTransaction: true,
            },
        });

        const policy = createMock<Policy>({
            id: POLICY_ID,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            approver: APPROVER_EMAIL,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DELETE)).toBe(true);
    });

    it('includes REMOVE HOLD option for admin if he is the holder and primary action is not REMOVE HOLD', () => {
        const report = createMock<Report>({});
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
        });
        const reportTransactions = createMock<Transaction[]>([
            {
                comment: {
                    hold: 'REPORT_ACTION_ID',
                },
            },
        ]);

        jest.spyOn(ReportActionsUtils, 'getOneTransactionThreadReportID').mockReturnValue(originalMessageR14932.IOUTransactionID);
        jest.spyOn(ReportUtils, 'isHoldCreator').mockReturnValue(false);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions,
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result).toContain(CONST.REPORT.SECONDARY_ACTIONS.REMOVE_HOLD);
    });

    it('does not include REMOVE HOLD option for closed reports with transactions on hold', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
        });
        const reportTransactions = createMock<Transaction[]>([
            {
                comment: {
                    hold: 'REPORT_ACTION_ID',
                },
            },
        ]);

        jest.spyOn(ReportActionsUtils, 'getOneTransactionThreadReportID').mockReturnValue(originalMessageR14932.IOUTransactionID);
        jest.spyOn(ReportUtils, 'isHoldCreator').mockReturnValue(false);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions,
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result).not.toContain(CONST.REPORT.SECONDARY_ACTIONS.REMOVE_HOLD);
    });

    it('include DUPLICATE option for single-transaction expense report', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
        });

        const TRANSACTION_ID = 'TRANSACTION_ID';

        const transaction1 = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            reportID: REPORT_ID,
        });

        const reportActions = createMock<ReportAction[]>([
            {
                reportActionID: '1',
                reportID: REPORT_ID,
                actorAccountID: EMPLOYEE_ACCOUNT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {
                    IOUTransactionID: TRANSACTION_ID,
                },
            },
        ]);

        const policy = createMock<Policy>({});

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction1],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_EXPENSE)).toBe(true);
    });

    it('does not include DUPLICATE option if there are no transactions', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        const policy = createMock<Policy>({
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {
                enabled: true,
            },
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            violations: {},
            bankAccountList: {},
            originalTransaction: createMock<Transaction>({}),
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_EXPENSE)).toBe(false);
    });

    it('does not include DUPLICATE option for expense report with multiple transactions', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
        });

        const TRANSACTION_ID = 'TRANSACTION_ID';
        const TRANSACTION_ID_2 = 'TRANSACTION_ID_2';

        const transaction1 = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            reportID: REPORT_ID,
        });

        const transaction2 = createMock<Transaction>({
            transactionID: TRANSACTION_ID_2,
            reportID: REPORT_ID,
        });

        const reportActions = createMock<ReportAction[]>([
            {
                reportActionID: '1',
                reportID: REPORT_ID,
                actorAccountID: EMPLOYEE_ACCOUNT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {
                    IOUTransactionID: TRANSACTION_ID,
                },
            },
            {
                reportActionID: '2',
                reportID: REPORT_ID,
                actorAccountID: EMPLOYEE_ACCOUNT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {
                    IOUTransactionID: TRANSACTION_ID_2,
                },
            },
        ]);

        const policy = createMock<Policy>({});

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction1, transaction2],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_EXPENSE)).toBe(false);
    });

    it('does not include DUPLICATE option for card transaction', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
        });

        const TRANSACTION_ID = 'TRANSACTION_ID';

        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            reportID: REPORT_ID,
            managedCard: true,
        });

        const policy = createMock<Policy>({
            id: POLICY_ID,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            approver: APPROVER_EMAIL,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_EXPENSE)).toBe(false);
    });

    it('does not include DUPLICATE option for expenses from other users', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: APPROVER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
        });

        const TRANSACTION_ID = 'TRANSACTION_ID';

        const transaction1 = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            reportID: REPORT_ID,
        });

        const reportActions = createMock<ReportAction[]>([
            {
                reportActionID: '1',
                reportID: REPORT_ID,
                actorAccountID: APPROVER_ACCOUNT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {
                    IOUTransactionID: TRANSACTION_ID,
                },
            },
        ]);

        const policy = createMock<Policy>({});

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction1],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_EXPENSE)).toBe(false);
    });

    it('includes MOVE_EXPENSE option for single expense report when user can move expense', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            policyID: POLICY_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        const transaction = createMock<Transaction>({
            transactionID: originalMessageR14932.IOUTransactionID,
        });
        const reportActions = [actionR14932];
        const policy = createMock<Policy>({});
        const moveExpenseReportNameValuePairs = {
            [`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${REPORT_ID}`]: createMock<ReportNameValuePairs>({}),
        };

        jest.spyOn(ReportUtils, 'canEditFieldOfMoneyRequest').mockReturnValue(true);
        jest.spyOn(ReportUtils, 'canUserPerformWriteAction').mockReturnValue(true);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions,
            moveExpenseReportNameValuePairs,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result).toContain(CONST.REPORT.SECONDARY_ACTIONS.MOVE_EXPENSE);
        expect(ReportUtils.canEditFieldOfMoneyRequest).toHaveBeenCalledWith(
            expect.objectContaining({
                isChatReportArchived: false,
                reportNameValuePairs: moveExpenseReportNameValuePairs,
            }),
        );
    });

    it('does not include MOVE_EXPENSE option when canEditFieldOfMoneyRequest returns false', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            policyID: POLICY_ID,
        });
        const transaction = createMock<Transaction>({
            transactionID: originalMessageR14932.IOUTransactionID,
        });
        const reportActions = [actionR14932];
        const policy = createMock<Policy>({});

        jest.spyOn(ReportUtils, 'canEditFieldOfMoneyRequest').mockReturnValue(false);
        jest.spyOn(ReportUtils, 'canUserPerformWriteAction').mockReturnValue(true);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            reportActions,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result).not.toContain(CONST.REPORT.SECONDARY_ACTIONS.MOVE_EXPENSE);
    });

    it('passes the report actions it was given to canEditFieldOfMoneyRequest when checking MOVE_EXPENSE', () => {
        // Given a single-expense report whose IOU action is found in the passed report actions
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            policyID: POLICY_ID,
        });
        const transaction = createMock<Transaction>({
            transactionID: originalMessageR14932.IOUTransactionID,
        });
        const reportActions = [actionR14932];
        const canEditFieldOfMoneyRequestSpy = jest.spyOn(ReportUtils, 'canEditFieldOfMoneyRequest').mockReturnValue(true);
        jest.spyOn(ReportUtils, 'canUserPerformWriteAction').mockReturnValue(true);

        // When building the secondary actions for the report
        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [transaction],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy: createMock<Policy>({}),
            reportActions,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });

        // Then the same report actions reach canEditFieldOfMoneyRequest, so the forwarded-since-last-submit check inside
        // canEditMoneyRequest reads this report's own history instead of the module-level Onyx cache
        expect(canEditFieldOfMoneyRequestSpy).toHaveBeenCalledWith(expect.objectContaining({reportAction: actionR14932, fieldToEdit: CONST.EDIT_REQUEST_FIELD.REPORT, reportActions}));
        expect(result).toContain(CONST.REPORT.SECONDARY_ACTIONS.MOVE_EXPENSE);
    });
});

describe('getReportAccountingExportActions', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.mocked(getValidConnectedIntegration).mockReturnValue(CONST.POLICY.CONNECTIONS.NAME.NETSUITE);
        jest.mocked(isPreferredExporter).mockReturnValue(true);
        Onyx.clear();
        await Onyx.merge(ONYXKEYS.SESSION, SESSION);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, null);
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[EMPLOYEE_ACCOUNT_ID]: PERSONAL_DETAILS});
    });

    it('returns no accounting options when the user cannot export the report to an integration', () => {
        const report = createMock<Report>({});
        const policy = createMock<Policy>({});

        expect(getReportAccountingExportActions(SESSION.accountID, SESSION.email, report, {}, policy)).toEqual([]);
    });

    it('does not include EXPORT option for invoice reports', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.INVOICE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.QBO]: {},
            },
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getReportAccountingExportActions(SESSION.accountID, SESSION.email, report, {}, policy);
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION)).toBe(false);
    });

    it.each([
        {
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            hasExportError: true,
            role: CONST.POLICY.ROLE.ADMIN,
            connectionName: CONST.POLICY.CONNECTIONS.NAME.QBO,
            expected: true,
        },
        {
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            hasExportError: true,
            role: CONST.POLICY.ROLE.ADMIN,
            connectionName: CONST.POLICY.CONNECTIONS.NAME.QBO,
            expected: true,
        },
        {
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            hasExportError: true,
            role: CONST.POLICY.ROLE.ADMIN,
            connectionName: CONST.POLICY.CONNECTIONS.NAME.QBO,
            expected: false,
        },
        {
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            hasExportError: false,
            role: CONST.POLICY.ROLE.ADMIN,
            connectionName: CONST.POLICY.CONNECTIONS.NAME.QBO,
            expected: false,
        },
        {
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            hasExportError: true,
            role: CONST.POLICY.ROLE.USER,
            connectionName: CONST.POLICY.CONNECTIONS.NAME.QBO,
            expected: false,
        },
        {
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            hasExportError: true,
            role: CONST.POLICY.ROLE.PAYMENTS_ADMIN,
            connectionName: CONST.POLICY.CONNECTIONS.NAME.QBO,
            expected: false,
        },
        {
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            hasExportError: true,
            role: CONST.POLICY.ROLE.USER,
            connectionName: CONST.POLICY.CONNECTIONS.NAME.QBO,
            managerID: SESSION.accountID,
            expected: true,
        },
        {
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            hasExportError: true,
            role: CONST.POLICY.ROLE.ADMIN,
            connectionName: CONST.POLICY.CONNECTIONS.NAME.XERO,
            expected: false,
        },
    ])('offers invoice retry only for failed, submitted QuickBooks invoices with export permission: %j', ({stateNum, hasExportError, role, connectionName, managerID, expected}) => {
        // Given an invoice with the specified export failure, submission state, and permissions
        jest.mocked(getValidConnectedIntegration).mockReturnValue(connectionName);
        jest.mocked(isPreferredExporter).mockReturnValue(false);
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.INVOICE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID,
            stateNum,
            hasExportError,
        });
        const policy = createMock<Policy>({
            id: POLICY_ID,
            role,
            connections: {
                [connectionName]: {config: {autoSync: {enabled: false}}},
            },
        });

        jest.mocked(isPolicyAdmin).withImplementation(
            () => role === CONST.POLICY.ROLE.ADMIN,
            () => {
                // When its accounting actions are built
                const result = getReportAccountingExportActions(SESSION.accountID, SESSION.email, report, {}, policy);

                // Then only authorized retries for submitted QuickBooks invoices are offered
                expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION)).toBe(expected);
            },
        );
    });

    it('includes EXPORT option for expense report with payments enabled', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        });
        const policy = createMock<Policy>({
            id: POLICY_ID,
            role: CONST.POLICY.ROLE.ADMIN,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.QBD]: {}},
        });

        const result = getReportAccountingExportActions(SESSION.accountID, SESSION.email, report, {}, policy);
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION)).toBe(true);
    });

    it('includes EXPORT option for expense report with payments disabled', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.QBD]: {config: {autoSync: {enabled: true}}}},
        });

        const result = getReportAccountingExportActions(SESSION.accountID, SESSION.email, report, {}, policy);
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION)).toBe(true);
    });

    it('includes MARK_AS_EXPORTED option for invoice report sender', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.INVOICE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
        });
        const policy = createMock<Policy>({
            connections: {[CONST.POLICY.CONNECTIONS.NAME.QBD]: {}},
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getReportAccountingExportActions(SESSION.accountID, SESSION.email, report, {}, policy);
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED)).toBe(true);
    });

    it('includes MARK_AS_EXPORTED option for expense report preferred exporter', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        });
        const policy = createMock<Policy>({
            connections: {[CONST.POLICY.CONNECTIONS.NAME.QBD]: {config: {export: {exporter: EMPLOYEE_EMAIL}, autoSync: {enabled: false}}}},
        });

        const result = getReportAccountingExportActions(SESSION.accountID, SESSION.email, report, {}, policy);
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED)).toBe(true);
    });

    it('includes MARK_AS_EXPORTED option for expense report with payments enabled', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.QBD]: {}},
        });

        const result = getReportAccountingExportActions(SESSION.accountID, SESSION.email, report, {}, policy);
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED)).toBe(true);
    });

    it('includes MARK_AS_EXPORTED option for expense report with payments disabled', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        });
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.QBD]: {config: {autoSync: {enabled: true}}}},
        });

        const result = getReportAccountingExportActions(SESSION.accountID, SESSION.email, report, {}, policy);
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED)).toBe(true);
    });

    it('includes MARK_AS_EXPORTED option for expense report preferred exporter', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        });
        const policy = createMock<Policy>({
            connections: {[CONST.POLICY.CONNECTIONS.NAME.QBD]: {config: {export: {exporter: EMPLOYEE_EMAIL}, autoSync: {enabled: false}}}},
        });

        const result = getReportAccountingExportActions(SESSION.accountID, SESSION.email, report, {}, policy);
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED)).toBe(true);
    });

    it('includes MARK_AS_EXPORTED option for expense report preferred exporter when auto-sync is enabled', () => {
        const report: Report = {
            reportID: `${REPORT_ID}`,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        };
        const policy = createQBOPolicy(CONST.POLICY.ROLE.USER, true);

        const result = getReportAccountingExportActions(SESSION.accountID, SESSION.email, report, {}, policy);
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION)).toBe(true);
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED)).toBe(true);
    });

    it('includes EXPORT option for admin when auto-sync is disabled and they are not the designated payer (#95983)', () => {
        jest.mocked(isPreferredExporter).mockReturnValue(false);

        const report: Report = {
            reportID: `${REPORT_ID}`,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        };
        const policy: Policy = {
            ...createQBOPolicy(CONST.POLICY.ROLE.ADMIN, false),
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            reimburser: MANAGER_EMAIL,
            achAccount: {
                bankAccountID: 1,
                reimburser: MANAGER_EMAIL,
                accountNumber: '1234567890',
                routingNumber: '1234567890',
                addressName: 'Test Address',
                bankName: 'Test Bank',
            },
        };

        const result = getReportAccountingExportActions(ADMIN_ACCOUNT_ID, ADMIN_EMAIL, report, {}, policy);
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION)).toBe(true);
    });

    it('does not include EXPORT option for payments admin when auto-sync is disabled', () => {
        // Given an approved expense report on a corporate workspace with QBO connected and a payments admin who is not the preferred exporter
        jest.mocked(isPreferredExporter).mockReturnValue(false);

        const report: Report = {
            reportID: `${REPORT_ID}`,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        };
        const policy: Policy = {
            ...createQBOPolicy(CONST.POLICY.ROLE.PAYMENTS_ADMIN, false, ADMIN_EMAIL),
            type: CONST.POLICY.TYPE.CORPORATE,
        };

        // When computing accounting export actions for the payments admin
        const result = getReportAccountingExportActions(ADMIN_ACCOUNT_ID, ADMIN_EMAIL, report, {}, policy);

        // Then the export option is hidden because payments admins cannot export to an accounting system
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION)).toBe(false);
    });

    it('does not include MARK_AS_EXPORTED option for payments admin when auto-sync is disabled', () => {
        // Given an approved expense report on a corporate workspace with QBO connected and a payments admin who is not the preferred exporter or payer
        jest.mocked(isPreferredExporter).mockReturnValue(false);

        const report: Report = {
            reportID: `${REPORT_ID}`,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        };
        const policy: Policy = {
            ...createQBOPolicy(CONST.POLICY.ROLE.PAYMENTS_ADMIN, false, ADMIN_EMAIL),
            type: CONST.POLICY.TYPE.CORPORATE,
        };

        // When computing accounting export actions for the payments admin
        const result = getReportAccountingExportActions(ADMIN_ACCOUNT_ID, ADMIN_EMAIL, report, {}, policy);

        // Then mark as exported is hidden because payments admins do not have accounting export permission
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED)).toBe(false);
    });

    it('includes EXPORT and MARK_AS_EXPORTED options for integration admin when auto-sync is disabled', () => {
        // Given an approved expense report on a corporate workspace with QBO connected and an integration admin who is not the preferred exporter
        jest.mocked(isPreferredExporter).mockReturnValue(false);

        const report: Report = {
            reportID: `${REPORT_ID}`,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        };
        const policy: Policy = {
            ...createQBOPolicy(CONST.POLICY.ROLE.INTEGRATION_ADMIN, false, ADMIN_EMAIL),
            type: CONST.POLICY.TYPE.CORPORATE,
        };

        // When computing accounting export actions for the integration admin
        const result = getReportAccountingExportActions(ADMIN_ACCOUNT_ID, ADMIN_EMAIL, report, {}, policy);

        // Then both export and mark as exported are included because integration admin has accounting write access
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION)).toBe(true);
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED)).toBe(true);
    });

    it('does not include EXPORT option when policy is undefined', () => {
        const report: Report = {
            reportID: `${REPORT_ID}`,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        };

        const result = getReportAccountingExportActions(ADMIN_ACCOUNT_ID, ADMIN_EMAIL, report, {}, undefined);
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION)).toBe(false);
    });

    it('does not include EXPORT option for unfinished expense report', () => {
        const report: Report = {
            reportID: `${REPORT_ID}`,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };
        const policy = createQBOPolicy(CONST.POLICY.ROLE.ADMIN, false);

        const result = getReportAccountingExportActions(ADMIN_ACCOUNT_ID, ADMIN_EMAIL, report, {}, policy);
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION)).toBe(false);
    });

    it('does not include MARK_AS_EXPORTED option when policy is undefined', () => {
        const report: Report = {
            reportID: `${REPORT_ID}`,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        };

        const result = getReportAccountingExportActions(ADMIN_ACCOUNT_ID, ADMIN_EMAIL, report, {}, undefined);
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED)).toBe(false);
    });

    it('does not include MARK_AS_EXPORTED option for unfinished expense report', () => {
        const report: Report = {
            reportID: `${REPORT_ID}`,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };
        const policy = createQBOPolicy(CONST.POLICY.ROLE.ADMIN, false);

        const result = getReportAccountingExportActions(ADMIN_ACCOUNT_ID, ADMIN_EMAIL, report, {}, policy);
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED)).toBe(false);
    });

    it('does not include MARK_AS_EXPORTED option for non-expense report', () => {
        const report: Report = {
            reportID: `${REPORT_ID}`,
            type: CONST.REPORT.TYPE.CHAT,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        };
        const policy = createQBOPolicy(CONST.POLICY.ROLE.ADMIN, false);

        const result = getReportAccountingExportActions(ADMIN_ACCOUNT_ID, ADMIN_EMAIL, report, {}, policy);
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED)).toBe(false);
    });

    it('does not include EXPORT option for user without export permissions', () => {
        jest.mocked(isPreferredExporter).mockReturnValue(false);

        const report: Report = {
            reportID: `${REPORT_ID}`,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: MANAGER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        };
        const policy = createQBOPolicy(CONST.POLICY.ROLE.USER, false, ADMIN_EMAIL);

        const result = getReportAccountingExportActions(SESSION.accountID, SESSION.email, report, {}, policy);
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION)).toBe(false);
    });

    it('includes MARK_AS_EXPORTED option for expense report admin', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        });
        const policy = createMock<Policy>({
            connections: {[CONST.POLICY.CONNECTIONS.NAME.QBD]: {config: {export: {exporter: ADMIN_EMAIL}, autoSync: {enabled: true}}}},
            role: CONST.POLICY.ROLE.ADMIN,
        });

        const result = getReportAccountingExportActions(SESSION.accountID, SESSION.email, report, {}, policy);
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED)).toBe(true);
    });

    it('includes MARK_AS_EXPORTED option for expense report admin when auto-sync is disabled and live export connection is invalid', () => {
        jest.mocked(getValidConnectedIntegration).mockReturnValue(undefined);
        jest.mocked(isPreferredExporter).mockReturnValue(false);

        const report: Report = {
            reportID: `${REPORT_ID}`,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        };
        const policy = createQBOPolicy(CONST.POLICY.ROLE.ADMIN, false);

        const result = getReportAccountingExportActions(SESSION.accountID, SESSION.email, report, {}, policy);
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION)).toBe(false);
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED)).toBe(true);
    });

    it('includes MARK_AS_EXPORTED option for reimbursed expense report payer', () => {
        jest.mocked(jest.requireMock<typeof PolicyUtils>('@libs/PolicyUtils').isPaidGroupPolicy).mockReturnValue(false);
        jest.mocked(isPreferredExporter).mockReturnValue(false);

        const report: Report = {
            reportID: `${REPORT_ID}`,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
        };
        const policy = createQBOPolicy(CONST.POLICY.ROLE.USER, false);

        const result = getReportAccountingExportActions(SESSION.accountID, SESSION.email, report, {}, policy);
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED)).toBe(true);
    });

    it('does not include MARK_AS_EXPORTED option for expense report non-admin who is not preferred exporter or payer', () => {
        jest.mocked(jest.requireMock<typeof PolicyUtils>('@libs/PolicyUtils').isPaidGroupPolicy).mockReturnValue(false);
        jest.mocked(isPreferredExporter).mockReturnValue(false);

        const report: Report = {
            reportID: `${REPORT_ID}`,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: MANAGER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        };
        const policy = createQBOPolicy(CONST.POLICY.ROLE.USER, false);

        const result = getReportAccountingExportActions(SESSION.accountID, SESSION.email, report, {}, policy);
        expect(result.includes(CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED)).toBe(false);
    });

    it.each([
        {name: 'approved', stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED},
        {name: 'closed', stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.CLOSED},
        {name: 'reimbursed', stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED},
    ])('includes EXPORT_TO_INTEGRATION and MARK_AS_EXPORTED options for a $name bill report when the user can export', ({stateNum, statusNum}) => {
        // Given a finished bill report on a corporate policy with Xero connected and a policy admin
        jest.mocked(getValidConnectedIntegration).mockReturnValue(CONST.POLICY.CONNECTIONS.NAME.XERO);
        jest.mocked(isPreferredExporter).mockReturnValue(false);
        const report: Report = {
            reportID: `${REPORT_ID}`,
            type: CONST.REPORT.TYPE.BILL,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum,
            statusNum,
        };
        const policy = createMock<Policy>({
            id: POLICY_ID,
            name: 'Bill policy',
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.ADMIN,
            owner: ADMIN_EMAIL,
            outputCurrency: CONST.CURRENCY.USD,
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.XERO]: {
                    config: {
                        export: {exporter: ADMIN_EMAIL},
                        autoSync: {enabled: false},
                    },
                },
            },
        });

        // When computing accounting export actions for the policy admin
        const result = getReportAccountingExportActions(ADMIN_ACCOUNT_ID, ADMIN_EMAIL, report, {}, policy);

        // Then both connected accounting export actions are offered on the bill report
        expect(result).toEqual([CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION, CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED]);
    });

    it('includes only MARK_AS_EXPORTED for a bill report in SUBMITTED state with CLOSED status', () => {
        // Given a bill report left in SUBMITTED state with CLOSED status after canceling a payment on an optional approval policy
        jest.mocked(getValidConnectedIntegration).mockReturnValue(CONST.POLICY.CONNECTIONS.NAME.XERO);
        jest.mocked(isPreferredExporter).mockReturnValue(false);
        const report: Report = {
            reportID: `${REPORT_ID}`,
            type: CONST.REPORT.TYPE.BILL,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
        };
        const policy = createMock<Policy>({
            id: POLICY_ID,
            name: 'Bill policy',
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.ADMIN,
            owner: ADMIN_EMAIL,
            outputCurrency: CONST.CURRENCY.USD,
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.XERO]: {
                    config: {
                        export: {exporter: ADMIN_EMAIL},
                        autoSync: {enabled: false},
                    },
                },
            },
        });

        // When computing accounting export actions for the policy admin
        const result = getReportAccountingExportActions(ADMIN_ACCOUNT_ID, ADMIN_EMAIL, report, {}, policy);

        // Then only Mark as exported is offered because Auth rejects QueueReportExport below APPROVED state
        expect(result).toEqual([CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED]);
    });

    it('returns no accounting export options for an unapproved bill report', () => {
        // Given a submitted bill report that has not been approved yet on a policy with Xero connected
        jest.mocked(getValidConnectedIntegration).mockReturnValue(CONST.POLICY.CONNECTIONS.NAME.XERO);
        const report: Report = {
            reportID: `${REPORT_ID}`,
            type: CONST.REPORT.TYPE.BILL,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };
        const policy: Policy = {
            ...createQBOPolicy(CONST.POLICY.ROLE.ADMIN, false, ADMIN_EMAIL),
            type: CONST.POLICY.TYPE.CORPORATE,
        };

        // When computing accounting export actions for the policy admin
        const result = getReportAccountingExportActions(ADMIN_ACCOUNT_ID, ADMIN_EMAIL, report, {}, policy);

        // Then no accounting export options are shown until the bill is finished
        expect(result).toEqual([]);
    });

    it('offers MARK_AS_EXPORTED to a bill payments admin only when payments are enabled on the policy', () => {
        // Given an approved bill report on a corporate policy with QBO connected and a payments admin who is not the preferred exporter
        jest.mocked(getValidConnectedIntegration).mockReturnValue(CONST.POLICY.CONNECTIONS.NAME.QBO);
        jest.mocked(isPreferredExporter).mockReturnValue(false);
        const report: Report = {
            reportID: `${REPORT_ID}`,
            type: CONST.REPORT.TYPE.BILL,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        };
        const policyWithPaymentsDisabled: Policy = {
            ...createQBOPolicy(CONST.POLICY.ROLE.PAYMENTS_ADMIN, false, ADMIN_EMAIL),
            type: CONST.POLICY.TYPE.CORPORATE,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
        };
        const policyWithPaymentsEnabled: Policy = {
            ...policyWithPaymentsDisabled,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
        };

        // When computing accounting export actions with payments disabled and then enabled
        const resultWithoutPayments = getReportAccountingExportActions(ADMIN_ACCOUNT_ID, ADMIN_EMAIL, report, {}, policyWithPaymentsDisabled);
        const resultWithPayments = getReportAccountingExportActions(ADMIN_ACCOUNT_ID, ADMIN_EMAIL, report, {}, policyWithPaymentsEnabled);

        // Then only the enabled payments policy lets the bill payer mark the bill as exported, while export to integration stays hidden
        expect(resultWithoutPayments).toEqual([]);
        expect(resultWithPayments).toEqual([CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED]);
    });

    it('includes REMOVE HOLD option for admin if he is not the holder', () => {
        const report = createMock<Report>({});
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
        });
        const reportTransactions = createMock<Transaction[]>([
            {
                comment: {
                    hold: 'REPORT_ACTION_ID',
                },
            },
        ]);

        jest.spyOn(ReportActionsUtils, 'getOneTransactionThreadReportID').mockReturnValue(originalMessageR14932.IOUTransactionID);
        jest.spyOn(ReportUtils, 'isHoldCreator').mockReturnValue(false);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions,
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result).toContain(CONST.REPORT.SECONDARY_ACTIONS.REMOVE_HOLD);
    });
});

describe('getSecondaryTransactionThreadActions', () => {
    it('passes the parent report actions it was given to the delete check', () => {
        // Given a transaction thread whose parent report's actions are handed to the function
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            policyID: POLICY_ID,
        });
        const parentReportActions = {[actionR14932.reportActionID]: actionR14932};
        const canDeleteMoneyRequestReportSpy = jest.spyOn(ReportUtils, 'canDeleteMoneyRequestReport').mockReturnValue(true);

        // When building the thread's secondary actions
        const result = getSecondaryTransactionThreadActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            parentReport: report,
            parentReportOwnerLogin: undefined,
            parentReportManagerLogin: undefined,
            parentReportActions,
            parentReportTransactions: [],
            reportTransaction: createMock<Transaction>({transactionID: originalMessageR14932.IOUTransactionID}),
            reportAction: actionR14932,
            originalTransaction: createMock<Transaction>({}),
            policy: createMock<Policy>({}),
            isChatReportArchived: false,
            rules: undefined,
            cardList: undefined,
        });

        // Then the delete check receives the parent's full action list, so the check for a forward since the last submit inside
        // isAwaitingFirstLevelApproval reads the parent report's own history rather than the module-level Onyx cache
        expect(canDeleteMoneyRequestReportSpy.mock.calls.at(0)?.[0].reportActions).toEqual([actionR14932]);
        expect(result).toContain(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.DELETE);
        canDeleteMoneyRequestReportSpy.mockRestore();
    });

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        Onyx.clear();
        await Onyx.merge(ONYXKEYS.SESSION, SESSION);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, null);
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[EMPLOYEE_ACCOUNT_ID]: PERSONAL_DETAILS});
    });

    it('should always return VIEW_DETAILS', () => {
        const report = createMock<Report>({});
        const policy = createMock<Policy>({});

        const result = [CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.VIEW_DETAILS];
        expect(
            getSecondaryTransactionThreadActions({
                currentUserLogin: EMPLOYEE_EMAIL,
                currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
                parentReport: report,
                parentReportOwnerLogin: undefined,
                parentReportManagerLogin: undefined,
                parentReportActions: undefined,
                parentReportTransactions: [],
                reportTransaction: createMock<Transaction>({}),
                reportAction: undefined,
                originalTransaction: createMock<Transaction>({}),
                policy,
                isChatReportArchived: false,
                rules: undefined,
                cardList: undefined,
            }),
        ).toEqual(result);
    });

    it('includes HOLD option', () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });

        const transaction = createMock<Transaction>({
            comment: {},
        });

        const policy = createMock<Policy>({});

        jest.spyOn(ReportUtils, 'canHoldUnholdReportAction').mockReturnValueOnce({canHoldRequest: true, canUnholdRequest: true});
        jest.spyOn(ReportUtils, 'isAwaitingFirstLevelApproval').mockReturnValueOnce(true);
        const result = getSecondaryTransactionThreadActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            parentReport: report,
            parentReportOwnerLogin: undefined,
            parentReportManagerLogin: undefined,
            parentReportActions: {[actionR14932.reportActionID]: actionR14932},
            parentReportTransactions: [],
            reportTransaction: transaction,
            reportAction: actionR14932,
            originalTransaction: createMock<Transaction>({}),
            policy,
            isChatReportArchived: false,
            rules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.HOLD)).toBe(true);
    });

    it('passes the parent report actions to the hold check', () => {
        // Given an expense on a submitted report, and the parent report's actions the transaction thread already holds
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });
        const transaction = createMock<Transaction>({comment: {}});
        const policy = createMock<Policy>({});
        const parentReportActions = {[actionR14932.reportActionID]: actionR14932};
        const canHoldSpy = jest.spyOn(ReportUtils, 'canHoldUnholdReportAction').mockReturnValueOnce({canHoldRequest: true, canUnholdRequest: true});

        // When the transaction thread's secondary actions are built
        getSecondaryTransactionThreadActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            parentReport: report,
            parentReportOwnerLogin: EMPLOYEE_EMAIL,
            parentReportManagerLogin: MANAGER_EMAIL,
            parentReportActions,
            parentReportTransactions: [],
            reportTransaction: transaction,
            reportAction: actionR14932,
            originalTransaction: createMock<Transaction>({}),
            policy,
            isChatReportArchived: false,
            rules: undefined,
            cardList: undefined,
        });

        // Then the hold check judges the parent report's forward from those actions
        expect(canHoldSpy).toHaveBeenCalledWith(report, actionR14932, undefined, transaction, policy, EMPLOYEE_ACCOUNT_ID, undefined, EMPLOYEE_EMAIL, MANAGER_EMAIL, parentReportActions);
    });

    it('includes HOLD option for a non-admin expense creator while the parent report awaits its first approver', async () => {
        // Given a submitted expense report whose first approver is its manager, a member whose personal details aren't stored
        const TRANSACTION_ID = 'TRANSACTION_ID';
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: MANAGER_ACCOUNT_ID,
            policyID: POLICY_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });
        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.USER,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            approver: MANAGER_EMAIL,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);

        // And an expense the current user created, without admin rights on the workspace
        const transaction = createMock<Transaction>({transactionID: TRANSACTION_ID, reportID: REPORT_ID, comment: {}});
        const iouAction = createMock<ReportAction>({
            reportActionID: 'IOU_ACTION_ID',
            reportID: REPORT_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            actorAccountID: EMPLOYEE_ACCOUNT_ID,
            childReportID: 'TRANSACTION_THREAD_REPORT_ID',
            childType: CONST.REPORT.TYPE.CHAT,
            message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: '$1.00 expense', text: '$1.00 expense'}],
            originalMessage: {
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                IOUTransactionID: TRANSACTION_ID,
                amount: 100,
                currency: CONST.CURRENCY.USD,
            },
        });
        const isPolicyAdminMock = jest.mocked(jest.requireMock<typeof PolicyUtils>('@libs/PolicyUtils').isPolicyAdmin);
        isPolicyAdminMock.mockReturnValue(false);

        // When building the expense's secondary actions with the parent report's manager login
        const result = getSecondaryTransactionThreadActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            parentReport: report,
            parentReportOwnerLogin: EMPLOYEE_EMAIL,
            parentReportManagerLogin: MANAGER_EMAIL,
            parentReportActions: {[iouAction.reportActionID]: iouAction},
            parentReportTransactions: [],
            reportTransaction: transaction,
            reportAction: iouAction,
            originalTransaction: createMock<Transaction>({}),
            policy,
            isChatReportArchived: false,
            rules: undefined,
            cardList: undefined,
        });
        isPolicyAdminMock.mockReturnValue(true);

        // Then Hold is offered, because the passed manager login matches the first approver
        expect(result).toContain(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.HOLD);
    });

    it('includes REMOVE HOLD option for transaction thread report admin if he is not the holder', () => {
        const report = createMock<Report>({});
        const transactionThreadReport = createMock<Report>({});
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
        });
        const transaction = createMock<Transaction>({
            comment: {
                hold: 'REPORT_ACTION_ID',
            },
        });

        jest.spyOn(ReportUtils, 'isHoldCreator').mockReturnValue(false);
        const result = getSecondaryTransactionThreadActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            parentReport: report,
            parentReportOwnerLogin: undefined,
            parentReportManagerLogin: undefined,
            parentReportActions: undefined,
            parentReportTransactions: [],
            reportTransaction: transaction,
            reportAction: undefined,
            originalTransaction: createMock<Transaction>({}),
            policy,
            transactionThreadReport,
            isChatReportArchived: false,
            rules: undefined,
            cardList: undefined,
        });
        expect(result).toContain(CONST.REPORT.SECONDARY_ACTIONS.REMOVE_HOLD);

        // Do not show if admin is the holder
        jest.spyOn(ReportUtils, 'isHoldCreator').mockReturnValue(true);
        const result2 = getSecondaryTransactionThreadActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            parentReport: report,
            parentReportOwnerLogin: undefined,
            parentReportManagerLogin: undefined,
            parentReportActions: undefined,
            parentReportTransactions: [],
            reportTransaction: transaction,
            reportAction: undefined,
            originalTransaction: createMock<Transaction>({}),
            policy,
            transactionThreadReport,
            isChatReportArchived: false,
            rules: undefined,
            cardList: undefined,
        });
        expect(result2).not.toContain(CONST.REPORT.SECONDARY_ACTIONS.REMOVE_HOLD);
    });

    it('includes DELETE option for expense report submitter', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
        });

        const policy = createMock<Policy>({});

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryTransactionThreadActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            parentReport: report,
            parentReportOwnerLogin: undefined,
            parentReportManagerLogin: undefined,
            parentReportActions: undefined,
            parentReportTransactions: [],
            reportTransaction: createMock<Transaction>({}),
            reportAction: undefined,
            originalTransaction: createMock<Transaction>({}),
            policy,
            isChatReportArchived: false,
            rules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DELETE)).toBe(true);
    });

    it('replaces SPLIT with DELETE for per diem split expenses in transaction threads', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            policyID: POLICY_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: EMPLOYEE_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
        });
        const transaction = createMock<Transaction>({
            transactionID: SPLIT_TRANSACTION_ID,
            reportID: REPORT_ID,
            status: CONST.TRANSACTION.STATUS.POSTED,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
            comment: {
                originalTransactionID: ORIGINAL_TRANSACTION_ID,
                source: CONST.IOU.TYPE.SPLIT,
            },
        });
        const originalTransaction = createMock<Transaction>({
            transactionID: ORIGINAL_TRANSACTION_ID,
            amount: 20,
            merchant: 'Merchant',
            created: '2025-01-01',
            iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
            comment: {
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                },
            },
        });
        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.TEAM,
            employeeList: {
                [EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.USER},
            },
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryTransactionThreadActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            parentReport: report,
            parentReportOwnerLogin: undefined,
            parentReportManagerLogin: undefined,
            parentReportActions: undefined,
            parentReportTransactions: [],
            reportTransaction: transaction,
            reportAction: undefined,
            originalTransaction,
            policy,
            isChatReportArchived: false,
            rules: undefined,
            cardList: undefined,
        });

        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SPLIT)).toBe(false);
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DELETE)).toBe(true);
    });

    it('keeps SPLIT for a per diem split expense once the parent report was forwarded, so the menu still offers Edit splits', async () => {
        // Given a per diem split expense on a processing report owned by an admin who submits to the manager, whose parent actions
        // show the report was forwarded after that submit. Delete is hidden for a forwarded report, so Split must stay to reach Edit splits
        const report = createMock<Report>({
            reportID: REPORT_ID,
            policyID: POLICY_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: MANAGER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
        });
        const transaction = createMock<Transaction>({
            transactionID: SPLIT_TRANSACTION_ID,
            reportID: REPORT_ID,
            status: CONST.TRANSACTION.STATUS.POSTED,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
            comment: {
                originalTransactionID: ORIGINAL_TRANSACTION_ID,
                source: CONST.IOU.TYPE.SPLIT,
            },
        });
        const originalTransaction = createMock<Transaction>({
            transactionID: ORIGINAL_TRANSACTION_ID,
            amount: 20,
            merchant: 'Merchant',
            created: '2025-01-01',
            iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
            comment: {
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                },
            },
        });
        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.ADMIN,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            employeeList: {
                [EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.ADMIN, submitsTo: MANAGER_EMAIL},
            },
        });
        const iouAction = createMock<ReportAction>({
            reportActionID: 'iou',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            actorAccountID: EMPLOYEE_ACCOUNT_ID,
            created: '2026-04-21 16:00:00',
            originalMessage: {IOUTransactionID: SPLIT_TRANSACTION_ID, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 10, currency: CONST.CURRENCY.USD},
        });
        const submittedAction = createMock<ReportAction>({reportActionID: 'submitted', actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED, created: '2026-04-21 17:00:00'});
        const forwardedAction = createMock<ReportAction>({reportActionID: 'forwarded', actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED, created: '2026-04-21 17:10:00'});

        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[EMPLOYEE_ACCOUNT_ID]: PERSONAL_DETAILS, [MANAGER_ACCOUNT_ID]: {accountID: MANAGER_ACCOUNT_ID, login: MANAGER_EMAIL}});
        await waitForBatchedUpdates();

        // When building the thread's secondary actions
        const result = getSecondaryTransactionThreadActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            parentReport: report,
            parentReportOwnerLogin: EMPLOYEE_EMAIL,
            parentReportManagerLogin: undefined,
            parentReportActions: {
                [iouAction.reportActionID]: iouAction,
                [submittedAction.reportActionID]: submittedAction,
                [forwardedAction.reportActionID]: forwardedAction,
            },
            parentReportTransactions: [],
            reportTransaction: transaction,
            reportAction: iouAction,
            originalTransaction,
            policy,
            isChatReportArchived: false,
            rules: undefined,
            cardList: undefined,
        });

        // Then the split and delete checks agree on the forward: Delete is hidden and Split is offered instead of neither
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SPLIT)).toBe(true);
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.DELETE)).toBe(false);
    });

    it('should not include CHANGE_WORKSPACE option for exported report', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.IOU,
            ownerAccountID: MANAGER_ACCOUNT_ID,
            managerID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });
        const personalDetails = {
            [EMPLOYEE_ACCOUNT_ID]: {login: EMPLOYEE_EMAIL},
            [MANAGER_ACCOUNT_ID]: {login: MANAGER_EMAIL},
        };
        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.TEAM,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            employeeList: {
                [EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
                [MANAGER_EMAIL]: {email: MANAGER_EMAIL, role: CONST.POLICY.ROLE.USER},
            },
        });
        const reportActions = createMock<ReportAction[]>([
            {
                actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION,
                originalMessage: {markedManually: true},
            },
        ]);
        const policies = {[`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`]: policy};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.merge(ONYXKEYS.SESSION, {email: EMPLOYEE_EMAIL, accountID: EMPLOYEE_ACCOUNT_ID});
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);

        const result = getSecondaryReportActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            submitterLogin: '',
            managerLogin: undefined,
            report,
            chatReport,
            reportTransactions: [],
            originalTransaction: createMock<Transaction>({}),
            violations: {},
            bankAccountList: {},
            policy,
            policies,
            reportActions,
            rules: undefined,
            policyApprovalRules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.CHANGE_WORKSPACE)).toBe(false);
    });

    it('includes the SPLIT option for a group policy', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            policyID: POLICY_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });

        const transaction = createMock<Transaction>({
            transactionID: 'TRANSACTION_ID',
            status: CONST.TRANSACTION.STATUS.POSTED,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.TEAM,
            employeeList: {
                [EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.USER},
                [ADMIN_EMAIL]: {email: ADMIN_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
            },
            role: CONST.POLICY.ROLE.ADMIN,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryTransactionThreadActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            parentReport: report,
            parentReportOwnerLogin: undefined,
            parentReportManagerLogin: undefined,
            parentReportActions: {[actionR14932.reportActionID]: actionR14932},
            parentReportTransactions: [],
            reportTransaction: transaction,
            reportAction: actionR14932,
            originalTransaction: createMock<Transaction>({}),
            policy,
            isChatReportArchived: false,
            rules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SPLIT)).toBe(true);
    });

    it('includes the SPLIT option after the other split half was deleted', async () => {
        // Given an open expense report owned by the current user
        const report = createMock<Report>({
            reportID: REPORT_ID,
            policyID: POLICY_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });

        // And a surviving split child that still references the original (its sibling was unreported then deleted)
        const survivingSplit = createMock<Transaction>({
            transactionID: 'SURVIVING_SPLIT',
            status: CONST.TRANSACTION.STATUS.POSTED,
            amount: 50,
            merchant: 'Merchant',
            created: '2025-01-01',
            reportID: REPORT_ID,
            comment: {originalTransactionID: 'ORIGINAL_TRANSACTION', source: CONST.IOU.TYPE.SPLIT},
        });

        // And the original ("parent") expense transaction still existing, hidden on the split report
        const originalTransaction = createMock<Transaction>({
            transactionID: 'ORIGINAL_TRANSACTION',
            amount: 100,
            merchant: 'Merchant',
            created: '2025-01-01',
            reportID: CONST.REPORT.SPLIT_REPORT_ID,
            comment: {},
        });

        // And the current user is a member of the policy
        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.TEAM,
            employeeList: {
                [EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.USER},
                [ADMIN_EMAIL]: {email: ADMIN_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
            },
            role: CONST.POLICY.ROLE.ADMIN,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        // When the secondary transaction-thread actions are computed
        const result = getSecondaryTransactionThreadActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            parentReport: report,
            parentReportOwnerLogin: undefined,
            parentReportManagerLogin: undefined,
            parentReportActions: {[actionR14932.reportActionID]: actionR14932},
            parentReportTransactions: [],
            reportTransaction: survivingSplit,
            reportAction: actionR14932,
            originalTransaction,
            policy,
            isChatReportArchived: false,
            rules: undefined,
            cardList: undefined,
        });

        // Then the SPLIT option is available
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SPLIT)).toBe(true);
    });

    it('does not include the SPLIT option if the current user does not belong to the workspace', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            policyID: POLICY_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });

        const transaction = createMock<Transaction>({
            transactionID: 'TRANSACTION_ID',
            status: CONST.TRANSACTION.STATUS.POSTED,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.TEAM,
            employeeList: {
                [ADMIN_EMAIL]: {email: ADMIN_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
            },
            role: CONST.POLICY.ROLE.ADMIN,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryTransactionThreadActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            parentReport: report,
            parentReportOwnerLogin: undefined,
            parentReportManagerLogin: undefined,
            parentReportActions: {[actionR14932.reportActionID]: actionR14932},
            parentReportTransactions: [],
            reportTransaction: transaction,
            reportAction: actionR14932,
            originalTransaction: createMock<Transaction>({}),
            policy,
            isChatReportArchived: false,
            rules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SPLIT)).toBe(false);
    });

    it('does not include the SPLIT option for a personal policy', async () => {
        // Given a submitted expense report on a personal policy, where splitting is not allowed even for an admin
        const report = createMock<Report>({
            reportID: REPORT_ID,
            policyID: POLICY_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });

        const transaction = createMock<Transaction>({
            transactionID: 'TRANSACTION_ID',
            status: CONST.TRANSACTION.STATUS.POSTED,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.PERSONAL,
            employeeList: {
                [EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.USER},
                [ADMIN_EMAIL]: {email: ADMIN_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
            },
            role: CONST.POLICY.ROLE.ADMIN,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        // When the secondary actions for the transaction thread are computed
        const result = getSecondaryTransactionThreadActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            parentReport: report,
            parentReportOwnerLogin: undefined,
            parentReportManagerLogin: undefined,
            parentReportActions: {[actionR14932.reportActionID]: actionR14932},
            parentReportTransactions: [],
            reportTransaction: transaction,
            reportAction: actionR14932,
            originalTransaction: createMock<Transaction>({}),
            policy,
            isChatReportArchived: false,
            rules: undefined,
            cardList: undefined,
        });

        // Then SPLIT is not offered, because only group policies support splitting expenses
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SPLIT)).toBe(false);
    });

    it('does not include the SPLIT option for processing report with instant submit, submit-and-close, and payments disabled', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            policyID: POLICY_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: EMPLOYEE_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });

        const transaction = createMock<Transaction>({
            transactionID: 'TRANSACTION_ID',
            status: CONST.TRANSACTION.STATUS.POSTED,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.TEAM,
            autoReporting: true,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
            employeeList: {
                [EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.USER},
                [ADMIN_EMAIL]: {email: ADMIN_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
            },
            role: CONST.POLICY.ROLE.ADMIN,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const result = getSecondaryTransactionThreadActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            parentReport: report,
            parentReportOwnerLogin: undefined,
            parentReportManagerLogin: undefined,
            parentReportActions: {[actionR14932.reportActionID]: actionR14932},
            parentReportTransactions: [],
            reportTransaction: transaction,
            reportAction: actionR14932,
            originalTransaction: createMock<Transaction>({}),
            policy,
            isChatReportArchived: false,
            rules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SPLIT)).toBe(false);
    });

    it('includes the SPLIT option when parentReport is a selfDM report (unreported expense)', () => {
        const selfDMReport = createMock<Report>({
            reportID: REPORT_ID,
            chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
        });

        const transaction = createMock<Transaction>({
            transactionID: 'TRANSACTION_ID',
            status: CONST.TRANSACTION.STATUS.POSTED,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        const policy = createMock<Policy>({});

        const result = getSecondaryTransactionThreadActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            parentReport: selfDMReport,
            parentReportOwnerLogin: undefined,
            parentReportManagerLogin: undefined,
            parentReportActions: {[actionR14932.reportActionID]: actionR14932},
            parentReportTransactions: [],
            reportTransaction: transaction,
            reportAction: actionR14932,
            originalTransaction: createMock<Transaction>({}),
            policy,
            isChatReportArchived: false,
            rules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SPLIT)).toBe(true);
    });

    describe('self-DM convert-from-track actions gate (SEND_TO_SOMEONE / SEND_TO_EMPLOYER)', () => {
        // These cases install persistent spies (mockReturnValue); the enclosing beforeEach only clears call data, not
        // implementations, so restore them here to avoid leaking into later getSecondaryTransactionThreadActions tests.
        afterEach(() => {
            jest.restoreAllMocks();
        });

        function getSelfDMConvertActionsResult(isExpenseSplit: boolean, hasWorkspaceToSubmitTo: boolean, isChatReportArchived = false) {
            jest.spyOn(ReportUtils, 'isTrackExpenseReportNew').mockReturnValue(true);
            // An archived self-DM has no write access; mirror that so the shared write-action guard is exercised.
            jest.spyOn(ReportUtils, 'canUserPerformWriteAction').mockReturnValue(!isChatReportArchived);
            jest.spyOn(TransactionUtils, 'getOriginalTransactionWithSplitInfo').mockReturnValue({
                originalTransaction: createMock<Transaction>({}),
                isBillSplit: false,
                isExpenseSplit,
            });

            return getSecondaryTransactionThreadActions({
                currentUserLogin: EMPLOYEE_EMAIL,
                currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
                parentReport: createMock<Report>({chatType: CONST.REPORT.CHAT_TYPE.SELF_DM}),
                parentReportOwnerLogin: undefined,
                parentReportManagerLogin: undefined,
                parentReportActions: {[actionR14932.reportActionID]: actionR14932},
                parentReportTransactions: [],
                reportTransaction: createMock<Transaction>({}),
                reportAction: actionR14932,
                originalTransaction: createMock<Transaction>({}),
                policy: createMock<Policy>({}),
                isChatReportArchived,
                hasWorkspaceToSubmitTo,
                rules: undefined,
                cardList: undefined,
            });
        }

        it('includes SEND_TO_SOMEONE for an unreported self-tracked expense that is not a split', () => {
            expect(getSelfDMConvertActionsResult(false, false)).toContain(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SEND_TO_SOMEONE);
        });

        it('hides SEND_TO_SOMEONE for a self-DM split expense when the user has no workspace to submit to', () => {
            expect(getSelfDMConvertActionsResult(true, false)).not.toContain(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SEND_TO_SOMEONE);
        });

        it('hides SEND_TO_SOMEONE for a self-DM split expense even when the user has a workspace, since a split has no personal destination', () => {
            expect(getSelfDMConvertActionsResult(true, true)).not.toContain(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SEND_TO_SOMEONE);
        });

        it('hides SEND_TO_SOMEONE on an archived self-DM (no write access)', () => {
            expect(getSelfDMConvertActionsResult(false, false, true)).not.toContain(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SEND_TO_SOMEONE);
        });

        it('includes SEND_TO_EMPLOYER for an unreported self-tracked expense that is not a split', () => {
            expect(getSelfDMConvertActionsResult(false, false)).toContain(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SEND_TO_EMPLOYER);
        });

        it('hides SEND_TO_EMPLOYER for a self-DM split expense when the user has no workspace to submit to', () => {
            expect(getSelfDMConvertActionsResult(true, false)).not.toContain(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SEND_TO_EMPLOYER);
        });

        it('includes SEND_TO_EMPLOYER for a self-DM split expense when the user has a workspace to submit to', () => {
            expect(getSelfDMConvertActionsResult(true, true)).toContain(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SEND_TO_EMPLOYER);
        });

        it('hides SEND_TO_EMPLOYER on an archived self-DM (no write access)', () => {
            expect(getSelfDMConvertActionsResult(false, false, true)).not.toContain(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SEND_TO_EMPLOYER);
        });
    });

    it('includes the SPLIT option when grandParentReport is a selfDM report (transaction thread inside selfDM)', () => {
        // parentReport is a transaction thread (not selfDM, not expense report)
        const transactionThreadReport = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.IOU,
        });

        const selfDMReport = createMock<Report>({
            reportID: '999',
            chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
        });

        const transaction = createMock<Transaction>({
            transactionID: 'TRANSACTION_ID',
            status: CONST.TRANSACTION.STATUS.POSTED,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        const policy = createMock<Policy>({});

        const result = getSecondaryTransactionThreadActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            parentReport: transactionThreadReport,
            parentReportOwnerLogin: undefined,
            parentReportManagerLogin: undefined,
            parentReportActions: {[actionR14932.reportActionID]: actionR14932},
            parentReportTransactions: [],
            reportTransaction: transaction,
            reportAction: actionR14932,
            originalTransaction: createMock<Transaction>({}),
            policy,
            grandParentReport: selfDMReport,
            isChatReportArchived: false,
            rules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SPLIT)).toBe(true);
    });

    it('does not include the SPLIT option when parentReport is not selfDM and not an expense report', () => {
        const nonExpenseReport = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.IOU,
        });

        const transaction = createMock<Transaction>({
            transactionID: 'TRANSACTION_ID',
            status: CONST.TRANSACTION.STATUS.POSTED,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        const policy = createMock<Policy>({});

        const result = getSecondaryTransactionThreadActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            parentReport: nonExpenseReport,
            parentReportOwnerLogin: undefined,
            parentReportManagerLogin: undefined,
            parentReportActions: {[actionR14932.reportActionID]: actionR14932},
            parentReportTransactions: [],
            reportTransaction: transaction,
            reportAction: actionR14932,
            originalTransaction: createMock<Transaction>({}),
            policy,
            isChatReportArchived: false,
            rules: undefined,
            cardList: undefined,
        });
        expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.SPLIT)).toBe(false);
    });

    it('includes MOVE_EXPENSE option for transaction thread when user can move expense', () => {
        const parentReport = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            policyID: POLICY_ID,
        });
        const transaction = createMock<Transaction>({
            transactionID: originalMessageR14932.IOUTransactionID,
        });
        const policy = createMock<Policy>({});
        const reportNameValuePairs = {
            [`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${REPORT_ID}`]: createMock<ReportNameValuePairs>({}),
        };

        jest.spyOn(ReportUtils, 'canEditFieldOfMoneyRequest').mockReturnValue(true);
        jest.spyOn(ReportUtils, 'canUserPerformWriteAction').mockReturnValue(true);

        const result = getSecondaryTransactionThreadActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            parentReport,
            parentReportOwnerLogin: undefined,
            parentReportManagerLogin: undefined,
            parentReportActions: {[actionR14932.reportActionID]: actionR14932},
            parentReportTransactions: [],
            reportTransaction: transaction,
            reportAction: actionR14932,
            originalTransaction: createMock<Transaction>({}),
            policy,
            reportNameValuePairs,
            isChatReportArchived: false,
            rules: undefined,
            cardList: undefined,
        });
        expect(result).toContain(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.MOVE_EXPENSE);
        expect(ReportUtils.canEditFieldOfMoneyRequest).toHaveBeenCalledWith(
            expect.objectContaining({
                isChatReportArchived: false,
                reportNameValuePairs,
            }),
        );
        expect(ReportUtils.canUserPerformWriteAction).toHaveBeenCalledWith(parentReport, false);
    });

    it('does not include MOVE_EXPENSE option for transaction thread when canEditFieldOfMoneyRequest returns false', () => {
        const parentReport = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            policyID: POLICY_ID,
        });
        const transaction = createMock<Transaction>({
            transactionID: originalMessageR14932.IOUTransactionID,
        });
        const policy = createMock<Policy>({});

        jest.spyOn(ReportUtils, 'canEditFieldOfMoneyRequest').mockReturnValue(false);
        jest.spyOn(ReportUtils, 'canUserPerformWriteAction').mockReturnValue(true);

        const result = getSecondaryTransactionThreadActions({
            currentUserLogin: EMPLOYEE_EMAIL,
            currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
            parentReport,
            parentReportOwnerLogin: undefined,
            parentReportManagerLogin: undefined,
            parentReportActions: {[actionR14932.reportActionID]: actionR14932},
            parentReportTransactions: [],
            reportTransaction: transaction,
            reportAction: actionR14932,
            originalTransaction: createMock<Transaction>({}),
            policy,
            isChatReportArchived: false,
            rules: undefined,
            cardList: undefined,
        });
        expect(result).not.toContain(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.MOVE_EXPENSE);
    });

    describe('isSplitAction', () => {
        const submittedReport = createMock<Report>({
            reportID: REPORT_ID,
            policyID: POLICY_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: EMPLOYEE_ACCOUNT_ID,
            managerID: MANAGER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });
        const submittedTransaction = createMock<Transaction>({
            transactionID: 'TRANSACTION_ID',
            reportID: REPORT_ID,
            status: CONST.TRANSACTION.STATUS.POSTED,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });
        const adminPolicy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.ADMIN,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            employeeList: {
                [EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.ADMIN, submitsTo: MANAGER_EMAIL},
            },
        });

        beforeEach(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, adminPolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, submittedReport);
            await waitForBatchedUpdates();
        });

        it('allows the split for an admin who submitted the report without scanning the approval rules', () => {
            // Given a submitted report that the current user owns on a workspace where they are an admin, so the admin role alone allows the split
            const rules = new Proxy<NonNullable<OnyxCollection<Rule>>>(
                {},
                {
                    ownKeys: () => {
                        throw new Error('Approval rules should not be scanned');
                    },
                },
            );

            // When the split action is checked, listing the approval rules would fail the test
            const result = isSplitAction({
                report: submittedReport,
                reportTransactions: [submittedTransaction],
                originalTransaction: createMock<Transaction>({}),
                currentUserLogin: EMPLOYEE_EMAIL,
                currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
                rules,
                reportOwnerLogin: EMPLOYEE_EMAIL,
                reportManagerLogin: MANAGER_EMAIL,
                policy: adminPolicy,
            });

            // Then the split is allowed without checking whether the report was forwarded, which only hides the split from submitters who are not admins
            expect(result).toBe(true);
        });

        it('does not loop over the expenses for the non-reimbursable check outside Submit & Close workspaces', () => {
            // Given a workspace that uses approvals, where the check for reports with only non-reimbursable expenses never applies
            const hasOnlyNonReimbursableTransactionsSpy = jest.spyOn(ReportUtils, 'hasOnlyNonReimbursableTransactions');

            // When the split action is checked
            isSplitAction({
                report: submittedReport,
                reportTransactions: [submittedTransaction],
                originalTransaction: createMock<Transaction>({}),
                currentUserLogin: EMPLOYEE_EMAIL,
                currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
                rules: {},
                reportOwnerLogin: EMPLOYEE_EMAIL,
                reportManagerLogin: MANAGER_EMAIL,
                policy: adminPolicy,
            });

            // Then the report's expenses are not read, because that check only matters on Submit & Close workspaces with instant submit
            expect(hasOnlyNonReimbursableTransactionsSpy).not.toHaveBeenCalled();
            hasOnlyNonReimbursableTransactionsSpy.mockRestore();
        });

        describe('on a Submit & Close workspace with instant submit', () => {
            const submitAndClosePolicy = createMock<Policy>({
                ...adminPolicy,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                autoReporting: true,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            });
            const openReport = createMock<Report>({
                ...submittedReport,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            });

            const nonReimbursableExpense = createMock<Transaction>({...submittedTransaction, transactionID: 'NON_REIMBURSABLE_ID', reimbursable: false});
            const reimbursableExpense = createMock<Transaction>({...submittedTransaction, transactionID: 'REIMBURSABLE_ID', reimbursable: true});

            // The rule reads the report's expenses from Onyx
            const storeReportExpenses = async (transactions: Transaction[]) => {
                await Promise.all(transactions.map((transaction) => Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction)));
                await waitForBatchedUpdates();
            };

            afterEach(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${nonReimbursableExpense.transactionID}`, null);
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${reimbursableExpense.transactionID}`, null);
                await waitForBatchedUpdates();
            });

            const checkSplit = () =>
                isSplitAction({
                    report: openReport,
                    reportTransactions: [nonReimbursableExpense],
                    originalTransaction: createMock<Transaction>({}),
                    currentUserLogin: EMPLOYEE_EMAIL,
                    currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
                    rules: {},
                    reportOwnerLogin: EMPLOYEE_EMAIL,
                    reportManagerLogin: MANAGER_EMAIL,
                    policy: submitAndClosePolicy,
                });

            it('hides the split when every expense on the report is non-reimbursable', async () => {
                // Given a report whose only expense is non-reimbursable
                await storeReportExpenses([nonReimbursableExpense]);

                // When the split is checked for that expense
                const result = checkSplit();

                // Then it is hidden
                expect(result).toBe(false);
            });

            it('allows the split of a non-reimbursable expense when the report also has a reimbursable one', async () => {
                // Given a report with a non-reimbursable and a reimbursable expense
                await storeReportExpenses([nonReimbursableExpense, reimbursableExpense]);

                // When the split is checked for the non-reimbursable expense
                const result = checkSplit();

                // Then it is allowed, because the rule looks at the whole report
                expect(result).toBe(true);
            });
        });

        describe('reportActions threading', () => {
            // A submitter who is not an admin can split only while the report awaits its first approver, which the forward check decides
            const memberPolicy = createMock<Policy>({
                ...adminPolicy,
                role: CONST.POLICY.ROLE.USER,
                employeeList: {[EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.USER, submitsTo: MANAGER_EMAIL}},
            });
            const submittedAction = createMock<ReportAction>({reportActionID: 'SUBMITTED_ACTION_ID', actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED, created: '2025-01-02 10:00:00'});
            const forwardedAction = createMock<ReportAction>({reportActionID: 'FORWARDED_ACTION_ID', actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED, created: '2025-01-02 11:00:00'});

            beforeEach(async () => {
                // The forward check compares the login the report submits to with the manager's, which it reads from the personal details store
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[MANAGER_ACCOUNT_ID]: {accountID: MANAGER_ACCOUNT_ID, login: MANAGER_EMAIL}});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, memberPolicy);
            });

            it('lets the submitter split when the passed report actions show no forward, even though the cached ones do', async () => {
                // Given cached actions that already hold a forward after the submit, while the caller's list stops at the submit
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                    [submittedAction.reportActionID]: submittedAction,
                    [forwardedAction.reportActionID]: forwardedAction,
                });
                const checkSplit = (reportActions?: ReportAction[]) =>
                    isSplitAction({
                        report: submittedReport,
                        reportTransactions: [submittedTransaction],
                        originalTransaction: createMock<Transaction>({}),
                        currentUserLogin: EMPLOYEE_EMAIL,
                        currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
                        rules: {},
                        reportOwnerLogin: EMPLOYEE_EMAIL,
                        reportManagerLogin: MANAGER_EMAIL,
                        policy: memberPolicy,
                        reportActions,
                    });

                // When the split check gets the caller's list, Then the submitter can split, because the report still awaits its first approver there
                expect(checkSplit([submittedAction])).toBe(true);

                // And a caller that leaves the list out still reads the cache, where the forward hides the split
                expect(checkSplit()).toBe(false);
            });

            it('hides Split in the transaction thread when the parent report actions show a forward that the cache does not have yet', async () => {
                // Given cached actions that stop at the submit, while the parent report actions the thread holds include the forward after it
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[submittedAction.reportActionID]: submittedAction});

                const getThreadActions = (parentReportActions: ReportAction[]) =>
                    getSecondaryTransactionThreadActions({
                        currentUserLogin: EMPLOYEE_EMAIL,
                        currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
                        parentReport: submittedReport,
                        parentReportOwnerLogin: EMPLOYEE_EMAIL,
                        parentReportManagerLogin: undefined,
                        parentReportActions: Object.fromEntries(parentReportActions.map((action) => [action.reportActionID, action])),
                        parentReportTransactions: [],
                        reportTransaction: submittedTransaction,
                        reportAction: undefined,
                        originalTransaction: createMock<Transaction>({}),
                        policy: memberPolicy,
                        isChatReportArchived: false,
                        rules: {},
                        cardList: undefined,
                    });

                // When the thread's secondary actions are built from the parent history the thread holds,
                // Then Split is offered while that history stops at the submit, and hidden once it holds the forward the cache lacks,
                // because the split check reads the same parent history as the delete check
                expect(getThreadActions([submittedAction])).toContain(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SPLIT);
                expect(getThreadActions([submittedAction, forwardedAction])).not.toContain(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SPLIT);
            });
        });
    });

    describe('isMergeAction', () => {
        beforeEach(() => {
            jest.clearAllMocks();
        });

        it('should return true for transactions with negative amounts', () => {
            const report = createMock<Report>({
                reportID: REPORT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            });

            const transaction = createMock<Transaction>({
                transactionID: 'TRANSACTION_ID',
                amount: -100,
                currency: 'USD',
            });

            const policy = createMock<Policy>({
                role: CONST.POLICY.ROLE.ADMIN,
            });

            jest.spyOn(ReportUtils, 'getTransactionDetails').mockReturnValue({
                amount: -100,
                created: '2025-01-01',
                attendees: [],
                currency: 'USD',
                merchant: 'Test Merchant',
                comment: '',
                category: '',
                reimbursable: true,
                billable: false,
                tag: '',
                transactionID: 'TRANSACTION_ID',
                originalAmount: 100,
                originalCurrency: 'USD',
                postedDate: '2025-01-01',
                cardID: 1,
                convertedAmount: -100,
            });

            jest.spyOn(ReportUtils, 'isMoneyRequestReportEligibleForMerge').mockReturnValue(true);

            const result = getSecondaryReportActions({
                currentUserLogin: EMPLOYEE_EMAIL,
                currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
                submitterLogin: '',
                managerLogin: undefined,
                report,
                chatReport: undefined,
                reportTransactions: [transaction],
                originalTransaction: createMock<Transaction>({}),
                violations: {},
                bankAccountList: {},
                policy,
                rules: undefined,
                policyApprovalRules: undefined,
                cardList: undefined,
            });

            expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.MERGE)).toBe(true);
        });

        it('should return true for transactions with positive amounts when eligible', () => {
            const report = createMock<Report>({
                reportID: REPORT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            });

            const transaction = createMock<Transaction>({
                transactionID: 'TRANSACTION_ID',
                amount: 100,
                currency: 'USD',
            });

            const policy = createMock<Policy>({
                role: CONST.POLICY.ROLE.ADMIN,
            });

            jest.spyOn(ReportUtils, 'getTransactionDetails').mockReturnValue({
                amount: 100,
                created: '2025-01-01',
                attendees: [],
                currency: 'USD',
                merchant: 'Test Merchant',
                comment: '',
                category: '',
                reimbursable: true,
                billable: false,
                tag: '',
                transactionID: 'TRANSACTION_ID',
                originalAmount: 100,
                originalCurrency: 'USD',
                postedDate: '2025-01-01',
                cardID: 1,
                convertedAmount: 100,
            });

            jest.spyOn(ReportUtils, 'isMoneyRequestReportEligibleForMerge').mockReturnValue(true);

            const result = getSecondaryReportActions({
                currentUserLogin: EMPLOYEE_EMAIL,
                currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
                submitterLogin: '',
                managerLogin: undefined,
                report,
                chatReport: undefined,
                reportTransactions: [transaction],
                originalTransaction: createMock<Transaction>({}),
                violations: {},
                bankAccountList: {},
                policy,
                rules: undefined,
                policyApprovalRules: undefined,
                cardList: undefined,
            });

            expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.MERGE)).toBe(true);
        });

        describe('on a Submit & Close workspace with instant submit', () => {
            const report = createMock<Report>({
                reportID: REPORT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            });
            const policy = createMock<Policy>({
                role: CONST.POLICY.ROLE.ADMIN,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                autoReporting: true,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            });

            const getActionsFor = (reimbursable: boolean) =>
                getSecondaryReportActions({
                    currentUserLogin: EMPLOYEE_EMAIL,
                    currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
                    submitterLogin: '',
                    managerLogin: undefined,
                    report,
                    chatReport: undefined,
                    reportTransactions: [createMock<Transaction>({transactionID: 'TRANSACTION_ID', reportID: REPORT_ID, amount: 100, currency: 'USD', reimbursable})],
                    originalTransaction: createMock<Transaction>({}),
                    violations: {},
                    bankAccountList: {},
                    policy,
                    rules: undefined,
                    policyApprovalRules: undefined,
                    cardList: undefined,
                });

            // The report is otherwise eligible, so only the non-reimbursable rule decides
            let isMoneyRequestReportEligibleForMergeSpy: jest.SpyInstance;
            beforeEach(() => {
                isMoneyRequestReportEligibleForMergeSpy = jest.spyOn(ReportUtils, 'isMoneyRequestReportEligibleForMerge').mockReturnValue(true);
            });
            afterEach(() => {
                isMoneyRequestReportEligibleForMergeSpy.mockRestore();
            });

            it("hides Merge when the report's only expense is non-reimbursable", () => {
                // Given a report whose only expense is non-reimbursable
                // When the secondary actions are resolved
                const result = getActionsFor(false);

                // Then Merge is hidden
                expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.MERGE)).toBe(false);
            });

            it("shows Merge when the report's only expense is reimbursable", () => {
                // Given a report whose only expense is reimbursable
                // When the secondary actions are resolved
                const result = getActionsFor(true);

                // Then Merge is shown
                expect(result.includes(CONST.REPORT.SECONDARY_ACTIONS.MERGE)).toBe(true);
            });
        });

        describe('from the transaction thread on a Submit & Close workspace with instant submit', () => {
            const report = createMock<Report>({
                reportID: REPORT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            });
            const policy = createMock<Policy>({
                role: CONST.POLICY.ROLE.ADMIN,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                autoReporting: true,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            });
            const nonReimbursableExpense = createMock<Transaction>({transactionID: 'NON_REIMBURSABLE_ID', reportID: REPORT_ID, amount: 100, currency: 'USD', reimbursable: false});
            const reimbursableExpense = createMock<Transaction>({transactionID: 'REIMBURSABLE_ID', reportID: REPORT_ID, amount: 200, currency: 'USD', reimbursable: true});

            const getThreadActions = (parentReportTransactions: Transaction[]) =>
                getSecondaryTransactionThreadActions({
                    currentUserLogin: EMPLOYEE_EMAIL,
                    currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
                    parentReport: report,
                    parentReportOwnerLogin: EMPLOYEE_EMAIL,
                    parentReportManagerLogin: undefined,
                    parentReportActions: undefined,
                    parentReportTransactions,
                    reportTransaction: nonReimbursableExpense,
                    reportAction: undefined,
                    originalTransaction: createMock<Transaction>({}),
                    policy,
                    isChatReportArchived: false,
                    rules: {},
                    cardList: undefined,
                });

            // The report is otherwise eligible, so only the non-reimbursable rule decides
            let isMoneyRequestReportEligibleForMergeSpy: jest.SpyInstance;
            beforeEach(() => {
                isMoneyRequestReportEligibleForMergeSpy = jest.spyOn(ReportUtils, 'isMoneyRequestReportEligibleForMerge').mockReturnValue(true);
            });
            afterEach(() => {
                isMoneyRequestReportEligibleForMergeSpy.mockRestore();
            });

            it('hides Merge when every expense on the parent report is non-reimbursable', () => {
                // Given a non-reimbursable expense that is the only one on its report
                // When its thread actions are built
                const result = getThreadActions([nonReimbursableExpense]);

                // Then Merge is hidden
                expect(result).not.toContain(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.MERGE);
            });

            it('shows Merge for a non-reimbursable expense when the parent report also has a reimbursable one', () => {
                // Given the same expense on a report that also has a reimbursable expense
                // When its thread actions are built
                const result = getThreadActions([nonReimbursableExpense, reimbursableExpense]);

                // Then Merge is shown, because the rule looks at the whole report
                expect(result).toContain(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.MERGE);
            });
        });

        it('does not loop over the expenses for the non-reimbursable check outside Submit & Close workspaces', () => {
            // Given a report on a workspace without Submit & Close, where the check for reports with only non-reimbursable expenses never applies.
            // The expense has an error, so the split check returns before its own non-reimbursable check and only the merge check is measured.
            const report = createMock<Report>({
                reportID: REPORT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            });
            const transactions = [createMock<Transaction>({transactionID: 'TRANSACTION_ID', amount: 100, errors: {error: 'Error'}})];
            const policy = createMock<Policy>({role: CONST.POLICY.ROLE.ADMIN, approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC});
            const hasOnlyNonReimbursableTransactionsSpy = jest.spyOn(ReportUtils, 'hasOnlyNonReimbursableTransactions');

            // When the secondary actions are resolved
            getSecondaryReportActions({
                currentUserLogin: EMPLOYEE_EMAIL,
                currentUserAccountID: EMPLOYEE_ACCOUNT_ID,
                submitterLogin: '',
                managerLogin: undefined,
                report,
                chatReport: undefined,
                reportTransactions: transactions,
                originalTransaction: createMock<Transaction>({}),
                violations: {},
                bankAccountList: {},
                policy,
                rules: undefined,
                policyApprovalRules: undefined,
                cardList: undefined,
            });

            // Then the merge check does not read the report's expenses, because that check only matters on Submit & Close workspaces with instant submit
            expect(hasOnlyNonReimbursableTransactionsSpy).not.toHaveBeenCalled();
            hasOnlyNonReimbursableTransactionsSpy.mockRestore();
        });
    });

    describe('isMergeActionForSelectedTransactions', () => {
        beforeEach(() => {
            jest.clearAllMocks();
        });

        it('does not loop over the expenses for the non-reimbursable check outside Submit & Close workspaces', () => {
            // Given a selected expense on a workspace without Submit & Close, where the check for reports with only non-reimbursable expenses never applies
            const transactions = [createMock<Transaction>({transactionID: '1', amount: 100})];
            const reports = [createMock<Report>({reportID: '1', type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1'})];
            const policies = createMock<Policy[]>([{id: 'policy1', role: CONST.POLICY.ROLE.ADMIN, approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC}]);
            const isMoneyRequestReportEligibleForMergeSpy = jest.spyOn(ReportUtils, 'isMoneyRequestReportEligibleForMerge').mockReturnValue(true);
            const hasOnlyNonReimbursableTransactionsSpy = jest.spyOn(ReportUtils, 'hasOnlyNonReimbursableTransactions');

            // When the merge action is checked for the selection
            const result = isMergeActionForSelectedTransactions(transactions, reports, policies, undefined, undefined, new Map());

            // Then the merge is allowed without reading the report's expenses, because that check only matters on Submit & Close workspaces with instant submit
            expect(result).toBe(true);
            expect(hasOnlyNonReimbursableTransactionsSpy).not.toHaveBeenCalled();
            hasOnlyNonReimbursableTransactionsSpy.mockRestore();
            isMoneyRequestReportEligibleForMergeSpy.mockRestore();
        });

        describe('on a Submit & Close workspace with instant submit', () => {
            const nonReimbursableTransaction = createMock<Transaction>({transactionID: '1', reportID: '1', amount: 100, reimbursable: false});
            const reimbursableTransaction = createMock<Transaction>({transactionID: '2', reportID: '1', amount: 200, reimbursable: true});
            const reports = [createMock<Report>({reportID: '1', type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1'})];
            const policies = createMock<Policy[]>([
                {
                    id: 'policy1',
                    role: CONST.POLICY.ROLE.ADMIN,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                    autoReporting: true,
                    autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
                },
            ]);

            // The report is otherwise eligible, so only the non-reimbursable rule decides
            let isMoneyRequestReportEligibleForMergeSpy: jest.SpyInstance;
            beforeEach(() => {
                isMoneyRequestReportEligibleForMergeSpy = jest.spyOn(ReportUtils, 'isMoneyRequestReportEligibleForMerge').mockReturnValue(true);
            });
            afterEach(() => {
                isMoneyRequestReportEligibleForMergeSpy.mockRestore();
            });

            it('hides Merge when every expense of the report in the map is non-reimbursable', () => {
                // Given a selected non-reimbursable expense, which is the report's only expense in the map
                const transactionsByReportID = new Map([['1', [nonReimbursableTransaction]]]);

                // When the merge action is checked
                const result = isMergeActionForSelectedTransactions([nonReimbursableTransaction], reports, policies, undefined, undefined, transactionsByReportID);

                // Then it is hidden
                expect(result).toBe(false);
            });

            it('reads the whole report from the map, not just the selection', () => {
                // Given the same selection, while the map also holds an unselected reimbursable expense of the report
                const transactionsByReportID = new Map([['1', [nonReimbursableTransaction, reimbursableTransaction]]]);

                // When the merge action is checked
                const result = isMergeActionForSelectedTransactions([nonReimbursableTransaction], reports, policies, undefined, undefined, transactionsByReportID);

                // Then it is allowed, because the report has something reimbursable
                expect(result).toBe(true);
            });
        });

        it('should return false when there are more than 2 transactions', () => {
            const transactions = [
                createMock<Transaction>({transactionID: '1', amount: 100}),
                createMock<Transaction>({transactionID: '2', amount: 200}),
                createMock<Transaction>({transactionID: '3', amount: 300}),
            ];
            const reports = [createMock<Report>({reportID: '1', type: CONST.REPORT.TYPE.EXPENSE})];
            const policies = createMock<Policy[]>([{id: 'policy1', role: CONST.POLICY.ROLE.ADMIN}]);

            const result = isMergeActionForSelectedTransactions(transactions, reports, policies, undefined, undefined, new Map());

            expect(result).toBe(false);
        });

        it('should return false when there are more than 2 reports', () => {
            const transactions = [createMock<Transaction>({transactionID: '1', amount: 100})];
            const reports = [
                createMock<Report>({reportID: '1', type: CONST.REPORT.TYPE.EXPENSE}),
                createMock<Report>({reportID: '2', type: CONST.REPORT.TYPE.EXPENSE}),
                createMock<Report>({reportID: '3', type: CONST.REPORT.TYPE.EXPENSE}),
            ];
            const policies = createMock<Policy[]>([{id: 'policy1', role: CONST.POLICY.ROLE.ADMIN}]);

            const result = isMergeActionForSelectedTransactions(transactions, reports, policies, undefined, undefined, new Map());

            expect(result).toBe(false);
        });

        it('should return false when there are more than 2 policies', () => {
            const transactions = [createMock<Transaction>({transactionID: '1', amount: 100})];
            const reports = [createMock<Report>({reportID: '1', type: CONST.REPORT.TYPE.EXPENSE})];
            const policies = createMock<Policy[]>([
                {id: 'policy1', role: CONST.POLICY.ROLE.ADMIN},
                {id: 'policy2', role: CONST.POLICY.ROLE.ADMIN},
                {id: 'policy3', role: CONST.POLICY.ROLE.ADMIN},
            ]);

            const result = isMergeActionForSelectedTransactions(transactions, reports, policies, undefined, undefined, new Map());

            expect(result).toBe(false);
        });

        it('should return false when a report is not eligible for merge', () => {
            const transactions = [createMock<Transaction>({transactionID: '1', amount: 100})];
            const reports = [createMock<Report>({reportID: '1', type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1'})];
            const policies = createMock<Policy[]>([{id: 'policy1', role: CONST.POLICY.ROLE.USER}]);

            jest.spyOn(ReportUtils, 'isMoneyRequestReportEligibleForMerge').mockReturnValue(false);

            const result = isMergeActionForSelectedTransactions(transactions, reports, policies, undefined, undefined, new Map());

            expect(result).toBe(false);
            expect(ReportUtils.isMoneyRequestReportEligibleForMerge).toHaveBeenCalledWith(reports.at(0), false, undefined, undefined, undefined);
        });

        it('should return true for single transaction when report is eligible for merge', () => {
            const transactions = [createMock<Transaction>({transactionID: '1', amount: 100})];
            const reports = [createMock<Report>({reportID: '1', type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1'})];
            const policies = createMock<Policy[]>([{id: 'policy1', role: CONST.POLICY.ROLE.ADMIN}]);

            jest.spyOn(ReportUtils, 'isMoneyRequestReportEligibleForMerge').mockReturnValue(true);

            const result = isMergeActionForSelectedTransactions(transactions, reports, policies, undefined, undefined, new Map());

            expect(result).toBe(true);
            expect(ReportUtils.isMoneyRequestReportEligibleForMerge).toHaveBeenCalledWith(reports.at(0), true, undefined, undefined, undefined);
        });

        it('should return true for two eligible transactions', () => {
            const transaction1 = createMock<Transaction>({
                transactionID: '1',
                amount: 100,
                managedCard: false,
            });
            const transaction2 = createMock<Transaction>({
                transactionID: '2',
                amount: 200,
                managedCard: false,
            });
            const transactions = [transaction1, transaction2];
            const reports = [
                createMock<Report>({reportID: '1', type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1'}),
                createMock<Report>({reportID: '2', type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1'}),
            ];
            const policies = createMock<Policy[]>([{id: 'policy1', role: CONST.POLICY.ROLE.ADMIN}]);

            jest.spyOn(ReportUtils, 'isMoneyRequestReportEligibleForMerge').mockReturnValue(true);

            const result = isMergeActionForSelectedTransactions(transactions, reports, policies, undefined, undefined, new Map());

            expect(result).toBe(true);
        });

        it('should return false when transactions are not eligible for merge', () => {
            const transaction1 = createMock<Transaction>({
                transactionID: '1',
                amount: 100,
                managedCard: true,
            });
            const transaction2 = createMock<Transaction>({
                transactionID: '2',
                amount: 200,
                managedCard: true,
            });
            const transactions = [transaction1, transaction2];
            const reports = [
                createMock<Report>({reportID: '1', type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1'}),
                createMock<Report>({reportID: '2', type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1'}),
            ];
            const policies = createMock<Policy[]>([{id: 'policy1', role: CONST.POLICY.ROLE.ADMIN}]);

            jest.spyOn(ReportUtils, 'isMoneyRequestReportEligibleForMerge').mockReturnValue(true);

            const result = isMergeActionForSelectedTransactions(transactions, reports, policies, undefined, undefined, new Map());

            expect(result).toBe(false);
        });

        it('should handle missing policy gracefully', () => {
            const transactions = [createMock<Transaction>({transactionID: '1', amount: 100})];
            const reports = [createMock<Report>({reportID: '1', type: CONST.REPORT.TYPE.EXPENSE, policyID: 'nonexistent'})];
            const policies = createMock<Policy[]>([{id: 'policy1', role: CONST.POLICY.ROLE.ADMIN}]);

            const result = isMergeActionForSelectedTransactions(transactions, reports, policies, undefined, undefined, new Map());

            // Should return true because when policy is not found, function doesn't prevent merging
            // (since we have 1 transaction, it will return true after the policy check)
            expect(result).toBe(true);
        });

        it('should return true for admin user with eligible reports', () => {
            const transactions = [createMock<Transaction>({transactionID: '1', amount: 100})];
            const reports = [createMock<Report>({reportID: '1', type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1'})];
            const policies = createMock<Policy[]>([{id: 'policy1', role: CONST.POLICY.ROLE.ADMIN}]);

            jest.spyOn(ReportUtils, 'isMoneyRequestReportEligibleForMerge').mockReturnValue(true);

            const result = isMergeActionForSelectedTransactions(transactions, reports, policies, undefined, undefined, new Map());

            expect(result).toBe(true);
            expect(ReportUtils.isMoneyRequestReportEligibleForMerge).toHaveBeenCalledWith(reports.at(0), true, undefined, undefined, undefined);
        });

        it('should return false for non-admin user with ineligible reports', () => {
            const transactions = [createMock<Transaction>({transactionID: '1', amount: 100})];
            const reports = [createMock<Report>({reportID: '1', type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1'})];
            const policies = createMock<Policy[]>([{id: 'policy1', role: CONST.POLICY.ROLE.USER}]);

            jest.spyOn(ReportUtils, 'isMoneyRequestReportEligibleForMerge').mockReturnValue(false);

            const result = isMergeActionForSelectedTransactions(transactions, reports, policies, undefined, undefined, new Map());

            expect(result).toBe(false);
            expect(ReportUtils.isMoneyRequestReportEligibleForMerge).toHaveBeenCalledWith(reports.at(0), false, undefined, undefined, undefined);
        });

        it('should return false when one of multiple reports is not eligible', () => {
            const transactions = [createMock<Transaction>({transactionID: '1', amount: 100}), createMock<Transaction>({transactionID: '2', amount: 200})];
            const reports = createMock<Report[]>([
                {reportID: '1', type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1'},
                {reportID: '2', type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy2'},
            ]);
            const policies = createMock<Policy[]>([
                {id: 'policy1', role: CONST.POLICY.ROLE.ADMIN},
                {id: 'policy2', role: CONST.POLICY.ROLE.USER},
            ]);

            jest.spyOn(ReportUtils, 'isMoneyRequestReportEligibleForMerge')
                .mockReturnValueOnce(true) // First report eligible
                .mockReturnValueOnce(false); // Second report not eligible

            const result = isMergeActionForSelectedTransactions(transactions, reports, policies, undefined, undefined, new Map());

            expect(result).toBe(false);
            expect(ReportUtils.isMoneyRequestReportEligibleForMerge).toHaveBeenCalledTimes(2);
            expect(ReportUtils.isMoneyRequestReportEligibleForMerge).toHaveBeenNthCalledWith(1, reports.at(0), true, undefined, undefined, undefined);
            expect(ReportUtils.isMoneyRequestReportEligibleForMerge).toHaveBeenNthCalledWith(2, reports.at(1), false, undefined, undefined, undefined);
        });

        describe('preventing merge for transactions belonging to different users', () => {
            beforeEach(() => {
                jest.spyOn(ReportUtils, 'isMoneyRequestReportEligibleForMerge').mockReturnValue(true);
            });

            it('should return true when both transactions are unreported', () => {
                const transaction1 = createMock<Transaction>({
                    transactionID: '1',
                    reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                    amount: 100,
                });
                const transaction2 = createMock<Transaction>({
                    transactionID: '2',
                    reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                    amount: 200,
                });
                const transactions = [transaction1, transaction2];
                const reports: Report[] = [];
                const policies = createMock<Policy[]>([{id: 'policy1', role: CONST.POLICY.ROLE.ADMIN}]);

                const result = isMergeActionForSelectedTransactions(transactions, reports, policies, undefined, undefined, new Map());

                expect(result).toBe(true);
            });

            it('should return true when both reported transactions have the same owner', () => {
                const transaction1 = createMock<Transaction>({
                    transactionID: '1',
                    reportID: 'report1',
                    amount: 100,
                });
                const transaction2 = createMock<Transaction>({
                    transactionID: '2',
                    reportID: 'report2',
                    amount: 200,
                });
                const transactions = [transaction1, transaction2];
                const reports = createMock<Report[]>([
                    {reportID: 'report1', ownerAccountID: EMPLOYEE_ACCOUNT_ID, type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1'},
                    {reportID: 'report2', ownerAccountID: EMPLOYEE_ACCOUNT_ID, type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1'},
                ]);
                const policies = createMock<Policy[]>([{id: 'policy1', role: CONST.POLICY.ROLE.ADMIN}]);

                const result = isMergeActionForSelectedTransactions(transactions, reports, policies, undefined, undefined, new Map(), EMPLOYEE_ACCOUNT_ID);

                expect(result).toBe(true);
            });

            it('should return false when both reported transactions belong to different users', () => {
                const transaction1 = createMock<Transaction>({
                    transactionID: '1',
                    reportID: 'report1',
                    amount: 100,
                });
                const transaction2 = createMock<Transaction>({
                    transactionID: '2',
                    reportID: 'report2',
                    amount: 200,
                });
                const transactions = [transaction1, transaction2];
                const reports = createMock<Report[]>([
                    {reportID: 'report1', ownerAccountID: EMPLOYEE_ACCOUNT_ID, type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1'},
                    {reportID: 'report2', ownerAccountID: MANAGER_ACCOUNT_ID, type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1'},
                ]);
                const policies = createMock<Policy[]>([{id: 'policy1', role: CONST.POLICY.ROLE.ADMIN}]);

                const result = isMergeActionForSelectedTransactions(transactions, reports, policies, undefined, undefined, new Map(), EMPLOYEE_ACCOUNT_ID);

                expect(result).toBe(false);
            });

            it('should return true when first transaction is unreported and second belongs to current user', () => {
                const transaction1 = createMock<Transaction>({
                    transactionID: '1',
                    reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                    amount: 100,
                });
                const transaction2 = createMock<Transaction>({
                    transactionID: '2',
                    reportID: 'report2',
                    amount: 200,
                });
                const transactions = [transaction1, transaction2];
                const reports = createMock<Report[]>([{reportID: 'report2', ownerAccountID: EMPLOYEE_ACCOUNT_ID, type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1'}]);
                const policies = createMock<Policy[]>([{id: 'policy1', role: CONST.POLICY.ROLE.ADMIN}]);

                const result = isMergeActionForSelectedTransactions(transactions, reports, policies, undefined, undefined, new Map(), EMPLOYEE_ACCOUNT_ID);

                expect(result).toBe(true);
            });

            it('should return true when second transaction is unreported and first belongs to current user', () => {
                const transaction1 = createMock<Transaction>({
                    transactionID: '1',
                    reportID: 'report1',
                    amount: 100,
                });
                const transaction2 = createMock<Transaction>({
                    transactionID: '2',
                    reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                    amount: 200,
                });
                const transactions = [transaction1, transaction2];
                const reports = createMock<Report[]>([{reportID: 'report1', ownerAccountID: EMPLOYEE_ACCOUNT_ID, type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1'}]);
                const policies = createMock<Policy[]>([{id: 'policy1', role: CONST.POLICY.ROLE.ADMIN}]);

                const result = isMergeActionForSelectedTransactions(transactions, reports, policies, undefined, undefined, new Map(), EMPLOYEE_ACCOUNT_ID);

                expect(result).toBe(true);
            });

            it('should return false when first transaction is unreported and second belongs to different user', () => {
                const transaction1 = createMock<Transaction>({
                    transactionID: '1',
                    reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                    amount: 100,
                });
                const transaction2 = createMock<Transaction>({
                    transactionID: '2',
                    reportID: 'report2',
                    amount: 200,
                });
                const transactions = [transaction1, transaction2];
                const reports = createMock<Report[]>([{reportID: 'report2', ownerAccountID: EMPLOYEE_ACCOUNT_ID, type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1'}]);
                const policies = createMock<Policy[]>([{id: 'policy1'}]);

                const result = isMergeActionForSelectedTransactions(transactions, reports, policies, undefined, undefined, new Map(), MANAGER_ACCOUNT_ID);

                expect(result).toBe(false);
            });

            it('should return false when second transaction is unreported and first belongs to different user', () => {
                const transaction1 = createMock<Transaction>({
                    transactionID: '1',
                    reportID: 'report1',
                    amount: 100,
                });
                const transaction2 = createMock<Transaction>({
                    transactionID: '2',
                    reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                    amount: 200,
                });
                const transactions = [transaction1, transaction2];
                const reports = createMock<Report[]>([{reportID: 'report1', ownerAccountID: EMPLOYEE_ACCOUNT_ID, type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1'}]);
                const policies = createMock<Policy[]>([{id: 'policy1', role: CONST.POLICY.ROLE.ADMIN}]);

                const result = isMergeActionForSelectedTransactions(transactions, reports, policies, undefined, undefined, new Map(), MANAGER_ACCOUNT_ID);

                expect(result).toBe(false);
            });
        });
    });

    describe('isChangeWorkspaceAction', () => {
        // Helper functions
        const createReport = (overrides = {}) =>
            createMock<Report>({
                reportID: String(REPORT_ID),
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: EMPLOYEE_ACCOUNT_ID,
                policyID: POLICY_ID,
                ...overrides,
            });

        const createPolicy = (id: string) =>
            createMock<Policy>({
                id,
                type: CONST.POLICY.TYPE.TEAM,
            });

        const createPolicies = (...policyIds: string[]) =>
            policyIds.reduce((acc, id) => {
                acc[`${ONYXKEYS.COLLECTION.POLICY}${id}`] = createPolicy(id);
                return acc;
            }, createMock<Record<string, Policy>>({}));

        type IsWorkspaceEligibleForReportChangeMock = (
            ...args: Parameters<typeof ReportUtils.isWorkspaceEligibleForReportChange>
        ) => ReturnType<typeof ReportUtils.isWorkspaceEligibleForReportChange>;
        type MockConfig = Partial<{
            isIOUReport: boolean;
            doesReportContainRequestsFromMultipleUsers: boolean;
            isCurrentUserSubmitter: boolean;
            isReportManager: boolean;
            isWorkspaceEligibleForReportChange: boolean | IsWorkspaceEligibleForReportChangeMock;
            canEditReportPolicy: boolean;
            isExported: boolean;
            isSettled: boolean;
        }>;

        const setupMocks = (mocks: MockConfig = {}) => {
            jest.spyOn(ReportUtils, 'isIOUReport').mockReturnValue(mocks.isIOUReport ?? false);
            jest.spyOn(ReportTransactions, 'doesReportContainRequestsFromMultipleUsers').mockReturnValue(mocks.doesReportContainRequestsFromMultipleUsers ?? false);
            jest.spyOn(ReportUtils, 'isCurrentUserSubmitter').mockReturnValue(mocks.isCurrentUserSubmitter ?? false);
            jest.spyOn(ReportUtils, 'isReportManager').mockReturnValue(mocks.isReportManager ?? false);
            jest.spyOn(ReportUtils, 'canEditReportPolicy').mockReturnValue(mocks.canEditReportPolicy ?? true);
            jest.spyOn(ReportUtils, 'isExported').mockReturnValue(mocks.isExported ?? false);
            jest.spyOn(ReportUtils, 'isSettled').mockReturnValue(mocks.isSettled ?? false);

            const workspaceEligibilityMock = jest.spyOn(ReportUtils, 'isWorkspaceEligibleForReportChange');
            const workspaceEligibility = mocks.isWorkspaceEligibleForReportChange ?? true;
            if (typeof workspaceEligibility === 'function') {
                workspaceEligibilityMock.mockImplementation(workspaceEligibility);
            } else {
                workspaceEligibilityMock.mockReturnValue(workspaceEligibility);
            }
        };

        beforeEach(() => {
            jest.clearAllMocks();
        });

        it('should return false when IOU report contains requests from multiple users', () => {
            setupMocks({isIOUReport: true, doesReportContainRequestsFromMultipleUsers: true});
            const report = createReport({type: CONST.REPORT.TYPE.IOU});
            const policies = createPolicies(POLICY_ID);

            expect(isChangeWorkspaceAction(report, policies, EMPLOYEE_EMAIL, '')).toBe(false);
        });

        it('should return false when IOU report and user is neither submitter nor manager', () => {
            setupMocks({isIOUReport: true});
            const report = createReport({type: CONST.REPORT.TYPE.IOU});
            const policies = createPolicies(POLICY_ID);

            expect(isChangeWorkspaceAction(report, policies, EMPLOYEE_EMAIL, '')).toBe(false);
        });

        it('should return false when there are no available policies', () => {
            setupMocks({isWorkspaceEligibleForReportChange: false});
            const report = createReport();
            const policies = createPolicies(POLICY_ID);

            expect(isChangeWorkspaceAction(report, policies, EMPLOYEE_EMAIL, '')).toBe(false);
        });

        it('should return false when only one available policy and it is the same as current report policy', () => {
            setupMocks();
            const report = createReport({policyID: POLICY_ID});
            const policies = createPolicies(POLICY_ID);

            expect(isChangeWorkspaceAction(report, policies, EMPLOYEE_EMAIL, '')).toBe(false);
        });

        it('should return true when only one available policy but report has no policy', () => {
            setupMocks();
            const report = createReport({policyID: undefined});
            const policies = createPolicies(POLICY_ID);

            expect(isChangeWorkspaceAction(report, policies, EMPLOYEE_EMAIL, '')).toBe(true);
        });

        it('should return true when only one available policy and it is different from current report policy', () => {
            setupMocks({
                isWorkspaceEligibleForReportChange: (
                    _submitterEmail: Parameters<typeof ReportUtils.isWorkspaceEligibleForReportChange>[0],
                    policy: Parameters<typeof ReportUtils.isWorkspaceEligibleForReportChange>[1],
                ) => policy?.id === POLICY_ID,
            });
            const report = createReport({policyID: OLD_POLICY_ID});
            const policies = createPolicies(POLICY_ID, OLD_POLICY_ID);

            expect(isChangeWorkspaceAction(report, policies, EMPLOYEE_EMAIL, '')).toBe(true);
        });

        it('should return false when cannot edit report policy', () => {
            setupMocks({canEditReportPolicy: false});
            const report = createReport({policyID: OLD_POLICY_ID});
            const policies = createPolicies(POLICY_ID, OLD_POLICY_ID);

            expect(isChangeWorkspaceAction(report, policies, EMPLOYEE_EMAIL, '')).toBe(false);
        });

        it('should return false when report is exported', () => {
            setupMocks({isExported: true});
            const report = createReport({policyID: OLD_POLICY_ID});
            const policies = createPolicies(POLICY_ID, OLD_POLICY_ID);

            expect(isChangeWorkspaceAction(report, policies, EMPLOYEE_EMAIL, '', [])).toBe(false);
        });

        it('should return true when multiple available policies exist', () => {
            setupMocks();
            const report = createReport({policyID: OLD_POLICY_ID});
            const policies = createPolicies(POLICY_ID, OLD_POLICY_ID, 'another_policy');

            expect(isChangeWorkspaceAction(report, policies, EMPLOYEE_EMAIL, '')).toBe(true);
        });

        it('should return true when IOU report with single user and user is submitter', () => {
            setupMocks({isIOUReport: true, isCurrentUserSubmitter: true});
            const report = createReport({type: CONST.REPORT.TYPE.IOU, policyID: OLD_POLICY_ID});
            const policies = createPolicies(POLICY_ID, OLD_POLICY_ID);

            expect(isChangeWorkspaceAction(report, policies, EMPLOYEE_EMAIL, '')).toBe(true);
        });

        it('should return true when IOU report with single user and user is manager', () => {
            setupMocks({isIOUReport: true, isReportManager: true});
            const report = createReport({type: CONST.REPORT.TYPE.IOU, policyID: OLD_POLICY_ID});
            const policies = createPolicies(POLICY_ID, OLD_POLICY_ID);

            expect(isChangeWorkspaceAction(report, policies, EMPLOYEE_EMAIL, '')).toBe(true);
        });

        it('should return true when report is settled and currentUserLogin is admin of available policies', () => {
            setupMocks({isSettled: true});
            const mockedIsPolicyAdmin = jest.mocked(jest.requireMock<typeof PolicyUtils>('@libs/PolicyUtils').isPolicyAdmin);
            mockedIsPolicyAdmin.mockReturnValue(true);

            const report = createReport({policyID: OLD_POLICY_ID});
            const policies = createPolicies(POLICY_ID, OLD_POLICY_ID);

            expect(isChangeWorkspaceAction(report, policies, ADMIN_EMAIL, '')).toBe(true);
        });

        it('should return false when report is settled and currentUserLogin is not admin of any policy', () => {
            setupMocks({isSettled: true});
            const mockedIsPolicyAdmin = jest.mocked(jest.requireMock<typeof PolicyUtils>('@libs/PolicyUtils').isPolicyAdmin);
            mockedIsPolicyAdmin.mockReturnValue(false);

            const report = createReport({policyID: OLD_POLICY_ID});
            const policies = createPolicies(POLICY_ID, OLD_POLICY_ID);

            expect(isChangeWorkspaceAction(report, policies, EMPLOYEE_EMAIL, '')).toBe(false);
        });

        it('should filter policies by admin role using currentUserLogin when report is settled', () => {
            setupMocks({isSettled: true});
            const report = createReport({policyID: OLD_POLICY_ID});
            const policies = createPolicies(POLICY_ID, OLD_POLICY_ID);
            const adminPolicy = policies[`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`];
            const mockedIsPolicyAdmin = jest.mocked(jest.requireMock<typeof PolicyUtils>('@libs/PolicyUtils').isPolicyAdmin);
            mockedIsPolicyAdmin.mockImplementation((policy, login) => {
                return login === ADMIN_EMAIL && policy === adminPolicy;
            });

            // Admin user sees the one eligible policy (POLICY_ID) which differs from report's OLD_POLICY_ID
            expect(isChangeWorkspaceAction(report, policies, ADMIN_EMAIL, '')).toBe(true);
            // Non-admin user has all policies filtered out
            expect(isChangeWorkspaceAction(report, policies, EMPLOYEE_EMAIL, '')).toBe(false);
        });

        it('should not filter policies by admin role when report is not settled', () => {
            setupMocks({isSettled: false});
            const mockedIsPolicyAdmin = jest.mocked(jest.requireMock<typeof PolicyUtils>('@libs/PolicyUtils').isPolicyAdmin);
            mockedIsPolicyAdmin.mockReturnValue(false);

            const report = createReport({policyID: OLD_POLICY_ID});
            const policies = createPolicies(POLICY_ID, OLD_POLICY_ID);

            // Even though isPolicyAdmin returns false, non-settled reports skip the admin check
            expect(isChangeWorkspaceAction(report, policies, EMPLOYEE_EMAIL, '')).toBe(true);
        });

        it('should pass currentUserLogin to isPolicyAdmin for each candidate policy when settled', () => {
            setupMocks({isSettled: true});
            const mockedIsPolicyAdmin = jest.mocked(jest.requireMock<typeof PolicyUtils>('@libs/PolicyUtils').isPolicyAdmin);
            mockedIsPolicyAdmin.mockReturnValue(true);

            const report = createReport({policyID: OLD_POLICY_ID});
            const policies = createPolicies(POLICY_ID, OLD_POLICY_ID);
            const testLogin = 'specific-user@mail.com';

            isChangeWorkspaceAction(report, policies, testLogin, '');

            const callsWithLogin = mockedIsPolicyAdmin.mock.calls.filter((call: unknown[]) => call.at(1) === testLogin);
            expect(callsWithLogin.length).toBeGreaterThan(0);
        });

        it('should not check any workspace when the user cannot edit the report policy', () => {
            // Given a user who cannot edit the report's workspace, and two other workspaces the report could move to
            setupMocks({canEditReportPolicy: false});
            const report = createReport({policyID: OLD_POLICY_ID});
            const policies = createPolicies(POLICY_ID, OLD_POLICY_ID);

            // When we check whether the report can change workspace
            const result = isChangeWorkspaceAction(report, policies, EMPLOYEE_EMAIL, '');

            // Then it returns false without checking any workspace, because only someone who can edit the report's workspace can move the report
            expect(result).toBe(false);
            expect(ReportUtils.isWorkspaceEligibleForReportChange).not.toHaveBeenCalled();
        });

        it('should check the workspaces when the user can edit the report policy', () => {
            // Given a user who can edit the report's workspace, and two other workspaces the report could move to
            setupMocks({canEditReportPolicy: true});
            const report = createReport({policyID: OLD_POLICY_ID});
            const policies = createPolicies(POLICY_ID, OLD_POLICY_ID);

            // When we check whether the report can change workspace
            const result = isChangeWorkspaceAction(report, policies, EMPLOYEE_EMAIL, '');

            // Then the workspaces are checked to find one the report can move to, and it returns true
            expect(result).toBe(true);
            expect(ReportUtils.isWorkspaceEligibleForReportChange).toHaveBeenCalled();
        });
    });
});
