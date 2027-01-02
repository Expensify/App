import {renderHook} from '@testing-library/react-native';

import useReportIsArchived from '@hooks/useReportIsArchived';

import type * as PolicyUtils from '@libs/PolicyUtils';
import {getValidConnectedIntegration, isGroupPolicy} from '@libs/PolicyUtils';
import getReportPreviewAction from '@libs/ReportPreviewActionUtils';
import type * as ReportUtils from '@libs/ReportUtils';
import {hasOnlyNonReimbursableTransactions, isPayer} from '@libs/ReportUtils';
import type {hasSubmissionBlockingViolations} from '@libs/TransactionUtils/violations';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, Rule, Transaction, TransactionViolation} from '@src/types/onyx';
import type {NetSuiteConnection} from '@src/types/onyx/Policy';

import type {OnyxCollection} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import type {InvoiceTestData} from '../data/Invoice';

import * as InvoiceData from '../data/Invoice';
import createRandomPolicy from '../utils/collections/policies';
import {createRandomReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const CURRENT_USER_ACCOUNT_ID = 1;
const CURRENT_USER_EMAIL = 'tester@mail.com';

const SESSION = {
    email: CURRENT_USER_EMAIL,
    accountID: CURRENT_USER_ACCOUNT_ID,
};

const PERSONAL_DETAILS = {
    accountID: CURRENT_USER_ACCOUNT_ID,
    login: CURRENT_USER_EMAIL,
};

const REPORT_ID = 1;

jest.mock('@libs/ReportUtils', () => ({
    ...jest.requireActual<typeof ReportUtils>('@libs/ReportUtils'),
    hasAnyViolations: jest.fn().mockReturnValue(false),
    hasOnlyNonReimbursableTransactions: jest.fn().mockReturnValue(false),
}));
jest.mock('@libs/PolicyUtils', () => ({
    ...jest.requireActual<typeof PolicyUtils>('@libs/PolicyUtils'),
    // Read these exports lazily because PolicyUtils and TransactionUtils import each other.
    isPolicyMember: (...args: Parameters<typeof PolicyUtils.isPolicyMember>) => jest.requireActual<typeof PolicyUtils>('@libs/PolicyUtils').isPolicyMember(...args),
    isPolicyAdmin: (...args: Parameters<typeof PolicyUtils.isPolicyAdmin>) => jest.requireActual<typeof PolicyUtils>('@libs/PolicyUtils').isPolicyAdmin(...args),
    isInstantSubmitEnabled: (...args: Parameters<typeof PolicyUtils.isInstantSubmitEnabled>) => jest.requireActual<typeof PolicyUtils>('@libs/PolicyUtils').isInstantSubmitEnabled(...args),
    isPreferredExporter: jest.fn().mockReturnValue(true),
    hasAccountingConnections: jest.fn().mockReturnValue(true),
    getValidConnectedIntegration: jest.fn().mockReturnValue('netsuite'),
    isPaidGroupPolicy: jest.fn().mockReturnValue(true),
    isGroupPolicy: jest.fn().mockReturnValue(true),
}));
jest.mock('@src/libs/SearchUIUtils', () => ({
    getSuggestedSearches: jest.fn().mockReturnValue({}),
}));

describe('getReportPreviewAction', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(async () => {
        Onyx.clear();
        await Onyx.merge(ONYXKEYS.SESSION, SESSION);
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[CURRENT_USER_ACCOUNT_ID]: PERSONAL_DETAILS});
    });

    it('getReportPreviewAction should return ADD_EXPENSE action for report preview with no transactions', async () => {
        const report = createMock<Report>({
            reportID: `${REPORT_ID}`,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            isWaitingOnBankAccount: false,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const policy = createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE);
        expect(
            getReportPreviewAction({
                isReportArchived: false,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.ADD_EXPENSE);
    });

    it('canSubmit should return true for expense preview report with manual submit', async () => {
        const report: Report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            isWaitingOnBankAccount: false,
        };

        const policy = createRandomPolicy(0);
        policy.autoReportingFrequency = CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE;
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        if (policy.harvesting) {
            policy.harvesting.enabled = false;
        }
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            amount: 100,
            merchant: 'Test Merchant',
            created: '2025-01-01',
        });

        // Simulate how components use a hook to pass the isReportArchived parameter
        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));

        await waitForBatchedUpdatesWithAct();

        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.SUBMIT);
    });

    it('canSubmit should return false for an approve-only member', async () => {
        // Given an open expense report owned by the current user, who has the approve-only role on the policy
        const report: Report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            isWaitingOnBankAccount: false,
        };

        const policy = createRandomPolicy(0);
        policy.autoReportingFrequency = CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE;
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        policy.role = CONST.POLICY.ROLE.APPROVE_ONLY;
        if (policy.harvesting) {
            policy.harvesting.enabled = false;
        }
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            amount: 100,
            merchant: 'Test Merchant',
            created: '2025-01-01',
        });

        // Simulate how components use a hook to pass the isReportArchived parameter
        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));

        await waitForBatchedUpdatesWithAct();

        // When the preview action is resolved
        const previewAction = getReportPreviewAction({
            isReportArchived: isReportArchived.current,
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
            currentUserLogin: CURRENT_USER_EMAIL,
            report,
            policy,
            transactions: [transaction],
            bankAccountList: {},
            reportMetadata: undefined,
            ownerLogin: CURRENT_USER_EMAIL,
            rules: undefined,
        });

        // Then it is not SUBMIT
        expect(previewAction).not.toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.SUBMIT);
    });

    // The submitter keeps the SUBMIT action on a prevent-self-approval workspace, matching isSubmitAction in
    // ReportPrimaryActionUtils. SubmitActionButton then mounts and renders itself disabled. Returning VIEW here instead
    // would hide the preview's Submit button entirely while the report header still shows a disabled one.
    it('canSubmit should return true for the submitter when the workspace prevents self-approval', async () => {
        const report: Report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            isWaitingOnBankAccount: false,
        };

        // Self-approval: the submitter is their own approver, so getSubmitToAccountID resolves to the report owner.
        const policy = createRandomPolicy(0);
        policy.autoReportingFrequency = CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE;
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        policy.approvalMode = CONST.POLICY.APPROVAL_MODE.ADVANCED;
        policy.approver = CURRENT_USER_EMAIL;
        policy.preventSelfApproval = true;
        policy.employeeList = {[CURRENT_USER_EMAIL]: {email: CURRENT_USER_EMAIL, submitsTo: CURRENT_USER_EMAIL}};
        if (policy.harvesting) {
            policy.harvesting.enabled = false;
        }
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            amount: 100,
            merchant: 'Test Merchant',
            created: '2025-01-01',
        });

        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));

        await waitForBatchedUpdatesWithAct();

        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.SUBMIT);
    });

    it.each([
        {description: 'the current user is the submitter', isSubmitter: true, preventSelfApproval: true, expectedAction: CONST.REPORT.REPORT_PREVIEW_ACTIONS.SUBMIT},
        {description: 'self-approval prevention is disabled', isSubmitter: false, preventSelfApproval: false, expectedAction: CONST.REPORT.REPORT_PREVIEW_ACTIONS.VIEW},
    ])('should not scan approval rules when $description', async ({isSubmitter, preventSelfApproval, expectedAction}) => {
        // Given an open report with an expense. The preview's Submit check never reads the approval rules, whoever owns the report and whether or not the workspace prevents self approval.
        const ownerAccountID = isSubmitter ? CURRENT_USER_ACCOUNT_ID : CURRENT_USER_ACCOUNT_ID + 1;
        const ownerLogin = isSubmitter ? CURRENT_USER_EMAIL : 'owner@mail.com';
        const policy = createMock<Policy>({
            id: 'preview-policy',
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.USER,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            preventSelfApproval,
            approver: ownerLogin,
            employeeList: {[ownerLogin]: {email: ownerLogin, submitsTo: ownerLogin}},
            harvesting: {enabled: false},
        });
        const report = createMock<Report>({
            reportID: `${REPORT_ID}`,
            policyID: policy.id,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        const transaction = createMock<Transaction>({
            reportID: report.reportID,
            amount: 100,
            merchant: 'Test Merchant',
            created: '2025-01-01',
        });
        const rules = new Proxy<NonNullable<OnyxCollection<Rule>>>(
            {},
            {
                ownKeys: () => {
                    throw new Error('Approval rules should not be scanned');
                },
            },
        );
        await waitForBatchedUpdatesWithAct();

        // When resolving the preview action, enumerating the rules would fail the test.
        const action = getReportPreviewAction({
            isReportArchived: false,
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
            currentUserLogin: CURRENT_USER_EMAIL,
            report,
            policy,
            transactions: [transaction],
            bankAccountList: {},
            reportMetadata: undefined,
            ownerLogin,
            rules,
        });

        // Then the submitter keeps SUBMIT and a non-submitter keeps VIEW without scanning the rules.
        expect(action).toBe(expectedAction);
    });

    describe('checking the expenses of a report for violations before offering Submit', () => {
        const OTHER_MEMBER_ACCOUNT_ID = CURRENT_USER_ACCOUNT_ID + 1;
        const OTHER_MEMBER_EMAIL = 'member@mail.com';

        let hasSubmissionBlockingViolationsSpy: jest.SpyInstance;

        beforeEach(() => {
            hasSubmissionBlockingViolationsSpy = jest.spyOn(
                jest.requireActual<{hasSubmissionBlockingViolations: typeof hasSubmissionBlockingViolations}>('@libs/TransactionUtils/violations'),
                'hasSubmissionBlockingViolations',
            );
        });

        afterEach(() => {
            hasSubmissionBlockingViolationsSpy.mockRestore();
        });

        function getActionForReport(ownerAccountID: number, stateNum: Report['stateNum'], statusNum: Report['statusNum']) {
            const ownerLogin = ownerAccountID === CURRENT_USER_ACCOUNT_ID ? CURRENT_USER_EMAIL : OTHER_MEMBER_EMAIL;
            const policy = createMock<Policy>({
                id: 'preview-policy',
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.USER,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                approver: OTHER_MEMBER_EMAIL,
                employeeList: {
                    [CURRENT_USER_EMAIL]: {email: CURRENT_USER_EMAIL, submitsTo: OTHER_MEMBER_EMAIL},
                    [OTHER_MEMBER_EMAIL]: {email: OTHER_MEMBER_EMAIL, submitsTo: OTHER_MEMBER_EMAIL},
                },
                harvesting: {enabled: false},
            });
            const report = createMock<Report>({
                reportID: `${REPORT_ID}`,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID,
                stateNum,
                statusNum,
            });
            const transaction = createMock<Transaction>({
                reportID: report.reportID,
                amount: 100,
                merchant: 'Test Merchant',
                created: '2025-01-01',
            });

            return getReportPreviewAction({
                isReportArchived: false,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin,
                rules: undefined,
            });
        }

        it.each([
            {description: 'an open report of another member', ownerAccountID: OTHER_MEMBER_ACCOUNT_ID, stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN},
            {
                description: 'a submitted report of the current user',
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            },
            {
                description: 'an approved report of the current user',
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            },
        ])('does not check the expenses for violations on $description', ({ownerAccountID, stateNum, statusNum}) => {
            // Given a report the current user can't submit, because only the owner can submit their own open report

            // When the preview decides which action to show
            const action = getActionForReport(ownerAccountID, stateNum, statusNum);

            // Then Submit is not offered, and the expenses are never checked for violations, because that check runs per expense on every preview
            expect(action).not.toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.SUBMIT);
            expect(hasSubmissionBlockingViolationsSpy).not.toHaveBeenCalled();
        });

        it("still checks the expenses for violations on the current user's open report", () => {
            // Given an open report of the current user, which they can submit

            // When the preview decides which action to show
            const action = getActionForReport(CURRENT_USER_ACCOUNT_ID, CONST.REPORT.STATE_NUM.OPEN, CONST.REPORT.STATUS_NUM.OPEN);

            // Then Submit is offered only after the expenses are checked for violations that block submitting
            expect(action).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.SUBMIT);
            expect(hasSubmissionBlockingViolationsSpy).toHaveBeenCalled();
        });
    });

    it('canSubmit should return false for a non-submitter when the workspace prevents self-approval', async () => {
        const OWNER_ACCOUNT_ID = 2;
        const OWNER_EMAIL = 'owner@mail.com';
        const report: Report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: OWNER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            isWaitingOnBankAccount: false,
        };

        const policy = createRandomPolicy(0);
        policy.autoReportingFrequency = CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE;
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        policy.approvalMode = CONST.POLICY.APPROVAL_MODE.ADVANCED;
        policy.approver = OWNER_EMAIL;
        policy.preventSelfApproval = true;
        policy.employeeList = {[OWNER_EMAIL]: {email: OWNER_EMAIL, submitsTo: OWNER_EMAIL}};
        if (policy.harvesting) {
            policy.harvesting.enabled = false;
        }
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[OWNER_ACCOUNT_ID]: {accountID: OWNER_ACCOUNT_ID, login: OWNER_EMAIL}});
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            amount: 100,
            merchant: 'Test Merchant',
            created: '2025-01-01',
        });

        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));

        await waitForBatchedUpdatesWithAct();

        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: OWNER_EMAIL,
                rules: undefined,
            }),
        ).not.toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.SUBMIT);
    });

    it('canSubmit should return false when the report only has pending card transactions', async () => {
        const report: Report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            isWaitingOnBankAccount: false,
        };

        const policy = createRandomPolicy(0);
        policy.autoReportingFrequency = CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE;
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        if (policy.harvesting) {
            policy.harvesting.enabled = false;
        }
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const transaction: Transaction = {
            ...createRandomTransaction(0),
            reportID: `${REPORT_ID}`,
            amount: 100,
            merchant: 'Test Merchant',
            created: '2025-01-01',
            status: CONST.TRANSACTION.STATUS.PENDING,
            bank: CONST.EXPENSIFY_CARD.BANK,
        };

        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));
        await waitForBatchedUpdatesWithAct();

        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).not.toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.SUBMIT);
    });

    it('canSubmit should return false for manager who is not the submitter', async () => {
        const MANAGER_ACCOUNT_ID = 2;
        const MANAGER_EMAIL = 'manager@mail.com';
        const report: Report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            managerID: MANAGER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            isWaitingOnBankAccount: false,
        };

        const policy = createRandomPolicy(0);
        policy.autoReportingFrequency = CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE;
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        if (policy.harvesting) {
            policy.harvesting.enabled = false;
        }
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.merge(ONYXKEYS.SESSION, {email: MANAGER_EMAIL, accountID: MANAGER_ACCOUNT_ID});
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            amount: 100,
            merchant: 'Test Merchant',
            created: '2025-01-01',
        });

        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));
        await waitForBatchedUpdatesWithAct();

        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: MANAGER_ACCOUNT_ID,
                currentUserLogin: MANAGER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).not.toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.SUBMIT);
    });

    it('canSubmit should return false for admin who is not the submitter', async () => {
        const ADMIN_ACCOUNT_ID = 3;
        const ADMIN_EMAIL = 'admin@mail.com';
        const report: Report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            managerID: 2,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            isWaitingOnBankAccount: false,
        };

        const policy = createRandomPolicy(0);
        policy.autoReportingFrequency = CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE;
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        policy.role = CONST.POLICY.ROLE.ADMIN;
        if (policy.harvesting) {
            policy.harvesting.enabled = false;
        }
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.merge(ONYXKEYS.SESSION, {email: ADMIN_EMAIL, accountID: ADMIN_ACCOUNT_ID});
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            amount: 100,
            merchant: 'Test Merchant',
            created: '2025-01-01',
        });

        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));
        await waitForBatchedUpdatesWithAct();

        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: ADMIN_ACCOUNT_ID,
                currentUserLogin: ADMIN_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).not.toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.SUBMIT);
    });

    it('canSubmit should return true for open report in instant submit policy with no approvers', async () => {
        const report: Report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN, // Report is OPEN
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            isWaitingOnBankAccount: false,
        };

        const policy = createRandomPolicy(0);
        policy.approvalMode = CONST.POLICY.APPROVAL_MODE.OPTIONAL; // Submit & Close
        policy.autoReporting = true;
        policy.autoReportingFrequency = CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT; // Instant submit
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        if (policy.harvesting) {
            policy.harvesting.enabled = false;
        }

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            amount: 100,
            merchant: 'Test Merchant',
            created: '2025-01-01',
        });

        // Simulate how components use a hook to pass the isReportArchived parameter
        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));
        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.SUBMIT);
    });

    it('getReportPreviewAction should return VIEW for expense preview report with only pending transactions', async () => {
        const report: Report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            isWaitingOnBankAccount: false,
        };

        const policy = createRandomPolicy(0);
        policy.autoReportingFrequency = CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE;
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        if (policy.harvesting) {
            policy.harvesting.enabled = false;
        }
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            status: CONST.TRANSACTION.STATUS.PENDING,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        // Simulate how components use a hook to pass the isReportArchived parameter
        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));

        await waitForBatchedUpdatesWithAct();

        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.VIEW);
    });

    it('getReportPreviewAction should return VIEW for a workflow approver who does not own the OPEN expense report', async () => {
        const SUBMITTER_ACCOUNT_ID = 2;
        const SUBMITTER_EMAIL = 'submitter@mail.com';
        const OWNER_ACCOUNT_ID = 3;
        const OWNER_EMAIL = 'owner@mail.com';
        // beforeEach's Onyx.clear isn't awaited; explicit clear + reset guarantees state.
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[CURRENT_USER_ACCOUNT_ID]: PERSONAL_DETAILS});
        const report: Report = {
            reportID: `${REPORT_ID}`,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: SUBMITTER_ACCOUNT_ID,
            managerID: OWNER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            isWaitingOnBankAccount: false,
            policyID: '0',
            currency: 'USD',
        };

        const policy: Policy = {
            id: '0',
            name: 'Test Workspace',
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.USER,
            owner: OWNER_EMAIL,
            ownerAccountID: OWNER_ACCOUNT_ID,
            outputCurrency: 'USD',
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            approver: OWNER_EMAIL,
            preventSelfApproval: false,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
            harvesting: {enabled: false},
            employeeList: {
                [SUBMITTER_EMAIL]: {email: SUBMITTER_EMAIL, submitsTo: CURRENT_USER_EMAIL},
            },
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            amount: 100,
            merchant: 'Test Merchant',
            created: '2025-01-01',
        });

        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));
        await waitForBatchedUpdatesWithAct();

        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: SUBMITTER_EMAIL,
                rules: undefined,
            }),
        ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.VIEW);
    });

    it('canSubmit should return false for expense preview report with smartscan failed violation', async () => {
        const TRANSACTION_ID = 'TRANSACTION_ID';
        const report: Report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            isWaitingOnBankAccount: false,
        };

        const policy = createRandomPolicy(0);
        policy.autoReportingFrequency = CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE;
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        if (policy.harvesting) {
            policy.harvesting.enabled = false;
        }
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            reportID: `${REPORT_ID}`,
        });

        const violations = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`]: [
                {
                    name: CONST.VIOLATIONS.SMARTSCAN_FAILED,
                    type: CONST.VIOLATION_TYPES.WARNING,
                    showInReview: true,
                },
            ],
        };

        // Simulate how components use a hook to pass the isReportArchived parameter
        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));

        await waitForBatchedUpdatesWithAct();

        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                invoiceReceiverPolicy: undefined,
                isPaidAnimationRunning: undefined,
                isApprovedAnimationRunning: undefined,
                isSubmittingAnimationRunning: undefined,
                isDEWSubmitPending: undefined,
                violationsData: violations,
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.VIEW);
    });

    it('allows preview Submit after correcting only the amount of a failed scan', async () => {
        // Given a failed scan with no amount in an otherwise submittable report
        const TRANSACTION_ID = 'TRANSACTION_ID';
        const report: Report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            isWaitingOnBankAccount: false,
        };

        const policy = createRandomPolicy(0);
        policy.autoReportingFrequency = CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE;
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        if (policy.harvesting) {
            policy.harvesting.enabled = false;
        }
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            reportID: `${REPORT_ID}`,
            iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
            receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
            merchant: '',
            created: '2026-12-01',
        });

        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));

        await waitForBatchedUpdatesWithAct();

        // When the amount is still missing, the preview falls back to View
        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.VIEW);
        // Then entering only the amount restores Submit, with the merchant warning left to confirmation
        for (const amountFields of [{amount: -1000}, {amount: 0, modifiedAmount: -1000}]) {
            expect(
                getReportPreviewAction({
                    isReportArchived: isReportArchived.current,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_EMAIL,
                    report,
                    policy,
                    transactions: [{...transaction, ...amountFields}],
                    bankAccountList: {},
                    reportMetadata: undefined,
                    ownerLogin: CURRENT_USER_EMAIL,
                    rules: undefined,
                }),
            ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.SUBMIT);
        }
    });

    describe('canApprove', () => {
        it.each([
            {
                name: 'no violations',
                violation: undefined,
                isAdmin: true,
                isDismissed: false,
                shouldPrioritizeView: false,
            },
            {
                name: 'a violation outside the preview rows',
                violation: CONST.VIOLATIONS.MISSING_CATEGORY,
                isAdmin: true,
                isDismissed: false,
                shouldPrioritizeView: true,
            },
            {
                name: 'a dismissed violation',
                violation: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
                isAdmin: true,
                isDismissed: true,
                shouldPrioritizeView: false,
            },
            {
                name: 'an auto-approval notice visible to an admin',
                violation: CONST.VIOLATIONS.OVER_AUTO_APPROVAL_LIMIT,
                isAdmin: true,
                isDismissed: false,
                shouldPrioritizeView: true,
            },
            {
                name: 'an auto-approval notice hidden from a non-admin',
                violation: CONST.VIOLATIONS.OVER_AUTO_APPROVAL_LIMIT,
                isAdmin: false,
                isDismissed: false,
                shouldPrioritizeView: false,
            },
            {
                name: 'an RTER warning hidden on a weekly workspace',
                violation: CONST.VIOLATIONS.RTER,
                isAdmin: true,
                isDismissed: false,
                shouldPrioritizeView: false,
            },
        ])('prioritizes View based on $name', ({violation, isAdmin, isDismissed, shouldPrioritizeView}) => {
            // Given an approvable report with six expenses and a violation only on its last expense
            const report = createMock<Report>({
                reportID: `${REPORT_ID}`,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: 2,
                managerID: CURRENT_USER_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            });
            const policy = createMock<Policy>({
                type: CONST.POLICY.TYPE.CORPORATE,
                role: isAdmin ? CONST.POLICY.ROLE.ADMIN : CONST.POLICY.ROLE.USER,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY,
            });
            const transactions = Array.from({length: 6}, (_, index) =>
                createMock<Transaction>({
                    transactionID: `${index + 1}`,
                    reportID: `${REPORT_ID}`,
                    amount: 100,
                    merchant: 'Test Merchant',
                    created: '2025-01-01',
                    comment:
                        violation && isDismissed
                            ? {
                                  dismissedViolations: {
                                      [violation]: {[CURRENT_USER_EMAIL]: '2025-01-01'},
                                  },
                              }
                            : {},
                }),
            );

            // When the decision uses the full report's transactions and the current approver's visibility rules
            const action = getReportPreviewAction({
                isReportArchived: false,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions,
                violationsData: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}6`]: violation
                        ? [
                              createMock<TransactionViolation>({
                                  name: violation,
                                  type: violation === CONST.VIOLATIONS.OVER_AUTO_APPROVAL_LIMIT ? CONST.VIOLATION_TYPES.NOTICE : CONST.VIOLATION_TYPES.VIOLATION,
                              }),
                          ]
                        : [],
                },
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: 'submitter@example.com',
                rules: undefined,
            });

            // Then approval remains available, with View promoted only for a visible violation
            expect(action).toBe(shouldPrioritizeView ? CONST.REPORT.REPORT_PREVIEW_ACTIONS.APPROVE_WITH_VIOLATIONS : CONST.REPORT.REPORT_PREVIEW_ACTIONS.APPROVE);
        });
        it('should return true for report being processed', async () => {
            const report = {
                ...createRandomReport(REPORT_ID, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                managerID: CURRENT_USER_ACCOUNT_ID,
                isWaitingOnBankAccount: false,
            };

            const policy = createRandomPolicy(0);
            policy.type = CONST.POLICY.TYPE.CORPORATE;
            policy.approver = CURRENT_USER_EMAIL;
            policy.approvalMode = CONST.POLICY.APPROVAL_MODE.BASIC;
            policy.preventSelfApproval = false;

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            const transaction = createMock<Transaction>({
                reportID: `${REPORT_ID}`,
                amount: 100,
                merchant: 'Test Merchant',
                created: '2025-01-01',
            });

            const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));
            await waitForBatchedUpdatesWithAct();
            expect(
                getReportPreviewAction({
                    isReportArchived: isReportArchived.current,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_EMAIL,
                    report,
                    policy,
                    transactions: [transaction],
                    bankAccountList: {},
                    reportMetadata: undefined,
                    ownerLogin: CURRENT_USER_EMAIL,
                    rules: undefined,
                }),
            ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.APPROVE);
        });

        it('should return false for report with scanning expenses', async () => {
            const report = {
                ...createRandomReport(REPORT_ID, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                managerID: CURRENT_USER_ACCOUNT_ID,
                isWaitingOnBankAccount: false,
            };

            const policy = createRandomPolicy(0);
            policy.type = CONST.POLICY.TYPE.CORPORATE;
            policy.approver = CURRENT_USER_EMAIL;
            policy.approvalMode = CONST.POLICY.APPROVAL_MODE.BASIC;
            policy.preventSelfApproval = false;

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            const transaction = createMock<Transaction>({
                reportID: `${REPORT_ID}`,
                receipt: {
                    state: CONST.IOU.RECEIPT_STATE.SCANNING,
                },
            });

            expect(
                getReportPreviewAction({
                    isReportArchived: false,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_EMAIL,
                    report,
                    policy,
                    transactions: [transaction],
                    bankAccountList: {},
                    reportMetadata: undefined,
                    ownerLogin: CURRENT_USER_EMAIL,
                    rules: undefined,
                }),
            ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.VIEW);
        });

        it('should return false for report with pending expenses', async () => {
            const report = {
                ...createRandomReport(REPORT_ID, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                managerID: CURRENT_USER_ACCOUNT_ID,
                isWaitingOnBankAccount: false,
            };

            const policy = createRandomPolicy(0);
            policy.type = CONST.POLICY.TYPE.CORPORATE;
            policy.approver = CURRENT_USER_EMAIL;
            policy.approvalMode = CONST.POLICY.APPROVAL_MODE.BASIC;
            policy.preventSelfApproval = false;

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            const transaction = createMock<Transaction>({
                reportID: `${REPORT_ID}`,
                status: CONST.TRANSACTION.STATUS.PENDING,
                amount: 10,
                merchant: 'Merchant',
                created: '2025-01-01',
            });

            expect(
                getReportPreviewAction({
                    isReportArchived: false,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_EMAIL,
                    report,
                    policy,
                    transactions: [transaction],
                    bankAccountList: {},
                    reportMetadata: undefined,
                    ownerLogin: CURRENT_USER_EMAIL,
                    rules: undefined,
                }),
            ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.VIEW);
        });

        it('allows preview Approve after correcting only the amount of a failed scan', async () => {
            // Given a submitted expense report whose only expense failed SmartScan and has no amount
            const report = {
                ...createRandomReport(REPORT_ID, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                managerID: CURRENT_USER_ACCOUNT_ID,
                isWaitingOnBankAccount: false,
            };

            const policy = createRandomPolicy(0);
            policy.type = CONST.POLICY.TYPE.CORPORATE;
            policy.approver = CURRENT_USER_EMAIL;
            policy.approvalMode = CONST.POLICY.APPROVAL_MODE.BASIC;
            policy.preventSelfApproval = false;

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            const transaction = createMock<Transaction>({
                reportID: `${REPORT_ID}`,
                iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                receipt: {source: 'receipt.jpg', state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
                amount: 0,
                merchant: 'Merchant',
                created: '2025-01-01',
            });

            // When getting the report preview action
            // Then it should be VIEW instead of APPROVE because the expense still needs its missing fields filled in
            expect(
                getReportPreviewAction({
                    isReportArchived: false,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_EMAIL,
                    report,
                    policy,
                    transactions: [transaction],
                    bankAccountList: {},
                    reportMetadata: undefined,
                    ownerLogin: CURRENT_USER_EMAIL,
                    rules: undefined,
                }),
            ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.VIEW);
            // When only the amount is corrected and the failed receipt state persists
            for (const amountFields of [{amount: -1000}, {amount: 0, modifiedAmount: -1000}]) {
                // Then the preview offers Approve despite the missing merchant
                expect(
                    getReportPreviewAction({
                        isReportArchived: false,
                        currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                        currentUserLogin: CURRENT_USER_EMAIL,
                        report,
                        policy,
                        transactions: [{...transaction, ...amountFields, merchant: ''}],
                        bankAccountList: {},
                        reportMetadata: undefined,
                        ownerLogin: CURRENT_USER_EMAIL,
                        rules: undefined,
                    }),
                ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.APPROVE);
            }
        });

        it('should return VIEW instead of APPROVE when submitter is the manager on a Submit workspace', async () => {
            const report = {
                ...createRandomReport(REPORT_ID, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                managerID: CURRENT_USER_ACCOUNT_ID,
                isWaitingOnBankAccount: false,
            };

            const policy = createRandomPolicy(0, CONST.POLICY.TYPE.SUBMIT);
            policy.approvalMode = CONST.POLICY.APPROVAL_MODE.ADVANCED;
            policy.preventSelfApproval = false;

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            const transaction = createMock<Transaction>({
                reportID: `${REPORT_ID}`,
                amount: 100,
                merchant: 'Test Merchant',
                created: '2025-01-01',
            });

            expect(
                getReportPreviewAction({
                    isReportArchived: false,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_EMAIL,
                    report,
                    policy,
                    transactions: [transaction],
                    bankAccountList: {},
                    reportMetadata: undefined,
                    ownerLogin: CURRENT_USER_EMAIL,
                    rules: undefined,
                }),
            ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.VIEW);
        });

        it('should return APPROVE when a different user is the manager on a Submit workspace', async () => {
            const approverAccountID = CURRENT_USER_ACCOUNT_ID + 1;
            const report = {
                ...createRandomReport(REPORT_ID, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                managerID: approverAccountID,
                isWaitingOnBankAccount: false,
            };

            const policy = createRandomPolicy(0, CONST.POLICY.TYPE.SUBMIT);
            policy.approvalMode = CONST.POLICY.APPROVAL_MODE.ADVANCED;
            policy.preventSelfApproval = false;

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            const transaction = createMock<Transaction>({
                reportID: `${REPORT_ID}`,
                amount: 100,
                merchant: 'Test Merchant',
                created: '2025-01-01',
            });

            expect(
                getReportPreviewAction({
                    isReportArchived: false,
                    currentUserAccountID: approverAccountID,
                    currentUserLogin: 'approver@mail.com',
                    report,
                    policy,
                    transactions: [transaction],
                    bankAccountList: {},
                    reportMetadata: undefined,
                    ownerLogin: CURRENT_USER_EMAIL,
                    rules: undefined,
                }),
            ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.APPROVE);
        });
    });

    it("canApprove should return true for the current report manager regardless of whether they're in the current approval workflow", async () => {
        const report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: CURRENT_USER_ACCOUNT_ID,
            isWaitingOnBankAccount: false,
        };

        const policy = createRandomPolicy(0);
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        policy.approver = `another+${CURRENT_USER_EMAIL}`;
        policy.approvalMode = CONST.POLICY.APPROVAL_MODE.BASIC;
        policy.preventSelfApproval = false;

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            amount: 100,
            merchant: 'Test Merchant',
            created: '2025-01-01',
        });

        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));
        await waitForBatchedUpdatesWithAct();
        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.APPROVE);
    });

    it('canPay should return true for expense report with payments enabled', async () => {
        const report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
            total: -100,
            isWaitingOnBankAccount: false,
        };

        const policy = createRandomPolicy(0);
        policy.role = CONST.POLICY.ROLE.ADMIN;
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        policy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES;

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));
        await waitForBatchedUpdatesWithAct();
        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.PAY);
    });

    it('canPay should return PAY for non-reimburser admin in manual reimbursement mode', async () => {
        const DESIGNATED_PAYER_EMAIL = 'designated-payer@mail.com';
        const report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID + 1,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            total: -100,
            isWaitingOnBankAccount: false,
        };

        const policy = createRandomPolicy(0);
        policy.role = CONST.POLICY.ROLE.ADMIN;
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        policy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL;
        policy.achAccount = {
            reimburser: DESIGNATED_PAYER_EMAIL,
            bankAccountID: 1,
            accountNumber: '1234567890',
            routingNumber: '987654321',
            addressName: 'Test Address',
            bankName: 'Test Bank',
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const transaction = {
            ...createRandomTransaction(REPORT_ID),
            reportID: `${REPORT_ID}`,
        };

        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));
        await waitForBatchedUpdatesWithAct();
        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.PAY);
    });

    /**
     * Builds a non-payer admin scenario: the current user is a workspace admin on a paid group policy, but someone else is the
     * designated reimburser. The policy is written to Onyx (and referenced by `policyID`) because `isPayer` resolves the policy
     * type through `ReportUtils.isPaidGroupPolicy`, which reads Onyx. Without it, `isPayer` falls back to a bare admin check and
     * would report the user as the payer, hiding whatever `canAdminPayReport` decides.
     */
    async function setUpNonPayerAdminScenario(reimbursementChoice: Policy['reimbursementChoice']) {
        const DESIGNATED_PAYER_EMAIL = 'designated-payer@mail.com';
        const policy = createRandomPolicy(0);
        policy.role = CONST.POLICY.ROLE.ADMIN;
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        policy.reimbursementChoice = reimbursementChoice;
        policy.achAccount = {
            reimburser: DESIGNATED_PAYER_EMAIL,
            bankAccountID: 1,
            accountNumber: '1234567890',
            routingNumber: '987654321',
            addressName: 'Test Address',
            bankName: 'Test Bank',
        };

        const report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID: policy.id,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID + 1,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            total: -100,
            isWaitingOnBankAccount: false,
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const transaction = {
            ...createRandomTransaction(REPORT_ID),
            reportID: `${REPORT_ID}`,
        };

        return {policy, report, transaction};
    }

    it('canPay should return PAY for non-payer admin when a bank account is connected (reimburseYes)', async () => {
        // Given an approved expense preview on a workspace with bank reimbursement enabled.
        // When an admin who is not the designated payer opens the preview.
        // Then the preview offers Pay using admin payment permission.
        const {policy, report, transaction} = await setUpNonPayerAdminScenario(CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES);

        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));
        await waitForBatchedUpdatesWithAct();

        // The Pay option must come from canAdminPayReport, not from isPayer.
        expect(isPayer(CURRENT_USER_ACCOUNT_ID, CURRENT_USER_EMAIL, report, {}, policy, false)).toBe(false);
        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.PAY);
    });

    it('canPay should not return PAY for non-payer admin when reimbursementChoice is not configured', async () => {
        // Given an approved expense preview on a workspace without a reimbursement choice.
        // When a non-payer admin opens the preview.
        // Then Pay is unavailable because workspace reimbursement has not been configured.
        const {policy, report, transaction} = await setUpNonPayerAdminScenario(undefined);

        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));
        await waitForBatchedUpdatesWithAct();
        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).not.toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.PAY);
    });

    it('canPay should not return PAY for the expense owner in a 1:1 IOU on a personal policy with manual reimbursement', async () => {
        const managerAccountID = CURRENT_USER_ACCOUNT_ID + 1;
        const report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.IOU,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            managerID: managerAccountID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            total: -100,
            isWaitingOnBankAccount: false,
        };

        const policy = createRandomPolicy(0, CONST.POLICY.TYPE.PERSONAL);
        policy.role = CONST.POLICY.ROLE.ADMIN;
        policy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL;
        policy.employeeList = {
            [CURRENT_USER_EMAIL]: {
                email: CURRENT_USER_EMAIL,
                role: CONST.POLICY.ROLE.ADMIN,
            },
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            amount: 100,
            merchant: 'Test Merchant',
            created: '2025-01-01',
        });

        const {isGroupPolicy: actualIsGroupPolicy} = jest.requireActual<typeof PolicyUtils>('@libs/PolicyUtils');
        jest.mocked(isGroupPolicy).mockImplementation(actualIsGroupPolicy);

        try {
            expect(
                getReportPreviewAction({
                    isReportArchived: false,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    currentUserLogin: CURRENT_USER_EMAIL,
                    report,
                    policy,
                    transactions: [transaction],
                    bankAccountList: {},
                    reportMetadata: undefined,
                    ownerLogin: CURRENT_USER_EMAIL,
                    rules: undefined,
                }),
            ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.VIEW);
        } finally {
            jest.mocked(isGroupPolicy).mockReturnValue(true);
        }
    });

    it('canPay should return PAY for an expense report with a zero total that is ready to be paid', async () => {
        // Given a submitted $0 expense report on a workspace without approvals, so it's ready to be paid and can only be marked as paid
        const report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            total: 0,
            isWaitingOnBankAccount: false,
        };

        const policy = createRandomPolicy(0);
        policy.role = CONST.POLICY.ROLE.ADMIN;
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        policy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES;
        policy.approvalMode = CONST.POLICY.APPROVAL_MODE.OPTIONAL;

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        await waitForBatchedUpdatesWithAct();

        // When the report preview action is computed
        // Then PAY is shown so the report can be closed out by marking it as paid, matching Expensify Classic
        expect(
            getReportPreviewAction({
                isReportArchived: false,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.PAY);
    });

    it('canPay should return PAY for expense report with only non-reimbursable expenses when payments enabled', async () => {
        const report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            total: -100,
            nonReimbursableTotal: -100,
            isWaitingOnBankAccount: false,
        };

        const policy = createRandomPolicy(0);
        policy.role = CONST.POLICY.ROLE.ADMIN;
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        policy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES;

        jest.mocked(hasOnlyNonReimbursableTransactions).mockReturnValueOnce(true);

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));
        await waitForBatchedUpdatesWithAct();
        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.PAY);
    });

    it('canPay should return PAY for expense report with only non-reimbursable expenses when total is 0', async () => {
        // Given a closed $0 report whose only expense is non-reimbursable, so the approver still needs to close it out
        const report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            total: 0,
            nonReimbursableTotal: 0,
            isWaitingOnBankAccount: false,
        };

        const policy = createRandomPolicy(0);
        policy.role = CONST.POLICY.ROLE.ADMIN;
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        policy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES;

        jest.mocked(hasOnlyNonReimbursableTransactions).mockReturnValueOnce(true);
        jest.mocked(getValidConnectedIntegration).mockReturnValueOnce(undefined);

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            reimbursable: false,
        });

        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));
        await waitForBatchedUpdatesWithAct();

        // When the report preview action is computed
        // Then PAY is shown so the report can be marked as paid, matching Expensify Classic
        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.PAY);
    });

    it('getReportPreviewAction should return VIEW for expense report with only non-reimbursable expenses when preventPayoutNonReimbursableReports is true', async () => {
        const report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            total: -3000,
            nonReimbursableTotal: -3000,
            isWaitingOnBankAccount: false,
        };

        const policy = createRandomPolicy(0);
        policy.role = CONST.POLICY.ROLE.ADMIN;
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        policy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES;
        policy.preventPayoutNonReimbursableReports = true;

        jest.mocked(hasOnlyNonReimbursableTransactions).mockReturnValueOnce(true);
        jest.mocked(getValidConnectedIntegration).mockReturnValueOnce(undefined);

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));
        await waitForBatchedUpdatesWithAct();
        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.VIEW);
    });

    it('canPay should return true for submitted invoice', async () => {
        const report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.INVOICE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            isWaitingOnBankAccount: false,
            total: 7,
        };

        const policy = createRandomPolicy(0);
        policy.role = CONST.POLICY.ROLE.ADMIN;
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        policy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO;

        const invoiceReceiverPolicy = createRandomPolicy(0);
        invoiceReceiverPolicy.role = CONST.POLICY.ROLE.ADMIN;

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));
        await waitForBatchedUpdatesWithAct();
        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                invoiceReceiverPolicy,
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.PAY);
    });

    it('canPay should return false for an invoice that the receiver pays through its linked bill', async () => {
        // Given a submitted invoice that the receiver could otherwise pay, which Auth hides from the receiver because it has a linked bill
        const report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.INVOICE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            isWaitingOnBankAccount: false,
            isHiddenForBillReceiver: true,
            total: 7,
        };
        const policy = createRandomPolicy(0);
        policy.role = CONST.POLICY.ROLE.ADMIN;
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        policy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO;
        const invoiceReceiverPolicy = createRandomPolicy(0);
        invoiceReceiverPolicy.role = CONST.POLICY.ROLE.ADMIN;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        // When the preview picks its action
        const action = getReportPreviewAction({
            isReportArchived: false,
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
            currentUserLogin: CURRENT_USER_EMAIL,
            report,
            policy,
            transactions: [transaction],
            invoiceReceiverPolicy,
            bankAccountList: {},
            reportMetadata: undefined,
            ownerLogin: CURRENT_USER_EMAIL,
            rules: undefined,
        });

        // Then the preview offers no Pay, because the receiver pays the bill as in Classic
        expect(action).not.toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.PAY);
    });

    it('getReportPreviewAction should return VIEW action for zero value invoice', async () => {
        const PARENT_REPORT_ID = (REPORT_ID + 1).toString();
        const parentReport: Report = {
            ...createRandomReport(Number(PARENT_REPORT_ID), undefined),
            type: CONST.REPORT.TYPE.INVOICE,
            invoiceReceiver: {
                type: CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL,
                accountID: CURRENT_USER_ACCOUNT_ID,
            },
            policyID: '1',
        };

        const report: Report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.INVOICE,
            parentReportID: PARENT_REPORT_ID,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID + 1, // Different from current user
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            isWaitingOnBankAccount: false,
            total: 0,
            policyID: '1',
        };

        const policy = createRandomPolicy(0);
        policy.role = CONST.POLICY.ROLE.ADMIN;
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        policy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO;
        policy.id = '1';

        const invoiceReceiverPolicy = createRandomPolicy(0);
        invoiceReceiverPolicy.role = CONST.POLICY.ROLE.ADMIN;

        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, parentReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report.parentReportID));
        await waitForBatchedUpdatesWithAct();
        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                invoiceReceiverPolicy,
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.VIEW);
    });

    it('canPay should return false for archived invoice', async () => {
        const report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.INVOICE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            isWaitingOnBankAccount: false,
            total: 7,
        };

        const policy = createRandomPolicy(0);
        policy.role = CONST.POLICY.ROLE.ADMIN;
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        policy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO;

        const invoiceReceiverPolicy = createRandomPolicy(0);
        invoiceReceiverPolicy.role = CONST.POLICY.ROLE.ADMIN;

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        // This is what indicates that a report is archived (see ReportUtils.isArchivedReport())
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`, {
            private_isArchived: new Date().toString(),
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });
        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));
        await waitForBatchedUpdatesWithAct();
        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                invoiceReceiverPolicy,
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.PAY);
    });

    it('getReportPreviewAction should return VIEW action for invoice when the chat report is archived', async () => {
        // Given the invoice data
        const {policy, convertedInvoiceChat: chatReport}: InvoiceTestData = InvoiceData;
        const report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.INVOICE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            chatReportID: chatReport.chatReportID,
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        // This is what indicates that a report is archived (see ReportUtils.isArchivedReport())
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.chatReportID}`, {
            private_isArchived: new Date().toString(),
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        // Simulate how components determined if a chat report is archived by using this hook
        const {result: isChatReportArchived} = renderHook(() => useReportIsArchived(report?.chatReportID));
        await waitForBatchedUpdatesWithAct();
        // Then the getReportPreviewAction should return the View action
        expect(
            getReportPreviewAction({
                isReportArchived: isChatReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                invoiceReceiverPolicy: undefined,
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.VIEW);
    });

    it('canExport should return true for finished reports', async () => {
        const report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
            isWaitingOnBankAccount: false,
        };

        const policy = createRandomPolicy(0);
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        policy.connections = {[CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: createMock<NetSuiteConnection>({})};
        policy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));
        await waitForBatchedUpdatesWithAct();
        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.EXPORT_TO_ACCOUNTING);
    });

    it('canExport should return false while an export is still running', async () => {
        const report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
            isWaitingOnBankAccount: false,
        };

        const policy = createRandomPolicy(0);
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        policy.connections = {[CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: createMock<NetSuiteConnection>({})};
        policy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));
        await waitForBatchedUpdatesWithAct();

        // Given a finished report that would otherwise offer Export
        // When an export of it is still running
        // Then the preview must not offer a second export
        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                isExportInProgress: true,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).not.toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.EXPORT_TO_ACCOUNTING);
    });

    describe('DEW (Dynamic External Workflow) submit pending', () => {
        it('should return VIEW action when DEW submit is pending and report is OPEN', async () => {
            // Given an open expense report with a corporate policy where DEW submit is pending
            const report: Report = {
                ...createRandomReport(REPORT_ID, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                isWaitingOnBankAccount: false,
            };

            const policy = createRandomPolicy(0);
            policy.type = CONST.POLICY.TYPE.CORPORATE;

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            const transaction = createMock<Transaction>({
                reportID: `${REPORT_ID}`,
            });

            const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));

            // When getReportPreviewAction is called with isDEWSubmitPending = true
            const result = getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: '',
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                invoiceReceiverPolicy: undefined,
                isPaidAnimationRunning: false,
                isApprovedAnimationRunning: false,
                isSubmittingAnimationRunning: false,
                isDEWSubmitPending: true,
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            });

            // Then it should return VIEW because DEW submission is pending offline
            expect(result).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.VIEW);
        });

        it('should return SUBMIT action when DEW submit has failed (not pending) and report is OPEN', async () => {
            // Given an open expense report where DEW submit has failed (returned from backend, not pending offline)
            const report: Report = {
                ...createRandomReport(REPORT_ID, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                isWaitingOnBankAccount: false,
            };

            const policy = createRandomPolicy(0);
            policy.type = CONST.POLICY.TYPE.CORPORATE;
            policy.autoReportingFrequency = CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE;
            if (policy.harvesting) {
                policy.harvesting.enabled = false;
            }

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            const transaction = createMock<Transaction>({
                reportID: `${REPORT_ID}`,
            });

            const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));

            // When getReportPreviewAction is called with isDEWSubmitPending = false (failed, not pending)
            const result = getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: '',
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                invoiceReceiverPolicy: undefined,
                isPaidAnimationRunning: false,
                isApprovedAnimationRunning: false,
                isSubmittingAnimationRunning: false,
                isDEWSubmitPending: false,
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            });

            // Then it should allow SUBMIT because failed submissions can be retried (not VIEW)
            expect(result).not.toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.VIEW);
        });

        it('should return SUBMIT action when DEW submit has not failed and report is OPEN', async () => {
            // Given an open expense report where DEW submit has not failed
            const report: Report = {
                ...createRandomReport(REPORT_ID, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                isWaitingOnBankAccount: false,
            };

            const policy = createRandomPolicy(0);
            policy.type = CONST.POLICY.TYPE.CORPORATE;
            policy.autoReportingFrequency = CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE;
            if (policy.harvesting) {
                policy.harvesting.enabled = false;
            }

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            const transaction = createMock<Transaction>({
                reportID: `${REPORT_ID}`,
            });

            const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));

            // When getReportPreviewAction is called with isDEWSubmitPending = false
            const result = getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: '',
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                invoiceReceiverPolicy: undefined,
                isPaidAnimationRunning: false,
                isApprovedAnimationRunning: false,
                isSubmittingAnimationRunning: false,
                isDEWSubmitPending: false,
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            });

            // Then it should not return VIEW because DEW submit did not fail and regular logic applies
            expect(result).not.toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.VIEW);
        });
    });

    describe('DEW (Dynamic External Workflow) approve pending', () => {
        it('should return VIEW action when DEW approve is pending and report is SUBMITTED', async () => {
            // Given a submitted expense report with a DEW policy where approve is pending
            const report: Report = {
                ...createRandomReport(REPORT_ID, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                managerID: CURRENT_USER_ACCOUNT_ID,
                isWaitingOnBankAccount: false,
            };

            const policy = createRandomPolicy(0);
            policy.type = CONST.POLICY.TYPE.CORPORATE;
            policy.approvalMode = CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL;
            policy.preventSelfApproval = false;

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            const transaction = createMock<Transaction>({
                reportID: `${REPORT_ID}`,
                amount: 100,
                merchant: 'Test Merchant',
                created: '2025-01-01',
            });

            const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));
            await waitForBatchedUpdatesWithAct();

            // When getReportPreviewAction is called with reportMetadata indicating DEW approve is pending
            const result = getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: {
                    pendingExpenseAction: CONST.EXPENSE_PENDING_ACTION.APPROVE,
                },
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            });

            // Then it should return VIEW because DEW approval is pending offline
            expect(result).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.VIEW);
        });

        it('should return APPROVE action when DEW approve is not pending and report is SUBMITTED', async () => {
            // Given a submitted expense report with a DEW policy where approve is not pending
            const report: Report = {
                ...createRandomReport(REPORT_ID, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                managerID: CURRENT_USER_ACCOUNT_ID,
                isWaitingOnBankAccount: false,
            };

            const policy = createRandomPolicy(0);
            policy.type = CONST.POLICY.TYPE.CORPORATE;
            policy.approvalMode = CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL;
            policy.preventSelfApproval = false;

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            const transaction = createMock<Transaction>({
                reportID: `${REPORT_ID}`,
                amount: 100,
                merchant: 'Test Merchant',
                created: '2025-01-01',
            });

            const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));
            await waitForBatchedUpdatesWithAct();

            // When getReportPreviewAction is called with reportMetadata without pending approve action
            const result = getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            });

            // Then it should return APPROVE because DEW approval is not pending
            expect(result).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.APPROVE);
        });
    });

    it('canExport returns true on a cash-basis policy when every expense is non-reimbursable', async () => {
        // Given an approved report whose expenses are all non-reimbursable, on a cash-basis NetSuite policy. Cash-basis
        // reports normally wait until they are paid, but a card-only report has nothing to reimburse so it is never paid
        const report = {
            ...createRandomReport(REPORT_ID, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            isWaitingOnBankAccount: false,
        };

        const policy = createRandomPolicy(0);
        policy.type = CONST.POLICY.TYPE.CORPORATE;
        policy.connections = {
            [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: createMock<NetSuiteConnection>({
                options: {config: {accountingMethod: 'CASH'}},
            }),
        };
        policy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const transaction = createMock<Transaction>({reportID: `${REPORT_ID}`, reimbursable: false});

        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.parentReportID));
        await waitForBatchedUpdatesWithAct();

        // When the exporter views the report preview
        // Then Export is offered right away, so the report is not stuck waiting for a payment that never comes
        expect(
            getReportPreviewAction({
                isReportArchived: isReportArchived.current,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_EMAIL,
                report,
                policy,
                transactions: [transaction],
                bankAccountList: {},
                reportMetadata: undefined,
                ownerLogin: CURRENT_USER_EMAIL,
                rules: undefined,
            }),
        ).toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.EXPORT_TO_ACCOUNTING);
    });
});
