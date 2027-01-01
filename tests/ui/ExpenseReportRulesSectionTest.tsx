import {render} from '@testing-library/react-native';

import usePolicy from '@hooks/usePolicy';

import Navigation from '@libs/Navigation/Navigation';
import {arePaymentsEnabled, isControlPolicy} from '@libs/PolicyUtils';
import type * as PolicyUtilsApprovals from '@libs/PolicyUtils/approvals';

import ExpenseReportRulesSection from '@pages/workspace/rules/ExpenseReportRulesSection';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import {enablePolicyAutoReimbursementLimit, setPolicyAllowAutoSubmitWithViolationsAndComments, setPolicyPreventPayoutNonReimbursableReports} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';

jest.mock(
    '@components/OfflineWithFeedback',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@components/Section',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);

jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListActions: () => ({convertToDisplayString: () => '$50.00'}),
}));
jest.mock('@hooks/useEnvironment', () => jest.fn(() => ({environmentURL: 'https://new.expensify.com'})));
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string, ...args: unknown[]) => [key, ...args].join('|'),
    })),
);
jest.mock('@hooks/usePolicy', () => jest.fn());
jest.mock('@hooks/useThemeStyles', () =>
    jest.fn(
        () =>
            new Proxy(
                {},
                {
                    get: () => ({}),
                },
            ),
    ),
);

jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn()}));
jest.mock('@libs/PolicyUtils', () => ({
    arePaymentsEnabled: jest.fn(() => true),
    getWorkflowApprovalsUnavailable: jest.fn(() => false),
    // The real check, so the auto-approve test still covers a limit set by Classic
    isAutoApproveCompliantReportsEnabled: jest.requireActual<typeof PolicyUtilsApprovals>('@libs/PolicyUtils/approvals').isAutoApproveCompliantReportsEnabled,
    isAutoPayApprovedReportsAvailable: jest.fn(
        (policy?: {areWorkflowsEnabled?: boolean; reimbursementChoice?: string; achAccount?: {bankAccountID?: number}}) =>
            !!policy?.areWorkflowsEnabled && policy?.reimbursementChoice === 'reimburseYes' && !!policy?.achAccount?.bankAccountID,
    ),
    isControlPolicy: jest.fn(() => true),
}));

jest.mock('@pages/workspace/workflows/ToggleSettingsOptionRow', () => jest.fn(() => null));

jest.mock('@userActions/Policy/Policy', () => ({
    enableAutoApprovalOptions: jest.fn(),
    enablePolicyAutoReimbursementLimit: jest.fn(),
    setPolicyPreventSelfApproval: jest.fn(),
    setPolicyAllowAutoSubmitWithViolationsAndComments: jest.fn(),
    setPolicyPreventPayoutNonReimbursableReports: jest.fn(),
}));

const mockedUsePolicy = jest.mocked(usePolicy);
const mockedToggleSettingOptionRow = jest.mocked(ToggleSettingOptionRow);

const POLICY_ID = 'POLICY_1';
const mockOnPaymentsLinkPress = jest.fn();

// optionItems order: 0=preventSelfApproval, 1=preventPayoutNonReimbursableReports, 2=autoApproveCompliantReports, 3=autoPayApprovedReports
const AUTO_APPROVE_TOGGLE_INDEX = 2;
const AUTO_PAY_TOGGLE_INDEX = 3;

const AUTO_PAY_UPGRADE_ROUTE = ROUTES.WORKSPACE_UPGRADE.getRoute(POLICY_ID, CONST.UPGRADE_FEATURE_INTRO_MAPPING.autoPayApprovedReports.alias, ROUTES.WORKSPACE_WORKFLOWS.getRoute(POLICY_ID));

const PAYMENTS_ENABLED_POLICY = {
    id: POLICY_ID,
    name: 'Test workspace',
    role: CONST.POLICY.ROLE.ADMIN,
    type: CONST.POLICY.TYPE.TEAM,
    owner: 'admin@example.com',
    outputCurrency: CONST.CURRENCY.USD,
    areWorkflowsEnabled: true,
    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
    achAccount: {bankAccountID: 1234, accountNumber: '', routingNumber: '', addressName: '', bankName: '', reimburser: 'admin@example.com'},
};

const mockedIsControlPolicy = jest.mocked(isControlPolicy);

function getAutoPayProps() {
    const autoPayProps = mockedToggleSettingOptionRow.mock.calls.at(AUTO_PAY_TOGGLE_INDEX)?.[0];
    expect(autoPayProps).toBeDefined();
    return autoPayProps;
}

function renderSection({canWritePayments = true}: {canWritePayments?: boolean} = {}) {
    return render(
        <ExpenseReportRulesSection
            policyID={POLICY_ID}
            canWriteApprovals
            canWritePayments={canWritePayments}
            withApprovalsReadOnlyFallback={jest.fn(() => undefined)}
            withPaymentsReadOnlyFallback={jest.fn(() => undefined)}
            onPaymentsLinkPress={mockOnPaymentsLinkPress}
        />,
    );
}

describe('ExpenseReportRulesSection', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockedIsControlPolicy.mockReturnValue(true);
        jest.mocked(arePaymentsEnabled).mockReturnValue(true);
    });

    it('shows the auto-approve toggle as active when autoApproval.limit is set by Classic and shouldShowAutoApprovalOptions is absent', () => {
        (mockedUsePolicy as jest.Mock).mockReturnValue({
            id: POLICY_ID,
            // autoApproval.limit is set by Classic's "Manually approve all expenses over" field.
            // shouldShowAutoApprovalOptions is intentionally absent — Classic never writes this flag.
            autoApproval: {limit: 5000},
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
        });

        renderSection();

        const autoApproveProps = mockedToggleSettingOptionRow.mock.calls.at(AUTO_APPROVE_TOGGLE_INDEX)?.[0];
        expect(autoApproveProps).toBeDefined();
        expect(autoApproveProps?.isActive).toBe(true);
    });

    describe('automatic submission with expense comments', () => {
        const getCommentOverrideToggle = () => {
            const autoApproveProps = mockedToggleSettingOptionRow.mock.calls.at(AUTO_APPROVE_TOGGLE_INDEX)?.[0];
            return React.Children.toArray(autoApproveProps?.subMenuItems).find(
                (item): item is React.ReactElement<React.ComponentProps<typeof ToggleSettingOptionRow>> =>
                    React.isValidElement<React.ComponentProps<typeof ToggleSettingOptionRow>>(item) && item.type === ToggleSettingOptionRow,
            );
        };

        it('defaults to on and saves when switched off', async () => {
            // Given an existing workspace with auto-approval on and no saved preference
            mockedUsePolicy.mockReturnValue({
                ...PAYMENTS_ENABLED_POLICY,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                autoApproval: {limit: 5000},
            });

            // When the rules section renders and the admin switches the setting off
            renderSection();
            const toggle = getCommentOverrideToggle();
            expect(toggle?.props.isActive).toBe(true);
            await toggle?.props.onToggle(false);

            // Then the workspace opts out of auto-submitting violations with comments
            expect(setPolicyAllowAutoSubmitWithViolationsAndComments).toHaveBeenCalledWith(POLICY_ID, false, true);
        });

        it('hides the setting when auto-approval is off', () => {
            // Given a workspace with auto-approval off
            mockedUsePolicy.mockReturnValue({
                ...PAYMENTS_ENABLED_POLICY,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                autoApproval: {limit: 0},
            });

            // When the rules section renders
            renderSection();

            // Then the comment override is absent
            expect(getCommentOverrideToggle()).toBeUndefined();
        });
    });

    describe('prevent marking non-reimbursable reports as paid', () => {
        it('explains the payments restriction and links to the workspace Payments tab without changing the saved setting', () => {
            // Given payments are disabled but the saved prevention setting is on
            jest.mocked(arePaymentsEnabled).mockReturnValue(false);
            mockedUsePolicy.mockReturnValue({...PAYMENTS_ENABLED_POLICY, preventPayoutNonReimbursableReports: true});

            // When the section renders
            renderSection();

            // Then the locked, inactive row parses the payments link and leaves the saved setting unchanged
            const row = mockedToggleSettingOptionRow.mock.calls.find(
                ([props]) => props.switchSentryLabel === CONST.SENTRY_LABEL.WORKSPACE.RULES.PREVENT_PAYOUT_NON_REIMBURSABLE_REPORTS_SWITCH,
            )?.[0];
            expect(row?.subtitle).toBe(
                `workspace.rules.expenseReportRules.preventPayoutNonReimbursableReportsPaymentsDisabledSubtitle|https://new.expensify.com/${ROUTES.WORKSPACE_WORKFLOWS.getRoute(POLICY_ID, CONST.TAB.WORKFLOWS.PAYMENTS)}`,
            );
            expect(row?.shouldParseSubtitle).toBe(true);
            expect(row?.isActive).toBe(false);
            expect(row?.disabled).toBe(true);
            expect(row?.showLockIcon).toBe(true);
            expect(setPolicyPreventPayoutNonReimbursableReports).not.toHaveBeenCalled();
        });

        it('hands payments link presses to the page so it switches to the Payments tab in place', () => {
            // Given payments are disabled for a member who can turn them on
            jest.mocked(arePaymentsEnabled).mockReturnValue(false);
            mockedUsePolicy.mockReturnValue({...PAYMENTS_ENABLED_POLICY, preventPayoutNonReimbursableReports: true});

            // When the section renders
            renderSection();
            const row = mockedToggleSettingOptionRow.mock.calls.find(
                ([props]) => props.switchSentryLabel === CONST.SENTRY_LABEL.WORKSPACE.RULES.PREVENT_PAYOUT_NON_REIMBURSABLE_REPORTS_SWITCH,
            )?.[0];

            // Then the link press goes to the page's tab switch instead of the default link navigation, which would push a second Workflows page that fetches the policy again
            expect(row?.onSubtitleLinkPress).toBe(mockOnPaymentsLinkPress);
        });

        it('keeps the regular subtitle without a payments link when payments are disabled and the member cannot edit payments', () => {
            // Given payments are disabled and the member can't turn them on, so a link to the Payments tab would lead nowhere useful
            jest.mocked(arePaymentsEnabled).mockReturnValue(false);
            mockedUsePolicy.mockReturnValue({...PAYMENTS_ENABLED_POLICY, preventPayoutNonReimbursableReports: true});

            // When the section renders for a member without payments write access
            renderSection({canWritePayments: false});

            // Then the row stays locked and off, and shows the regular subtitle instead of asking them to turn on payments
            const row = mockedToggleSettingOptionRow.mock.calls.find(
                ([props]) => props.switchSentryLabel === CONST.SENTRY_LABEL.WORKSPACE.RULES.PREVENT_PAYOUT_NON_REIMBURSABLE_REPORTS_SWITCH,
            )?.[0];
            expect(row?.subtitle).toBe('workspace.rules.expenseReportRules.preventPayoutNonReimbursableReportsSubtitle');
            expect(row?.shouldParseSubtitle).toBe(false);
            expect(row?.onSubtitleLinkPress).toBeUndefined();
            expect(row?.isActive).toBe(false);
            expect(row?.disabled).toBe(true);
            expect(row?.showLockIcon).toBe(true);
        });

        it.each([true, false])('retains the regular subtitle with payments enabled and canWritePayments=%s', (canWritePayments) => {
            // Given payments are enabled, regardless of whether this user can edit the setting
            mockedUsePolicy.mockReturnValue({...PAYMENTS_ENABLED_POLICY, preventPayoutNonReimbursableReports: true});

            // When the section renders
            renderSection({canWritePayments});

            // Then only the editing permission affects the lock, not the subtitle or saved toggle state
            const row = mockedToggleSettingOptionRow.mock.calls.find(
                ([props]) => props.switchSentryLabel === CONST.SENTRY_LABEL.WORKSPACE.RULES.PREVENT_PAYOUT_NON_REIMBURSABLE_REPORTS_SWITCH,
            )?.[0];
            expect(row?.subtitle).toBe('workspace.rules.expenseReportRules.preventPayoutNonReimbursableReportsSubtitle');
            expect(row?.shouldParseSubtitle).toBe(false);
            expect(row?.isActive).toBe(true);
            expect(row?.disabled).toBe(!canWritePayments);
            expect(row?.showLockIcon).toBe(!canWritePayments);
        });
    });

    describe('auto-pay approved reports', () => {
        it('tells a non-Control workspace with payments set up that auto-pay requires the Control plan', () => {
            // Given a non-Control workspace with workflows, reimbursements, and a bank account set up
            mockedIsControlPolicy.mockReturnValue(false);
            (mockedUsePolicy as jest.Mock).mockReturnValue(PAYMENTS_ENABLED_POLICY);

            // When the section renders
            renderSection();

            // Then the auto-pay row shows the Control plan copy with an upgrade link, a lock icon, and stays pressable
            const autoPayProps = getAutoPayProps();
            expect(autoPayProps?.subtitle).toBe(`workspace.rules.expenseReportRules.autoPayApprovedReportsControlPlanSubtitle|https://new.expensify.com/${AUTO_PAY_UPGRADE_ROUTE}`);
            expect(autoPayProps?.shouldParseSubtitle).toBe(true);
            expect(autoPayProps?.showLockIcon).toBe(true);
            expect(autoPayProps?.disabled).toBe(false);

            // When the admin turns the switch on
            autoPayProps?.onToggle(true);

            // Then they are sent to the upgrade page instead of enabling auto-pay
            expect(Navigation.navigate).toHaveBeenCalledWith(AUTO_PAY_UPGRADE_ROUTE);
            expect(enablePolicyAutoReimbursementLimit).not.toHaveBeenCalled();
        });

        it('shows the Control plan copy instead of the payments copy on a non-Control workspace without payments, and keeps the upgrade path reachable', () => {
            // Given a non-Control workspace without a bank account
            mockedIsControlPolicy.mockReturnValue(false);
            (mockedUsePolicy as jest.Mock).mockReturnValue({
                ...PAYMENTS_ENABLED_POLICY,
                achAccount: undefined,
            });

            // When the section renders
            renderSection();

            // Then the Control plan copy wins over the payments copy and the switch stays pressable
            const autoPayProps = getAutoPayProps();
            expect(autoPayProps?.subtitle).toBe(`workspace.rules.expenseReportRules.autoPayApprovedReportsControlPlanSubtitle|https://new.expensify.com/${AUTO_PAY_UPGRADE_ROUTE}`);
            expect(autoPayProps?.showLockIcon).toBe(true);
            expect(autoPayProps?.disabled).toBe(false);
        });

        it('keeps auto-pay usable on a non-Control workspace that already has it on, so it can be turned off', () => {
            // Given a non-Control workspace with payments set up that already has auto-pay on, e.g. after a downgrade
            mockedIsControlPolicy.mockReturnValue(false);
            (mockedUsePolicy as jest.Mock).mockReturnValue({
                ...PAYMENTS_ENABLED_POLICY,
                shouldShowAutoReimbursementLimitOption: true,
            });

            // When the section renders
            renderSection();

            // Then the auto-pay row shows as on with the regular copy and no upgrade lock
            const autoPayProps = getAutoPayProps();
            expect(autoPayProps?.isActive).toBe(true);
            expect(autoPayProps?.subtitle).toBe('workspace.rules.expenseReportRules.autoPayApprovedReportsSubtitle');
            expect(autoPayProps?.shouldParseSubtitle).toBe(false);
            expect(autoPayProps?.showLockIcon).toBe(false);
            expect(autoPayProps?.disabled).toBe(false);

            // When the admin turns the switch off
            autoPayProps?.onToggle(false);

            // Then auto-pay is turned off without going through the upgrade page
            expect(Navigation.navigate).not.toHaveBeenCalled();
            expect(enablePolicyAutoReimbursementLimit).toHaveBeenCalledWith(POLICY_ID, false, true, undefined, {});
        });

        it('keeps the payments copy and locks the toggle on a Control workspace without a bank account', () => {
            // Given a Control workspace without a bank account
            (mockedUsePolicy as jest.Mock).mockReturnValue({
                ...PAYMENTS_ENABLED_POLICY,
                achAccount: undefined,
            });

            // When the section renders
            renderSection();

            // Then the auto-pay row keeps the payments copy and is locked and disabled
            const autoPayProps = getAutoPayProps();
            expect(autoPayProps?.subtitle).toBe('workspace.rules.expenseReportRules.unlockFeatureEnableWorkflowsSubtitle|common.payments');
            expect(autoPayProps?.shouldParseSubtitle).toBe(true);
            expect(autoPayProps?.showLockIcon).toBe(true);
            expect(autoPayProps?.disabled).toBe(true);
        });

        it('does not show the upgrade link on a non-Control workspace the user cannot write payments on', () => {
            // Given a non-Control workspace with payments set up that the user can't write payments on, e.g. an archived workspace
            mockedIsControlPolicy.mockReturnValue(false);
            (mockedUsePolicy as jest.Mock).mockReturnValue(PAYMENTS_ENABLED_POLICY);

            // When the section renders
            renderSection({canWritePayments: false});

            // Then the auto-pay row shows the regular copy without the upgrade link, and the switch is locked and disabled like the rest of the row
            const autoPayProps = getAutoPayProps();
            expect(autoPayProps?.subtitle).toBe('workspace.rules.expenseReportRules.autoPayApprovedReportsSubtitle');
            expect(autoPayProps?.shouldParseSubtitle).toBe(false);
            expect(autoPayProps?.showLockIcon).toBe(true);
            expect(autoPayProps?.disabled).toBe(true);
        });

        it('unlocks the toggle on a Control workspace with payments set up', () => {
            // Given a Control workspace with workflows, reimbursements, and a bank account set up
            (mockedUsePolicy as jest.Mock).mockReturnValue(PAYMENTS_ENABLED_POLICY);

            // When the section renders
            renderSection();

            // Then the auto-pay row shows the regular copy and is unlocked
            const autoPayProps = getAutoPayProps();
            expect(autoPayProps?.subtitle).toBe('workspace.rules.expenseReportRules.autoPayApprovedReportsSubtitle');
            expect(autoPayProps?.shouldParseSubtitle).toBe(false);
            expect(autoPayProps?.showLockIcon).toBe(false);
            expect(autoPayProps?.disabled).toBe(false);

            // When the admin turns the switch on
            autoPayProps?.onToggle(true);

            // Then auto-pay is enabled directly without going through the upgrade page
            expect(Navigation.navigate).not.toHaveBeenCalled();
            expect(enablePolicyAutoReimbursementLimit).toHaveBeenCalledWith(POLICY_ID, true, undefined, undefined, {});
        });
    });
});
