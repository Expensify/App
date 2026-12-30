import {renderHook} from '@testing-library/react-native';

import useReportIsArchived from '@hooks/useReportIsArchived';

import {getValidConnectedIntegration, isGroupPolicy, isPreferredExporter} from '@libs/PolicyUtils';
import type * as PolicyUtils from '@libs/PolicyUtils';
import {
    getAllExpensesToHoldIfApplicable,
    getReportPrimaryAction,
    getTransactionThreadPrimaryAction,
    isApproveAction,
    isExportAction,
    isMarkAsResolvedAction,
    isPrimaryMarkAsResolvedAction,
    isReviewDuplicatesAction,
} from '@libs/ReportPrimaryActionUtils';

import CONST from '@src/CONST';
import * as ReportActionsUtils from '@src/libs/ReportActionsUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportAction, Transaction, TransactionViolation} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {CONST as COMMON_CONST} from 'expensify-common';
import Onyx from 'react-native-onyx';

import type {InvoiceTestData} from '../data/Invoice';

import {chatReportR14932 as chatReport} from '../../__mocks__/reportData/reports';
import * as InvoiceData from '../data/Invoice';
import createMock from '../utils/createMock';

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

const REPORT_ID = '1';
const CHAT_REPORT_ID = '2';
const POLICY_ID = '3';
const INVOICE_SENDER_ACCOUNT_ID = 4;

// This keeps the error "@rnmapbox/maps native code not available." from causing the tests to fail
jest.mock('@components/ConfirmedRoute.tsx');

jest.mock('@libs/PolicyUtils', () => ({
    ...jest.requireActual<typeof PolicyUtils>('@libs/PolicyUtils'),
    // This factory runs while PolicyUtils is still loading inside an import cycle, so the barrel's `export *` helpers
    // aren't on it yet. Spread them from their own modules, which load fully.
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils/members'),
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils/expensifyTeam'),
    isPolicyAdmin: jest.fn().mockImplementation((policy?: Policy) => policy?.role === 'admin'),
    getValidConnectedIntegration: jest.fn(),
    isPaidGroupPolicy: jest.fn().mockReturnValue(true),
    isGroupPolicy: jest.fn().mockReturnValue(true),
}));

describe('getPrimaryAction', () => {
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
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[CURRENT_USER_ACCOUNT_ID]: PERSONAL_DETAILS});
    });

    it('should return empty string for expense report with no transactions', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [],
                violations: {},
                bankAccountList: {},
                policy: createMock<Policy>({}),
                isChatReportArchived: false,
            }),
        ).toBe('');
    });

    it('should return SUBMIT for expense report with manual submit', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
    });

    it('should not return SUBMIT for an admin when prevent self-approval is on and the report submits to its owner', async () => {
        // Given an open expense report owned by someone else, who submits to themselves on a policy that prevents self-approval
        const ownerEmail = 'owner@mail.com';
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID + 100,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            preventSelfApproval: true,
            employeeList: {
                [ownerEmail]: {email: ownerEmail, submitsTo: ownerEmail},
                [CURRENT_USER_EMAIL]: {email: CURRENT_USER_EMAIL, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ''},
            },
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        // When the current user, an admin, resolves the primary action
        const result = getReportPrimaryAction({
            rules: undefined,
            currentUserLogin: CURRENT_USER_EMAIL,
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
            report,
            ownerLogin: ownerEmail,
            chatReport,
            reportTransactions: [transaction],
            violations: {},
            bankAccountList: {},
            policy,
            isChatReportArchived: false,
        });

        // Then SUBMIT is not offered, because submitting would route the report back to its owner
        expect(result).not.toBe(CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
    });

    it('should return SUBMIT for the submitter when prevent self-approval is on and the report submits to its owner', async () => {
        // Given an open expense report owned by the current user, who submits to themselves on a policy that prevents self-approval
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            preventSelfApproval: true,
            employeeList: {
                [CURRENT_USER_EMAIL]: {email: CURRENT_USER_EMAIL, submitsTo: CURRENT_USER_EMAIL},
            },
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        // When the submitter resolves the primary action
        const result = getReportPrimaryAction({
            rules: undefined,
            currentUserLogin: CURRENT_USER_EMAIL,
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
            report,
            ownerLogin: CURRENT_USER_EMAIL,
            chatReport,
            reportTransactions: [transaction],
            violations: {},
            bankAccountList: {},
            policy,
            isChatReportArchived: false,
        });

        // Then SUBMIT is still offered, so the submit button can mount and show itself as disabled
        expect(result).toBe(CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
    });

    it('should not scan approval rules when the submitter resolves SUBMIT', async () => {
        // Given an open expense report owned by the current user on a policy that prevents self-approval
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            id: POLICY_ID,
            role: CONST.POLICY.ROLE.USER,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            preventSelfApproval: true,
            employeeList: {
                [CURRENT_USER_EMAIL]: {email: CURRENT_USER_EMAIL, submitsTo: CURRENT_USER_EMAIL},
            },
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        // And a rules collection that throws when scanned, because accounts can hold hundreds of thousands of rules
        const rules = new Proxy(
            {},
            {
                ownKeys: () => {
                    throw new Error('rules were scanned');
                },
            },
        );

        // When the submitter resolves the primary action
        const result = getReportPrimaryAction({
            rules,
            currentUserLogin: CURRENT_USER_EMAIL,
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
            report,
            ownerLogin: CURRENT_USER_EMAIL,
            chatReport,
            reportTransactions: [transaction],
            violations: {},
            bankAccountList: {},
            policy,
            isChatReportArchived: false,
        });

        // Then SUBMIT is offered without touching the rules, since the self-approval guard only applies to non-submitters
        expect(result).toBe(CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
    });

    it('should return SUBMIT for expense report when the report is archived but the policy is not', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                reportNameValuePairs: {private_isArchived: new Date().toString()},
                isChatReportArchived: true,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
    });

    it('should return empty string for open expense report on an archived policy', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
            archivedDate: '2026-08-01 00:00:00',
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe('');
    });

    it('should return empty string for open expense report on a policy pending deletion', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe('');
    });

    it('should not return SUBMIT when every transaction is on hold', async () => {
        // Given an open report the current user owns, where every expense is on hold, so Submit can never be the primary action
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            comment: {hold: 'holdID'},
        });
        const hasPendingDEWSubmitSpy = jest.spyOn(ReportActionsUtils, 'hasPendingDEWSubmit');

        // When the primary action is resolved
        const result = getReportPrimaryAction({
            rules: undefined,
            currentUserLogin: CURRENT_USER_EMAIL,
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
            report,
            ownerLogin: '',
            chatReport,
            reportTransactions: [transaction],
            violations: {},
            bankAccountList: {},
            policy,
            isChatReportArchived: false,
        });

        // Then Submit is not the primary action, and isSubmitAction, which loops over the expenses, never runs, so its pending submit check is never reached
        expect(result).not.toBe(CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
        expect(hasPendingDEWSubmitSpy).not.toHaveBeenCalled();
        hasPendingDEWSubmitSpy.mockRestore();
    });

    it('does not run the approve check when every transaction is on hold', async () => {
        // Given a processing report the current user manages, where every expense is on hold, so Approve can never be the primary action
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID + 1,
            managerID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            comment: {hold: 'holdID'},
        });
        const hasPendingDEWApproveSpy = jest.spyOn(ReportActionsUtils, 'hasPendingDEWApprove');

        // When the primary action is resolved
        const result = getReportPrimaryAction({
            rules: undefined,
            currentUserLogin: CURRENT_USER_EMAIL,
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
            report,
            ownerLogin: '',
            chatReport,
            reportTransactions: [transaction],
            violations: {},
            bankAccountList: {},
            policy,
            isChatReportArchived: false,
        });

        // Then Approve is not the primary action, and isApproveAction, which loops over the expenses, never runs, so its pending approval check is never reached
        expect(result).not.toBe(CONST.REPORT.PRIMARY_ACTIONS.APPROVE);
        expect(hasPendingDEWApproveSpy).not.toHaveBeenCalled();
        hasPendingDEWApproveSpy.mockRestore();
    });

    it('should return SUBMIT when only some transactions are on hold', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
        });
        const heldTransaction = createMock<Transaction>({
            transactionID: 'held',
            reportID: `${REPORT_ID}`,
            comment: {hold: 'holdID'},
        });
        const unheldTransaction = createMock<Transaction>({
            transactionID: 'unheld',
            reportID: `${REPORT_ID}`,
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [heldTransaction, unheldTransaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
    });

    it('should return SUBMIT while a retract update is pending', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            pendingFields: {
                hasReportBeenRetracted: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            },
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
    });

    it('should return SUBMIT while only nextStep is pending', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            pendingFields: {
                nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            },
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
    });

    it('should return SUBMIT for open report in instant submit policy with no approvers', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN, // Report is OPEN
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL, // Submit & Close
            autoReporting: true,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT, // Instant submit
        });

        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
    });
    it('should not return SUBMIT as the primary action for an approve-only member', async () => {
        // Given an open expense report owned by the current user, who has the approve-only role on the policy
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.APPROVE_ONLY,
            type: CONST.POLICY.TYPE.CORPORATE,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        // When the primary action is resolved
        const primaryAction = getReportPrimaryAction({
            rules: undefined,
            currentUserLogin: CURRENT_USER_EMAIL,
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
            report,
            ownerLogin: '',
            chatReport,
            reportTransactions: [transaction],
            violations: {},
            bankAccountList: {},
            policy,
            isChatReportArchived: false,
        });

        // Then it is not SUBMIT
        expect(primaryAction).not.toBe(CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
    });

    it('should not return SUBMIT as the primary action for a workflow approver who does not own the report', async () => {
        const SUBMITTER_ACCOUNT_ID = 2;
        const SUBMITTER_EMAIL = 'submitter@mail.com';
        const OWNER_ACCOUNT_ID = 3;
        const OWNER_EMAIL = 'owner@mail.com';
        // beforeEach's Onyx.clear isn't awaited; explicit clear + reset guarantees state.
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[CURRENT_USER_ACCOUNT_ID]: PERSONAL_DETAILS});
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: SUBMITTER_ACCOUNT_ID,
            managerID: OWNER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const policy = createMock<Policy>({
            id: POLICY_ID,
            name: 'Test Workspace',
            owner: OWNER_EMAIL,
            outputCurrency: 'USD',
            role: CONST.POLICY.ROLE.USER,
            type: CONST.POLICY.TYPE.CORPORATE,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            approver: OWNER_EMAIL,
            employeeList: {
                [SUBMITTER_EMAIL]: {email: SUBMITTER_EMAIL, submitsTo: CURRENT_USER_EMAIL},
            },
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
        });

        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: SUBMITTER_EMAIL,
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe('');
    });

    it('should not return SUBMIT for workflow approver on Submit & Close policy', async () => {
        const SUBMITTER_ACCOUNT_ID = 2;
        const SUBMITTER_EMAIL = 'submitter@mail.com';
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, null);
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[CURRENT_USER_ACCOUNT_ID]: PERSONAL_DETAILS});
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: SUBMITTER_ACCOUNT_ID,
            managerID: SUBMITTER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const policy = createMock<Policy>({
            id: POLICY_ID,
            name: 'Test Workspace',
            owner: CURRENT_USER_EMAIL,
            outputCurrency: 'USD',
            role: CONST.POLICY.ROLE.USER,
            type: CONST.POLICY.TYPE.CORPORATE,
            approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL, // Submit&Close
            approver: CURRENT_USER_EMAIL,
            employeeList: {
                [SUBMITTER_EMAIL]: {email: SUBMITTER_EMAIL, submitsTo: CURRENT_USER_EMAIL},
            },
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
        });

        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: SUBMITTER_EMAIL,
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).not.toBe(CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
    });

    it('should not return SUBMIT for rule-only approver', async () => {
        const SUBMITTER_ACCOUNT_ID = 2;
        const SUBMITTER_EMAIL = 'submitter@mail.com';
        const OTHER_WORKFLOW_APPROVER_EMAIL = 'other-approver@mail.com';
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, null);
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[CURRENT_USER_ACCOUNT_ID]: PERSONAL_DETAILS});
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: SUBMITTER_ACCOUNT_ID,
            managerID: SUBMITTER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const policy = createMock<Policy>({
            id: POLICY_ID,
            name: 'Test Workspace',
            owner: OTHER_WORKFLOW_APPROVER_EMAIL,
            outputCurrency: 'USD',
            role: CONST.POLICY.ROLE.USER,
            type: CONST.POLICY.TYPE.CORPORATE,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            approver: OTHER_WORKFLOW_APPROVER_EMAIL,
            employeeList: {
                [SUBMITTER_EMAIL]: {email: SUBMITTER_EMAIL, submitsTo: OTHER_WORKFLOW_APPROVER_EMAIL},
            },
            rules: {
                approvalRules: [
                    {
                        approver: CURRENT_USER_EMAIL,
                        applyWhen: [{condition: 'matches', field: 'category', value: 'Travel'}],
                        id: 'rule-1',
                    },
                ],
            },
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
        });

        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            category: 'Travel',
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: SUBMITTER_EMAIL,
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).not.toBe(CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
    });

    it('should return SUBMIT option for zero amount transaction', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            amount: 0,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
    });
    it('should return SUBMIT option for admin with only pending transactions', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            status: CONST.TRANSACTION.STATUS.PENDING,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
    });

    it('should return Approve for report being processed', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: CURRENT_USER_ACCOUNT_ID,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            approver: CURRENT_USER_EMAIL,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.APPROVE);
    });

    it('should return empty for report being processed but transactions are scanning', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: CURRENT_USER_ACCOUNT_ID,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            approver: CURRENT_USER_EMAIL,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            comment: {
                hold: 'Hold',
            },
            receipt: {
                state: CONST.IOU.RECEIPT_STATE.SCANNING,
            },
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe('');
    });

    it('should return empty for report being processed but transactions are pending', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: CURRENT_USER_ACCOUNT_ID,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            approver: CURRENT_USER_EMAIL,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            status: CONST.TRANSACTION.STATUS.PENDING,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe('');
    });

    it('allows primary Approve after correcting only the amount of a failed scan', async () => {
        // Given a submitted expense report whose only expense failed SmartScan and has no amount
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: CURRENT_USER_ACCOUNT_ID,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            approver: CURRENT_USER_EMAIL,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
            receipt: {source: 'receipt.jpg', state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
            amount: 0,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        // When getting the primary action for the report header
        // Then it should not be approve because the expense still needs its missing fields filled in
        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).not.toBe(CONST.REPORT.PRIMARY_ACTIONS.APPROVE);
        // When only the amount is corrected and the server still returns a failed scan
        for (const amountFields of [{amount: -1000}, {amount: 0, modifiedAmount: -1000}]) {
            // Then a missing merchant does not remove the header's Approve action
            expect(
                getReportPrimaryAction({
                    rules: undefined,
                    currentUserLogin: CURRENT_USER_EMAIL,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    report,
                    ownerLogin: '',
                    chatReport,
                    reportTransactions: [{...transaction, ...amountFields, merchant: ''}],
                    violations: {},
                    bankAccountList: {},
                    policy,
                    isChatReportArchived: false,
                }),
            ).toBe(CONST.REPORT.PRIMARY_ACTIONS.APPROVE);
        }
    });

    it('should return true from isApproveAction for DEW policy report without pending approval', async () => {
        // Given a submitted expense report on a DEW policy without any pending approval action
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: CURRENT_USER_ACCOUNT_ID,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            approver: CURRENT_USER_EMAIL,
            approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        // When checking if approve action is available
        // Then it should return true because DEW approval is not in progress
        expect(isApproveAction(report, [transaction], CURRENT_USER_ACCOUNT_ID, {}, policy)).toBe(true);
    });

    it('should return false from isApproveAction on an archived policy', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: CURRENT_USER_ACCOUNT_ID,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            approver: CURRENT_USER_EMAIL,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            archivedDate: '2026-08-01 00:00:00',
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        expect(isApproveAction(report, [transaction], CURRENT_USER_ACCOUNT_ID, {}, policy)).toBe(false);
    });

    it('should return false from isApproveAction when submitter views their own report on a Submit workspace', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: CURRENT_USER_ACCOUNT_ID,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            type: CONST.POLICY.TYPE.SUBMIT,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        expect(isApproveAction(report, [transaction], CURRENT_USER_ACCOUNT_ID, {}, policy)).toBe(false);
    });

    it('should return true from isApproveAction when approver views a report on a Submit workspace', async () => {
        const approverAccountID = CURRENT_USER_ACCOUNT_ID + 1;
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: approverAccountID,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            type: CONST.POLICY.TYPE.SUBMIT,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        expect(isApproveAction(report, [transaction], approverAccountID, {}, policy)).toBe(true);
    });

    it('should return false from isApproveAction for DEW policy report with pending approval', async () => {
        // Given a submitted expense report on a DEW policy with a pending approval action
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: CURRENT_USER_ACCOUNT_ID,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            approver: CURRENT_USER_EMAIL,
            approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        // When checking if approve action is available while DEW approval is pending
        // Then it should return false because DEW is already processing an approval
        expect(isApproveAction(report, [transaction], CURRENT_USER_ACCOUNT_ID, {pendingExpenseAction: CONST.EXPENSE_PENDING_ACTION.APPROVE}, policy)).toBe(false);
    });

    it('should return PAY for submitted invoice report  if paid as personal', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.INVOICE,
            ownerAccountID: INVOICE_SENDER_ACCOUNT_ID,
            parentReportID: CHAT_REPORT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            total: 7,
        });
        const parentReport = createMock<Report>({
            reportID: CHAT_REPORT_ID,
            invoiceReceiver: {
                type: CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL,
                accountID: CURRENT_USER_ACCOUNT_ID,
            },
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${CHAT_REPORT_ID}`, parentReport);
        const policy = createMock<Policy>({});
        const invoiceReceiverPolicy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                invoiceReceiverPolicy,
                isChatReportArchived: false,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.PAY);
    });

    it('should not return PAY for an invoice that the receiver pays through its linked bill', async () => {
        // Given a submitted invoice to the current user, which Auth hides from the receiver because it has a linked bill
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.INVOICE,
            ownerAccountID: INVOICE_SENDER_ACCOUNT_ID,
            parentReportID: CHAT_REPORT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            isHiddenForBillReceiver: true,
            total: 7,
        });
        const parentReport = createMock<Report>({
            reportID: CHAT_REPORT_ID,
            invoiceReceiver: {
                type: CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL,
                accountID: CURRENT_USER_ACCOUNT_ID,
            },
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${CHAT_REPORT_ID}`, parentReport);
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        // When the report header picks its primary action
        const action = getReportPrimaryAction({
            rules: undefined,
            currentUserLogin: CURRENT_USER_EMAIL,
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
            report,
            ownerLogin: '',
            chatReport,
            reportTransactions: [transaction],
            violations: {},
            bankAccountList: {},
            policy: createMock<Policy>({}),
            invoiceReceiverPolicy: createMock<Policy>({role: CONST.POLICY.ROLE.ADMIN}),
            isChatReportArchived: false,
        });

        // Then the header offers no Pay, because the receiver pays the bill as in Classic
        expect(action).not.toBe(CONST.REPORT.PRIMARY_ACTIONS.PAY);
    });

    it('should not return PAY for zero value invoice report if paid as personal', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.INVOICE,
            ownerAccountID: INVOICE_SENDER_ACCOUNT_ID,
            parentReportID: CHAT_REPORT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            total: 0,
        });
        const parentReport = createMock<Report>({
            reportID: CHAT_REPORT_ID,
            invoiceReceiver: {
                type: CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL,
                accountID: CURRENT_USER_ACCOUNT_ID,
            },
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${CHAT_REPORT_ID}`, parentReport);
        const policy = createMock<Policy>({});
        const invoiceReceiverPolicy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                invoiceReceiverPolicy,
                isChatReportArchived: false,
            }),
        ).toBe('');
    });

    it('should return PAY for expense report with payments enabled', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
            total: -300,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.PAY);
    });

    it('should run the pay check once for a payable expense report with no held expenses', async () => {
        // Given a payable expense report with no held expense, so only the Pay check for reports that are not fully held can apply
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
            total: -300,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });
        const isPayBlockedSpy = jest.spyOn(require('@libs/ReportUtils'), 'isPayBlocked');

        // When the primary action is computed
        const action = getReportPrimaryAction({
            rules: undefined,
            currentUserLogin: CURRENT_USER_EMAIL,
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
            report,
            ownerLogin: '',
            chatReport,
            reportTransactions: [transaction],
            violations: {},
            bankAccountList: {},
            policy,
            isChatReportArchived: false,
        });

        // Then Pay is returned after a single pay check, because the check for fully held reports cannot apply to it
        expect(action).toBe(CONST.REPORT.PRIMARY_ACTIONS.PAY);
        expect(isPayBlockedSpy).toHaveBeenCalledTimes(1);
        isPayBlockedSpy.mockRestore();
    });

    it('should return PAY for expense report when the report is archived but the policy is not', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
            total: -300,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                reportNameValuePairs: {private_isArchived: new Date().toString()},
                isChatReportArchived: true,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.PAY);
    });

    it('should not return PAY for expense report on an archived policy', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
            total: -300,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
            archivedDate: '2026-08-01 00:00:00',
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).not.toBe(CONST.REPORT.PRIMARY_ACTIONS.PAY);
    });

    it('should return PAY for non-payer admin when a bank account is connected (reimburseYes)', async () => {
        // Given a non-payer admin viewing an approved expense report.
        // When the primary payment action is resolved.
        // Then configured reimbursement allows Pay without making the admin the designated payer.
        const payerEmail = 'payer@vba-test.com';
        const submitterEmail = 'member@vba-test.com';
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID: POLICY_ID,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID + 10,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            total: -300,
            isWaitingOnBankAccount: false,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.ADMIN,
            owner: payerEmail,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
            achAccount: {reimburser: payerEmail},
            employeeList: {
                [CURRENT_USER_EMAIL]: {role: CONST.POLICY.ROLE.ADMIN},
                [payerEmail]: {role: CONST.POLICY.ROLE.ADMIN},
                [submitterEmail]: {role: CONST.POLICY.ROLE.USER},
            },
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        expect(
            getReportPrimaryAction({
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: submitterEmail,
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
                rules: undefined,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.PAY);
    });

    it('should not return PAY for expense report waiting for the cancelled payment to finish processing', async () => {
        // Given a closed expense report whose cancelled payment is still being sent back to the payer
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
            total: -300,
            isWaitingForCancelledReimbursement: true,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        // When the primary action is calculated for the admin
        const primaryAction = getReportPrimaryAction({
            rules: undefined,
            currentUserLogin: CURRENT_USER_EMAIL,
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
            report,
            ownerLogin: '',
            chatReport,
            reportTransactions: [transaction],
            violations: {},
            bankAccountList: {},
            policy,
            isChatReportArchived: false,
        });

        // Then PAY is not offered because the backend rejects paying until that money posts
        expect(primaryAction).not.toBe(CONST.REPORT.PRIMARY_ACTIONS.PAY);
    });

    it('should return PAY for non-reimburser payments admin in manual reimbursement mode when owner is payer', async () => {
        const ownerEmail = 'owner@manual-test.com';
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID: POLICY_ID,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID + 10,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            total: -300,
            isWaitingOnBankAccount: false,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.PAYMENTS_ADMIN,
            owner: ownerEmail,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            reimburser: ownerEmail,
            employeeList: {
                [CURRENT_USER_EMAIL]: {
                    role: CONST.POLICY.ROLE.PAYMENTS_ADMIN,
                },
                [ownerEmail]: {
                    role: CONST.POLICY.ROLE.ADMIN,
                },
            },
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: ownerEmail,
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.PAY);
    });

    it('should not return PAY for the expense owner in a 1:1 IOU on a personal policy with manual reimbursement', async () => {
        const managerAccountID = CURRENT_USER_ACCOUNT_ID + 1;
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.IOU,
            policyID: POLICY_ID,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            managerID: managerAccountID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            total: -300,
            isWaitingOnBankAccount: false,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.PERSONAL,
            role: CONST.POLICY.ROLE.ADMIN,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            employeeList: {
                [CURRENT_USER_EMAIL]: {
                    email: CURRENT_USER_EMAIL,
                    role: CONST.POLICY.ROLE.ADMIN,
                },
            },
        });
        const transaction = createMock<Transaction>({
            reportID: REPORT_ID,
            amount: 300,
        });

        const {isGroupPolicy: actualIsGroupPolicy} = jest.requireActual<typeof PolicyUtils>('@libs/PolicyUtils');
        jest.mocked(isGroupPolicy).mockImplementation(actualIsGroupPolicy);

        try {
            expect(
                getReportPrimaryAction({
                    rules: undefined,
                    currentUserLogin: CURRENT_USER_EMAIL,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    report,
                    ownerLogin: CURRENT_USER_EMAIL,
                    chatReport,
                    reportTransactions: [transaction],
                    violations: {},
                    bankAccountList: {},
                    policy,
                    isChatReportArchived: false,
                }),
            ).not.toBe(CONST.REPORT.PRIMARY_ACTIONS.PAY);
        } finally {
            jest.mocked(isGroupPolicy).mockReturnValue(true);
        }
    });

    it('should not return PAY for an expense report when every expense is held', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
            total: -300,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            comment: {
                hold: 'Hold',
            },
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).not.toBe(CONST.REPORT.PRIMARY_ACTIONS.PAY);
    });

    it('should return PAY for expense report with only non-reimbursable transactions when total is 0', async () => {
        // Given a closed $0 report whose only expense is non-reimbursable, so the approver still needs to close it out
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
            total: 0,
            nonReimbursableTotal: 0,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            reimbursable: false,
        });

        // When the primary action is computed
        // Then PAY is offered so the report can be marked as paid, matching Expensify Classic
        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.PAY);
    });

    it('should return PAY for expense report whose reimbursable expenses cancel out to 0', async () => {
        // Given a closed $0 report holding a $50 and a -$50 reimbursable expense
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
            total: 0,
            nonReimbursableTotal: 0,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
        });
        const expense = createMock<Transaction>({transactionID: '1', reportID: `${REPORT_ID}`, amount: -5000, reimbursable: true});
        const credit = createMock<Transaction>({transactionID: '2', reportID: `${REPORT_ID}`, amount: 5000, reimbursable: true});

        // When the primary action is computed
        // Then PAY is offered, since there is nothing left to reimburse and the report can only be closed out by marking it as paid
        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [expense, credit],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.PAY);
    });

    it('should not return PAY for a $0 expense report while an expense failed to scan', async () => {
        // Given a closed $0 report whose only expense failed SmartScan, so its real amount is still unknown
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
            total: 0,
            nonReimbursableTotal: 0,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            amount: 0,
            merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
            reimbursable: true,
            iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
            receipt: {source: 'receipt.jpg', state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
        });

        // When the primary action is computed
        // Then PAY is not offered, because marking the report as paid would close it before its amount is known
        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).not.toBe(CONST.REPORT.PRIMARY_ACTIONS.PAY);
    });

    it('should return empty string for expense report with only non-reimbursable transactions when preventPayoutNonReimbursableReports is true', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
            total: -3000,
            nonReimbursableTotal: -3000,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
            preventPayoutNonReimbursableReports: true,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            reimbursable: false,
        });

        expect(
            getReportPrimaryAction({
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
                rules: undefined,
            }),
        ).toBe('');
    });

    it('should return EXPORT TO ACCOUNTING for finished reports', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            connections: {
                intacct: {
                    config: {
                        export: {
                            exporter: CURRENT_USER_EMAIL,
                        },
                    },
                },
            },
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        jest.mocked(getValidConnectedIntegration).mockReturnValue('netsuite');

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.EXPORT_TO_ACCOUNTING);
    });

    it('should not return EXPORT TO ACCOUNTING while an export is still running', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            connections: {
                intacct: {
                    config: {
                        export: {
                            exporter: CURRENT_USER_EMAIL,
                        },
                    },
                },
            },
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });
        const exportStartedAction = createMock<ReportAction>({
            actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            created: '2026-10-14 10:00:00.000',
        });

        jest.mocked(getValidConnectedIntegration).mockReturnValue('netsuite');

        // Given a finished report the preferred exporter could export
        // When an export of it was started and nothing has answered it yet
        // Then the header must not offer a second export
        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                reportActions: [exportStartedAction],
                isChatReportArchived: false,
            }),
        ).not.toBe(CONST.REPORT.PRIMARY_ACTIONS.EXPORT_TO_ACCOUNTING);
    });

    it('should return EXPORT TO ACCOUNTING for admin who is not the preferred exporter', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
            connections: {
                intacct: {
                    config: {
                        export: {
                            exporter: 'someone.else@mail.com',
                        },
                    },
                },
            },
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        jest.mocked(getValidConnectedIntegration).mockReturnValue('intacct');

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.EXPORT_TO_ACCOUNTING);
    });

    it('should not return EXPORT TO ACCOUNTING for invoice reports', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.INVOICE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            connections: {
                intacct: {
                    config: {
                        export: {
                            exporter: CURRENT_USER_EMAIL,
                        },
                    },
                },
            },
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).not.toBe(CONST.REPORT.PRIMARY_ACTIONS.EXPORT_TO_ACCOUNTING);
    });

    it('should not return EXPORT TO ACCOUNTING for reports marked manually as exported', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            connections: {
                intacct: {
                    config: {
                        export: {
                            exporter: CURRENT_USER_EMAIL,
                        },
                    },
                },
            },
        });
        const reportActions = createMock<ReportAction[]>([
            {actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION, reportActionID: '1', created: '2025-01-01', originalMessage: {markedManually: true}},
        ]);

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [],
                violations: {},
                bankAccountList: {},
                policy,
                reportNameValuePairs: {},
                reportActions,
                isChatReportArchived: false,
            }),
        ).toBe('');
    });

    it('should not return EXPORT TO ACCOUNTING for a bill report in SUBMITTED state with CLOSED status', async () => {
        // Given a bill report left in SUBMITTED state with CLOSED status on a policy with a connected accounting integration
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.BILL,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            connections: {
                intacct: {
                    config: {
                        export: {
                            exporter: CURRENT_USER_EMAIL,
                        },
                    },
                },
            },
        });
        jest.mocked(getValidConnectedIntegration).mockReturnValue(CONST.POLICY.CONNECTIONS.NAME.NETSUITE);

        // When computing the primary action for the preferred exporter
        const action = getReportPrimaryAction({
            rules: undefined,
            currentUserLogin: CURRENT_USER_EMAIL,
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
            report,
            ownerLogin: '',
            chatReport,
            reportTransactions: [],
            violations: {},
            bankAccountList: {},
            policy,
            reportNameValuePairs: {},
            reportActions: [],
            isChatReportArchived: false,
        });

        // Then export to accounting is hidden because Auth rejects QueueReportExport below APPROVED state
        expect(action).not.toBe(CONST.REPORT.PRIMARY_ACTIONS.EXPORT_TO_ACCOUNTING);
    });

    it('should return REMOVE HOLD for an approver who held the expense', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const HOLD_ACTION_ID = 'HOLD_ACTION_ID';
        const REPORT_ACTION_ID = 'REPORT_ACTION_ID';
        const TRANSACTION_ID = 'TRANSACTION_ID';
        const CHILD_REPORT_ID = 'CHILD_REPORT_ID';
        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            comment: {
                hold: HOLD_ACTION_ID,
            },
        });

        const policy = createMock<Policy>({
            approver: CURRENT_USER_EMAIL,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
        });

        const reportAction = createMock<ReportAction>({
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            reportActionID: REPORT_ACTION_ID,
            actorAccountID: 2, // The iou was created by a member
            childReportID: CHILD_REPORT_ID,
            message: [
                {
                    html: 'html',
                },
            ],
            originalMessage: {
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                IOUTransactionID: TRANSACTION_ID,
            },
        });

        const holdAction = {
            reportActionID: HOLD_ACTION_ID,
            reportID: CHILD_REPORT_ID,
            actorAccountID: CURRENT_USER_ACCOUNT_ID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[REPORT_ACTION_ID]: reportAction});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${CHILD_REPORT_ID}`, {[HOLD_ACTION_ID]: holdAction});

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.REMOVE_HOLD);
    });

    it('should return REMOVE HOLD for reports with transactions on hold', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({});
        const HOLD_ACTION_ID = 'HOLD_ACTION_ID';
        const REPORT_ACTION_ID = 'REPORT_ACTION_ID';
        const TRANSACTION_ID = 'TRANSACTION_ID';
        const CHILD_REPORT_ID = 'CHILD_REPORT_ID';
        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            comment: {
                hold: HOLD_ACTION_ID,
            },
        });

        const reportAction = createMock<ReportAction>({
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            reportActionID: REPORT_ACTION_ID,
            actorAccountID: CURRENT_USER_ACCOUNT_ID,
            childReportID: CHILD_REPORT_ID,
            message: [
                {
                    html: 'html',
                },
            ],
            originalMessage: {
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                IOUTransactionID: TRANSACTION_ID,
            },
        });

        const holdAction = {
            reportActionID: HOLD_ACTION_ID,
            reportID: CHILD_REPORT_ID,
            actorAccountID: CURRENT_USER_ACCOUNT_ID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[REPORT_ACTION_ID]: reportAction});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${CHILD_REPORT_ID}`, {[HOLD_ACTION_ID]: holdAction});

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.REMOVE_HOLD);
    });

    it('should thread isOffline into the one-transaction thread lookup when detecting REMOVE HOLD', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({});
        const HOLD_ACTION_ID = 'HOLD_ACTION_ID';
        const REPORT_ACTION_ID = 'REPORT_ACTION_ID';
        const PENDING_DELETE_REPORT_ACTION_ID = 'PENDING_DELETE_REPORT_ACTION_ID';
        const TRANSACTION_ID = 'TRANSACTION_ID';
        const PENDING_DELETE_TRANSACTION_ID = 'PENDING_DELETE_TRANSACTION_ID';
        const CHILD_REPORT_ID = 'CHILD_REPORT_ID';
        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            comment: {
                hold: HOLD_ACTION_ID,
            },
        });

        const reportAction = createMock<ReportAction>({
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            reportActionID: REPORT_ACTION_ID,
            actorAccountID: CURRENT_USER_ACCOUNT_ID,
            childReportID: CHILD_REPORT_ID,
            message: [
                {
                    html: 'html',
                },
            ],
            originalMessage: {
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                IOUTransactionID: TRANSACTION_ID,
            },
        });

        // A second IOU action that has been deleted while offline. When offline, it is still counted as a
        // transaction, so the report is no longer a one-transaction report and REMOVE HOLD is not offered.
        const pendingDeleteReportAction = createMock<ReportAction>({
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            reportActionID: PENDING_DELETE_REPORT_ACTION_ID,
            actorAccountID: CURRENT_USER_ACCOUNT_ID,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            message: [
                {
                    html: '',
                },
            ],
            originalMessage: {
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                IOUTransactionID: PENDING_DELETE_TRANSACTION_ID,
            },
        });

        const holdAction = {
            reportActionID: HOLD_ACTION_ID,
            reportID: CHILD_REPORT_ID,
            actorAccountID: CURRENT_USER_ACCOUNT_ID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
            [REPORT_ACTION_ID]: reportAction,
            [PENDING_DELETE_REPORT_ACTION_ID]: pendingDeleteReportAction,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${CHILD_REPORT_ID}`, {[HOLD_ACTION_ID]: holdAction});

        const params = {
            currentUserLogin: CURRENT_USER_EMAIL,
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
            report,
            ownerLogin: '',
            chatReport,
            reportTransactions: [transaction],
            violations: {},
            bankAccountList: {},
            policy,
            isChatReportArchived: false,
            rules: undefined,
        };

        expect(getReportPrimaryAction({...params, isOffline: false})).toBe(CONST.REPORT.PRIMARY_ACTIONS.REMOVE_HOLD);
        expect(getReportPrimaryAction({...params, isOffline: true})).not.toBe(CONST.REPORT.PRIMARY_ACTIONS.REMOVE_HOLD);
    });

    it('should return REMOVE HOLD over APPROVE when all expenses are held and the manager can unhold', async () => {
        const MEMBER_ACCOUNT_ID = 2;
        const HOLD_ACTION_ID = 'HOLD_ACTION_ID';
        const REPORT_ACTION_ID = 'REPORT_ACTION_ID';
        const TRANSACTION_ID = 'TRANSACTION_ID';
        const CHILD_REPORT_ID = 'CHILD_REPORT_ID';

        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: MEMBER_ACCOUNT_ID,
            managerID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const policy = createMock<Policy>({
            approver: CURRENT_USER_EMAIL,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
        });

        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            reportID: `${REPORT_ID}`,
            comment: {
                hold: HOLD_ACTION_ID,
            },
        });

        const reportAction = createMock<ReportAction>({
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            reportActionID: REPORT_ACTION_ID,
            actorAccountID: MEMBER_ACCOUNT_ID,
            childReportID: CHILD_REPORT_ID,
            childType: CONST.REPORT.TYPE.CHAT,
            message: [
                {
                    html: 'html',
                },
            ],
            originalMessage: {
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                IOUTransactionID: TRANSACTION_ID,
            },
        });

        // The member created the hold, not the approver, so isRemoveHoldAction is false and the result depends on the all-held redirect
        const holdAction = {
            reportActionID: HOLD_ACTION_ID,
            reportID: CHILD_REPORT_ID,
            actorAccountID: MEMBER_ACCOUNT_ID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[REPORT_ACTION_ID]: reportAction});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${CHILD_REPORT_ID}`, {[HOLD_ACTION_ID]: holdAction});

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                reportActions: [reportAction],
                isChatReportArchived: false,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.REMOVE_HOLD);
    });

    it('should not return REMOVE HOLD for closed reports with transactions on hold', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({});
        const HOLD_ACTION_ID = 'HOLD_ACTION_ID';
        const REPORT_ACTION_ID = 'REPORT_ACTION_ID';
        const TRANSACTION_ID = 'TRANSACTION_ID';
        const CHILD_REPORT_ID = 'CHILD_REPORT_ID';
        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            comment: {
                hold: HOLD_ACTION_ID,
            },
        });

        const reportAction = createMock<ReportAction>({
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            reportActionID: REPORT_ACTION_ID,
            actorAccountID: CURRENT_USER_ACCOUNT_ID,
            childReportID: CHILD_REPORT_ID,
            message: [
                {
                    html: 'html',
                },
            ],
            originalMessage: {
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                IOUTransactionID: TRANSACTION_ID,
            },
        });

        const holdAction = {
            reportActionID: HOLD_ACTION_ID,
            reportID: CHILD_REPORT_ID,
            actorAccountID: CURRENT_USER_ACCOUNT_ID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[REPORT_ACTION_ID]: reportAction});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${CHILD_REPORT_ID}`, {[HOLD_ACTION_ID]: holdAction});

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).not.toBe(CONST.REPORT.PRIMARY_ACTIONS.REMOVE_HOLD);
    });

    it('should return MARK AS CASH if has all RTER violations', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
            total: -300,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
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

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`]: [violation]},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.MARK_AS_CASH);
    });

    it('should return MARK AS CASH for broken connection', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            type: CONST.REPORT.TYPE.EXPENSE,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({});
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

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`]: [violation]},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.MARK_AS_CASH);
    });

    it('should not return MARK AS CASH for broken connection on approved report', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            type: CONST.REPORT.TYPE.EXPENSE,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({});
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

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`]: [violation]},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).not.toBe(CONST.REPORT.PRIMARY_ACTIONS.MARK_AS_CASH);
    });

    it('should not return MARK AS CASH for broken connection on settled (reimbursed) report', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            type: CONST.REPORT.TYPE.EXPENSE,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({});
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

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`]: [violation]},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).not.toBe(CONST.REPORT.PRIMARY_ACTIONS.MARK_AS_CASH);
    });

    it('should not return SUBMIT for expense report with smartscan failed violation', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
        });
        const TRANSACTION_ID = 'TRANSACTION_ID';
        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            reportID: `${REPORT_ID}`,
        });

        const violation = createMock<TransactionViolation>({
            name: CONST.VIOLATIONS.SMARTSCAN_FAILED,
            type: CONST.VIOLATION_TYPES.WARNING,
            showInReview: true,
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`]: [violation]},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe('');
    });

    it('allows primary Submit after correcting only the amount of a failed scan', async () => {
        // Given a draft whose failed scan initially has no amount
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
        });
        const TRANSACTION_ID = 'TRANSACTION_ID';
        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            reportID: `${REPORT_ID}`,
            iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
            receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
            merchant: '',
            created: '2026-12-01',
        });

        // When determining whether there is a submittable expense
        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe('');
        // Then entering only the amount restores Submit without requiring a different receipt state
        for (const amountFields of [{amount: -1000}, {amount: 0, modifiedAmount: -1000}]) {
            expect(
                getReportPrimaryAction({
                    rules: undefined,
                    currentUserLogin: CURRENT_USER_EMAIL,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    report,
                    ownerLogin: '',
                    chatReport,
                    reportTransactions: [{...transaction, ...amountFields}],
                    violations: {},
                    bankAccountList: {},
                    policy,
                    isChatReportArchived: false,
                }),
            ).toBe(CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
        }
    });

    it('should return SUBMIT for a multi-expense draft when at least one expense is valid and another has a smartscan failed violation', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.USER,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
        });
        const VALID_TRANSACTION_ID = 'VALID_TRANSACTION_ID';
        const FAILED_TRANSACTION_ID = 'FAILED_TRANSACTION_ID';
        const validTransaction = createMock<Transaction>({
            transactionID: VALID_TRANSACTION_ID,
            reportID: `${REPORT_ID}`,
        });
        const scanFailedTransaction = createMock<Transaction>({
            transactionID: FAILED_TRANSACTION_ID,
            reportID: `${REPORT_ID}`,
            iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
            receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
            merchant: '',
        });

        const violation = createMock<TransactionViolation>({
            name: CONST.VIOLATIONS.SMARTSCAN_FAILED,
            type: CONST.VIOLATION_TYPES.WARNING,
            showInReview: true,
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                chatReport,
                ownerLogin: '',
                reportTransactions: [validTransaction, scanFailedTransaction],
                violations: {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${FAILED_TRANSACTION_ID}`]: [violation]},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
    });

    it('should return an empty string for invoice report when the chat report is archived', async () => {
        // Given the invoice data
        const {policy, convertedInvoiceChat: invoiceChatReport}: InvoiceTestData = InvoiceData;
        const report = createMock<Report>({
            type: CONST.REPORT.TYPE.INVOICE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            chatReportID: invoiceChatReport.chatReportID,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        // This is what indicates that a report is archived (see ReportUtils.isArchivedReport())
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.chatReportID}`, {
            private_isArchived: new Date().toString(),
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        // Simulate how components determine if a chat report is archived by using this hook
        const {result: isChatReportArchived} = renderHook(() => useReportIsArchived(report?.chatReportID));

        // Then the getReportPrimaryAction should return the empty string
        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport: invoiceChatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy: policy ?? undefined,
                isChatReportArchived: isChatReportArchived.current,
            }),
        ).toBe('');
    });
});

describe('getAllExpensesToHoldIfApplicable', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    it('matches each IOU action to its own held expense', () => {
        // Given an open report where every expense is held and an admin can remove the holds, because each IOU action must be matched to its own expense
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        const policy = createMock<Policy>({role: CONST.POLICY.ROLE.ADMIN});
        const buildIOUAction = (reportActionID: string, IOUTransactionID: string) =>
            createMock<ReportAction>({
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportActionID,
                childType: CONST.REPORT.TYPE.CHAT,
                message: [{html: 'html'}],
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID},
            });
        const firstAction = buildIOUAction('A1', 'T1');
        const secondAction = buildIOUAction('A2', 'T2');
        const actionWithoutExpense = buildIOUAction('A3', 'T3');
        const transactions = [createMock<Transaction>({transactionID: 'T1', comment: {hold: 'H1'}}), createMock<Transaction>({transactionID: 'T2', comment: {hold: 'H2'}})];

        // When collecting the expenses whose hold can be removed
        const result = getAllExpensesToHoldIfApplicable(report, [firstAction, secondAction, actionWithoutExpense], transactions, policy, CURRENT_USER_ACCOUNT_ID, undefined, '');

        // Then both held expenses are returned and the action with no matching expense is left out
        expect(result.map((action) => action.reportActionID)).toEqual(['A1', 'A2']);
    });
});

describe('isReviewDuplicatesAction', () => {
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
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[CURRENT_USER_ACCOUNT_ID]: PERSONAL_DETAILS});
    });

    it('should return true when report approver has duplicated transactions', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: 999,
            managerID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const TRANSACTION_ID = 'TRANSACTION_ID';
        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
        const violation = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`]: [
                createMock<TransactionViolation>({
                    name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
                }),
            ],
        };

        expect(isReviewDuplicatesAction(report, undefined, [transaction], CURRENT_USER_EMAIL, CURRENT_USER_ACCOUNT_ID, undefined, violation)).toBe(true);
    });

    it('should return false when report approver has no duplicated transactions', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: 999,
            managerID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const TRANSACTION_ID = 'TRANSACTION_ID';
        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);

        expect(isReviewDuplicatesAction(report, undefined, [transaction], CURRENT_USER_EMAIL, CURRENT_USER_ACCOUNT_ID, undefined, undefined)).toBe(false);
    });

    it('should return false when current user is neither the report submitter nor approver', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: 999,
            managerID: 888,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const TRANSACTION_ID = 'TRANSACTION_ID';
        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);

        expect(
            isReviewDuplicatesAction(report, undefined, [transaction], CURRENT_USER_EMAIL, CURRENT_USER_ACCOUNT_ID, undefined, {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`]: [
                    createMock<TransactionViolation>({
                        name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
                    }),
                ],
            }),
        ).toBe(false);
    });

    const buildNonSubmitterNonApproverScenario = async (
        stateNum: ValueOf<typeof CONST.REPORT.STATE_NUM>,
        statusNum: ValueOf<typeof CONST.REPORT.STATUS_NUM>,
        role: ValueOf<typeof CONST.POLICY.ROLE>,
    ) => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: 999,
            managerID: 888,
            stateNum,
            statusNum,
        });
        const TRANSACTION_ID = 'TRANSACTION_ID';
        const transaction = createMock<Transaction>({transactionID: TRANSACTION_ID});
        const violations = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`]: [createMock<TransactionViolation>({name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION})],
        };
        const policy = createMock<Policy>({id: 'POLICY_ID', role});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
        return {report, transaction, violations, policy};
    };

    it('should return true when a workspace admin who is not the submitter or approver reviews a Draft report', async () => {
        // Given a workspace admin who is neither the submitter nor the approver of a Draft report with a duplicated expense
        const {report, transaction, violations, policy} = await buildNonSubmitterNonApproverScenario(CONST.REPORT.STATE_NUM.OPEN, CONST.REPORT.STATUS_NUM.OPEN, CONST.POLICY.ROLE.ADMIN);

        // When the review duplicates action is evaluated
        const result = isReviewDuplicatesAction(report, undefined, [transaction], CURRENT_USER_EMAIL, CURRENT_USER_ACCOUNT_ID, policy, violations);

        // Then the admin can resolve the duplicate
        expect(result).toBe(true);
    });

    it('should return true when a workspace admin who is not the submitter or approver reviews an Outstanding report', async () => {
        // Given a workspace admin who is neither the submitter nor the approver of an Outstanding report with a duplicated expense
        const {report, transaction, violations, policy} = await buildNonSubmitterNonApproverScenario(
            CONST.REPORT.STATE_NUM.SUBMITTED,
            CONST.REPORT.STATUS_NUM.SUBMITTED,
            CONST.POLICY.ROLE.ADMIN,
        );

        // When the review duplicates action is evaluated
        const result = isReviewDuplicatesAction(report, undefined, [transaction], CURRENT_USER_EMAIL, CURRENT_USER_ACCOUNT_ID, policy, violations);

        // Then the admin can resolve the duplicate
        expect(result).toBe(true);
    });

    it('should return false when a non-admin workspace member who is not the submitter or approver reviews a Draft report', async () => {
        // Given a non-admin workspace member who is neither the submitter nor the approver of a Draft report with a duplicated expense
        const {report, transaction, violations, policy} = await buildNonSubmitterNonApproverScenario(CONST.REPORT.STATE_NUM.OPEN, CONST.REPORT.STATUS_NUM.OPEN, CONST.POLICY.ROLE.USER);

        // When the review duplicates action is evaluated
        const result = isReviewDuplicatesAction(report, undefined, [transaction], CURRENT_USER_EMAIL, CURRENT_USER_ACCOUNT_ID, policy, violations);

        // Then the member cannot resolve the duplicate
        expect(result).toBe(false);
    });

    it('should return false when a workspace admin who is not the submitter or approver reviews an Approved report', async () => {
        // Given a workspace admin who is neither the submitter nor the approver of an Approved report with a duplicated expense
        const {report, transaction, violations, policy} = await buildNonSubmitterNonApproverScenario(
            CONST.REPORT.STATE_NUM.APPROVED,
            CONST.REPORT.STATUS_NUM.APPROVED,
            CONST.POLICY.ROLE.ADMIN,
        );

        // When the review duplicates action is evaluated
        const result = isReviewDuplicatesAction(report, undefined, [transaction], CURRENT_USER_EMAIL, CURRENT_USER_ACCOUNT_ID, policy, violations);

        // Then the admin cannot resolve the duplicate, because the report is no longer active
        expect(result).toBe(false);
    });
});

describe('getTransactionThreadPrimaryAction', () => {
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
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[CURRENT_USER_ACCOUNT_ID]: PERSONAL_DETAILS});
    });

    it('should return REMOVE HOLD for transaction thread being on hold', async () => {
        const policy = createMock<Policy>({});
        const HOLD_ACTION_ID = 'HOLD_ACTION_ID';
        const TRANSACTION_ID = 'TRANSACTION_ID';
        const CHILD_REPORT_ID = 'CHILD_REPORT_ID';
        const report = createMock<Report>({
            reportID: CHILD_REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
        });

        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            comment: {
                hold: HOLD_ACTION_ID,
            },
        });

        const holdAction = {
            reportActionID: HOLD_ACTION_ID,
            reportID: CHILD_REPORT_ID,
            actorAccountID: CURRENT_USER_ACCOUNT_ID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${CHILD_REPORT_ID}`, {[HOLD_ACTION_ID]: holdAction});

        expect(getTransactionThreadPrimaryAction(CURRENT_USER_EMAIL, CURRENT_USER_ACCOUNT_ID, report, createMock<Report>({}), undefined, transaction, [], policy, false)).toBe(
            CONST.REPORT.TRANSACTION_PRIMARY_ACTIONS.REMOVE_HOLD,
        );
    });

    it('should return REVIEW DUPLICATES when there are duplicated transactions', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({});
        const REPORT_ACTION_ID = 'REPORT_ACTION_ID';
        const TRANSACTION_ID = 'TRANSACTION_ID';
        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            comment: {
                hold: REPORT_ACTION_ID,
            },
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
        const violation = createMock<TransactionViolation>({
            name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
        });

        expect(getTransactionThreadPrimaryAction(CURRENT_USER_EMAIL, CURRENT_USER_ACCOUNT_ID, createMock<Report>({}), report, undefined, transaction, [violation], policy, false)).toBe(
            CONST.REPORT.TRANSACTION_PRIMARY_ACTIONS.REVIEW_DUPLICATES,
        );
    });

    it('should not return REVIEW DUPLICATES when the duplicated transaction is on an IOU report', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.IOU,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({});
        const TRANSACTION_ID = 'TRANSACTION_ID';
        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
        const violation = createMock<TransactionViolation>({
            name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
        });

        expect(getTransactionThreadPrimaryAction(CURRENT_USER_EMAIL, CURRENT_USER_ACCOUNT_ID, createMock<Report>({}), report, undefined, transaction, [violation], policy, false)).not.toBe(
            CONST.REPORT.TRANSACTION_PRIMARY_ACTIONS.REVIEW_DUPLICATES,
        );
    });

    it('should return REVIEW DUPLICATES when the duplicated transaction is on an expense report', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({});
        const TRANSACTION_ID = 'TRANSACTION_ID';
        const transaction = createMock<Transaction>({
            transactionID: TRANSACTION_ID,
        });

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
        const violation = createMock<TransactionViolation>({
            name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
        });

        expect(getTransactionThreadPrimaryAction(CURRENT_USER_EMAIL, CURRENT_USER_ACCOUNT_ID, createMock<Report>({}), report, undefined, transaction, [violation], policy, false)).toBe(
            CONST.REPORT.TRANSACTION_PRIMARY_ACTIONS.REVIEW_DUPLICATES,
        );
    });

    it.each([
        {isFromReviewDuplicates: false, expectedAction: CONST.REPORT.TRANSACTION_PRIMARY_ACTIONS.REVIEW_DUPLICATES, source: 'the expense'},
        {isFromReviewDuplicates: true, expectedAction: CONST.REPORT.TRANSACTION_PRIMARY_ACTIONS.KEEP_THIS_ONE, source: 'the duplicates review'},
    ])(
        'should return $expectedAction when a workspace admin who is not the submitter or approver views the duplicated expense from $source',
        async ({isFromReviewDuplicates, expectedAction}) => {
            // Given a workspace admin who is neither the submitter nor the approver of an expense report with a duplicated expense
            const report = createMock<Report>({
                reportID: REPORT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: 999,
                managerID: 888,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            const policy = createMock<Policy>({id: 'POLICY_ID', role: CONST.POLICY.ROLE.ADMIN});
            const TRANSACTION_ID = 'TRANSACTION_ID';
            const transaction = createMock<Transaction>({transactionID: TRANSACTION_ID});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
            const violation = createMock<TransactionViolation>({name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION});

            // When the transaction thread primary action is evaluated, either from the expense or from the duplicates review
            const result = getTransactionThreadPrimaryAction(
                CURRENT_USER_EMAIL,
                CURRENT_USER_ACCOUNT_ID,
                createMock<Report>({}),
                report,
                undefined,
                transaction,
                [violation],
                policy,
                isFromReviewDuplicates,
            );

            // Then the admin gets REVIEW DUPLICATES from the expense and KEEP THIS ONE from the review
            expect(result).toBe(expectedAction);
        },
    );

    it('should return MARK AS CASH if has all RTER violations', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({});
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

        expect(getTransactionThreadPrimaryAction(CURRENT_USER_EMAIL, CURRENT_USER_ACCOUNT_ID, createMock<Report>({}), report, undefined, transaction, [violation], policy, false)).toBe(
            CONST.REPORT.TRANSACTION_PRIMARY_ACTIONS.MARK_AS_CASH,
        );
    });

    it('should return MARK AS CASH for broken connection', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            type: CONST.REPORT.TYPE.EXPENSE,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({});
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

        expect(getTransactionThreadPrimaryAction(CURRENT_USER_EMAIL, CURRENT_USER_ACCOUNT_ID, createMock<Report>({}), report, undefined, transaction, [violation], policy, false)).toBe(
            CONST.REPORT.TRANSACTION_PRIMARY_ACTIONS.MARK_AS_CASH,
        );
    });

    it('Should return empty string when we are waiting for user to add a bank account', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
            isWaitingOnBankAccount: true,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        const policy = createMock<Policy>({
            connections: {
                intacct: {
                    config: {
                        export: {
                            exporter: CURRENT_USER_EMAIL,
                        },
                    },
                },
            },
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });

        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy,
                isChatReportArchived: false,
            }),
        ).toBe('');
    });

    it('should return PAY for submitted invoice report if paid as business and the payer is the policy admin', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.INVOICE,
            ownerAccountID: INVOICE_SENDER_ACCOUNT_ID,
            parentReportID: CHAT_REPORT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            total: 7,
        });
        const parentReport = createMock<Report>({
            reportID: CHAT_REPORT_ID,
            invoiceReceiver: {
                type: CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS,
                policyID: POLICY_ID,
            },
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${CHAT_REPORT_ID}`, parentReport);
        const invoiceReceiverPolicy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });
        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy: createMock<Policy>({}),
                invoiceReceiverPolicy,
                isChatReportArchived: false,
            }),
        ).toBe(CONST.REPORT.PRIMARY_ACTIONS.PAY);
    });

    it('should not return PAY for zero value invoice report if paid as business and the payer is the policy admin', async () => {
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.INVOICE,
            ownerAccountID: INVOICE_SENDER_ACCOUNT_ID,
            parentReportID: CHAT_REPORT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            total: 0,
        });
        const parentReport = createMock<Report>({
            reportID: CHAT_REPORT_ID,
            invoiceReceiver: {
                type: CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS,
                policyID: POLICY_ID,
            },
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${CHAT_REPORT_ID}`, parentReport);
        const invoiceReceiverPolicy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
        });
        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
        });
        expect(
            getReportPrimaryAction({
                rules: undefined,
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report,
                ownerLogin: '',
                chatReport,
                reportTransactions: [transaction],
                violations: {},
                bankAccountList: {},
                policy: createMock<Policy>({}),
                invoiceReceiverPolicy,
                isChatReportArchived: false,
            }),
        ).toBe('');
    });

    describe('isMarkAsResolvedAction', () => {
        const submitterAccountID = 1;
        const otherUserAccountID = 3;

        beforeEach(async () => {
            jest.clearAllMocks();
            Onyx.clear();
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: submitterAccountID});
        });

        it('should return true for submitter with pending auto rejected expense violation', () => {
            const report = createMock<Report>({
                reportID: REPORT_ID,
                ownerAccountID: submitterAccountID,
            });

            const violations: TransactionViolation[] = [
                {
                    name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE,
                    type: CONST.VIOLATION_TYPES.WARNING,
                },
            ];

            const result = isMarkAsResolvedAction(report, violations);
            expect(result).toBe(true);
        });

        it('should return true for admin with pending auto rejected expense violation', () => {
            const policy = createMock<Policy>({
                role: CONST.POLICY.ROLE.ADMIN,
            });

            const report = createMock<Report>({
                reportID: REPORT_ID,
                ownerAccountID: otherUserAccountID, // Different from current user
            });

            const violations: TransactionViolation[] = [
                {
                    name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE,
                    type: CONST.VIOLATION_TYPES.WARNING,
                },
            ];

            const result = isMarkAsResolvedAction(report, violations, policy);
            expect(result).toBe(true);
        });

        it('should return false for non-submitter non-admin user', () => {
            const policy = createMock<Policy>({
                role: CONST.POLICY.ROLE.USER,
            });

            const report = createMock<Report>({
                reportID: REPORT_ID,
                ownerAccountID: otherUserAccountID, // Different from current user
            });

            const violations: TransactionViolation[] = [
                {
                    name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE,
                    type: CONST.VIOLATION_TYPES.WARNING,
                },
            ];

            const result = isMarkAsResolvedAction(report, violations, policy);
            expect(result).toBe(false);
        });

        it('should return false when no violations are present', () => {
            const report = createMock<Report>({
                reportID: REPORT_ID,
                ownerAccountID: submitterAccountID,
            });

            const violations: TransactionViolation[] = [];

            const result = isMarkAsResolvedAction(report, violations);
            expect(result).toBe(false);
        });

        it('should return false when no auto rejected expense violation is present', () => {
            const report = createMock<Report>({
                reportID: REPORT_ID,
                ownerAccountID: submitterAccountID,
            });

            const violations: TransactionViolation[] = [
                {
                    name: CONST.VIOLATIONS.MISSING_CATEGORY,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                },
            ];

            const result = isMarkAsResolvedAction(report, violations);
            expect(result).toBe(false);
        });

        it('should return false when report or violations are undefined', () => {
            const result1 = isMarkAsResolvedAction(undefined, []);
            const result2 = isMarkAsResolvedAction(createMock<Report>({}), undefined);

            expect(result1).toBe(false);
            expect(result2).toBe(false);
        });
    });

    describe('isPrimaryMarkAsResolvedAction', () => {
        const submitterAccountID = 1;
        const otherUserAccountID = 3;
        const submitterEmail = 'submitter@example.com';
        beforeEach(async () => {
            jest.clearAllMocks();
            Onyx.clear();
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: submitterAccountID, email: submitterEmail});
        });

        it('should return true if isMarkAsResolvedAction returns true and there is exactly one transaction', () => {
            const policy = createMock<Policy>({
                role: CONST.POLICY.ROLE.ADMIN,
            });

            const report = createMock<Report>({
                reportID: REPORT_ID,
                ownerAccountID: submitterAccountID,
                type: CONST.REPORT.TYPE.EXPENSE,
            });

            const violations: OnyxCollection<TransactionViolation[]> = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}1`]: [
                    {
                        name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE,
                        type: CONST.VIOLATION_TYPES.WARNING,
                    },
                ],
            };

            const reportTransactions = [
                createMock<Transaction>({
                    transactionID: '1',
                }),
            ];

            const result = isPrimaryMarkAsResolvedAction(CURRENT_USER_EMAIL, CURRENT_USER_ACCOUNT_ID, report, submitterEmail, reportTransactions, violations, policy);
            expect(result).toBe(true);
        });

        it('should return false if there are multiple transactions', () => {
            const policy = createMock<Policy>({
                role: CONST.POLICY.ROLE.ADMIN,
            });

            const report = createMock<Report>({
                reportID: REPORT_ID,
                ownerAccountID: submitterAccountID,
                type: CONST.REPORT.TYPE.EXPENSE,
            });

            const violations: OnyxCollection<TransactionViolation[]> = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}1`]: [
                    {
                        name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE,
                        type: CONST.VIOLATION_TYPES.WARNING,
                    },
                ],
            };

            const reportTransactions = [
                createMock<Transaction>({
                    transactionID: '1',
                }),
                createMock<Transaction>({
                    transactionID: '2',
                }),
            ];

            const result = isPrimaryMarkAsResolvedAction(CURRENT_USER_EMAIL, CURRENT_USER_ACCOUNT_ID, report, submitterEmail, reportTransactions, violations, policy);
            expect(result).toBe(false);
        });

        it('should return false if isMarkAsResolvedAction returns false', () => {
            const policy = createMock<Policy>({
                role: CONST.POLICY.ROLE.USER,
            });

            const report = createMock<Report>({
                reportID: REPORT_ID,
                ownerAccountID: otherUserAccountID,
                type: CONST.REPORT.TYPE.EXPENSE,
            });

            const violations: OnyxCollection<TransactionViolation[]> = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}1`]: [
                    {
                        name: CONST.VIOLATIONS.MISSING_CATEGORY,
                        type: CONST.VIOLATION_TYPES.VIOLATION,
                    },
                ],
            };

            const reportTransactions = [
                createMock<Transaction>({
                    transactionID: '1',
                }),
            ];

            const result = isPrimaryMarkAsResolvedAction(CURRENT_USER_EMAIL, CURRENT_USER_ACCOUNT_ID, report, undefined, reportTransactions, violations, policy);
            expect(result).toBe(false);
        });

        it('should return false if report is not an expense report', () => {
            const policy = createMock<Policy>({
                role: CONST.POLICY.ROLE.ADMIN,
            });

            const report = createMock<Report>({
                reportID: REPORT_ID,
                ownerAccountID: submitterAccountID,
                type: CONST.REPORT.TYPE.INVOICE,
            });

            const violations: OnyxCollection<TransactionViolation[]> = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}1`]: [
                    {
                        name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE,
                        type: CONST.VIOLATION_TYPES.WARNING,
                    },
                ],
            };

            const reportTransactions = [
                createMock<Transaction>({
                    transactionID: '1',
                }),
            ];

            const result = isPrimaryMarkAsResolvedAction(CURRENT_USER_EMAIL, CURRENT_USER_ACCOUNT_ID, report, submitterEmail, reportTransactions, violations, policy);
            expect(result).toBe(false);
        });
    });
});

describe('isExportAction and isPreferredExporter for todos filtering', () => {
    it('isExportAction returns true for admin who is not the preferred exporter', () => {
        const policy = createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                    config: {
                        autoSync: {enabled: false},
                        export: {exporter: 'other.exporter@mail.com'},
                    },
                },
            },
        });

        const report = createMock<Report>({
            reportID: '1',
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            isWaitingOnBankAccount: false,
        });

        jest.mocked(getValidConnectedIntegration).mockReturnValue(CONST.POLICY.CONNECTIONS.NAME.QBO);

        expect(isExportAction(report, CURRENT_USER_EMAIL, policy)).toBe(true);
    });

    it('isPreferredExporter returns false when user is not the configured exporter', () => {
        const policy = createMock<Policy>({
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                    config: {
                        export: {exporter: 'other.exporter@mail.com'},
                    },
                },
            },
        });

        expect(isPreferredExporter(policy, CURRENT_USER_EMAIL)).toBe(false);
    });

    it('isPreferredExporter returns true when user is the configured exporter', () => {
        const policy = createMock<Policy>({
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                    config: {
                        export: {exporter: CURRENT_USER_EMAIL},
                    },
                },
            },
        });

        expect(isPreferredExporter(policy, CURRENT_USER_EMAIL)).toBe(true);
    });
});

describe('isExportAction cash-basis card-only carve-out', () => {
    const buildCashQBOPolicy = () =>
        createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                    config: {
                        autoSync: {enabled: false},
                        accountingMethod: 'CASH',
                        export: {exporter: CURRENT_USER_EMAIL},
                    },
                },
            },
        });

    const buildApprovedReport = (overrides: Partial<Report> = {}) =>
        createMock<Report>({
            reportID: '1',
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            isWaitingOnBankAccount: false,
            ...overrides,
        });

    beforeEach(() => {
        jest.mocked(getValidConnectedIntegration).mockReturnValue(CONST.POLICY.CONNECTIONS.NAME.QBO);
    });

    it('returns true when every expense is non-reimbursable', () => {
        // Given an approved report on a cash-basis QBO policy where every expense is non-reimbursable, so the report
        // has nothing to pay and would never reach the paid state that cash-basis exports normally wait for
        const policy = buildCashQBOPolicy();
        const report = buildApprovedReport();
        const reportTransactions = [
            createMock<Transaction>({transactionID: 't1', reportID: '1', reimbursable: false}),
            createMock<Transaction>({transactionID: 't2', reportID: '1', reimbursable: false}),
        ];

        // When checking whether the exporter can export it
        // Then export is allowed while the report is only approved
        expect(isExportAction(report, CURRENT_USER_EMAIL, policy, [], {reportTransactions})).toBe(true);
    });

    it('returns false when at least one expense is reimbursable', () => {
        // Given an approved report on a cash-basis QBO policy with one reimbursable expense that still has to be paid
        const policy = buildCashQBOPolicy();
        const report = buildApprovedReport();
        const reportTransactions = [
            createMock<Transaction>({transactionID: 't1', reportID: '1', reimbursable: false}),
            createMock<Transaction>({transactionID: 't2', reportID: '1', reimbursable: true}),
        ];

        // When checking whether the exporter can export it
        // Then export is blocked, because cash-basis accounting records the report only once it is paid
        expect(isExportAction(report, CURRENT_USER_EMAIL, policy, [], {reportTransactions})).toBe(false);
    });

    it('falls back to report totals when transactions have not hydrated yet', () => {
        // Given an approved card-only report on a cash-basis QBO policy whose transactions have not loaded yet, so
        // only the report totals show that nothing is reimbursable
        const policy = buildCashQBOPolicy();
        const report = buildApprovedReport({total: -500, nonReimbursableTotal: -500, reimbursableTotal: undefined});

        // When checking whether the exporter can export it without any transactions
        // Then export is still allowed, so the action does not flicker while the transactions load
        expect(isExportAction(report, CURRENT_USER_EMAIL, policy, [], {})).toBe(true);
    });
});

describe('isExportAction with a COUNT cash-basis export method', () => {
    const buildCountPolicy = (accountingMethod?: ValueOf<typeof COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD>) =>
        createMock<Policy>({
            role: CONST.POLICY.ROLE.ADMIN,
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.COUNT]: {
                    config: {
                        autoSync: {enabled: false},
                        export: {exporter: CURRENT_USER_EMAIL, accountingMethod},
                    },
                },
            },
        });

    const approvedReport = createMock<Report>({
        reportID: '1',
        type: CONST.REPORT.TYPE.EXPENSE,
        stateNum: CONST.REPORT.STATE_NUM.APPROVED,
        statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        isWaitingOnBankAccount: false,
    });
    const reportTransactions = [createMock<Transaction>({transactionID: 't1', reportID: '1', reimbursable: true})];

    beforeEach(() => {
        jest.mocked(getValidConnectedIntegration).mockReturnValue(CONST.POLICY.CONNECTIONS.NAME.COUNT);
    });

    it('holds back an approved reimbursable report until it is paid when COUNT exports on cash', () => {
        // Given an approved but unpaid reimbursable report on a workspace whose COUNT export method is Cash
        const policy = buildCountPolicy(COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH);

        // When checking whether the exporter can export it
        // Then export is blocked, because a cash-basis export records the report only once it is paid
        expect(isExportAction(approvedReport, CURRENT_USER_EMAIL, policy, [], {reportTransactions})).toBe(false);
    });

    it('offers an approved reimbursable report for export when COUNT exports on accrual, or no method is saved', () => {
        // Given the same report on workspaces whose COUNT export method is Accrual, and not saved yet
        const accrualPolicy = buildCountPolicy(COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL);
        const unsetPolicy = buildCountPolicy();

        // When checking whether the exporter can export it
        // Then both offer it, since accrual exports on final approval and is what COUNT uses until an admin picks Cash
        expect(isExportAction(approvedReport, CURRENT_USER_EMAIL, accrualPolicy, [], {reportTransactions})).toBe(true);
        expect(isExportAction(approvedReport, CURRENT_USER_EMAIL, unsetPolicy, [], {reportTransactions})).toBe(true);
    });
});
