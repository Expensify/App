/* eslint-disable hosted/naming-convention */
import {renderHook} from '@testing-library/react-native';

import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import useDefaultFundID from '@hooks/useDefaultFundID';

import DateUtils from '@libs/DateUtils';
import Navigation from '@libs/Navigation/Navigation';
import {
    areApprovalsEnabled,
    formatTaxRateName,
    arePolicyRulesEnabled,
    areSettingsInErrorFields,
    canAdminPayReport,
    canChangeMemberTravelAccess,
    canCreateCategoryInSitu,
    canEditWorkspaceSettings,
    canMemberAssignRole,
    canMemberManageMemberWithRole,
    canMemberRead,
    canMemberWrite,
    canCreateExpensesOnPolicy,
    canRoleCreateExpenses,
    canSendInvoice,
    canSendInvoiceFromWorkspace,
    canCreateReportOnPolicy,
    canShowReimbursableToggleForPolicy,
    canSubmitPerDiemExpenseFromWorkspace,
    canSubmitOwnReportOnPolicy,
    canUnarchivePolicy,
    EXPENSE_CREATOR_ROLES,
    evaluateApprovalWorkflowRule,
    findVendorByID,
    getVendorFeaturePolicyIDs,
    getVendorDisplayName,
    hasCompanyAddress,
    hasReadOnlyAllReportsAccess,
    hasVendorFeatureOnAnyPolicy,
    getActiveAdminWorkspaces,
    getActivePolicies,
    getActivePoliciesWithExpenseChat,
    getActivePoliciesWithExpenseChatAndPerDiemEnabled,
    getAllTaxRates,
    getAllTaxRatesNamesAndValues,
    getApprovalWorkflow,
    getConnectedIntegration,
    getConnectionExporters,
    getCurrentTaxID,
    getCustomUnitsForDuplication,
    getDefaultChatEnabledPolicy,
    getDefaultApprover,
    getDefaultChatEnabledPolicySelection,
    getDefaultTimeTrackingRate,
    getDefaultWorkspacePlanType,
    getCampfireVendors,
    getDualEntryVendors,
    getDigitsVendors,
    getCountVendors,
    getCertiniaVendors,
    getZohoBooksVendors,
    getEligibleBankAccountShareRecipientEmails,
    getExcludedUsers,
    getExportReadyIntegration,
    getExpensifyTeamExclusions,
    getForwardsToAccount,
    getForwardsToFromRules,
    getGroupPoliciesWhereReportCanBeCreated,
    getIntegrationAccountingMethod,
    getIntegrationLastSuccessfulDate,
    getManagerAccountID,
    getMemberAccountIDsForWorkspace,
    isWorkflowApprover,
    getActiveVendorMatchingIntegration,
    getMatchingVendorByID,
    getMatchingVendors,
    getVendorEmptyState,
    getVendorRuleDisplayValue,
    getPolicyApproverLogins,
    hasActiveExpensifyCard,
    getPolicyBrickRoadIndicatorStatus,
    getPolicyByCustomUnitID,
    getPolicyForAssignedCard,
    getPolicyIDFromDomainName,
    getRateDisplayValue,
    getRateValueWithDecimals,
    areRateAmountsEqual,
    getOwnerChangePayerSuccessData,
    getOwnedPaidPolicies,
    getSageIntacctVendors,
    arePaymentsEnabled,
    canPayViaABA,
    getAccessibleABAWithdrawalAccount,
    isPolicyPayingViaABA,
    getPolicyBankAccountCountry,
    getReimbursementAccountCountries,
    getReimbursementChoice,
    isCurrencyChangeBlockedByDirectReimbursement,
    isCustomFieldType,
    hasReimbursementCountries,
    isPolicyPayer,
    getReimburserEmail,
    getRuleApprovers,
    getSubmitReportManagerAccountID,
    getSubmitToAccountID,
    getSubmitToEmail,
    isSubmittingToSelf,
    getTagApproverRule,
    findPolicyTagAtLevel,
    findPolicyTagEntryByParentFilter,
    getTagGLCode,
    escapeTagName,
    hasAnyTagGLCode,
    getCleanedTagName,
    getCommaSeparatedTagNameWithSanitizedColons,
    getTagLists,
    isMultiLevelTags,
    isTagInPolicy,
    matchesParentTagPath,
    matchesParentTagsFilter,
    getGLCodeFromPolicyTag,
    getTagList,
    getTagListByOrderWeight,
    getTagListEntryByOrderWeight,
    getTravelStep,
    getUberConnectionErrorDirectlyFromPolicy,
    getUnitRateValue,
    getXeroExpenseAccounts,
    getXeroSupplierByID,
    getXeroSuppliers,
    hasAccountingConnections,
    hasConfiguredRules,
    hasSetUpCategories,
    hasDependentTags,
    hasDynamicExternalWorkflow,
    hasEligibleBankAccountShareRecipient,
    hasIndependentTags,
    hasOnlyPersonalPolicies,
    hasOtherControlWorkspaces,
    hasPolicyRulesError,
    hasPolicyWithXeroConnection,
    hasVendorFeature,
    isBusinessCentralVendorMatchingActive,
    isArchivedPolicy,
    isDualEntryVendorMatchingActive,
    isCertiniaVendorMatchingActive,
    isExpensifyTeam,
    isInvoiceFieldsEnabled,
    isMatchingVendorListLoaded,
    isMaxExpenseAmountSet,
    isMemberInHomeAndOfficeWorkspace,
    isMergeHRCompleteSetupNeededSelector,
    isNonMemberApprover,
    isQBORefreshTokenExpiringSoonSelector,
    isPerDiemEligiblePolicy,
    isPerDiemEnabled,
    isPolicyAccessible,
    isConnectionFeature,
    isPolicyAdmin,
    isPolicyFeatureEnabled,
    isRoomMemberProtectedByPolicyRole,
    isPolicyMemberWithoutPendingDelete,
    isSubmitterApproveBlockedOnSubmitWorkspace,
    isNetSuiteVendorMatchingActive,
    isQuickbooksDesktopVendorMatchingActive,
    isRilletVendorMatchingActive,
    isTaxCodeCustomized,
    isXeroVendorMatchingActive,
    settingsPendingAction,
    shouldHideDynamicExternalWorkflowPeople,
    shouldHideExpensifyTeamCardholder,
    shouldShowPolicy,
    sortPoliciesByName,
    getDefaultVendorID,
    isPreferredExporter,
    sortVendors,
    sortWorkspacesBySelected,
    tryNavigateToSubmitWorkspaceUpgrade,
} from '@libs/PolicyUtils';
import {getUKFuelRateTaxErrors, getUKFuelRatesWithInvalidTax, shouldShowUKFuelRateTaxError} from '@libs/PolicyUtils/errors';
import {getApprovalChain, isWorkspaceEligibleForReportChange} from '@libs/ReportUtils';
import {getTagArrayFromName} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {
    BankAccount,
    BankAccountList,
    PersonalDetailsList,
    Policy,
    PolicyCategories,
    PolicyCategory,
    PolicyEmployeeList,
    PolicyTags,
    PolicyTagLists,
    Report,
    Transaction,
    TravelSettings,
} from '@src/types/onyx';
import type {ApprovalWorkflowRule} from '@src/types/onyx/ApprovalWorkflowRules';
import type {
    CampfireVendor,
    Connections,
    CountVendor,
    DigitsVendor,
    DualEntryVendor,
    FinancialForceSyncedEntity,
    PolicyConnectionSyncProgress,
    PolicyConnectionSyncStage,
    QBDNonReimbursableExportAccountType,
    QBONonReimbursableExportAccountType,
    SageIntacctExportConfig,
    TaxRates,
    ZohoBooksVendor,
} from '@src/types/onyx/Policy';
import type Rule from '@src/types/onyx/Rule';
import type {TransactionCollectionDataSet} from '@src/types/onyx/Transaction';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {CONST as COMMON_CONST} from 'expensify-common';
import Onyx from 'react-native-onyx';

import createCollection from '../utils/collections/createCollection';
import createRandomPolicy from '../utils/collections/policies';
import {createRandomReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';
import createUKFuelRateTaxPolicy from '../utils/createUKFuelRateTaxPolicy';
import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

const CARLOS_EMAIL = 'cmartins@expensifail.com';

function toLocaleDigitMock(dot: string): string {
    return dot;
}
const GENERATED_ACCOUNT_ID = '555555';

jest.mock('@libs/UserUtils', () => ({
    // generateAccountID: () => GENERATED_ACCOUNT_ID,
    generateAccountID: jest.fn().mockReturnValue(GENERATED_ACCOUNT_ID),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
}));

const testDate = DateUtils.getDBTime();
const employeeList: PolicyEmployeeList = {
    'owner@test.com': {
        email: 'owner@test.com',
        role: 'admin',
        submitsTo: '',
    },
    'admin@test.com': {
        email: 'admin@test.com',
        role: 'admin',
        submitsTo: '',
    },
    'employee@test.com': {
        email: 'employee@test.com',
        role: 'user',
        submitsTo: 'admin@test.com',
    },
    'categoryapprover1@test.com': {
        email: 'categoryapprover1@test.com',
        role: 'user',
        submitsTo: 'admin@test.com',
    },
    'categoryapprover2@test.com': {
        email: 'categoryapprover2@test.com',
        role: 'user',
        submitsTo: 'admin@test.com',
    },
    'tagapprover1@test.com': {
        email: 'tagapprover1@test.com',
        role: 'user',
        submitsTo: 'admin@test.com',
    },
    'tagapprover2@test.com': {
        email: 'tagapprover2@test.com',
        role: 'user',
        submitsTo: 'admin@test.com',
    },
};

const adminAccountID = 1;
const employeeAccountID = 2;
const categoryApprover1AccountID = 3;
const categoryApprover2AccountID = 4;
const tagApprover1AccountID = 5;
const tagApprover2AccountID = 6;
const ownerAccountID = 7;
const approverAccountID = 8;
const employeeEmail = 'employee@test.com';
const adminEmail = 'admin@test.com';
const categoryApprover1Email = 'categoryapprover1@test.com';
const approverEmail = 'approver@test.com';
const guideEmail = 'guide@expensify.com';
const guideAccountID = 9;

const personalDetails: PersonalDetailsList = {
    '1': {
        accountID: adminAccountID,
        login: adminEmail,
    },
    '2': {
        accountID: employeeAccountID,
        login: employeeEmail,
    },
    '3': {
        accountID: categoryApprover1AccountID,
        login: categoryApprover1Email,
    },
    '4': {
        accountID: categoryApprover2AccountID,
        login: 'categoryapprover2@test.com',
    },
    '5': {
        accountID: tagApprover1AccountID,
        login: 'tagapprover1@test.com',
    },
    '6': {
        accountID: tagApprover2AccountID,
        login: 'tagapprover2@test.com',
    },
    '7': {
        accountID: ownerAccountID,
        login: 'owner@test.com',
    },
    '8': {
        accountID: approverAccountID,
        login: approverEmail,
    },
    '9': {
        accountID: guideAccountID,
        login: guideEmail,
    },
};

const personalDetailsByLogins: PersonalDetailsByLogin = Object.fromEntries(
    Object.values(personalDetails).flatMap((personalDetail) => (personalDetail?.login ? [[personalDetail.login, personalDetail]] : [])),
);

const rules = {
    approvalRules: [
        {
            applyWhen: [
                {
                    condition: 'matches',
                    field: 'category',
                    value: 'cat1',
                },
            ],
            approver: 'categoryapprover1@test.com',
            id: '1',
        },
        {
            applyWhen: [
                {
                    condition: 'matches',
                    field: 'tag',
                    value: 'tag1',
                },
            ],
            approver: 'tagapprover1@test.com',
            id: '2',
        },
        {
            applyWhen: [
                {
                    condition: 'matches',
                    field: 'category',
                    value: 'cat2',
                },
            ],
            approver: 'categoryapprover2@test.com',
            id: '3',
        },
        {
            applyWhen: [
                {
                    condition: 'matches',
                    field: 'tag',
                    value: 'tag2',
                },
            ],
            approver: 'tagapprover2@test.com',
            id: '4',
        },
        {
            applyWhen: [
                {
                    condition: 'matches',
                    field: 'category',
                    value: 'cat3',
                },
            ],
            approver: 'categoryapprover1@test.com',
            id: '5',
        },
    ],
};
const policyTags = {
    TagListTest0: {
        name: 'TagListTest0',
        orderWeight: 0,
        required: false,
        tags: {},
    },
    TagListTest2: {
        name: 'TagListTest2',
        orderWeight: 2,
        required: false,
        tags: {},
    },
};

describe('PolicyUtils', () => {
    describe('UK fuel rate VAT warnings', () => {
        describe.each(['quickbooksOnline', 'xero', 'netsuite'] as const)('%s tax-import warning copy', (connection) => {
            it.each([false, true])('uses integration copy only when tax import is enabled: %s', (isImported) => {
                // Given local tax tracking is on, independently of the integration's tax-import setting
                const policy = createUKFuelRateTaxPolicy();
                const connections = createMock<Connections>({
                    ...(connection === 'quickbooksOnline' ? {quickbooksOnline: createMock<Connections['quickbooksOnline']>({config: {syncTax: isImported}})} : {}),
                    ...(connection === 'xero' ? {xero: createMock<Connections['xero']>({config: {importTaxRates: isImported}})} : {}),
                    ...(connection === 'netsuite' ? {netsuite: createMock<Connections['netsuite']>({options: {config: {syncOptions: {syncTax: isImported}}}})} : {}),
                });
                policy.connections = connections;
                const translate = TestHelper.translateLocal;
                const message = isImported
                    ? translate('workspace.distanceRates.ukFuelRateTaxErrorWithIntegration', {integrationName: CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connection]})
                    : translate('workspace.distanceRates.ukFuelRateTaxError');

                // When both pages build their fuel warning
                const settingsErrors = getUKFuelRateTaxErrors(policy, translate);
                const detailsErrors = getUKFuelRateTaxErrors(policy, translate, 'fuel');

                // Then a connection alone never directs the admin away from workspace-managed taxes
                expect(settingsErrors).toEqual({ukFuelRateTax: message});
                expect(detailsErrors).toEqual(settingsErrors);
            });
        });

        it('does not warn on another rate when a fuel band is invalid', () => {
            // Given a workspace with an invalid fuel band and a separate valid rate
            const policy = createUKFuelRateTaxPolicy();
            const unit = policy.customUnits?.distance;
            if (!unit) {
                throw new Error('Expected distance unit');
            }
            unit.rates.other = {...unit.rates.fuel, customUnitRateID: 'other', attributes: {taxRateExternalID: 'valid'}};
            policy.taxRates = createMock<Policy['taxRates']>({taxes: {valid: {name: 'VAT', value: '20%'}}});

            // When viewing the valid rate or a rate no longer present
            const otherErrors = getUKFuelRateTaxErrors(policy, TestHelper.translateLocal, 'other');
            const missingErrors = getUKFuelRateTaxErrors(policy, TestHelper.translateLocal, 'missing');

            // Then only settings and the affected rate show the warning
            expect(otherErrors).toEqual({});
            expect(missingErrors).toEqual({});
            expect(getUKFuelRateTaxErrors(policy, TestHelper.translateLocal)).toHaveProperty('ukFuelRateTax');
        });

        it.each([false, true])('retains only the latest workspace dismissal failure with dismissed=%s', (isDismissed) => {
            // Given a failed workspace-wide dismissal and a separate rate-save error
            const policy = createUKFuelRateTaxPolicy();
            const unit = policy.customUnits?.distance;
            if (!unit?.attributes) {
                throw new Error('Expected distance unit attributes');
            }
            unit.attributes.isUKFuelRateTaxErrorDismissed = isDismissed;
            unit.errorFields = {isUKFuelRateTaxErrorDismissed: {'100': 'Old dismissal failure', '200': 'Latest dismissal failure'}};
            unit.rates.fuel.errorFields = {taxRateExternalID: {'300': 'Rate-save failure'}};

            // When building the independent fuel-warning row for either page
            const settingsErrors = getUKFuelRateTaxErrors(policy, TestHelper.translateLocal);
            const detailsErrors = getUKFuelRateTaxErrors(policy, TestHelper.translateLocal, 'fuel');

            // Then the latest dismissal failure survives even without a warning, and save errors stay separate
            const expectedErrors = {
                ...(!isDismissed ? {ukFuelRateTax: TestHelper.translateLocal('workspace.distanceRates.ukFuelRateTaxError')} : {}),
                '200': 'Latest dismissal failure',
            };
            expect(settingsErrors).toEqual(expectedErrors);
            expect(detailsErrors).toEqual(expectedErrors);
            expect(unit.rates.fuel.errorFields.taxRateExternalID).toEqual({'300': 'Rate-save failure'});
        });

        it('returns no errors before the policy or distance unit loads', () => {
            // Given no policy, or a policy whose distance unit has not loaded
            const policy = createUKFuelRateTaxPolicy();
            policy.customUnits = {};

            // When building errors during loading
            const missingPolicyErrors = getUKFuelRateTaxErrors(undefined, TestHelper.translateLocal);
            const missingUnitErrors = getUKFuelRateTaxErrors(policy, TestHelper.translateLocal, 'fuel');

            // Then neither page receives an error
            expect(missingPolicyErrors).toEqual({});
            expect(missingUnitErrors).toEqual({});
        });

        it.each(['', 'deleted', 'disabled', 'pendingDelete', 'valid'])('checks the %s tax code', (taxCode) => {
            // Given a fuel band mapped to each possible tax code state
            const policy = createUKFuelRateTaxPolicy();
            policy.taxRates = createMock<Policy['taxRates']>({
                taxes: {
                    disabled: {name: 'Disabled', value: '20%', isDisabled: true},
                    pendingDelete: {name: 'Deleting', value: '20%', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                    valid: {name: 'VAT', value: '20%'},
                },
            });
            const attributes = policy.customUnits?.distance.rates.fuel.attributes;
            if (!attributes) {
                throw new Error('Expected fuel rate attributes');
            }
            attributes.taxRateExternalID = taxCode;
            // When the policy is checked
            const rates = getUKFuelRatesWithInvalidTax(policy);
            // Then only a selectable tax code clears the warning and workspace red dot
            expect(rates).toHaveLength(taxCode === 'valid' ? 0 : 1);
            expect(getPolicyBrickRoadIndicatorStatus(policy, false)).toBe(taxCode === 'valid' ? undefined : CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
        });

        it.each(['taxOff', 'distanceTaxOff', 'distanceFeatureOff', 'member', 'dismissed', 'disabled', 'deleting', 'adding', 'standardMileage', 'nonUK', 'custom'])(
            'does not warn for %s',
            (scenario) => {
                // Given a policy outside the warning's eligibility rules
                const policy = createUKFuelRateTaxPolicy();
                const unit = policy.customUnits?.distance;
                if (!unit?.attributes || !policy.tax || !unit.rates.fuel.attributes?.governmentRate) {
                    throw new Error('Expected fuel rate and distance tax attributes');
                }
                const rate = unit.rates.fuel;
                const governmentRate = unit.rates.fuel.attributes.governmentRate;
                if (scenario === 'taxOff') {
                    policy.tax.trackingEnabled = false;
                }
                if (scenario === 'distanceTaxOff') {
                    unit.attributes.taxEnabled = false;
                }
                if (scenario === 'distanceFeatureOff') {
                    policy.areDistanceRatesEnabled = false;
                }
                if (scenario === 'member') {
                    policy.role = CONST.POLICY.ROLE.USER;
                }
                if (scenario === 'dismissed') {
                    unit.attributes.isUKFuelRateTaxErrorDismissed = true;
                }
                if (scenario === 'disabled') {
                    rate.enabled = false;
                }
                if (scenario === 'deleting') {
                    rate.pendingAction = CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
                }
                if (scenario === 'adding') {
                    rate.pendingAction = CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD;
                    delete rate.attributes?.taxRateExternalID;
                }
                if (scenario === 'standardMileage') {
                    governmentRate.sourceRateID = 'GB_2026-04-06';
                }
                if (scenario === 'nonUK') {
                    governmentRate.sourceRateID = 'US_PETROL_2026-01-01';
                }
                if (scenario === 'custom') {
                    rate.attributes = {};
                }
                // When the policy is checked
                const shouldShow = shouldShowUKFuelRateTaxError(policy);
                // Then it is excluded from the warning's eligibility rules
                expect(shouldShow).toBe(false);
            },
        );
    });
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    describe('formatTaxRateName', () => {
        it('adds the percentage after a name that does not include it', () => {
            // Given a tax rate whose name says nothing about its percentage
            // When its label is built
            const label = formatTaxRateName('Standard VAT', '20%');

            // Then the percentage follows the name, so the admin can tell rates apart by value
            expect(label).toBe('Standard VAT (20%)');
        });

        it('keeps a name that already ends with its percentage', () => {
            // Given the tax rate created for UK fuel-band distance rates, whose name already ends with its percentage
            // When its label is built
            const label = formatTaxRateName('Standard VAT (20%)', '20%');

            // Then the percentage isn't repeated
            expect(label).toBe('Standard VAT (20%)');
        });

        it('adds the percentage when the name ends with a different one', () => {
            // Given a rate whose value changed after it was named, so the percentage in its name is out of date
            // When its label is built
            const label = formatTaxRateName('Standard VAT (15%)', '20%');

            // Then the current percentage is still shown
            expect(label).toBe('Standard VAT (15%) (20%)');
        });

        it('shows the name alone when the rate has no percentage', () => {
            // Given rates with an empty or missing value
            // When their labels are built
            const emptyValueLabel = formatTaxRateName('Tax exempt', '');
            const missingValueLabel = formatTaxRateName('Tax exempt', undefined);

            // Then there's no empty pair of parentheses after the name
            expect(emptyValueLabel).toBe('Tax exempt');
            expect(missingValueLabel).toBe('Tax exempt');
        });
    });

    describe('policyType', () => {
        describe('isArchivedPolicy', () => {
            it('returns true when the policy has an archivedDate', () => {
                const policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), archivedDate: '2024-01-01'};

                expect(isArchivedPolicy(policy)).toBe(true);
            });

            it('returns false when the policy has no archivedDate', () => {
                const policy = createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE);

                expect(isArchivedPolicy(policy)).toBe(false);
            });

            it('returns false for an undefined policy', () => {
                expect(isArchivedPolicy(undefined)).toBe(false);
            });
        });

        describe('isSubmitterApproveBlockedOnSubmitWorkspace', () => {
            const submitPolicy: Policy = {...createRandomPolicy(99000, CONST.POLICY.TYPE.SUBMIT), id: 'policy-submit-approve-block-test'};
            const teamPolicy: Policy = {...createRandomPolicy(99001, CONST.POLICY.TYPE.TEAM), id: 'policy-team-approve-block-test'};
            const submitterAccountID = 100;

            it('returns true when policy is Submit and the approver is the report owner', () => {
                expect(isSubmitterApproveBlockedOnSubmitWorkspace(submitPolicy, submitterAccountID, submitterAccountID)).toBe(true);
            });

            it('returns false when policy is Submit and the approver is not the report owner', () => {
                expect(isSubmitterApproveBlockedOnSubmitWorkspace(submitPolicy, submitterAccountID, approverAccountID)).toBe(false);
            });

            it('returns false when policy is not Submit even if the approver is the report owner', () => {
                expect(isSubmitterApproveBlockedOnSubmitWorkspace(teamPolicy, submitterAccountID, submitterAccountID)).toBe(false);
            });

            it('returns false when report owner account ID is undefined', () => {
                expect(isSubmitterApproveBlockedOnSubmitWorkspace(submitPolicy, undefined, submitterAccountID)).toBe(false);
            });
        });
    });

    describe('policy', () => {
        describe('canUnarchivePolicy', () => {
            it('returns true for the owner of an archived workspace when the beta is enabled', () => {
                expect(canUnarchivePolicy(true, ownerAccountID, ownerAccountID, true)).toBe(true);
            });

            it('returns false when the beta is disabled', () => {
                expect(canUnarchivePolicy(true, ownerAccountID, ownerAccountID, false)).toBe(false);
            });

            it('returns false when the workspace is not archived', () => {
                expect(canUnarchivePolicy(false, ownerAccountID, ownerAccountID, true)).toBe(false);
            });

            it('returns false when the current user is not the owner', () => {
                expect(canUnarchivePolicy(true, ownerAccountID, ownerAccountID + 1, true)).toBe(false);
            });

            it('returns false when the owner is unknown', () => {
                expect(canUnarchivePolicy(true, undefined, ownerAccountID, true)).toBe(false);
            });
        });

        describe('getActivePolicies', () => {
            it("getActivePolicies should filter out policies that the current user doesn't belong to", () => {
                const policies = createCollection<Policy>(
                    (item) => `${ONYXKEYS.COLLECTION.POLICY}${item.id}`,
                    (index) => createMock<Policy>({...createRandomPolicy(index + 1), name: 'workspace', pendingAction: null, ...(!index && {role: undefined})}),
                    2,
                );
                expect(getActivePolicies(policies, undefined)).toHaveLength(1);
            });

            it('excludes archived policies while keeping the active sibling', () => {
                const activePolicy = createMock<Policy>({...createRandomPolicy(1), name: 'active', pendingAction: null});
                const archivedPolicy = createMock<Policy>({...createRandomPolicy(2), name: 'archived', pendingAction: null, archivedDate: '2024-01-01'});
                const policies = createCollection<Policy>(
                    (item) => `${ONYXKEYS.COLLECTION.POLICY}${item.id}`,
                    (index) => (index === 0 ? activePolicy : archivedPolicy),
                    2,
                );

                const result = getActivePolicies(policies, undefined);
                expect(result).toHaveLength(1);
                expect(result.at(0)?.id).toBe(activePolicy.id);
            });
        });

        describe('getActivePoliciesWithExpenseChat', () => {
            it('excludes archived policies while keeping the active sibling', () => {
                const activePolicy = createMock<Policy>({...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), name: 'active', pendingAction: null});
                const archivedPolicy = createMock<Policy>({
                    ...createRandomPolicy(2, CONST.POLICY.TYPE.CORPORATE),
                    name: 'archived',
                    pendingAction: null,
                    archivedDate: '2024-01-01',
                });
                const policies = createCollection<Policy>(
                    (item) => `${ONYXKEYS.COLLECTION.POLICY}${item.id}`,
                    (index) => (index === 0 ? activePolicy : archivedPolicy),
                    2,
                );

                const result = getActivePoliciesWithExpenseChat(policies, undefined);
                expect(result).toHaveLength(1);
                expect(result.at(0)?.id).toBe(activePolicy.id);
            });

            it('excludes workspaces where the member cannot create expenses', () => {
                // Given a member workspace and an approve-only workspace
                // When the workspace pickers collect policies with expense chat
                // Then the approve-only workspace is left out, since no expense can be created in it
                const memberPolicy = createMock<Policy>({...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), name: 'member', role: CONST.POLICY.ROLE.USER, pendingAction: null});
                const approveOnlyPolicy = createMock<Policy>({
                    ...createRandomPolicy(2, CONST.POLICY.TYPE.CORPORATE),
                    name: 'approve-only',
                    role: CONST.POLICY.ROLE.APPROVE_ONLY,
                    pendingAction: null,
                });
                const policies = createCollection<Policy>(
                    (item) => `${ONYXKEYS.COLLECTION.POLICY}${item.id}`,
                    (index) => (index === 0 ? memberPolicy : approveOnlyPolicy),
                    2,
                );

                const result = getActivePoliciesWithExpenseChat(policies, undefined);
                expect(result).toHaveLength(1);
                expect(result.at(0)?.id).toBe(memberPolicy.id);
            });

            it.each([
                ['Teachers Unite', {id: CONST.TEACHERS_UNITE.TEST_POLICY_ID}],
                ['join-pending', {isJoinRequestPending: true}],
            ])('excludes a %s workspace, like the default workspace and Create report do', (_, overrides) => {
                // Given a member workspace and one the shared destination rule rejects
                const memberPolicy = createMock<Policy>({...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), name: 'member', role: CONST.POLICY.ROLE.USER, pendingAction: null});
                const rejectedPolicy = createMock<Policy>({
                    ...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM),
                    name: 'rejected',
                    role: CONST.POLICY.ROLE.USER,
                    pendingAction: null,
                    ...overrides,
                });
                const policies = {
                    [`${ONYXKEYS.COLLECTION.POLICY}${memberPolicy.id}`]: memberPolicy,
                    [`${ONYXKEYS.COLLECTION.POLICY}${rejectedPolicy.id}`]: rejectedPolicy,
                };

                // When the per diem, time and Submit pickers collect the workspaces the user can submit to
                const result = getActivePoliciesWithExpenseChat(policies, undefined);

                // Then only the member workspace is offered, so these pickers never list a workspace the default or Create report would skip
                expect(result.map((policy) => policy.id)).toEqual([memberPolicy.id]);
            });
        });

        describe('per diem policy filters', () => {
            const perDiemCustomUnit = {
                name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                customUnitID: 'ABCDEF',
                enabled: true,
                rates: {
                    London: {
                        customUnitRateID: 'London',
                        name: 'London',
                    },
                },
            };

            it('returns only control policies from getActivePoliciesWithExpenseChatAndPerDiemEnabled', () => {
                const policies: OnyxCollection<Policy> = {
                    corporate: {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                        role: CONST.POLICY.ROLE.USER,
                        pendingAction: null,
                        arePerDiemRatesEnabled: true,
                        customUnits: {
                            ABCDEF: perDiemCustomUnit,
                        },
                    },
                    collect: {
                        ...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM),
                        role: CONST.POLICY.ROLE.USER,
                        pendingAction: null,
                        arePerDiemRatesEnabled: true,
                        customUnits: {
                            ABCDEF: perDiemCustomUnit,
                        },
                    },
                };

                const result = getActivePoliciesWithExpenseChatAndPerDiemEnabled(policies, undefined);
                expect(result).toHaveLength(1);
                expect(result.at(0)?.type).toBe(CONST.POLICY.TYPE.CORPORATE);
            });

            it('includes a control policy whose per diem is enabled but has no rates yet (rates load lazily after cache clear)', () => {
                const policies: OnyxCollection<Policy> = {
                    corporateWithRates: {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                        role: CONST.POLICY.ROLE.USER,
                        pendingAction: null,
                        arePerDiemRatesEnabled: true,
                        customUnits: {
                            ABCDEF: perDiemCustomUnit,
                        },
                    },
                    corporateWithoutRates: {
                        ...createRandomPolicy(2, CONST.POLICY.TYPE.CORPORATE),
                        role: CONST.POLICY.ROLE.USER,
                        pendingAction: null,
                        arePerDiemRatesEnabled: true,
                        customUnits: {
                            ABCDEF: {
                                ...perDiemCustomUnit,
                                rates: {},
                            },
                        },
                    },
                    collectWithRates: {
                        ...createRandomPolicy(3, CONST.POLICY.TYPE.TEAM),
                        role: CONST.POLICY.ROLE.USER,
                        pendingAction: null,
                        arePerDiemRatesEnabled: true,
                        customUnits: {
                            ABCDEF: perDiemCustomUnit,
                        },
                    },
                };

                const result = getActivePoliciesWithExpenseChatAndPerDiemEnabled(policies, undefined);
                expect(result.map((currentPolicy) => currentPolicy.id).sort()).toEqual(['1', '2']);
            });

            it('includes a control policy whose arePerDiemRatesEnabled flag is missing but has an enabled per diem custom unit', () => {
                const policies: OnyxCollection<Policy> = {
                    corporate: {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                        role: CONST.POLICY.ROLE.USER,
                        pendingAction: null,
                        // Migrated member: flag never arrived, but the configured custom unit is present
                        arePerDiemRatesEnabled: undefined,
                        customUnits: {
                            ABCDEF: perDiemCustomUnit,
                        },
                    },
                };

                expect(getActivePoliciesWithExpenseChatAndPerDiemEnabled(policies, undefined)).toHaveLength(1);
            });

            it('excludes a control policy where per diem was explicitly disabled even if a custom unit lingers', () => {
                const policies: OnyxCollection<Policy> = {
                    corporate: {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                        role: CONST.POLICY.ROLE.USER,
                        pendingAction: null,
                        // Explicit off must be respected, so the lingering custom unit cannot re-enable it
                        arePerDiemRatesEnabled: false,
                        customUnits: {
                            ABCDEF: perDiemCustomUnit,
                        },
                    },
                };

                expect(getActivePoliciesWithExpenseChatAndPerDiemEnabled(policies, undefined)).toHaveLength(0);
            });

            it('excludes a per diem workspace where the member cannot create expenses', () => {
                // Given a control workspace with per diem rates where the member is approve-only
                // When the per diem workspace list is built
                // Then the workspace is left out, so an approve-only member cannot start a per diem expense there
                const policies: OnyxCollection<Policy> = {
                    approveOnly: {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                        role: CONST.POLICY.ROLE.APPROVE_ONLY,
                        pendingAction: null,
                        arePerDiemRatesEnabled: true,
                        customUnits: {
                            ABCDEF: perDiemCustomUnit,
                        },
                    },
                };

                expect(getActivePoliciesWithExpenseChatAndPerDiemEnabled(policies, undefined)).toHaveLength(0);
            });
        });

        describe('hasCompanyAddress', () => {
            it('only counts a company address that has a street, the same way Auth does', () => {
                // Given workspaces without an address, with a blank street, and with a street
                const policy = createRandomPolicy(0);
                const address = {city: 'San Francisco', state: 'CA', zipCode: '94108', country: 'US' as const};
                const withoutAddress: Policy = {...policy, address: undefined};
                const withBlankStreet: Policy = {...policy, address: {...address, addressStreet: '  '}};
                const withStreet: Policy = {...policy, address: {...address, addressStreet: '88 Kearny St'}};

                // When checking whether each has a company address
                // Then only the one with a street has one, since that's when Auth counts the company address as an office
                expect(hasCompanyAddress(withoutAddress)).toBe(false);
                expect(hasCompanyAddress(withBlankStreet)).toBe(false);
                expect(hasCompanyAddress(withStreet)).toBe(true);
            });
        });

        describe('shouldShowPolicy', () => {
            beforeEach(() => {
                global.fetch = TestHelper.getGlobalFetchMock();
                return Onyx.clear().then(waitForBatchedUpdates);
            });
            it('should return false', () => {
                // Given an archived paid policy.
                const policy = {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                    role: '',
                };
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The empty role deliberately models malformed persisted policy data.
                const result = shouldShowPolicy(policy as unknown as Parameters<typeof shouldShowPolicy>[0], false, CARLOS_EMAIL);
                // The result should be false since it is an archived paid policy.
                expect(result).toBe(false);
            });
            it('should return true', () => {
                // Given a paid policy.
                const policy = createMock<OnyxEntry<Policy>>({...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), pendingAction: null});
                const result = shouldShowPolicy(policy, false, CARLOS_EMAIL);
                // The result should be true, since it is an active paid policy.
                expect(result).toBe(true);
            });
            it('should return false', () => {
                // Given a control workspace which is pending delete.
                const policy = createMock<OnyxEntry<Policy>>({
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                });
                const result = shouldShowPolicy(policy, false, CARLOS_EMAIL);
                // The result should be false since it is a policy which is pending deletion.
                expect(result).toEqual(false);
            });
            it('hides an archived policy by default', () => {
                const policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), pendingAction: null, archivedDate: '2024-01-01'};
                const result = shouldShowPolicy(policy as OnyxEntry<Policy>, false, CARLOS_EMAIL);
                expect(result).toBe(false);
            });
            it('shows an archived policy when includeArchivedPolicy is true', () => {
                const policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), pendingAction: null, archivedDate: '2024-01-01'};
                const result = shouldShowPolicy(policy as OnyxEntry<Policy>, false, CARLOS_EMAIL, true);
                expect(result).toBe(true);
            });
        });

        describe('getOwnedPaidPolicies', () => {
            const ownerID = 100;

            it('returns only the paid workspaces the account owns', () => {
                // Given owned Collect, Control, Submit and Personal workspaces, plus a Control workspace owned by someone else
                const ownedTeam: Policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), ownerAccountID: ownerID};
                const ownedCorporate: Policy = {...createRandomPolicy(2, CONST.POLICY.TYPE.CORPORATE), ownerAccountID: ownerID};
                const ownedSubmit: Policy = {...createRandomPolicy(3, CONST.POLICY.TYPE.SUBMIT), ownerAccountID: ownerID};
                const ownedPersonal: Policy = {...createRandomPolicy(4, CONST.POLICY.TYPE.PERSONAL), ownerAccountID: ownerID};
                const otherOwnersCorporate: Policy = {...createRandomPolicy(5, CONST.POLICY.TYPE.CORPORATE), ownerAccountID: ownerID + 1};
                const policies: OnyxCollection<Policy> = {
                    [`${ONYXKEYS.COLLECTION.POLICY}1`]: ownedTeam,
                    [`${ONYXKEYS.COLLECTION.POLICY}2`]: ownedCorporate,
                    [`${ONYXKEYS.COLLECTION.POLICY}3`]: ownedSubmit,
                    [`${ONYXKEYS.COLLECTION.POLICY}4`]: ownedPersonal,
                    [`${ONYXKEYS.COLLECTION.POLICY}5`]: otherOwnersCorporate,
                    [`${ONYXKEYS.COLLECTION.POLICY}6`]: undefined,
                };

                // When we get the owned paid policies
                const result = getOwnedPaidPolicies(policies, ownerID);

                // Then only the owned Collect and Control workspaces are returned, since Submit and Personal are not paid plans
                expect(result.map((policy) => policy.id).sort()).toEqual(['1', '2']);
            });

            it('returns an empty array when the account ID is unknown', () => {
                // Given a paid workspace whose owner is unknown to the caller
                const policies: OnyxCollection<Policy> = {[`${ONYXKEYS.COLLECTION.POLICY}1`]: {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), ownerAccountID: ownerID}};

                // When we get the owned paid policies without an account ID
                // Then nothing is returned, because no account can be matched as the owner
                expect(getOwnedPaidPolicies(policies, undefined)).toEqual([]);
            });

            it('returns an empty array when there are no policies', () => {
                // Given no policies collection
                // When we get the owned paid policies
                // Then nothing is returned
                expect(getOwnedPaidPolicies(null, ownerID)).toEqual([]);
            });
        });

        describe('canCreateCategoryInSitu', () => {
            const categoriesPolicy = (role: ValueOf<typeof CONST.POLICY.ROLE>, areCategoriesEnabled = true): Policy => ({
                ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                role,
                areCategoriesEnabled,
                connections: undefined,
            });

            it('lets an admin add a category from the picker when the workspace uses categories', () => {
                // Given an admin of a workspace with categories on and no accounting integration
                // When we check whether the category picker can offer to add one
                // Then it can, as the full-page selector's "+" does
                expect(canCreateCategoryInSitu(categoriesPolicy(CONST.POLICY.ROLE.ADMIN))).toBe(true);
            });

            it('does not let a member add a category', () => {
                // Given a member, who cannot change workspace settings
                // When we check whether the category picker can offer to add one
                // Then it cannot, so the pop-over hides its add button
                expect(canCreateCategoryInSitu(categoriesPolicy(CONST.POLICY.ROLE.USER))).toBe(false);
            });

            it('does not offer to add a category when the workspace has categories turned off', () => {
                // Given an admin of a workspace that has turned categories off
                // When we check whether the category picker can offer to add one
                // Then it cannot, because a new category would have nowhere to show
                expect(canCreateCategoryInSitu(categoriesPolicy(CONST.POLICY.ROLE.ADMIN, false))).toBe(false);
            });

            it('does not offer to add a category when the workspace syncs with an accounting integration', () => {
                // Given an admin of a workspace whose categories come from an accounting integration
                const policy = {...categoriesPolicy(CONST.POLICY.ROLE.ADMIN), connections: createMock<Connections>({[CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {}})};

                // When we check whether the category picker can offer to add one
                // Then it cannot, because new categories have to be created in the integration
                expect(canCreateCategoryInSitu(policy)).toBe(false);
            });
        });

        describe('canShowReimbursableToggleForPolicy', () => {
            const teamBase = createMock<Policy>({id: 'policy1', type: CONST.POLICY.TYPE.TEAM});

            it('returns true when the reimbursable field is not locked', () => {
                // Given a workspace that lets members change the reimbursable field
                const policy = {...teamBase, defaultReimbursable: false, disabledFields: {reimbursable: false}};

                // When checking an expense that already matches the default
                // Then the toggle is shown, because nothing stops the member from editing it
                expect(canShowReimbursableToggleForPolicy(policy, false)).toBe(true);
            });

            it('returns false when the field is locked and the expense matches the policy default', () => {
                // Given a workspace locked to "cash expenses are always non-reimbursable"
                const policy = {...teamBase, defaultReimbursable: false, disabledFields: {reimbursable: true}};

                // When checking an expense that is already non-reimbursable
                // Then the toggle is hidden, because the lock says members cannot change it
                expect(canShowReimbursableToggleForPolicy(policy, false)).toBe(false);
            });

            it('returns true when the field is locked but the expense disagrees with the policy default', () => {
                // Given a workspace locked to "cash expenses are always non-reimbursable"
                const policy = {...teamBase, defaultReimbursable: false, disabledFields: {reimbursable: true}};

                // When checking an expense that drifted to reimbursable
                // Then the toggle is shown so the expense can be corrected instead of staying stuck
                expect(canShowReimbursableToggleForPolicy(policy, true)).toBe(true);
            });

            it('treats an absent defaultReimbursable as reimbursable when the field is locked', () => {
                // Given a locked workspace with no stored defaultReimbursable
                const policy = {...teamBase, defaultReimbursable: undefined, disabledFields: {reimbursable: true}};

                // When checking a reimbursable expense and a non-reimbursable expense
                // Then only the non-reimbursable one disagrees with the implied "reimbursable" default
                expect(canShowReimbursableToggleForPolicy(policy, true)).toBe(false);
                expect(canShowReimbursableToggleForPolicy(policy, false)).toBe(true);
            });

            it('treats an absent expense reimbursable value as reimbursable when the field is locked', () => {
                // Given a locked workspace whose default is reimbursable, stored or implied
                const policyWithDefault = {...teamBase, defaultReimbursable: true, disabledFields: {reimbursable: true}};
                const policyWithoutDefault = {...teamBase, defaultReimbursable: undefined, disabledFields: {reimbursable: true}};

                // When checking an expense with no stored reimbursable value
                // Then the toggle is hidden, because the expense defaults to reimbursable and already matches the policy
                expect(canShowReimbursableToggleForPolicy(policyWithDefault, undefined)).toBe(false);
                expect(canShowReimbursableToggleForPolicy(policyWithoutDefault, undefined)).toBe(false);
            });

            it('shows the toggle for an expense with no reimbursable value on a locked non-reimbursable workspace', () => {
                // Given a workspace locked to "cash expenses are always non-reimbursable"
                const policy = {...teamBase, defaultReimbursable: false, disabledFields: {reimbursable: true}};

                // When checking an expense with no stored reimbursable value, which defaults to reimbursable
                // Then the toggle is shown, because the expense disagrees with the policy default
                expect(canShowReimbursableToggleForPolicy(policy, undefined)).toBe(true);
            });
        });

        describe('getActiveAdminWorkspaces', () => {
            const currentUserLogin = 'admin@test.com';
            // createRandomPolicy randomizes these, so set the fields that decide whether a workspace is active
            const buildActivePolicy = (id: number, type: ValueOf<typeof CONST.POLICY.TYPE>, role: ValueOf<typeof CONST.POLICY.ROLE>): Policy => ({
                ...createRandomPolicy(id, type),
                name: `Workspace ${id}`,
                role,
                pendingAction: null,
                archivedDate: undefined,
            });

            it('returns only the active workspaces where the user is an admin', () => {
                // Given an admin workspace and a workspace where the user is only a member
                const policies: OnyxCollection<Policy> = {
                    [`${ONYXKEYS.COLLECTION.POLICY}1`]: buildActivePolicy(1, CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.ADMIN),
                    [`${ONYXKEYS.COLLECTION.POLICY}2`]: buildActivePolicy(2, CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.USER),
                };

                // When we get the active admin workspaces
                const result = getActiveAdminWorkspaces(policies, currentUserLogin);

                // Then only the admin workspace is returned
                expect(result.map((policy) => policy.id)).toEqual(['1']);
            });

            it('excludes admin workspaces that are pending deletion, archived, or personal', () => {
                // Given admin workspaces that are pending deletion, archived, or personal, next to a regular one
                const policies: OnyxCollection<Policy> = {
                    [`${ONYXKEYS.COLLECTION.POLICY}1`]: buildActivePolicy(1, CONST.POLICY.TYPE.TEAM, CONST.POLICY.ROLE.ADMIN),
                    [`${ONYXKEYS.COLLECTION.POLICY}2`]: {...buildActivePolicy(2, CONST.POLICY.TYPE.TEAM, CONST.POLICY.ROLE.ADMIN), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                    [`${ONYXKEYS.COLLECTION.POLICY}3`]: {...buildActivePolicy(3, CONST.POLICY.TYPE.TEAM, CONST.POLICY.ROLE.ADMIN), archivedDate: '2024-01-01'},
                    [`${ONYXKEYS.COLLECTION.POLICY}4`]: buildActivePolicy(4, CONST.POLICY.TYPE.PERSONAL, CONST.POLICY.ROLE.ADMIN),
                };

                // When we get the active admin workspaces
                const result = getActiveAdminWorkspaces(policies, currentUserLogin);

                // Then only the regular workspace is returned, since the others can't be shown or used
                expect(result.map((policy) => policy.id)).toEqual(['1']);
            });

            it('resolves the admin role from the employee list when the policy has no role', () => {
                // Given a workspace with no role of its own that lists the user as an admin
                const policy = createMock<Policy>({
                    ...buildActivePolicy(1, CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.ADMIN),
                    role: undefined,
                    employeeList: {[currentUserLogin]: {email: currentUserLogin, role: CONST.POLICY.ROLE.ADMIN}},
                });

                // When we get the active admin workspaces
                const result = getActiveAdminWorkspaces({[`${ONYXKEYS.COLLECTION.POLICY}1`]: policy}, currentUserLogin);

                // Then the workspace is returned, because the employee list says the user is an admin
                expect(result.map((currentPolicy) => currentPolicy.id)).toEqual(['1']);
            });

            it('returns an empty array when there are no policies', () => {
                // Given no policies collection
                // When we get the active admin workspaces
                // Then nothing is returned
                expect(getActiveAdminWorkspaces(null, currentUserLogin)).toEqual([]);
            });
        });

        describe('canSendInvoiceFromWorkspace', () => {
            it('returns true when areInvoicesEnabled is true', () => {
                const policy = createMock<Policy>({areInvoicesEnabled: true});
                expect(canSendInvoiceFromWorkspace(policy)).toBe(true);
            });

            it('returns false when areInvoicesEnabled is false', () => {
                const policy = createMock<Policy>({areInvoicesEnabled: false});
                expect(canSendInvoiceFromWorkspace(policy)).toBe(false);
            });

            it('returns false when policy is undefined', () => {
                expect(canSendInvoiceFromWorkspace(undefined)).toBe(false);
            });
        });

        describe('canSubmitPerDiemExpenseFromWorkspace', () => {
            const perDiemCustomUnit = {
                name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                customUnitID: 'ABCDEF',
                enabled: true,
                rates: {},
            };
            const buildPolicy = (type: ValueOf<typeof CONST.POLICY.TYPE>, customUnits: Policy['customUnits']): Policy => ({...createRandomPolicy(1, type), customUnits});

            it('returns true for a paid workspace with an enabled per diem custom unit', () => {
                // Given a Control workspace with an enabled per diem custom unit
                const policy = buildPolicy(CONST.POLICY.TYPE.CORPORATE, {ABCDEF: perDiemCustomUnit});

                // When we check whether a per diem expense can be submitted from it
                // Then it can
                expect(canSubmitPerDiemExpenseFromWorkspace(policy)).toBe(true);
            });

            it('returns false when the per diem custom unit is disabled', () => {
                // Given a Control workspace whose per diem custom unit is turned off
                const policy = buildPolicy(CONST.POLICY.TYPE.CORPORATE, {ABCDEF: {...perDiemCustomUnit, enabled: false}});

                // When we check whether a per diem expense can be submitted from it
                // Then it cannot
                expect(canSubmitPerDiemExpenseFromWorkspace(policy)).toBe(false);
            });

            it('returns false when the workspace has no per diem custom unit', () => {
                // Given a Control workspace that only has a distance custom unit
                const policy = buildPolicy(CONST.POLICY.TYPE.CORPORATE, {
                    DISTANCE: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE, customUnitID: 'DISTANCE', enabled: true, rates: {}},
                });

                // When we check whether a per diem expense can be submitted from it
                // Then it cannot, because there is no per diem unit to submit against
                expect(canSubmitPerDiemExpenseFromWorkspace(policy)).toBe(false);
            });

            it.each([CONST.POLICY.TYPE.SUBMIT, CONST.POLICY.TYPE.PERSONAL])('returns false for a %s workspace even with an enabled per diem custom unit', (type) => {
                // Given a workspace on a plan that isn't paid, with an enabled per diem custom unit
                const policy = buildPolicy(type, {ABCDEF: perDiemCustomUnit});

                // When we check whether a per diem expense can be submitted from it
                // Then it cannot, because per diem is only available on paid workspaces
                expect(canSubmitPerDiemExpenseFromWorkspace(policy)).toBe(false);
            });

            it('returns false when the policy is undefined', () => {
                // Given no policy
                // When we check whether a per diem expense can be submitted from it
                // Then it cannot
                expect(canSubmitPerDiemExpenseFromWorkspace(undefined)).toBe(false);
            });
        });

        describe('canSendInvoice', () => {
            const currentUserLogin = 'admin@test.com';
            // createRandomPolicy randomizes these, so set the fields that decide whether a workspace is active
            const buildActivePolicy = (id: number, role: ValueOf<typeof CONST.POLICY.ROLE>, areInvoicesEnabled: boolean): Policy => ({
                ...createRandomPolicy(id, CONST.POLICY.TYPE.CORPORATE),
                name: `Workspace ${id}`,
                role,
                pendingAction: null,
                archivedDate: undefined,
                areInvoicesEnabled,
            });

            it('returns true when an active admin workspace has invoices enabled', () => {
                // Given an admin workspace with invoices enabled and one with invoices disabled
                const policies: OnyxCollection<Policy> = {
                    [`${ONYXKEYS.COLLECTION.POLICY}1`]: buildActivePolicy(1, CONST.POLICY.ROLE.ADMIN, false),
                    [`${ONYXKEYS.COLLECTION.POLICY}2`]: buildActivePolicy(2, CONST.POLICY.ROLE.ADMIN, true),
                };

                // When we check whether the user can send an invoice
                // Then they can, from the workspace with invoices enabled
                expect(canSendInvoice(policies, currentUserLogin)).toBe(true);
            });

            it('returns false when invoices are only enabled on a workspace where the user is a member', () => {
                // Given invoices enabled only on a workspace where the user is not an admin
                const policies: OnyxCollection<Policy> = {
                    [`${ONYXKEYS.COLLECTION.POLICY}1`]: buildActivePolicy(1, CONST.POLICY.ROLE.ADMIN, false),
                    [`${ONYXKEYS.COLLECTION.POLICY}2`]: buildActivePolicy(2, CONST.POLICY.ROLE.USER, true),
                };

                // When we check whether the user can send an invoice
                // Then they cannot, because only admins can send invoices
                expect(canSendInvoice(policies, currentUserLogin)).toBe(false);
            });

            it('returns false when the only admin workspace with invoices enabled is pending deletion', () => {
                // Given an admin workspace with invoices enabled that is being deleted
                const policies: OnyxCollection<Policy> = {
                    [`${ONYXKEYS.COLLECTION.POLICY}1`]: {...buildActivePolicy(1, CONST.POLICY.ROLE.ADMIN, true), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                };

                // When we check whether the user can send an invoice
                // Then they cannot, because the workspace is no longer active
                expect(canSendInvoice(policies, currentUserLogin)).toBe(false);
            });

            it('returns false when there are no policies', () => {
                // Given no policies collection
                // When we check whether the user can send an invoice
                // Then they cannot
                expect(canSendInvoice(null, currentUserLogin)).toBe(false);
            });
        });

        describe('sortWorkspacesBySelected', () => {
            it('should order workspaces with selected workspace first', () => {
                const workspace1 = {policyID: '1', name: 'Workspace 1'};
                const workspace2 = {policyID: '2', name: 'Workspace 2'};
                const selectedWorkspace1 = {policyID: '3', name: 'Workspace 3'};
                const selectedWorkspace2 = {policyID: '4', name: 'Workspace 4'};
                expect(sortWorkspacesBySelected(workspace1, workspace2, ['3', '4'], TestHelper.localeCompare)).toBe(-1);
                expect(sortWorkspacesBySelected(workspace1, selectedWorkspace1, ['3', '4'], TestHelper.localeCompare)).toBe(1);
                expect(sortWorkspacesBySelected(selectedWorkspace1, selectedWorkspace2, ['3', '4'], TestHelper.localeCompare)).toBe(-1);
            });

            it('should order workspaces using name if no workspace is selected', () => {
                const workspace1 = {policyID: '1', name: 'Workspace 1'};
                const workspace2 = {policyID: '2', name: 'Workspace 2'};
                const workspace3 = {policyID: '3', name: 'Workspace 3'};
                const workspace4 = {policyID: '4', name: 'Workspace 4'};
                expect(sortWorkspacesBySelected(workspace1, workspace2, undefined, TestHelper.localeCompare)).toBe(-1);
                expect(sortWorkspacesBySelected(workspace1, workspace3, undefined, TestHelper.localeCompare)).toBe(-1);
                expect(sortWorkspacesBySelected(workspace3, workspace4, undefined, TestHelper.localeCompare)).toBe(-1);
            });

            it('should sort workspaces when using this method correctly', () => {
                const unsortedWorkspaces = [
                    {policyID: '2', name: 'Workspace 2'},
                    {policyID: '1', name: 'Workspace 1'},
                    {policyID: '4', name: 'Workspace 4'},
                    {policyID: '3', name: 'Workspace 3'},
                ];
                const selectedWorkspaceIDs = ['3', '4'];
                const sortedWorkspaces = unsortedWorkspaces.sort((a, b) => sortWorkspacesBySelected(a, b, selectedWorkspaceIDs, TestHelper.localeCompare));
                expect(sortedWorkspaces).toEqual([
                    {policyID: '3', name: 'Workspace 3'},
                    {policyID: '4', name: 'Workspace 4'},
                    {policyID: '1', name: 'Workspace 1'},
                    {policyID: '2', name: 'Workspace 2'},
                ]);
            });
        });

        describe('hasOnlyPersonalPolicies', () => {
            it('should return true when policies is empty', () => {
                const result = hasOnlyPersonalPolicies({});
                expect(result).toBe(true);
            });

            it('should return false when there are policies other than personal policies', () => {
                const policies = {
                    '1': {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), pendingAction: undefined},
                    '2': {...createRandomPolicy(2, CONST.POLICY.TYPE.PERSONAL), pendingAction: undefined},
                };
                const result = hasOnlyPersonalPolicies(policies);
                expect(result).toBe(false);
            });

            it('should return true when there are no policies other than personal policies', () => {
                const policies = {
                    '2': {...createRandomPolicy(2, CONST.POLICY.TYPE.PERSONAL), pendingAction: undefined},
                };
                const result = hasOnlyPersonalPolicies(policies);
                expect(result).toBe(true);
            });
        });

        describe('getDefaultWorkspacePlanType', () => {
            const submitPolicy = {...createRandomPolicy(1, CONST.POLICY.TYPE.SUBMIT), id: 'submit1'};
            const teamPolicy = {...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM), id: 'team1'};
            const corporatePolicy = {...createRandomPolicy(3, CONST.POLICY.TYPE.CORPORATE), id: 'corporate1'};
            const personalPolicy = {...createRandomPolicy(4, CONST.POLICY.TYPE.PERSONAL), id: 'personal1'};

            it.each([
                {description: 'the collection is null', policies: null, expected: CONST.POLICY.TYPE.TEAM},
                {description: 'the collection is undefined', policies: undefined, expected: CONST.POLICY.TYPE.TEAM},
                {description: 'the collection is empty', policies: {}, expected: CONST.POLICY.TYPE.TEAM},
                {description: 'the collection only holds empty entries', policies: {policy_1: undefined, policy_2: undefined}, expected: CONST.POLICY.TYPE.TEAM},
                {
                    description: 'the collection holds Submit, Collect and Personal workspaces',
                    policies: {policy_submit1: submitPolicy, policy_team1: teamPolicy, policy_personal1: personalPolicy},
                    expected: CONST.POLICY.TYPE.TEAM,
                },
                {description: 'the collection holds a single Control workspace', policies: {policy_corporate1: corporatePolicy}, expected: CONST.POLICY.TYPE.CORPORATE},
                {
                    description: 'the collection holds a Control workspace mixed in with other plan types',
                    policies: {policy_submit1: submitPolicy, policy_team1: teamPolicy, policy_corporate1: corporatePolicy, policy_personal1: personalPolicy},
                    expected: CONST.POLICY.TYPE.CORPORATE,
                },
                {
                    description: 'the collection holds a Control workspace between empty entries',
                    policies: {policy_1: undefined, policy_corporate1: corporatePolicy, policy_2: undefined},
                    expected: CONST.POLICY.TYPE.CORPORATE,
                },
            ])('returns $expected when $description', ({policies, expected}) => {
                expect(getDefaultWorkspacePlanType(policies)).toBe(expected);
            });
        });

        describe('isPolicyAccessible', () => {
            const currentUserLogin = 'member@test.com';
            const accessiblePolicy: Policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), role: CONST.POLICY.ROLE.USER, pendingAction: null};

            it('returns true for a workspace the user belongs to', () => {
                // Given a workspace where the user has a role and that isn't being deleted
                // When we check whether the user can access it
                // Then they can
                expect(isPolicyAccessible(accessiblePolicy, currentUserLogin)).toBe(true);
            });

            it('returns false when the policy is undefined or empty', () => {
                // Given no policy data
                // When we check whether the user can access it
                // Then they cannot
                expect(isPolicyAccessible(undefined, currentUserLogin)).toBe(false);
                expect(isPolicyAccessible(createMock<Policy>({}), currentUserLogin)).toBe(false);
            });

            it('returns false when the policy only holds errors', () => {
                // Given a policy entry that only holds the error from a failed request, such as an invalid policy ID
                const policy = createMock<Policy>({errors: {error: 'Policy not found'}});

                // When we check whether the user can access it
                // Then they cannot
                expect(isPolicyAccessible(policy, currentUserLogin)).toBe(false);
            });

            it('returns false when the policy has no ID', () => {
                // Given a workspace whose ID is missing
                const policy = createMock<Policy>({...accessiblePolicy, id: undefined});

                // When we check whether the user can access it
                // Then they cannot
                expect(isPolicyAccessible(policy, currentUserLogin)).toBe(false);
            });

            it('returns false when the policy is pending deletion', () => {
                // Given a workspace that is being deleted
                const policy: Policy = {...accessiblePolicy, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE};

                // When we check whether the user can access it
                // Then they cannot
                expect(isPolicyAccessible(policy, currentUserLogin)).toBe(false);
            });

            it('returns false when the user has no role in the policy', () => {
                // Given a workspace with no role for the user and no employee list entry for them
                const policy = createMock<Policy>({...accessiblePolicy, role: undefined, employeeList: {}});

                // When we check whether the user can access it
                // Then they cannot, because they are not a member
                expect(isPolicyAccessible(policy, currentUserLogin)).toBe(false);
            });

            it('returns true when the user role comes from the employee list', () => {
                // Given a workspace with no role of its own that lists the user as a member
                const policy = createMock<Policy>({...accessiblePolicy, role: undefined, employeeList: {[currentUserLogin]: {email: currentUserLogin, role: CONST.POLICY.ROLE.USER}}});

                // When we check whether the user can access it
                // Then they can
                expect(isPolicyAccessible(policy, currentUserLogin)).toBe(true);
            });
        });

        describe('canCreateReportOnPolicy', () => {
            const currentUserLogin = 'member@test.com';
            // createRandomPolicy randomizes role and pendingAction, so pin every field the rule reads
            const buildPolicy = (overrides: Partial<Policy> = {}): Policy => ({
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                id: 'policy',
                role: CONST.POLICY.ROLE.USER,
                isJoinRequestPending: false,
                pendingAction: null,
                archivedDate: undefined,
                errors: {},
                ...overrides,
            });

            it.each<[string, Policy]>([
                ['a Collect workspace', buildPolicy({type: CONST.POLICY.TYPE.TEAM})],
                ['a Control workspace', buildPolicy({type: CONST.POLICY.TYPE.CORPORATE})],
                ['a Submit workspace', buildPolicy({type: CONST.POLICY.TYPE.SUBMIT})],
                ['a workspace created offline', buildPolicy({pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD})],
                [
                    'a workspace the user failed to leave',
                    buildPolicy({employeeList: {[currentUserLogin]: {email: currentUserLogin, role: CONST.POLICY.ROLE.USER, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}}}),
                ],
                [
                    'a workspace whose role is set on the policy while its employee list does not list the user',
                    buildPolicy({employeeList: {'someone@test.com': {email: 'someone@test.com', role: CONST.POLICY.ROLE.USER}}}),
                ],
                [
                    'a workspace where the role is only in the employee list',
                    buildPolicy({role: undefined, employeeList: {[currentUserLogin]: {email: currentUserLogin, role: CONST.POLICY.ROLE.USER}}}),
                ],
            ])('accepts %s', (_, policy) => {
                // Given a workspace the user is a member of and can create expenses on
                // When we check whether it can be the destination for a new report or expense
                // Then it can, so every flow picks it the same way
                expect(canCreateReportOnPolicy(policy, currentUserLogin)).toBe(true);
            });

            it.each<[string, Policy | undefined]>([
                ['no policy', undefined],
                ['a Personal workspace', buildPolicy({type: CONST.POLICY.TYPE.PERSONAL})],
                ['an archived workspace', buildPolicy({archivedDate: '2024-01-01'})],
                ['a workspace pending deletion', buildPolicy({pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE})],
                ['a workspace pending deletion that has errors', buildPolicy({pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, errors: {error: 'Failed'}})],
                ['a workspace with a pending join request', buildPolicy({isJoinRequestPending: true})],
                ['a workspace without an ID', buildPolicy({id: ''})],
                ['a workspace where the user is approve-only', buildPolicy({role: CONST.POLICY.ROLE.APPROVE_ONLY})],
                ['the Teachers Unite workspace', buildPolicy({id: CONST.TEACHERS_UNITE.TEST_POLICY_ID})],
                ['a preferred workspace stub the user is not a member of', createMock<Policy>({id: 'stub', name: 'Stub'})],
            ])('rejects %s', (_, policy) => {
                // Given a workspace a new report or expense would be stuck on, or that the user can't create expenses on
                // When we check whether it can be the destination for a new report or expense
                // Then it can't, in every flow
                expect(canCreateReportOnPolicy(policy, currentUserLogin)).toBe(false);
            });

            it('finds the role under a lowercase employee key when the login has a different case', () => {
                // Given a workspace whose employee list is keyed by the lowercase login and has no policy-level role
                const policy = buildPolicy({role: undefined, employeeList: {[currentUserLogin]: {email: currentUserLogin, role: CONST.POLICY.ROLE.USER}}});

                // When we check it with the same login in mixed case, as personal details can return it
                // Then the user's role is still found, so the workspace is accepted
                expect(canCreateReportOnPolicy(policy, 'Member@Test.com')).toBe(true);
            });
        });

        describe('getGroupPoliciesWhereReportCanBeCreated', () => {
            const currentUserLogin = 'member@test.com';
            // createRandomPolicy randomizes these, so set the fields that decide whether a workspace is shown
            const buildPolicy = (id: string, type: ValueOf<typeof CONST.POLICY.TYPE>): Policy => ({
                ...createRandomPolicy(0, type),
                id,
                role: CONST.POLICY.ROLE.USER,
                isJoinRequestPending: false,
                pendingAction: null,
                archivedDate: undefined,
            });

            it('returns Collect, Control and Submit workspaces but not Personal ones', () => {
                // Given workspaces on every plan type
                const policies: OnyxCollection<Policy> = {
                    [`${ONYXKEYS.COLLECTION.POLICY}team`]: buildPolicy('team', CONST.POLICY.TYPE.TEAM),
                    [`${ONYXKEYS.COLLECTION.POLICY}corporate`]: buildPolicy('corporate', CONST.POLICY.TYPE.CORPORATE),
                    [`${ONYXKEYS.COLLECTION.POLICY}submit`]: buildPolicy('submit', CONST.POLICY.TYPE.SUBMIT),
                    [`${ONYXKEYS.COLLECTION.POLICY}personal`]: buildPolicy('personal', CONST.POLICY.TYPE.PERSONAL),
                };

                // When we get the workspaces where a report can be created
                const result = getGroupPoliciesWhereReportCanBeCreated(policies, currentUserLogin);

                // Then the paid and Submit workspaces are returned, since Submit workspaces support reports even though they're free
                expect(result.map((policy) => policy.id).sort()).toEqual(['corporate', 'submit', 'team']);
            });

            it('excludes workspaces with a pending join request, pending deletion (even with errors), or an archive date', () => {
                // Given a regular workspace next to ones the user can't create reports in yet or anymore
                const policies: OnyxCollection<Policy> = {
                    [`${ONYXKEYS.COLLECTION.POLICY}active`]: buildPolicy('active', CONST.POLICY.TYPE.TEAM),
                    [`${ONYXKEYS.COLLECTION.POLICY}joinPending`]: {...buildPolicy('joinPending', CONST.POLICY.TYPE.TEAM), isJoinRequestPending: true},
                    [`${ONYXKEYS.COLLECTION.POLICY}deleting`]: {...buildPolicy('deleting', CONST.POLICY.TYPE.TEAM), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                    [`${ONYXKEYS.COLLECTION.POLICY}deletingWithErrors`]: {
                        ...buildPolicy('deletingWithErrors', CONST.POLICY.TYPE.TEAM),
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                        errors: {error: 'Failed'},
                    },
                    [`${ONYXKEYS.COLLECTION.POLICY}archived`]: {...buildPolicy('archived', CONST.POLICY.TYPE.TEAM), archivedDate: '2024-01-01'},
                };

                // When we get the workspaces where a report can be created
                const result = getGroupPoliciesWhereReportCanBeCreated(policies, currentUserLogin);

                // Then only the regular workspace is returned
                expect(result.map((policy) => policy.id)).toEqual(['active']);
            });

            it('excludes the TeachersUnite workspace', () => {
                // Given the TeachersUnite workspace next to a regular one
                const teachersUnitePolicyID = CONST.TEACHERS_UNITE.TEST_POLICY_ID;
                const policies: OnyxCollection<Policy> = {
                    [`${ONYXKEYS.COLLECTION.POLICY}active`]: buildPolicy('active', CONST.POLICY.TYPE.TEAM),
                    [`${ONYXKEYS.COLLECTION.POLICY}${teachersUnitePolicyID}`]: buildPolicy(teachersUnitePolicyID, CONST.POLICY.TYPE.TEAM),
                };

                // When we get the workspaces where a report can be created
                const result = getGroupPoliciesWhereReportCanBeCreated(policies, currentUserLogin);

                // Then the TeachersUnite workspace is left out
                expect(result.map((policy) => policy.id)).toEqual(['active']);
            });

            it('returns an empty array when there are no policies', () => {
                // Given an empty or missing policies collection
                // When we get the workspaces where a report can be created
                // Then nothing is returned
                expect(getGroupPoliciesWhereReportCanBeCreated({}, currentUserLogin)).toEqual([]);
                expect(getGroupPoliciesWhereReportCanBeCreated(null, currentUserLogin)).toEqual([]);
            });
        });

        describe('getDefaultChatEnabledPolicy', () => {
            const submitPolicy = {...createRandomPolicy(1, CONST.POLICY.TYPE.SUBMIT), id: 'submit1'};
            const teamPolicy = {...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM), id: 'team1'};
            const corporatePolicy = {...createRandomPolicy(3, CONST.POLICY.TYPE.CORPORATE), id: 'corporate1'};
            const personalPolicy = {...createRandomPolicy(4, CONST.POLICY.TYPE.PERSONAL), id: 'personal1'};

            it('returns the active policy when it is a Submit workspace, even with multiple eligible workspaces', () => {
                // Regression: a Submit active policy must be recognized as the report-creation default. Previously
                // isPaidGroupPolicy excluded it, returning undefined here and wrongly forcing the workspace selector.
                expect(getDefaultChatEnabledPolicy([submitPolicy, teamPolicy], submitPolicy)).toBe(submitPolicy);
            });

            it('returns the active policy when it is a paid (Collect/Control) workspace', () => {
                expect(getDefaultChatEnabledPolicy([teamPolicy, corporatePolicy], teamPolicy)).toBe(teamPolicy);
            });

            it('returns the only eligible workspace when the active policy is personal', () => {
                expect(getDefaultChatEnabledPolicy([submitPolicy], personalPolicy)).toBe(submitPolicy);
            });

            it('returns undefined when the active policy is not a group policy and there are multiple eligible workspaces', () => {
                expect(getDefaultChatEnabledPolicy([submitPolicy, teamPolicy], personalPolicy)).toBeUndefined();
            });

            it('returns undefined when there are no eligible workspaces', () => {
                expect(getDefaultChatEnabledPolicy([], undefined)).toBeUndefined();
            });

            it('does not return the active policy when it is not in the eligible list (e.g. Submit beta off), falling back to the eligible workspace', () => {
                expect(getDefaultChatEnabledPolicy([teamPolicy], submitPolicy)).toBe(teamPolicy);
            });

            it('returns undefined when the active policy is ineligible and there are multiple eligible workspaces', () => {
                expect(getDefaultChatEnabledPolicy([teamPolicy, corporatePolicy], submitPolicy)).toBeUndefined();
            });
        });

        describe('getDefaultChatEnabledPolicySelection', () => {
            // createRandomPolicy randomizes these, so eligibility comes out flaky
            const eligibleFields = {role: CONST.POLICY.ROLE.ADMIN, isJoinRequestPending: false, pendingAction: undefined, archivedDate: undefined};
            const teamPolicy = {...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM), ...eligibleFields, id: 'team1'};
            const corporatePolicy = {...createRandomPolicy(3, CONST.POLICY.TYPE.CORPORATE), ...eligibleFields, id: 'corporate1'};
            const collection = {
                [`${ONYXKEYS.COLLECTION.POLICY}${teamPolicy.id}`]: teamPolicy,
                [`${ONYXKEYS.COLLECTION.POLICY}${corporatePolicy.id}`]: corporatePolicy,
            };

            it.each([
                [
                    'resolves the active policy from the collection by ID',
                    collection,
                    corporatePolicy.id,
                    {defaultChatEnabledPolicyID: corporatePolicy.id, hasChatEnabledPolicies: true, hasMultipleChatEnabledPolicies: true},
                ],
                [
                    'returns no default when the active policy is unknown and multiple workspaces are eligible',
                    collection,
                    undefined,
                    {defaultChatEnabledPolicyID: undefined, hasChatEnabledPolicies: true, hasMultipleChatEnabledPolicies: true},
                ],
                [
                    'returns the only eligible workspace and reports a single workspace',
                    {[`${ONYXKEYS.COLLECTION.POLICY}${teamPolicy.id}`]: teamPolicy},
                    undefined,
                    {defaultChatEnabledPolicyID: teamPolicy.id, hasChatEnabledPolicies: true, hasMultipleChatEnabledPolicies: false},
                ],
                [
                    'reports no eligible workspace for an empty collection',
                    {},
                    undefined,
                    {defaultChatEnabledPolicyID: undefined, hasChatEnabledPolicies: false, hasMultipleChatEnabledPolicies: false},
                ],
            ])('%s', (_description, policies, activePolicyID, expected) => {
                // Given the user's policy collection and active policy ID
                // When the scalar selection used by the create-report entry points is computed
                const selection = getDefaultChatEnabledPolicySelection(policies, undefined, activePolicyID);

                // Then it carries the default workspace and the eligibility flags the hook branches on
                expect(selection).toEqual(expected);
            });
        });

        describe('hasOtherControlWorkspaces', () => {
            it('should return false when policies is empty', () => {
                const result = hasOtherControlWorkspaces([], '1');
                expect(result).toBe(false);
            });

            it('should return false when there are no control workspaces other than the current one', () => {
                const policies = [
                    {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), pendingAction: undefined},
                    {...createRandomPolicy(2, CONST.POLICY.TYPE.PERSONAL), pendingAction: undefined},
                    {...createRandomPolicy(3, CONST.POLICY.TYPE.TEAM), pendingAction: undefined},
                ];
                const result = hasOtherControlWorkspaces(policies, '1');
                expect(result).toBe(false);
            });

            it('should return true when there are other control workspaces', () => {
                const policies = [
                    {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), pendingAction: undefined},
                    {...createRandomPolicy(2, CONST.POLICY.TYPE.CORPORATE), pendingAction: undefined},
                    {...createRandomPolicy(3, CONST.POLICY.TYPE.PERSONAL), pendingAction: undefined},
                ];
                const result = hasOtherControlWorkspaces(policies, '1');
                expect(result).toBe(true);
            });
        });

        describe('sortPoliciesByName', () => {
            const localeCompare = (a: string, b: string) => a.localeCompare(b);

            it('sorts policies alphabetically by name', () => {
                const policies: Policy[] = [
                    {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), name: 'Charlie'},
                    {...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM), name: 'Alpha'},
                    {...createRandomPolicy(3, CONST.POLICY.TYPE.TEAM), name: 'Bravo'},
                ];

                const result = sortPoliciesByName(policies, localeCompare);
                expect(result.map((p) => p.name)).toEqual(['Alpha', 'Bravo', 'Charlie']);
            });

            it('returns empty array for empty input', () => {
                expect(sortPoliciesByName([], localeCompare)).toEqual([]);
            });

            it('treats undefined or empty names as empty string', () => {
                const policies: Policy[] = [
                    {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), name: 'Bravo'},
                    {...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM), name: ''},
                    {...createRandomPolicy(3, CONST.POLICY.TYPE.TEAM), name: 'Alpha'},
                ];

                const result = sortPoliciesByName(policies, localeCompare);
                expect(result.map((p) => p.name)).toEqual(['', 'Alpha', 'Bravo']);
            });

            it('returns single-element array as-is', () => {
                const policies: Policy[] = [{...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), name: 'Only'}];

                const result = sortPoliciesByName(policies, localeCompare);
                expect(result).toHaveLength(1);
                expect(result.at(0)?.name).toBe('Only');
            });

            it('does not sort the input array in place', () => {
                const policies: Policy[] = [
                    {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), name: 'Charlie'},
                    {...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM), name: 'Alpha'},
                ];

                const result = sortPoliciesByName(policies, localeCompare);

                expect(result).not.toBe(policies);
            });
        });
    });

    describe('permissions', () => {
        describe('canMemberRead and canMemberWrite', () => {
            const memberLogin = 'member@test.com';
            const buildPolicy = (role: Policy['role']): Policy =>
                createMock<Policy>({
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                    role,
                    employeeList: {
                        [memberLogin]: {
                            role,
                        },
                    },
                });

            it('allows write access to satisfy read access', () => {
                expect(canMemberRead(buildPolicy(CONST.POLICY.ROLE.CARD_ADMIN), memberLogin, CONST.POLICY.POLICY_FEATURE.EXPENSIFY_CARD)).toBe(true);
            });

            it('denies access when the role does not have the feature', () => {
                expect(canMemberRead(buildPolicy(CONST.POLICY.ROLE.USER), memberLogin, CONST.POLICY.POLICY_FEATURE.EXPENSIFY_CARD)).toBe(false);
            });

            it('uses the requested member role when login is provided', () => {
                const policy = {
                    ...buildPolicy(CONST.POLICY.ROLE.ADMIN),
                    employeeList: {
                        'member@test.com': {
                            role: CONST.POLICY.ROLE.USER,
                        },
                    },
                };

                expect(canMemberWrite(policy, memberLogin, CONST.POLICY.POLICY_FEATURE.EXPENSIFY_CARD)).toBe(false);
            });

            it('allows admins to write every policy feature', () => {
                const policy = buildPolicy(CONST.POLICY.ROLE.ADMIN);

                for (const feature of Object.values(CONST.POLICY.POLICY_FEATURE)) {
                    expect(canMemberWrite(policy, memberLogin, feature)).toBe(true);
                }
            });

            it('does not allow editors to assign elevated roles', () => {
                const policy = buildPolicy(CONST.POLICY.ROLE.EDITOR);

                expect(canMemberWrite(policy, memberLogin, CONST.POLICY.POLICY_FEATURE.OVERVIEW)).toBe(true);
                expect(canMemberWrite(policy, memberLogin, CONST.POLICY.POLICY_FEATURE.ASSIGN_ELEVATED_ROLES)).toBe(false);
            });

            it.each([
                [CONST.POLICY.ROLE.ADMIN, true, true],
                [CONST.POLICY.ROLE.AUDITOR, true, false],
                [CONST.POLICY.ROLE.PAYMENTS_ADMIN, true, false],
                [CONST.POLICY.ROLE.CARD_ADMIN, true, false],
                [CONST.POLICY.ROLE.EDITOR, false, false],
                [CONST.POLICY.ROLE.PEOPLE_ADMIN, false, false],
                [CONST.POLICY.ROLE.USER, false, false],
                [CONST.POLICY.ROLE.GUEST, false, false],
            ])('gives %s read=%s and write=%s on the all reports feature', (role, canRead, canWrite) => {
                // Given a member with the role
                const policy = buildPolicy(role);

                // When we check their all reports access
                // Then it matches the role bundle in Auth, so the client and server can't diverge
                expect(canMemberRead(policy, memberLogin, CONST.POLICY.POLICY_FEATURE.ALL_REPORTS)).toBe(canRead);
                expect(canMemberWrite(policy, memberLogin, CONST.POLICY.POLICY_FEATURE.ALL_REPORTS)).toBe(canWrite);
            });

            it.each([
                [CONST.POLICY.ROLE.AUDITOR, true],
                [CONST.POLICY.ROLE.PAYMENTS_ADMIN, true],
                [CONST.POLICY.ROLE.CARD_ADMIN, true],
                [CONST.POLICY.ROLE.ADMIN, false],
                [CONST.POLICY.ROLE.EDITOR, false],
                [CONST.POLICY.ROLE.USER, false],
            ])('hasReadOnlyAllReportsAccess for %s is %s', (role, expected) => {
                // Given a member with the role
                const policy = buildPolicy(role);

                // When we check whether they can only read all reports
                // Then only roles that can see every report without administering them match
                expect(hasReadOnlyAllReportsAccess(policy, memberLogin)).toBe(expected);
            });

            it.each([CONST.POLICY.ROLE.AUDITOR, CONST.POLICY.ROLE.PAYMENTS_ADMIN, CONST.POLICY.ROLE.CARD_ADMIN])(
                'hasReadOnlyAllReportsAccess is false for a %s after the workspace is downgraded to Team',
                (role) => {
                    // Given a member whose control-only role is still stored after the policy type changed to Team
                    const policy = {...buildPolicy(role), type: CONST.POLICY.TYPE.TEAM};

                    // When we check whether they can only read all reports
                    // Then the role no longer applies, matching the other permission helpers
                    expect(hasReadOnlyAllReportsAccess(policy, memberLogin)).toBe(false);
                },
            );

            it.each([
                [CONST.POLICY.ROLE.ADMIN, true, true],
                [CONST.POLICY.ROLE.PEOPLE_ADMIN, true, false],
                [CONST.POLICY.ROLE.CARD_ADMIN, true, false],
                [CONST.POLICY.ROLE.PAYMENTS_ADMIN, true, false],
                [CONST.POLICY.ROLE.AUDITOR, true, false],
                [CONST.POLICY.ROLE.USER, true, false],
                [CONST.POLICY.ROLE.GUEST, false, false],
            ])('gives %s read=%s and write=%s on the agents feature', (role, canRead, canWrite) => {
                // Given a member with the role on a Control workspace
                const policy = buildPolicy(role);

                // When the app decides whether they can see the Agents page and create agents there
                // Then only admins can write it, because the server rejects company agents created by anyone else
                expect(canMemberRead(policy, memberLogin, CONST.POLICY.POLICY_FEATURE.AGENTS)).toBe(canRead);
                expect(canMemberWrite(policy, memberLogin, CONST.POLICY.POLICY_FEATURE.AGENTS)).toBe(canWrite);
            });

            it('allows auditors to read every policy feature but write only rooms and expense creation', () => {
                const policy = buildPolicy(CONST.POLICY.ROLE.AUDITOR);

                for (const feature of Object.values(CONST.POLICY.POLICY_FEATURE)) {
                    expect(canMemberRead(policy, memberLogin, feature)).toBe(true);
                    expect(canMemberWrite(policy, memberLogin, feature)).toBe(feature === CONST.POLICY.POLICY_FEATURE.ROOMS || feature === CONST.POLICY.POLICY_FEATURE.CREATE_EXPENSES);
                }
            });

            it('allows guests to read only the workspace overview but create expenses', () => {
                const policy = buildPolicy(CONST.POLICY.ROLE.GUEST);

                for (const feature of Object.values(CONST.POLICY.POLICY_FEATURE)) {
                    expect(canMemberRead(policy, memberLogin, feature)).toBe(feature === CONST.POLICY.POLICY_FEATURE.OVERVIEW || feature === CONST.POLICY.POLICY_FEATURE.CREATE_EXPENSES);
                    expect(canMemberWrite(policy, memberLogin, feature)).toBe(feature === CONST.POLICY.POLICY_FEATURE.CREATE_EXPENSES);
                }
            });

            it('limits scoped admins to their assigned write features', () => {
                expect(canMemberWrite(buildPolicy(CONST.POLICY.ROLE.CARD_ADMIN), memberLogin, CONST.POLICY.POLICY_FEATURE.COMPANY_CARDS)).toBe(true);
                expect(canMemberWrite(buildPolicy(CONST.POLICY.ROLE.CARD_ADMIN), memberLogin, CONST.POLICY.POLICY_FEATURE.WORKFLOWS_PAYMENTS)).toBe(false);
                expect(canMemberWrite(buildPolicy(CONST.POLICY.ROLE.PEOPLE_ADMIN), memberLogin, CONST.POLICY.POLICY_FEATURE.WORKFLOWS_APPROVALS)).toBe(true);
                expect(canMemberWrite(buildPolicy(CONST.POLICY.ROLE.PAYMENTS_ADMIN), memberLogin, CONST.POLICY.POLICY_FEATURE.WORKFLOWS_PAYMENTS)).toBe(true);
            });

            it('limits People Admin member role management to guests, members, and auditors', () => {
                const policy = buildPolicy(CONST.POLICY.ROLE.PEOPLE_ADMIN);

                expect(canMemberAssignRole(policy, memberLogin, CONST.POLICY.ROLE.USER)).toBe(true);
                expect(canMemberAssignRole(policy, memberLogin, CONST.POLICY.ROLE.GUEST)).toBe(true);
                expect(canMemberAssignRole(policy, memberLogin, CONST.POLICY.ROLE.AUDITOR)).toBe(true);
                expect(canMemberAssignRole(policy, memberLogin, CONST.POLICY.ROLE.ADMIN)).toBe(false);
                expect(canMemberAssignRole(policy, memberLogin, CONST.POLICY.ROLE.CARD_ADMIN)).toBe(false);
                expect(canMemberAssignRole(policy, memberLogin, CONST.POLICY.ROLE.PEOPLE_ADMIN)).toBe(false);
                expect(canMemberAssignRole(policy, memberLogin, CONST.POLICY.ROLE.PAYMENTS_ADMIN)).toBe(false);
            });

            it('allows People Admins to assign the approve-only role', () => {
                // Given a People Admin on a Control workspace
                const policy = buildPolicy(CONST.POLICY.ROLE.PEOPLE_ADMIN);

                // When they assign the approve-only role
                // Then assignment is allowed because it stays within a People Admin's authority
                expect(canMemberAssignRole(policy, memberLogin, CONST.POLICY.ROLE.APPROVE_ONLY)).toBe(true);
            });

            it('gives approve-only members read-only access like members', () => {
                const policy = buildPolicy(CONST.POLICY.ROLE.APPROVE_ONLY);

                expect(canMemberRead(policy, memberLogin, CONST.POLICY.POLICY_FEATURE.OVERVIEW)).toBe(true);
                expect(canMemberWrite(policy, memberLogin, CONST.POLICY.POLICY_FEATURE.OVERVIEW)).toBe(false);
            });

            it('allows creating expenses only for roles with create-expenses write access', () => {
                expect(canRoleCreateExpenses(CONST.POLICY.ROLE.USER)).toBe(true);
                expect(canRoleCreateExpenses(CONST.POLICY.ROLE.ADMIN)).toBe(true);
                expect(canRoleCreateExpenses(CONST.POLICY.ROLE.AUDITOR)).toBe(true);
                expect(canRoleCreateExpenses(CONST.POLICY.ROLE.APPROVE_ONLY)).toBe(false);
                expect(EXPENSE_CREATOR_ROLES).toContain(CONST.POLICY.ROLE.USER);
                expect(EXPENSE_CREATOR_ROLES).not.toContain(CONST.POLICY.ROLE.APPROVE_ONLY);
            });

            it('blocks expense creation when the policy role cannot be resolved', () => {
                expect(canCreateExpensesOnPolicy(createMock<Policy>({role: undefined}))).toBe(false);
                expect(canCreateExpensesOnPolicy(undefined)).toBe(false);
            });

            it('resolves the member role from employeeList when the policy role is missing', () => {
                const legacyPolicy = createMock<Policy>({
                    employeeList: {
                        [memberLogin]: {role: CONST.POLICY.ROLE.USER},
                    },
                });

                expect(canCreateExpensesOnPolicy(legacyPolicy)).toBe(false);
                expect(canCreateExpensesOnPolicy(legacyPolicy, memberLogin)).toBe(true);
            });

            it('resolves the target member role from employeeList even when policy.role belongs to another user', () => {
                const policyWithDifferentViewerRole = createMock<Policy>({
                    role: CONST.POLICY.ROLE.ADMIN,
                    employeeList: {
                        [memberLogin]: {role: CONST.POLICY.ROLE.APPROVE_ONLY},
                    },
                });

                expect(canCreateExpensesOnPolicy(policyWithDifferentViewerRole, memberLogin)).toBe(false);
            });

            it('lets a submitter submit their own report only when their role can create expenses', () => {
                expect(canSubmitOwnReportOnPolicy(buildPolicy(CONST.POLICY.ROLE.USER), memberLogin)).toBe(true);
                expect(canSubmitOwnReportOnPolicy(buildPolicy(CONST.POLICY.ROLE.APPROVE_ONLY), memberLogin)).toBe(false);
                expect(canSubmitOwnReportOnPolicy({...buildPolicy(CONST.POLICY.ROLE.APPROVE_ONLY), type: CONST.POLICY.TYPE.PERSONAL}, memberLogin)).toBe(true);
            });

            it('allows Guest assignment only on Control workspaces', () => {
                const controlPolicy = buildPolicy(CONST.POLICY.ROLE.ADMIN);
                const collectPolicy = {...controlPolicy, type: CONST.POLICY.TYPE.TEAM};

                expect(canMemberAssignRole(controlPolicy, memberLogin, CONST.POLICY.ROLE.GUEST)).toBe(true);
                expect(canMemberAssignRole(collectPolicy, memberLogin, CONST.POLICY.ROLE.GUEST)).toBe(false);
            });

            it('allows Submit workspace editors to manage editor memberships without assigning roles', () => {
                const policy = {
                    ...buildPolicy(CONST.POLICY.ROLE.EDITOR),
                    type: CONST.POLICY.TYPE.SUBMIT,
                };

                expect(canMemberManageMemberWithRole(policy, memberLogin, CONST.POLICY.ROLE.EDITOR)).toBe(true);
                expect(canMemberAssignRole(policy, memberLogin, CONST.POLICY.ROLE.EDITOR)).toBe(false);
            });

            it('denies write access to an archived policy even for admins', () => {
                const policy = {...buildPolicy(CONST.POLICY.ROLE.ADMIN), archivedDate: '2024-01-01'};

                expect(canMemberWrite(policy, memberLogin, CONST.POLICY.POLICY_FEATURE.OVERVIEW)).toBe(false);
            });

            it('denies workspace settings edit access to an archived policy even for admins', () => {
                const policy = {...buildPolicy(CONST.POLICY.ROLE.ADMIN), archivedDate: '2024-01-01'};

                expect(canEditWorkspaceSettings(policy, memberLogin)).toBe(false);
            });
        });

        describe('isPolicyAdmin', () => {
            const adminLogin = 'admin@test.com';
            const memberLogin = 'member@test.com';
            // `role` is the role of the user currently viewing the policy, `employeeList` holds every member's own role
            const buildPolicy = (): Policy =>
                createMock<Policy>({
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                    role: CONST.POLICY.ROLE.ADMIN,
                    employeeList: {
                        [adminLogin]: {role: CONST.POLICY.ROLE.ADMIN},
                        [memberLogin]: {role: CONST.POLICY.ROLE.USER},
                    },
                });

            it('resolves the role of the passed login when shouldCheckGlobalPolicyRole is false', () => {
                // Given a policy viewed by an admin, holding one admin and one regular member in its employee list
                // When the role of each login is resolved without the global policy role
                // Then each login resolves to its own role, not the viewer's
                expect(isPolicyAdmin(buildPolicy(), memberLogin, false)).toBe(false);
                expect(isPolicyAdmin(buildPolicy(), adminLogin, false)).toBe(true);
            });

            it('ignores the passed login and answers for the viewing user by default', () => {
                // Given a policy viewed by an admin, holding a regular member in its employee list
                // When the member's role is resolved with the default shouldCheckGlobalPolicyRole
                // Then the check short-circuits on the viewer's role and reports the member as an admin. This documents the
                // trap that made every member of a workspace chat look like an admin to a viewing admin, which disabled the
                // "Remove from chat" button for all of them
                expect(isPolicyAdmin(buildPolicy(), memberLogin)).toBe(true);
            });

            it('returns false for a login that is not in the employee list when shouldCheckGlobalPolicyRole is false', () => {
                // Given a policy that does not list the passed login as an employee
                // When that login's role is resolved without the global policy role
                // Then it does not resolve to an admin
                expect(isPolicyAdmin(buildPolicy(), 'stranger@test.com', false)).toBe(false);
            });

            it('returns false for an undefined login when shouldCheckGlobalPolicyRole is false', () => {
                // Given a member whose login could not be resolved
                // When their role is resolved without the global policy role
                // Then it does not resolve to an admin
                expect(isPolicyAdmin(buildPolicy(), undefined, false)).toBe(false);
            });

            it('matches an employee whose login is not lowercase when shouldCheckGlobalPolicyRole is false', () => {
                // Given an employee list keyed by canonical lowercase logins
                // When a mixed-case login read off personal details is resolved without the global policy role
                // Then it still matches the employee entry through the normalized fallback
                expect(isPolicyAdmin(buildPolicy(), 'Admin@Test.com', false)).toBe(true);
                expect(isPolicyAdmin(buildPolicy(), 'Member@Test.com', false)).toBe(false);
            });

            it('prefers an exact employee list key over the normalized one', () => {
                // Given an employee list holding both a mixed-case and a lowercase key with different roles
                const policy = createMock<Policy>({
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                    employeeList: {
                        'Mixed@Test.com': {role: CONST.POLICY.ROLE.ADMIN},
                        'mixed@test.com': {role: CONST.POLICY.ROLE.USER},
                    },
                });

                // When each key is resolved without the global policy role
                // Then the exact key wins, so the normalized fallback can never regress an existing hit
                expect(isPolicyAdmin(policy, 'Mixed@Test.com', false)).toBe(true);
                expect(isPolicyAdmin(policy, 'mixed@test.com', false)).toBe(false);
            });

            it('stops at the exact employee list key even when that entry carries no role', () => {
                // Given an employee list where the exact mixed-case key exists without a role, next to an admin entry
                // under the normalized key. `role` is optional on PolicyEmployee, so this is representable
                const policy = createMock<Policy>({
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                    employeeList: {
                        'Mixed@Test.com': {},
                        'mixed@test.com': {role: CONST.POLICY.ROLE.ADMIN},
                    },
                });

                // When the mixed-case login is resolved without the global policy role
                // Then the exact entry still wins and resolves to no role, rather than borrowing the other entry's role.
                // Reading one account's role off a different account's entry is the failure this check exists to prevent
                expect(isPolicyAdmin(policy, 'Mixed@Test.com', false)).toBe(false);
            });
        });

        describe('isRoomMemberProtectedByPolicyRole', () => {
            const adminLogin = 'admin@test.com';
            const memberLogin = 'member@test.com';
            const policyOwnerAccountID = 3001;
            const regularMemberAccountID = 3002;
            // `role` is the role of the user currently viewing the policy, `employeeList` holds every member's own role
            const buildPolicy = (): Policy =>
                createMock<Policy>({
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                    role: CONST.POLICY.ROLE.ADMIN,
                    ownerAccountID: policyOwnerAccountID,
                    employeeList: {
                        [adminLogin]: {role: CONST.POLICY.ROLE.ADMIN},
                        [memberLogin]: {role: CONST.POLICY.ROLE.USER},
                    },
                });

            it('protects a member who is an admin of the policy in their own right', () => {
                // Given a policy viewed by an admin, holding another admin in its employee list
                // When that member's protection is resolved
                // Then they are protected, because removing a workspace admin from the chat is not allowed
                expect(isRoomMemberProtectedByPolicyRole(buildPolicy(), adminLogin, undefined)).toBe(true);
            });

            it('does not protect a regular member even when the viewing user is an admin', () => {
                // Given a policy whose global `role` marks the viewer as an admin, holding a regular member
                // When that member's protection is resolved
                // Then they are not protected, because the listed member's own role is what counts. This is the bug that
                // made every member of a workspace chat un-removable to a viewing admin
                expect(isRoomMemberProtectedByPolicyRole(buildPolicy(), memberLogin, undefined)).toBe(false);
            });

            it('fails closed for a member whose login is missing', () => {
                // Given a room member with personal details but no login, which `login?: string` allows
                // When their protection is resolved
                // Then they are protected, because a role we cannot resolve must not be treated as "not an admin".
                // Both the members list and the member details page depend on this branch to avoid offering removal
                // for a member who may well be a workspace admin
                expect(isRoomMemberProtectedByPolicyRole(buildPolicy(), undefined, undefined)).toBe(true);
                expect(isRoomMemberProtectedByPolicyRole(buildPolicy(), '', undefined)).toBe(true);
            });

            it('does not protect a member who is absent from the employee list', () => {
                // Given a login that the policy does not list as an employee
                // When their protection is resolved
                // Then they are not protected, since a resolvable login that holds no policy role is not an admin
                expect(isRoomMemberProtectedByPolicyRole(buildPolicy(), 'stranger@test.com', undefined)).toBe(false);
            });

            it('protects an admin whose login is not lowercase', () => {
                // Given an employee list keyed by canonical lowercase logins
                // When a mixed-case login read off personal details is resolved
                // Then the normalized fallback still matches the admin entry and protects them
                expect(isRoomMemberProtectedByPolicyRole(buildPolicy(), 'Admin@Test.com', undefined)).toBe(true);
                expect(isRoomMemberProtectedByPolicyRole(buildPolicy(), 'Member@Test.com', undefined)).toBe(false);
            });

            it('protects a member who is an auditor of the policy in their own right', () => {
                // Given a policy viewed by an admin, holding an auditor in its employee list
                const auditorLogin = 'auditor@test.com';
                const policy = buildPolicy();
                const policyWithAuditor = {...policy, employeeList: {...policy.employeeList, [auditorLogin]: {role: CONST.POLICY.ROLE.AUDITOR}}};

                // When that member's protection is resolved, including through a mixed-case login
                // Then they are protected, because auditors are default members of the workspace chat and the server adds
                // them back after removal. The viewer's global `role` must not hide the auditor's own role
                expect(isRoomMemberProtectedByPolicyRole(policyWithAuditor, auditorLogin, undefined)).toBe(true);
                expect(isRoomMemberProtectedByPolicyRole(policyWithAuditor, 'Auditor@Test.com', undefined)).toBe(true);
            });

            it('protects a member who is a payments admin of the policy', () => {
                // Given a policy viewed by an admin, holding a payments admin in its employee list
                const paymentsAdminLogin = 'paymentsadmin@test.com';
                const policy = buildPolicy();
                const policyWithPaymentsAdmin = {...policy, employeeList: {...policy.employeeList, [paymentsAdminLogin]: {role: CONST.POLICY.ROLE.PAYMENTS_ADMIN}}};

                // When that member's protection is resolved
                // Then they are protected, because Auth rejects removing any member who can read every workspace report
                expect(isRoomMemberProtectedByPolicyRole(policyWithPaymentsAdmin, paymentsAdminLogin, undefined)).toBe(true);
            });

            it('protects a member who is a card admin of the policy', () => {
                // Given a policy viewed by an admin, holding a card admin in its employee list
                const cardAdminLogin = 'cardadmin@test.com';
                const policy = buildPolicy();
                const policyWithCardAdmin = {...policy, employeeList: {...policy.employeeList, [cardAdminLogin]: {role: CONST.POLICY.ROLE.CARD_ADMIN}}};

                // When that member's protection is resolved
                // Then they are protected, because Auth rejects removing any member who can read every workspace report
                expect(isRoomMemberProtectedByPolicyRole(policyWithCardAdmin, cardAdminLogin, undefined)).toBe(true);
            });

            it('protects the policy owner by accountID even when the employee list does not list them', () => {
                // Given the policy owner participating in another employee's workspace chat, absent from `employeeList`
                // When their protection is resolved
                // Then they are protected by `ownerAccountID`, not incidentally by carrying `role: admin` in the roster.
                // The callers' own owner check compares against `report.ownerAccountID`, which is the employee whose
                // expense chat it is, so without this the policy owner has no identity-based protection at all
                expect(isRoomMemberProtectedByPolicyRole(buildPolicy(), 'owner@test.com', policyOwnerAccountID)).toBe(true);
            });

            it('protects the policy owner even when the employee list is blank', () => {
                // Given a policy whose `employeeList` has not loaded, which happens when it is not the viewer's active
                // policy, so no login can resolve to a role
                const policyWithoutRoster = createMock<Policy>({
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                    role: undefined,
                    ownerAccountID: policyOwnerAccountID,
                    employeeList: {},
                });

                // When the owner's protection is resolved
                // Then they are still protected, because `ownerAccountID` is a required top-level field that resolves
                // without the roster
                expect(isRoomMemberProtectedByPolicyRole(policyWithoutRoster, 'owner@test.com', policyOwnerAccountID)).toBe(true);
            });

            it('does not protect a non-owner just because an accountID is passed', () => {
                // Given a regular member's accountID alongside their login
                // When their protection is resolved
                // Then they stay removable, since the owner check must not widen protection to every member with an
                // accountID. This is the regression that would reintroduce the original bug
                expect(isRoomMemberProtectedByPolicyRole(buildPolicy(), memberLogin, regularMemberAccountID)).toBe(false);
            });

            describe('approvers auto-added to the expense chat by the approval chain', () => {
                const approverLogin = 'approver@test.com';
                const forwardsToLogin = 'forwardsto@test.com';
                const chainApproverAccountID = 3003;
                // An approval chain that pulls two non-admin approvers into the member's expense chat: one they submit to,
                // one their reports forward to. `policy.approver` is the workspace's default approver on top of that
                const buildPolicyWithApprovalChain = (approverRole: ValueOf<typeof CONST.POLICY.ROLE> = CONST.POLICY.ROLE.USER): Policy =>
                    createMock<Policy>({
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                        role: CONST.POLICY.ROLE.ADMIN,
                        ownerAccountID: policyOwnerAccountID,
                        approver: approverLogin,
                        employeeList: {
                            [approverLogin]: {role: approverRole},
                            [forwardsToLogin]: {role: approverRole},
                            [memberLogin]: {role: CONST.POLICY.ROLE.USER, submitsTo: approverLogin, forwardsTo: forwardsToLogin},
                        },
                    });

                it('protects an approver who holds no admin role of their own', () => {
                    // Given a workspace chat whose participants include two approvers from the submitter's approval
                    // chain, both plain members of the workspace
                    const policy = buildPolicyWithApprovalChain();

                    // When each approver's protection is resolved
                    // Then they are protected on the strength of being approvers alone. Approvers are auto-added to the
                    // chat of everyone who submits to them, so their membership is governed by the workspace's approval
                    // workflow rather than by this screen: only a member who was invited to the chat can be removed from
                    // it, per the expense chat rules in contributingGuides/philosophies/SECURITY.md
                    expect(isRoomMemberProtectedByPolicyRole(policy, approverLogin, chainApproverAccountID)).toBe(true);
                    expect(isRoomMemberProtectedByPolicyRole(policy, forwardsToLogin, chainApproverAccountID)).toBe(true);
                });

                it('still allows removing an invited member of a workspace that has an approval chain', () => {
                    // Given the same approval chain, and the submitter who is neither an admin, the owner, nor an approver
                    const policy = buildPolicyWithApprovalChain();

                    // When their protection is resolved
                    // Then they stay removable. Protecting approvers must not widen back out to every member and
                    // reintroduce the bug this PR fixes
                    expect(isRoomMemberProtectedByPolicyRole(policy, memberLogin, regularMemberAccountID)).toBe(false);
                });

                it('protects an approver who is also an admin of the policy', () => {
                    // Given the same approval chain, with both approvers holding the admin role
                    const policy = buildPolicyWithApprovalChain(CONST.POLICY.ROLE.ADMIN);

                    // When each approver's protection is resolved
                    // Then they are protected, because they are admins. Most approvers are, so this is the common case
                    expect(isRoomMemberProtectedByPolicyRole(policy, approverLogin, chainApproverAccountID)).toBe(true);
                    expect(isRoomMemberProtectedByPolicyRole(policy, forwardsToLogin, chainApproverAccountID)).toBe(true);
                });

                it('protects an approver who is the policy owner', () => {
                    // Given an approval chain whose approvers are plain members, one of whom owns the workspace
                    const policy = buildPolicyWithApprovalChain();

                    // When the owning approver's protection is resolved by accountID
                    // Then they are protected as the policy owner, regardless of their role in the employee list
                    expect(isRoomMemberProtectedByPolicyRole(policy, approverLogin, policyOwnerAccountID)).toBe(true);
                });
            });
        });

        describe('getPolicyApproverLogins', () => {
            it('returns an empty set when policy is undefined', () => {
                expect(getPolicyApproverLogins(undefined).size).toBe(0);
            });

            it('returns an empty set when there is no approver and no employees route anywhere', () => {
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    approver: undefined,
                    employeeList: {
                        'employee@test.com': {email: 'employee@test.com', submitsTo: '', forwardsTo: '', overLimitForwardsTo: ''},
                    },
                };
                expect(getPolicyApproverLogins(policy).size).toBe(0);
            });

            it('includes the named policy approver', () => {
                const policy: Policy = {...createRandomPolicy(0), approver: 'boss@test.com', employeeList: {}};
                expect([...getPolicyApproverLogins(policy)]).toEqual(['boss@test.com']);
            });

            it('collects submitsTo, forwardsTo and overLimitForwardsTo targets', () => {
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    approver: undefined,
                    employeeList: {
                        'a@test.com': {email: 'a@test.com', submitsTo: 'manager@test.com'},
                        'b@test.com': {email: 'b@test.com', forwardsTo: 'director@test.com'},
                        'c@test.com': {email: 'c@test.com', overLimitForwardsTo: 'vp@test.com'},
                    },
                };
                expect([...getPolicyApproverLogins(policy)].sort()).toEqual(['director@test.com', 'manager@test.com', 'vp@test.com']);
            });

            it('deduplicates approvers referenced by multiple employees or fields', () => {
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    approver: 'manager@test.com',
                    employeeList: {
                        'a@test.com': {email: 'a@test.com', submitsTo: 'manager@test.com'},
                        'b@test.com': {email: 'b@test.com', submitsTo: 'manager@test.com', forwardsTo: 'manager@test.com'},
                    },
                };
                expect([...getPolicyApproverLogins(policy)]).toEqual(['manager@test.com']);
            });

            it('ignores empty-string routing fields', () => {
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    approver: '',
                    employeeList: {
                        'a@test.com': {email: 'a@test.com', submitsTo: '', forwardsTo: 'director@test.com', overLimitForwardsTo: ''},
                    },
                };
                expect([...getPolicyApproverLogins(policy)]).toEqual(['director@test.com']);
            });

            it.each([undefined, ''])('does not include the owner automatically when approver is %p', (approver) => {
                // Given an owner who is not explicitly configured as an approver
                const policy: Policy = {...createRandomPolicy(0), owner: 'owner@test.com', approver, employeeList: {}};

                // When collecting approvers for the Members filter
                const result = getPolicyApproverLogins(policy);

                // Then ownership alone does not make them an approver
                expect([...result]).toEqual([]);
            });

            it('includes rules-only approvers alongside legacy approvers without duplicates', () => {
                // Given an optimistic workflow whose approvers have no employee routing fields
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    approver: 'boss@test.com',
                    employeeList: {'employee@test.com': {email: 'employee@test.com', submitsTo: 'manager@test.com'}},
                };
                const rulesCollection: OnyxCollection<Rule> = {
                    [`${ONYXKEYS.COLLECTION.RULE}1`]: {
                        scope: CONST.RULES.SCOPE.POLICY,
                        scopeID: policy.id,
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                        triggers: {'1': CONST.RULES.TRIGGERS.REPORT_SUBMIT},
                        filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: 'employee@test.com'},
                        actions: {
                            '1': {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: 'rules-only@test.com'},
                            '2': {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: 'manager@test.com'},
                            '3': {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: 'director@test.com'},
                            '4': {name: CONST.RULES.ACTIONS.APPROVE_REPORT},
                            '5': {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: ''},
                        },
                    },
                };

                // When collecting approvers before the workflow save completes
                const result = getPolicyApproverLogins(policy, rulesCollection);

                // Then every forwarding target is available in the filter, but empty targets are not
                expect([...result].sort()).toEqual(['boss@test.com', 'director@test.com', 'manager@test.com', 'rules-only@test.com']);
            });

            it.each<Partial<Pick<Rule, 'scopeID' | 'scope' | 'pendingAction'>>>([
                {scopeID: 'other-policy'},
                {scope: CONST.RULES.SCOPE.ACCOUNT},
                {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
            ])('excludes approvers from unrelated or deleted rules: %p', (overrides) => {
                // Given a ForwardTo action outside an active approval workflow on this policy
                const policy: Policy = {...createRandomPolicy(0), approver: 'boss@test.com', employeeList: {}};
                const rulesCollection: OnyxCollection<Rule> = {
                    [`${ONYXKEYS.COLLECTION.RULE}1`]: {
                        scope: CONST.RULES.SCOPE.POLICY,
                        scopeID: policy.id,
                        triggers: {'1': CONST.RULES.TRIGGERS.REPORT_SUBMIT},
                        filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: 'employee@test.com'},
                        actions: {'1': {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: 'unrelated@test.com'}},
                        ...overrides,
                    },
                };

                // When collecting approvers for this workspace
                const result = getPolicyApproverLogins(policy, rulesCollection);

                // Then the unrelated action cannot add a member to this workspace's Approvers filter
                expect([...result]).toEqual(['boss@test.com']);
            });
        });
    });

    describe('useDefaultFundID', () => {
        beforeEach(() => {
            wrapOnyxWithWaitForBatchedUpdates(Onyx);
            Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);
        });
        afterEach(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
        it('should return domainID for given policyID when workspaceID is not set', async () => {
            const policy: Policy = {
                ...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM),
                policyAccountID: 0,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}2`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}18441278`, {
                domainName: 'expensify-policy8fe6324c4897.exfy',
                isLoading: false,
                preferredPolicy: '2',
                [CONST.COUNTRY.US]: {
                    currentBalance: 0,
                    earnedCashback: 0,
                    isMonthlySettlementAllowed: false,
                    marqetaBusinessToken: 18441278,
                    paymentBankAccountAddressName: 'Alberta Bobbeth Charleson',
                    paymentBankAccountID: 3288123,
                    paymentBankAccountNumber: 'XXXXXXXXXXXX1111',
                    remainingLimit: 0,
                },
            });
            const {result} = renderHook(() => useDefaultFundID(policy.id));

            expect(result?.current).toBe(18441278);
        });

        it('should return lastSelectedExpensifyCardFeed for given policyID when lastSelectedExpensifyCardFeed is set', async () => {
            const policy: Policy = {
                ...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM),
                policyAccountID: 0,
            };
            const lastSelectedExpensifyCardFeed = 11111;
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}2`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.LAST_SELECTED_EXPENSIFY_CARD_FEED}2`, lastSelectedExpensifyCardFeed);
            await Onyx.set(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${lastSelectedExpensifyCardFeed}`, {
                [CONST.COUNTRY.US]: {
                    paymentBankAccountID: 1234,
                },
            });
            const {result} = renderHook(() => useDefaultFundID(policy.id));

            expect(result?.current).toBe(lastSelectedExpensifyCardFeed);
        });

        it('should return workspaceAccountID for given policyID', async () => {
            const policy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                policyAccountID: 123234,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}1`, policy);
            const {result} = renderHook(() => useDefaultFundID(policy.id));

            expect(result?.current).toBe(123234);
        });
    });

    describe('getGroupPoliciesWhereReportCanBeCreated', () => {
        it('excludes workspaces where the current user is approve-only', () => {
            const approveOnlyPolicy = createMock<Policy>({...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), role: CONST.POLICY.ROLE.APPROVE_ONLY, pendingAction: null});
            const memberPolicy = createMock<Policy>({...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM), name: 'member', role: CONST.POLICY.ROLE.USER, pendingAction: null});
            const policies = createCollection<Policy>(
                (item) => `${ONYXKEYS.COLLECTION.POLICY}${item.id}`,
                (index) => (index === 0 ? approveOnlyPolicy : memberPolicy),
                2,
            );

            const result = getGroupPoliciesWhereReportCanBeCreated(policies, employeeEmail);
            expect(result).toHaveLength(1);
            expect(result.at(0)?.id).toBe(memberPolicy.id);
        });
    });

    describe('customUnits', () => {
        const perDiemCustomUnit = {
            name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
            customUnitID: 'ABCDEF',
            enabled: true,
            rates: {
                London: {
                    customUnitRateID: 'London',
                    name: 'London',
                },
            },
        };

        describe('getCustomUnitsForDuplication', () => {
            const perDiemUnit = {
                customUnitID: '123',
                name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                enabled: true,
                rates: {},
            };
            const otherUnit = {
                customUnitID: '456',
                name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                enabled: true,
                rates: {},
            };
            const policy: Policy = {
                ...createRandomPolicy(0),
                customUnits: {
                    [perDiemUnit.customUnitID]: perDiemUnit,
                    [otherUnit.customUnitID]: otherUnit,
                },
            };

            const policyWithoutCustomUnits: Policy = {
                ...createRandomPolicy(0),
            };

            it('returns undefined if neither option is selected', () => {
                expect(
                    getCustomUnitsForDuplication(policy, false, false, {
                        distanceCustomUnitID: otherUnit.customUnitID,
                        perDiemCustomUnitID: perDiemUnit.customUnitID,
                        rateIDsBySourceRateID: {},
                    }),
                ).toBeUndefined();
            });

            it('returns all custom units if both options are selected', () => {
                const result = getCustomUnitsForDuplication(policy, true, true, {
                    distanceCustomUnitID: otherUnit.customUnitID,
                    perDiemCustomUnitID: perDiemUnit.customUnitID,
                    rateIDsBySourceRateID: {},
                });
                expect(result).toEqual(policy.customUnits);
            });
            it.each([perDiemUnit, otherUnit])('keeps $name when the other selected custom unit is missing', (unit) => {
                // Given a workspace with only one of the two custom units.
                const source = {...policy, customUnits: {[unit.customUnitID]: unit}};

                // When both units are selected for duplication.
                const result = getCustomUnitsForDuplication(source, true, true, {
                    distanceCustomUnitID: otherUnit.customUnitID,
                    perDiemCustomUnitID: perDiemUnit.customUnitID,
                    rateIDsBySourceRateID: {},
                });

                // Then the available unit survives independently of the missing unit.
                expect(result).toEqual(source.customUnits);
            });
            it('returns only non-per-diem units if only custom units option is selected', () => {
                const result = getCustomUnitsForDuplication(policy, true, false, {
                    distanceCustomUnitID: otherUnit.customUnitID,
                    perDiemCustomUnitID: perDiemUnit.customUnitID,
                    rateIDsBySourceRateID: {},
                });
                expect(result).toEqual({[otherUnit.customUnitID]: otherUnit});
            });

            it('returns only per diem unit if only per diem option is selected', () => {
                const result = getCustomUnitsForDuplication(policy, false, true, {
                    distanceCustomUnitID: otherUnit.customUnitID,
                    perDiemCustomUnitID: perDiemUnit.customUnitID,
                    rateIDsBySourceRateID: {},
                });
                expect(result).toEqual({[perDiemUnit.customUnitID]: perDiemUnit});
            });

            it('returns undefined if customUnits is empty', () => {
                expect(
                    getCustomUnitsForDuplication(policyWithoutCustomUnits, true, true, {
                        distanceCustomUnitID: otherUnit.customUnitID,
                        perDiemCustomUnitID: perDiemUnit.customUnitID,
                        rateIDsBySourceRateID: {},
                    }),
                ).toBeUndefined();
            });

            it('gives every rate the new ID from the map, keeping its data and order', () => {
                // Given rates stored out of display order with tax metadata.
                const sourceUnit = {
                    customUnitID: 'srcDist',
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    enabled: true,
                    attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, taxEnabled: true},
                    rates: {
                        rateB: {customUnitRateID: 'rateB', name: 'New Rate 1', rate: 100, currency: 'USD', enabled: true, index: 1, attributes: {taxRateExternalID: 'tax_other'}},
                        rateA: {customUnitRateID: 'rateA', name: 'Default Rate', rate: 70, currency: 'USD', enabled: true, index: 0, attributes: {taxRateExternalID: 'tax_default'}},
                    },
                };
                const policyWithRates: Policy = {
                    ...createRandomPolicy(0),
                    customUnits: {[sourceUnit.customUnitID]: sourceUnit},
                };
                // When fresh IDs are assigned to the duplicated distance unit and its rates.
                const result = getCustomUnitsForDuplication(policyWithRates, true, false, {
                    distanceCustomUnitID: 'newDist',
                    perDiemCustomUnitID: 'newPerDiem',
                    rateIDsBySourceRateID: {rateA: 'newA', rateB: 'newB'},
                });
                // Then the original order and metadata survive under the new IDs.
                expect(result).toEqual({
                    newDist: {
                        ...sourceUnit,
                        customUnitID: 'newDist',
                        rates: {
                            newB: {customUnitRateID: 'newB', name: 'New Rate 1', rate: 100, currency: 'USD', enabled: true, index: 1, attributes: {taxRateExternalID: 'tax_other'}},
                            newA: {customUnitRateID: 'newA', name: 'Default Rate', rate: 70, currency: 'USD', enabled: true, index: 0, attributes: {taxRateExternalID: 'tax_default'}},
                        },
                    },
                });
                expect(Object.keys(result?.newDist.rates ?? {})).toEqual(['newB', 'newA']);
            });

            it('waits for Auth for a rate the map leaves out', () => {
                // Given a source rate absent from the client ID map.
                const sourceUnit = {
                    customUnitID: 'srcPerDiem',
                    name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                    enabled: true,
                    rates: {
                        rateA: {customUnitRateID: 'rateA', name: 'Paris', rate: 5000, currency: 'EUR', enabled: true},
                    },
                };
                const policyWithRates: Policy = {
                    ...createRandomPolicy(0),
                    customUnits: {[sourceUnit.customUnitID]: sourceUnit},
                };
                // When the per diem unit is duplicated with an incomplete map.
                const result = getCustomUnitsForDuplication(policyWithRates, false, true, {
                    distanceCustomUnitID: 'newDist',
                    perDiemCustomUnitID: 'newPerDiem',
                    rateIDsBySourceRateID: {},
                });
                // Then the source identity cannot leak into the duplicate while Auth assigns a new ID.
                expect(result?.newPerDiem.rates).toEqual({});
            });
        });
        describe('getRateValueWithDecimals', () => {
            it.each([
                [0, '0.00'],
                [1, '1.00'],
                [0.1, '0.10'],
                [0.12, '0.12'],
                [0.123, '0.123'],
                [0.1234, '0.1234'],
                [0.12346, '0.1235'],
                [0.12001, '0.12'],
                [0.99999, '1.00'],
                [0.1 + 0.2, '0.30'],
            ])('formats %s as %s', (value, expected) => {
                // Given a rate amount with up to four meaningful decimals or extra calculation precision
                // When preparing the raw amount for an editor
                const displayValue = getRateValueWithDecimals(value);

                // Then Classic precision is preserved without unnecessary zeros beyond two decimals
                expect(displayValue).toBe(expected);
            });

            it('leaves locale separators to the display caller', () => {
                // Given a locale whose decimal separator is a comma
                const toCommaDigit = (digit: string) => (digit === '.' ? ',' : digit);

                // When preparing the raw editor value and the localized display value
                const editorValue = getRateValueWithDecimals(0.123);
                const displayValue = getRateDisplayValue(0.123, toCommaDigit, true);

                // Then the editor receives a numeric string while the display keeps its locale separator
                expect(editorValue).toBe('0.123');
                expect(displayValue).toBe('0,123');
            });
        });

        describe('areRateAmountsEqual', () => {
            it.each<[string | number, string | number, boolean]>([
                ['0.1', '0.10', true],
                ['0.1', '0.1000', true],
                [0.1, '0.1000', true],
                ['0.1000', 0.1, true],
                [0.1 + 0.2, '0.3000', true],
                ['0.12344', '0.1234', true],
                ['', 0, true],
                ['0.1000', '0.1001', false],
                ['0.1234', '0.1235', false],
            ])('compares %s and %s as %s at editor precision', (firstAmount, secondAmount, expected) => {
                // Given saved and entered amounts with different padding or calculation precision
                // When deciding whether an editor should persist a change
                const areEqual = areRateAmountsEqual(firstAmount, secondAmount);

                // Then formatting differences are ignored without losing meaningful fourth-decimal changes
                expect(areEqual).toBe(expected);
            });
        });

        describe('getRateDisplayValue', () => {
            it('should return an empty string for NaN', () => {
                // This deliberately malformed string exercises the runtime NaN guard while preserving the production return type.
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The invalid string is the scenario under test.
                const rate = getRateDisplayValue('invalid' as unknown as Parameters<typeof getRateDisplayValue>[0], toLocaleDigitMock);
                expect(rate).toEqual('');
            });

            describe('withDecimals = false', () => {
                it('should return integer value as is', () => {
                    const rate = getRateDisplayValue(100, toLocaleDigitMock);
                    expect(rate).toEqual('100');
                });

                it('should return non-integer value as is', () => {
                    const rate = getRateDisplayValue(10.5, toLocaleDigitMock);
                    expect(rate).toEqual('10.5');
                });
            });

            describe('withDecimals = true', () => {
                it('should return integer value with 2 trailing zeros', () => {
                    const rate = getRateDisplayValue(10, toLocaleDigitMock, true);
                    expect(rate).toEqual('10.00');
                });

                it('should return non-integer value with up to 2 trailing zeros', () => {
                    const rate = getRateDisplayValue(10.5, toLocaleDigitMock, true);
                    expect(rate).toEqual('10.50');
                });

                it('should return non-integer value with 4 decimals as is', () => {
                    const rate = getRateDisplayValue(10.5312, toLocaleDigitMock, true);
                    expect(rate).toEqual('10.5312');
                });

                it('should return non-integer value with 3 decimals as is', () => {
                    const rate = getRateDisplayValue(10.531, toLocaleDigitMock, true);
                    expect(rate).toEqual('10.531');
                });

                it('should return non-integer value with 4+ decimals cut to 4', () => {
                    const rate = getRateDisplayValue(10.53135, toLocaleDigitMock, true);
                    expect(rate).toEqual('10.5313');
                });
            });
        });

        describe('getUnitRateValue', () => {
            it('should return an empty string for NaN', () => {
                // This deliberately malformed string exercises the runtime NaN guard while preserving the production return type.
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The invalid rate is the scenario under test.
                const rate = getUnitRateValue(toLocaleDigitMock, {rate: 'invalid' as unknown as NonNullable<Parameters<typeof getUnitRateValue>[1]>['rate']});
                expect(rate).toEqual('');
            });

            describe('withDecimals = false', () => {
                it('should return value divisible by 100 with no decimal places', () => {
                    const rate = getUnitRateValue(toLocaleDigitMock, {rate: 100});
                    expect(rate).toEqual('1');
                });

                it('should return non-integer value as is divided by 100', () => {
                    const rate = getUnitRateValue(toLocaleDigitMock, {rate: 11.11});
                    expect(rate).toEqual('0.1111');
                });
            });

            describe('withDecimals = true', () => {
                it('should return value divisible by 100 with 2 decimal places', () => {
                    const rate = getUnitRateValue(toLocaleDigitMock, {rate: 100}, true);
                    expect(rate).toEqual('1.00');
                });

                it('should return non-integer value as is divided by 100', () => {
                    const rate = getUnitRateValue(toLocaleDigitMock, {rate: 11.11}, true);
                    expect(rate).toEqual('0.1111');
                });
            });
        });

        describe('isPerDiemEnabled', () => {
            it('returns true when arePerDiemRatesEnabled is explicitly true', () => {
                const policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), arePerDiemRatesEnabled: true, customUnits: {}};
                expect(isPerDiemEnabled(policy)).toBe(true);
            });

            it('returns false when arePerDiemRatesEnabled is explicitly false, ignoring the configured custom unit', () => {
                const policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), arePerDiemRatesEnabled: false, customUnits: {ABCDEF: perDiemCustomUnit}};
                expect(isPerDiemEnabled(policy)).toBe(false);
            });

            it('infers true from an enabled per diem custom unit when the flag is missing', () => {
                const policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), arePerDiemRatesEnabled: undefined, customUnits: {ABCDEF: perDiemCustomUnit}};
                expect(isPerDiemEnabled(policy)).toBe(true);
            });

            it('returns false when the flag is missing and the per diem custom unit is disabled', () => {
                const policy = {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                    arePerDiemRatesEnabled: undefined,
                    customUnits: {ABCDEF: {...perDiemCustomUnit, enabled: false}},
                };
                expect(isPerDiemEnabled(policy)).toBe(false);
            });

            it('returns false when the flag is missing and there is no per diem custom unit', () => {
                const policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), arePerDiemRatesEnabled: undefined, customUnits: {}};
                expect(isPerDiemEnabled(policy)).toBe(false);
            });
        });

        describe('isPerDiemEligiblePolicy', () => {
            it('returns true for a control policy with arePerDiemRatesEnabled explicitly true', () => {
                const policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), arePerDiemRatesEnabled: true, customUnits: {}};
                expect(isPerDiemEligiblePolicy(policy)).toBe(true);
            });

            it('returns true for a control policy whose flag is missing but has an enabled per diem custom unit', () => {
                const policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), arePerDiemRatesEnabled: undefined, customUnits: {ABCDEF: perDiemCustomUnit}};
                expect(isPerDiemEligiblePolicy(policy)).toBe(true);
            });

            it('returns false for a collect policy even when per diem is enabled', () => {
                const policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), arePerDiemRatesEnabled: true, customUnits: {ABCDEF: perDiemCustomUnit}};
                expect(isPerDiemEligiblePolicy(policy)).toBe(false);
            });

            it('returns false for a submit policy even when per diem is enabled', () => {
                const policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.SUBMIT), arePerDiemRatesEnabled: true, customUnits: {ABCDEF: perDiemCustomUnit}};
                expect(isPerDiemEligiblePolicy(policy)).toBe(false);
            });

            it('returns false for a control policy with per diem explicitly disabled', () => {
                const policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), arePerDiemRatesEnabled: false, customUnits: {ABCDEF: perDiemCustomUnit}};
                expect(isPerDiemEligiblePolicy(policy)).toBe(false);
            });

            it('returns false for an undefined policy', () => {
                expect(isPerDiemEligiblePolicy(undefined)).toBe(false);
            });
        });

        describe('getPolicyByCustomUnitID', () => {
            const transactionWithPerDiemUnit: Transaction = {
                ...createRandomTransaction(0),
                comment: {customUnit: {customUnitID: 'ABCDEF'}},
            };

            it('resolves the policy with the matching custom unit when arePerDiemRatesEnabled is missing', () => {
                const policies: OnyxCollection<Policy> = {
                    corporate: {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), arePerDiemRatesEnabled: undefined, customUnits: {ABCDEF: perDiemCustomUnit}},
                };
                expect(getPolicyByCustomUnitID(transactionWithPerDiemUnit, policies)?.id).toBe('1');
            });

            it('does not resolve a policy where per diem was explicitly disabled', () => {
                const policies: OnyxCollection<Policy> = {
                    corporate: {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), arePerDiemRatesEnabled: false, customUnits: {ABCDEF: perDiemCustomUnit}},
                };
                expect(getPolicyByCustomUnitID(transactionWithPerDiemUnit, policies)).toBeUndefined();
            });
        });
    });

    describe('approvals', () => {
        describe('getApprovalWorkflow', () => {
            it('should return the optional approval mode for a personal policy', () => {
                // Given a personal policy that has the advanced approval mode stored on it
                const policy = createMock<Policy>({type: CONST.POLICY.TYPE.PERSONAL, approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED});

                // When the approval workflow is read
                // Then it is optional, because personal policies never require approval
                expect(getApprovalWorkflow(policy)).toBe(CONST.POLICY.APPROVAL_MODE.OPTIONAL);
            });

            it('should return the approval mode set on a group policy', () => {
                // Given a group policy that uses the basic approval mode
                const policy = createMock<Policy>({type: CONST.POLICY.TYPE.TEAM, approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC});

                // When the approval workflow is read
                // Then the policy's own approval mode is returned
                expect(getApprovalWorkflow(policy)).toBe(CONST.POLICY.APPROVAL_MODE.BASIC);
            });

            it('should default to the advanced approval mode when a group policy has no approval mode', () => {
                // Given a group policy without an approval mode
                const policy = createMock<Policy>({type: CONST.POLICY.TYPE.CORPORATE});

                // When the approval workflow is read
                // Then it falls back to advanced approvals
                expect(getApprovalWorkflow(policy)).toBe(CONST.POLICY.APPROVAL_MODE.ADVANCED);
            });

            it('should default to the advanced approval mode when the policy is undefined', () => {
                // Given no policy
                // When the approval workflow is read
                // Then it falls back to advanced approvals
                expect(getApprovalWorkflow(undefined)).toBe(CONST.POLICY.APPROVAL_MODE.ADVANCED);
            });
        });

        describe('getDefaultApprover', () => {
            it('should return the policy approver when one is set', () => {
                // Given a policy whose approver is someone other than the owner
                const policy = createMock<Policy>({approver: approverEmail, owner: 'owner@test.com'});

                // When the default approver is read
                // Then the approver wins over the owner
                expect(getDefaultApprover(policy)).toBe(approverEmail);
            });

            it('should fall back to the policy owner when there is no approver', () => {
                // Given a policy with an owner but no approver
                const policy = createMock<Policy>({owner: 'owner@test.com'});

                // When the default approver is read
                // Then the owner is used
                expect(getDefaultApprover(policy)).toBe('owner@test.com');
            });

            it('should fall back to the policy owner when the approver is an empty string', () => {
                // Given a policy whose approver was cleared to an empty string
                const policy = createMock<Policy>({approver: '', owner: 'owner@test.com'});

                // When the default approver is read
                // Then the empty approver is skipped and the owner is used
                expect(getDefaultApprover(policy)).toBe('owner@test.com');
            });

            it('should return an empty string when the policy has no approver or owner', () => {
                // Given a policy with neither an approver nor an owner, and no policy at all
                const policy = createMock<Policy>({});

                // When the default approver is read
                // Then there is no one to fall back to
                expect(getDefaultApprover(policy)).toBe('');
                expect(getDefaultApprover(undefined)).toBe('');
            });
        });

        describe('getRuleApprovers', () => {
            const policy = createMock<Policy>({type: CONST.POLICY.TYPE.CORPORATE, rules});
            const expenseReport: Report = {
                ...createRandomReport(0, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            beforeEach(() => {
                wrapOnyxWithWaitForBatchedUpdates(Onyx);
            });
            afterEach(async () => {
                await Onyx.clear();
                await waitForBatchedUpdatesWithAct();
            });

            it('should return no approvers when the report has no transactions', () => {
                // Given an expense report with no transactions in Onyx
                // When the rule approvers are read
                // Then there is no transaction to match a rule against
                expect(getRuleApprovers(policy, expenseReport)).toEqual([]);
            });

            it('should return no approvers when the policy has no approval rules', async () => {
                // Given a report whose transaction has a category and tag, on a policy without approval rules
                const transaction: Transaction = {...createRandomTransaction(0), category: 'cat1', tag: 'tag1', reportID: expenseReport.reportID};
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);

                // When the rule approvers are read
                // Then nothing matches, because there are no rules
                expect(getRuleApprovers(createMock<Policy>({type: CONST.POLICY.TYPE.CORPORATE}), expenseReport)).toEqual([]);
            });

            it('should put category approvers before tag approvers', async () => {
                // Given an earlier transaction that only matches a tag rule and a later one that only matches a category rule
                const tagTransaction: Transaction = {...createRandomTransaction(0), category: '', tag: 'tag1', created: '2025-01-01', reportID: expenseReport.reportID};
                const categoryTransaction: Transaction = {...createRandomTransaction(1), category: 'cat1', tag: '', created: '2025-01-02', reportID: expenseReport.reportID};
                const transactionData: TransactionCollectionDataSet = {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${tagTransaction.transactionID}`]: tagTransaction,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${categoryTransaction.transactionID}`]: categoryTransaction,
                };
                await Onyx.multiSet({...transactionData});

                // When the rule approvers are read
                // Then the category approver comes first even though its transaction is newer, because category approvers are prioritized
                expect(getRuleApprovers(policy, expenseReport)).toEqual(['categoryapprover1@test.com', 'tagapprover1@test.com']);
            });

            it('should order approvers of the same kind by transaction created date', async () => {
                // Given two transactions matching different category rules, where the cat2 transaction is the newer one
                const newerTransaction: Transaction = {...createRandomTransaction(0), category: 'cat2', tag: '', created: '2025-01-02', reportID: expenseReport.reportID};
                const olderTransaction: Transaction = {...createRandomTransaction(1), category: 'cat1', tag: '', created: '2025-01-01', reportID: expenseReport.reportID};
                const transactionData: TransactionCollectionDataSet = {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${newerTransaction.transactionID}`]: newerTransaction,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${olderTransaction.transactionID}`]: olderTransaction,
                };
                await Onyx.multiSet({...transactionData});

                // When the rule approvers are read
                // Then the approver of the older transaction comes first
                expect(getRuleApprovers(policy, expenseReport)).toEqual(['categoryapprover1@test.com', 'categoryapprover2@test.com']);
            });

            it('should return each approver only once', async () => {
                // Given two transactions whose categories (cat1 and cat3) both route to the same approver
                const transaction1: Transaction = {...createRandomTransaction(0), category: 'cat1', tag: '', created: '2025-01-01', reportID: expenseReport.reportID};
                const transaction2: Transaction = {...createRandomTransaction(1), category: 'cat3', tag: '', created: '2025-01-02', reportID: expenseReport.reportID};
                const transactionData: TransactionCollectionDataSet = {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction1.transactionID}`]: transaction1,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction2.transactionID}`]: transaction2,
                };
                await Onyx.multiSet({...transactionData});

                // When the rule approvers are read
                // Then the shared approver is listed once
                expect(getRuleApprovers(policy, expenseReport)).toEqual(['categoryapprover1@test.com']);
            });

            it('should use the first rule when several rules match the same category or tag', async () => {
                // Given two rules for the same category and two for the same tag, where only the first of each should apply,
                // plus a rule whose condition isn't a match so it never applies
                const matches = CONST.POLICY.RULE_CONDITIONS.MATCHES;
                const duplicateRulesPolicy = createMock<Policy>({
                    type: CONST.POLICY.TYPE.CORPORATE,
                    rules: {
                        approvalRules: [
                            {approver: 'notmatching@test.com', applyWhen: [{condition: 'contains', field: CONST.POLICY.FIELDS.CATEGORY, value: 'cat1'}]},
                            {approver: 'firstcategory@test.com', applyWhen: [{condition: matches, field: CONST.POLICY.FIELDS.CATEGORY, value: 'cat1'}]},
                            {approver: 'secondcategory@test.com', applyWhen: [{condition: matches, field: CONST.POLICY.FIELDS.CATEGORY, value: 'cat1'}]},
                            {approver: 'firsttag@test.com', applyWhen: [{condition: matches, field: CONST.POLICY.FIELDS.TAG, value: 'tag1'}]},
                            {approver: 'secondtag@test.com', applyWhen: [{condition: matches, field: CONST.POLICY.FIELDS.TAG, value: 'tag1'}]},
                        ],
                    },
                });
                const transaction: Transaction = {...createRandomTransaction(0), category: 'cat1', tag: 'tag1', reportID: expenseReport.reportID};
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);

                // When the rule approvers are read
                // Then the first matching rule of each kind wins, like the per-transaction rule lookups always did
                expect(getRuleApprovers(duplicateRulesPolicy, expenseReport)).toEqual(['firstcategory@test.com', 'firsttag@test.com']);
            });
        });

        describe('getSubmitToAccountID', () => {
            beforeEach(() => {
                wrapOnyxWithWaitForBatchedUpdates(Onyx);
                Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);
            });
            afterEach(async () => {
                await Onyx.clear();
                await waitForBatchedUpdatesWithAct();
            });
            describe('Has no rule approver', () => {
                it('should return the policy approver/owner if the policy use the basic workflow', () => {
                    const policy: Policy = {
                        ...createRandomPolicy(0),
                        approver: 'owner@test.com',
                        owner: 'owner@test.com',
                        type: CONST.POLICY.TYPE.TEAM,
                        approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                    };
                    const expenseReport: Report = {
                        ...createRandomReport(0, undefined),
                        ownerAccountID: employeeAccountID,
                        type: CONST.REPORT.TYPE.EXPENSE,
                    };
                    expect(getSubmitToAccountID(policy, expenseReport, employeeEmail, undefined, personalDetailsByLogins)).toBe(ownerAccountID);
                });
                it('should return the policy approver/owner if the policy use the optional workflow', () => {
                    const policy: Policy = {
                        ...createRandomPolicy(0),
                        approver: 'owner@test.com',
                        owner: 'owner@test.com',
                        type: CONST.POLICY.TYPE.TEAM,
                        approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                    };
                    const expenseReport: Report = {
                        ...createRandomReport(0, undefined),
                        ownerAccountID: employeeAccountID,
                        type: CONST.REPORT.TYPE.EXPENSE,
                    };
                    expect(getSubmitToAccountID(policy, expenseReport, employeeEmail, undefined, personalDetailsByLogins)).toBe(ownerAccountID);
                });
                it('should return the employee submitsTo if the policy use the advance workflow', () => {
                    const policy: Policy = {
                        ...createRandomPolicy(0),
                        approver: 'owner@test.com',
                        owner: 'owner@test.com',
                        employeeList,
                        type: CONST.POLICY.TYPE.CORPORATE,
                        approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    };
                    const expenseReport: Report = {
                        ...createRandomReport(0, undefined),
                        ownerAccountID: employeeAccountID,
                        type: CONST.REPORT.TYPE.EXPENSE,
                    };
                    expect(getSubmitToAccountID(policy, expenseReport, employeeEmail, undefined, personalDetailsByLogins)).toBe(adminAccountID);
                });
            });
            describe('Has category/tag approver', () => {
                it('should return the first category approver if has any transaction category match with category approver rule', async () => {
                    const policy: Policy = {
                        ...createRandomPolicy(0),
                        approver: 'owner@test.com',
                        owner: 'owner@test.com',
                        type: CONST.POLICY.TYPE.CORPORATE,
                        employeeList,
                        rules,
                        approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    };
                    const expenseReport: Report = {
                        ...createRandomReport(0, undefined),
                        ownerAccountID: employeeAccountID,
                        type: CONST.REPORT.TYPE.EXPENSE,
                    };
                    const transaction1: Transaction = {
                        ...createRandomTransaction(0),
                        category: 'cat1',
                        reportID: expenseReport.reportID,
                    };
                    const transaction2: Transaction = {
                        ...createRandomTransaction(1),
                        category: '',
                        reportID: expenseReport.reportID,
                    };
                    const transactionData: TransactionCollectionDataSet = {
                        [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction1.transactionID}`]: transaction1,
                        [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction2.transactionID}`]: transaction2,
                    };
                    await Onyx.multiSet({...transactionData});
                    expect(getSubmitToAccountID(policy, expenseReport, employeeEmail, undefined, personalDetailsByLogins)).toBe(categoryApprover1AccountID);
                });
                it('should return default approver if rule approver is submitter and prevent self approval is enabled', async () => {
                    const policy: Policy = {
                        ...createRandomPolicy(0),
                        approver: 'owner@test.com',
                        owner: 'owner@test.com',
                        type: CONST.POLICY.TYPE.CORPORATE,
                        employeeList,
                        rules,
                        preventSelfApproval: true,
                        approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    };
                    const expenseReport: Report = {
                        ...createRandomReport(0, undefined),
                        ownerAccountID: categoryApprover1AccountID,
                        type: CONST.REPORT.TYPE.EXPENSE,
                    };
                    const transaction: Transaction = {
                        ...createRandomTransaction(0),
                        category: 'cat1',
                        reportID: expenseReport.reportID,
                        tag: '',
                    };

                    await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
                    expect(getSubmitToAccountID(policy, expenseReport, categoryApprover1Email, undefined, personalDetailsByLogins)).toBe(adminAccountID);
                });
                it('should return the category approver of the first transaction sorted by created if we have many transaction categories match with the category approver rule', async () => {
                    const policy: Policy = {
                        ...createRandomPolicy(0),
                        approver: 'owner@test.com',
                        owner: 'owner@test.com',
                        type: CONST.POLICY.TYPE.CORPORATE,
                        employeeList,
                        rules,
                        approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    };
                    const expenseReport: Report = {
                        ...createRandomReport(0, undefined),
                        ownerAccountID: employeeAccountID,
                        type: CONST.REPORT.TYPE.EXPENSE,
                    };
                    const transaction1: Transaction = {
                        ...createRandomTransaction(0),
                        category: 'cat1',
                        created: testDate,
                        reportID: expenseReport.reportID,
                    };
                    const transaction2: Transaction = {
                        ...createRandomTransaction(1),
                        category: 'cat2',
                        created: DateUtils.subtractMillisecondsFromDateTime(testDate, 1),
                        reportID: expenseReport.reportID,
                    };
                    const transactionData: TransactionCollectionDataSet = {
                        [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction1.transactionID}`]: transaction1,
                        [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction2.transactionID}`]: transaction2,
                    };
                    await Onyx.multiSet({...transactionData});
                    expect(getSubmitToAccountID(policy, expenseReport, employeeEmail, undefined, personalDetailsByLogins)).toBe(categoryApprover2AccountID);
                });
                it('should return the first rule approver who is not the current submitter', async () => {
                    const policy: Policy = {
                        ...createRandomPolicy(0),
                        approver: 'owner@test.com',
                        owner: 'owner@test.com',
                        type: CONST.POLICY.TYPE.CORPORATE,
                        employeeList,
                        rules,
                        approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    };
                    const expenseReport: Report = {
                        ...createRandomReport(0, undefined),
                        ownerAccountID: categoryApprover1AccountID,
                        type: CONST.REPORT.TYPE.EXPENSE,
                    };
                    const transaction1: Transaction = {
                        ...createRandomTransaction(0),
                        category: 'cat1',
                        reportID: expenseReport.reportID,
                        tag: '',
                        created: DateUtils.subtractMillisecondsFromDateTime(testDate, 2),
                    };

                    const transaction2: Transaction = {
                        ...createRandomTransaction(1),
                        category: 'cat3',
                        reportID: expenseReport.reportID,
                        tag: '',
                        created: DateUtils.subtractMillisecondsFromDateTime(testDate, 1),
                    };

                    const transaction3: Transaction = {
                        ...createRandomTransaction(2),
                        category: '',
                        reportID: expenseReport.reportID,
                        tag: 'tag1',
                        created: testDate,
                    };

                    const transactionData: TransactionCollectionDataSet = {
                        [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction1.transactionID}`]: transaction1,
                        [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction2.transactionID}`]: transaction2,
                        [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction3.transactionID}`]: transaction3,
                    };
                    await Onyx.multiSet({...transactionData});

                    expect(getSubmitToAccountID(policy, expenseReport, categoryApprover1Email, undefined, personalDetailsByLogins)).toBe(tagApprover1AccountID);
                });
                describe('Has no transaction match with the category approver rule', () => {
                    it('should return the first tag approver if has any transaction tag match with with the tag approver rule ', async () => {
                        const policy: Policy = {
                            ...createRandomPolicy(0),
                            approver: 'owner@test.com',
                            owner: 'owner@test.com',
                            type: CONST.POLICY.TYPE.CORPORATE,
                            employeeList,
                            rules,
                            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                        };
                        const expenseReport: Report = {
                            ...createRandomReport(0, undefined),
                            ownerAccountID: employeeAccountID,
                            type: CONST.REPORT.TYPE.EXPENSE,
                        };
                        const transaction1: Transaction = {
                            ...createRandomTransaction(0),
                            category: '',
                            tag: 'tag1',
                            created: testDate,
                            reportID: expenseReport.reportID,
                        };
                        const transaction2: Transaction = {
                            ...createRandomTransaction(1),
                            category: '',
                            tag: '',
                            created: DateUtils.subtractMillisecondsFromDateTime(testDate, 1),
                            reportID: expenseReport.reportID,
                        };
                        const transactionData: TransactionCollectionDataSet = {
                            [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction1.transactionID}`]: transaction1,
                            [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction2.transactionID}`]: transaction2,
                        };
                        await Onyx.multiSet({...transactionData});
                        expect(getSubmitToAccountID(policy, expenseReport, employeeEmail, undefined, personalDetailsByLogins)).toBe(tagApprover1AccountID);
                    });
                    it('should return the tag approver of the first transaction sorted by created if we have many transaction tags match with the tag approver rule', async () => {
                        const policy: Policy = {
                            ...createRandomPolicy(0),
                            approver: 'owner@test.com',
                            owner: 'owner@test.com',
                            type: CONST.POLICY.TYPE.CORPORATE,
                            employeeList,
                            rules,
                            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                        };
                        const expenseReport: Report = {
                            ...createRandomReport(0, undefined),
                            ownerAccountID: employeeAccountID,
                            type: CONST.REPORT.TYPE.EXPENSE,
                        };
                        const transaction1: Transaction = {
                            ...createRandomTransaction(0),
                            category: '',
                            tag: 'tag1',
                            created: testDate,
                            reportID: expenseReport.reportID,
                        };
                        const transaction2: Transaction = {
                            ...createRandomTransaction(1),
                            category: '',
                            tag: 'tag2',
                            created: DateUtils.subtractMillisecondsFromDateTime(testDate, 1),
                            reportID: expenseReport.reportID,
                        };
                        const transactionData: TransactionCollectionDataSet = {
                            [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction1.transactionID}`]: transaction1,
                            [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction2.transactionID}`]: transaction2,
                        };
                        await Onyx.multiSet({...transactionData});
                        expect(getSubmitToAccountID(policy, expenseReport, employeeEmail, undefined, personalDetailsByLogins)).toBe(tagApprover2AccountID);
                    });
                });
            });
        });
        describe('getSubmitReportManagerAccountID', () => {
            beforeEach(() => {
                wrapOnyxWithWaitForBatchedUpdates(Onyx);
                Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);
            });
            afterEach(async () => {
                await Onyx.clear();
                await waitForBatchedUpdatesWithAct();
            });
            it('should return undefined for an advanced policy where the submitter is missing from the employee list, even if the report has a valid managerID', () => {
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    approver: 'owner@test.com',
                    owner: 'owner@test.com',
                    // The submitter isn't in the employee list, which is the case for reports migrated from Expensify Classic.
                    employeeList: {},
                    type: CONST.POLICY.TYPE.CORPORATE,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                };
                const expenseReport: Report = {
                    ...createRandomReport(0, undefined),
                    ownerAccountID: employeeAccountID,
                    // The stale Classic-era manager stamped on the migrated report.
                    managerID: categoryApprover1AccountID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                };
                expect(getSubmitReportManagerAccountID(policy, expenseReport, employeeEmail, undefined, personalDetailsByLogins)).toBeUndefined();
            });
            it('should return the known approver accountID when the policy route is reliable', () => {
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    approver: 'owner@test.com',
                    owner: 'owner@test.com',
                    employeeList,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                };
                const expenseReport: Report = {
                    ...createRandomReport(0, undefined),
                    ownerAccountID: employeeAccountID,
                    managerID: categoryApprover1AccountID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                };
                expect(getSubmitReportManagerAccountID(policy, expenseReport, employeeEmail, undefined, personalDetailsByLogins)).toBe(adminAccountID);
            });
            it('should return undefined instead of a generated accountID when the approver is missing from personal details', () => {
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    approver: 'owner@test.com',
                    owner: 'owner@test.com',
                    employeeList: {
                        [employeeEmail]: {
                            email: employeeEmail,
                            role: 'user',
                            submitsTo: 'unknown@test.com',
                        },
                        // The approver is still a policy member, so the submit-to route stays put instead of falling back to the default approver.
                        'unknown@test.com': {
                            email: 'unknown@test.com',
                            role: 'user',
                        },
                    },
                    type: CONST.POLICY.TYPE.CORPORATE,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                };
                const expenseReport: Report = {
                    ...createRandomReport(0, undefined),
                    ownerAccountID: employeeAccountID,
                    managerID: categoryApprover1AccountID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                };
                expect(getSubmitReportManagerAccountID(policy, expenseReport, employeeEmail, undefined, personalDetailsByLogins)).toBeUndefined();
            });
        });

        describe('isSubmittingToSelf', () => {
            it('should return true if the owner submits to themselves in the advanced workflow', () => {
                // Given an advanced workflow policy where the employee submits to themselves
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    type: CONST.POLICY.TYPE.CORPORATE,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    employeeList: {
                        [employeeEmail]: {
                            email: employeeEmail,
                            submitsTo: employeeEmail,
                        },
                    },
                };
                const expenseReport: Report = {
                    ...createRandomReport(0, undefined),
                    ownerAccountID: employeeAccountID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                };

                // When checking whether the employee's report is submitted to self
                // Then it should be true because the submit-to email is the owner's login
                expect(isSubmittingToSelf(policy, expenseReport, employeeEmail, undefined)).toBe(true);
            });

            it('should return true if the owner is the default approver in the basic workflow', () => {
                // Given a basic workflow policy where the report owner is the policy approver
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    type: CONST.POLICY.TYPE.TEAM,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                    approver: adminEmail,
                    owner: adminEmail,
                };
                const expenseReport: Report = {
                    ...createRandomReport(0, undefined),
                    ownerAccountID: adminAccountID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                };

                // When checking whether the admin's report is submitted to self
                // Then it should be true because the default approver is the owner
                expect(isSubmittingToSelf(policy, expenseReport, adminEmail, undefined)).toBe(true);
            });

            it('should return false if the owner submits to someone else', () => {
                // Given an advanced workflow policy where the employee submits to the admin
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    type: CONST.POLICY.TYPE.CORPORATE,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    employeeList,
                };
                const expenseReport: Report = {
                    ...createRandomReport(0, undefined),
                    ownerAccountID: employeeAccountID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                };

                // When checking whether the employee's report is submitted to self
                // Then it should be false because the report is submitted to the admin
                expect(isSubmittingToSelf(policy, expenseReport, employeeEmail, undefined)).toBe(false);
            });

            it('should return false if the owner login is missing', () => {
                // Given a policy with no approver and no owner, so the submit-to email resolves to an empty string
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    type: CONST.POLICY.TYPE.TEAM,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                    approver: undefined,
                    owner: '',
                };
                const expenseReport: Report = {
                    ...createRandomReport(0, undefined),
                    type: CONST.REPORT.TYPE.EXPENSE,
                };

                // When checking with an empty or undefined owner login
                // Then it should be false because an unresolved owner can't be submitting to self, even when both values are empty
                expect(isSubmittingToSelf(policy, expenseReport, '', undefined)).toBe(false);
                expect(isSubmittingToSelf(policy, expenseReport, undefined, undefined)).toBe(false);
            });
        });

        describe('getManagerAccountID', () => {
            it('should return default approver for personal workspaces', () => {
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    type: CONST.POLICY.TYPE.PERSONAL,
                    approver: categoryApprover1Email,
                };
                const result = getManagerAccountID(policy, '', undefined, personalDetailsByLogins);

                expect(result).toBe(categoryApprover1AccountID);
            });

            it('should return -1 if there is no employee or default approver', () => {
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    type: CONST.POLICY.TYPE.TEAM,
                    approvalMode: undefined,
                    approver: undefined,
                    owner: '',
                };

                const result = getManagerAccountID(policy, '', undefined, personalDetailsByLogins);

                expect(result).toBe(-1);
            });

            it('should return submitsTo account ID', () => {
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    type: CONST.POLICY.TYPE.TEAM,
                    approvalMode: undefined,
                    employeeList: {
                        [employeeEmail]: {
                            email: employeeEmail,
                            submitsTo: adminEmail,
                        },
                    },
                };

                const result = getManagerAccountID(policy, employeeEmail, undefined, personalDetailsByLogins);

                expect(result).toBe(adminAccountID);
            });

            it('should return submitsTo email from workspace approval config', () => {
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    type: CONST.POLICY.TYPE.TEAM,
                    approvalMode: undefined,
                    employeeList: {
                        [adminEmail]: {
                            email: adminEmail,
                        },
                        [employeeEmail]: {
                            email: employeeEmail,
                            submitsTo: adminEmail,
                        },
                    },
                };
                const report: Report = {
                    ...createRandomReport(0, undefined),
                    ownerAccountID: employeeAccountID,
                };

                expect(getSubmitToEmail(policy, report, employeeEmail, undefined)).toBe(adminEmail);
            });

            it('should return the default approver', () => {
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    type: CONST.POLICY.TYPE.TEAM,
                    approvalMode: undefined,
                    approver: categoryApprover1Email,
                };

                const result = getManagerAccountID(policy, '', undefined, personalDetailsByLogins);

                expect(result).toBe(categoryApprover1AccountID);
            });
        });

        describe('isWorkflowApprover', () => {
            const buildAdvancedPolicy = (): Policy => ({
                ...createRandomPolicy(0),
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: approverEmail,
                employeeList: {
                    [employeeEmail]: {email: employeeEmail, submitsTo: adminEmail},
                    [adminEmail]: {email: adminEmail},
                },
            });

            it('should return true when the user is the owner submitsTo', () => {
                // Given an advanced workflow where the employee submits to the admin
                const policy = buildAdvancedPolicy();

                // When checking whether the admin is the employee's workflow approver
                const result = isWorkflowApprover(policy, employeeEmail, undefined, 0, adminEmail);

                // Then it is true, because the admin is who the report is submitted to
                expect(result).toBe(true);
            });

            it('should return false when the user is not the owner submitsTo', () => {
                // Given an advanced workflow where the employee submits to the admin
                const policy = buildAdvancedPolicy();

                // When checking whether someone else is the employee's workflow approver
                const result = isWorkflowApprover(policy, employeeEmail, undefined, 0, categoryApprover1Email);

                // Then it is false, because the report isn't submitted to them
                expect(result).toBe(false);
            });

            it('should return false when the owner login is unresolved, even for the default approver', () => {
                // Given an advanced workflow whose default approver is the approver
                const policy = buildAdvancedPolicy();

                // When the owner's login isn't known yet
                const result = isWorkflowApprover(policy, undefined, undefined, 0, approverEmail);

                // Then it is false, because without the owner the manager would fall back to the default approver and
                // wrongly grant approver rights to them
                expect(result).toBe(false);
            });

            it('should return false when the user email is missing, even when no manager resolves', () => {
                // Given a policy where the owner has no employee entry and there is no default approver, so the manager
                // email resolves to an empty string
                const policy: Policy = {...buildAdvancedPolicy(), approver: undefined, owner: '', employeeList: {}};

                // When the user's email isn't known
                const result = isWorkflowApprover(policy, employeeEmail, undefined, 0, '');

                // Then it is false, because an empty email must never match an empty manager email
                expect(result).toBe(false);
            });

            it('should return false on a Submit & Close policy', () => {
                // Given a Submit & Close policy, where reports have no approver, even though the employee's submitsTo is
                // still set to the admin
                const policy: Policy = {...buildAdvancedPolicy(), approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL};

                // When checking whether the admin is the employee's workflow approver
                const result = isWorkflowApprover(policy, employeeEmail, undefined, 0, adminEmail);

                // Then it is false, because nobody approves reports on this policy
                expect(result).toBe(false);
            });
        });

        describe('approval workflow rules', () => {
            const policyID = 'RULES_POLICY_1';
            const submitFilter = {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: [employeeEmail]};

            const buildRule = (rule: ApprovalWorkflowRule): Rule => ({...rule, scope: CONST.RULES.SCOPE.POLICY, scopeID: policyID});

            const submitRule: ApprovalWorkflowRule = {
                triggers: {'1': CONST.RULES.TRIGGERS.REPORT_SUBMIT},
                filters: submitFilter,
                actions: {'1': {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: adminEmail}},
            };

            // After the admin approves, an under-limit report continues to the approver and an over-limit one is
            // escalated to the category approver instead.
            const underLimitRule: ApprovalWorkflowRule = {
                triggers: {'1': CONST.RULES.TRIGGERS.REPORT_APPROVE},
                filters: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                    left: submitFilter,
                    right: {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                        left: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.TO, right: adminEmail},
                        right: {operator: CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, right: 10000},
                    },
                },
                actions: {'1': {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: approverEmail}},
            };
            const overLimitRule: ApprovalWorkflowRule = {
                triggers: {'1': CONST.RULES.TRIGGERS.REPORT_APPROVE},
                filters: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                    left: submitFilter,
                    right: {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                        left: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.TO, right: adminEmail},
                        right: {operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, right: 10000},
                    },
                },
                actions: {'1': {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: categoryApprover1Email}},
            };
            const terminalRule: ApprovalWorkflowRule = {
                triggers: {'1': CONST.RULES.TRIGGERS.REPORT_APPROVE},
                filters: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                    left: submitFilter,
                    right: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.TO, right: approverEmail},
                },
                actions: {'1': {name: CONST.RULES.ACTIONS.APPROVE_REPORT}},
            };

            // A workspace whose employeeList still points somewhere else, so a rule-driven answer is distinguishable
            // from the legacy fallback.
            const policy: Policy = {
                ...createRandomPolicy(0),
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: categoryApprover1Email,
                employeeList: {
                    [employeeEmail]: {email: employeeEmail, submitsTo: categoryApprover1Email},
                },
            };

            const rulesCollection: OnyxCollection<Rule> = {
                [`${ONYXKEYS.COLLECTION.RULE}1`]: buildRule(submitRule),
                [`${ONYXKEYS.COLLECTION.RULE}2`]: buildRule(underLimitRule),
                [`${ONYXKEYS.COLLECTION.RULE}3`]: buildRule(overLimitRule),
                [`${ONYXKEYS.COLLECTION.RULE}4`]: buildRule(terminalRule),
            };

            beforeEach(async () => {
                wrapOnyxWithWaitForBatchedUpdates(Onyx);
                await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);
                await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}1` as const, buildRule(submitRule));
                await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}2` as const, buildRule(underLimitRule));
                await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}3` as const, buildRule(overLimitRule));
                await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}4` as const, buildRule(terminalRule));
                await waitForBatchedUpdatesWithAct();
            });
            afterEach(async () => {
                await Onyx.clear();
                await waitForBatchedUpdatesWithAct();
            });

            describe('evaluateApprovalWorkflowRule', () => {
                it('matches the submit rule for a submitter it covers', () => {
                    expect(evaluateApprovalWorkflowRule(submitRule, {submitterEmail: employeeEmail, reportTotal: 0})).toBe(true);
                });

                it('does not match the submit rule for another submitter', () => {
                    expect(evaluateApprovalWorkflowRule(submitRule, {submitterEmail: adminEmail, reportTotal: 0})).toBe(false);
                });

                it('does not match a rule gated on the current approver when the report has none', () => {
                    expect(evaluateApprovalWorkflowRule(underLimitRule, {submitterEmail: employeeEmail, reportTotal: -5000})).toBe(false);
                });

                it('splits on the report total, comparing the absolute amount', () => {
                    const context = {submitterEmail: employeeEmail, currentApproverEmail: adminEmail};
                    expect(evaluateApprovalWorkflowRule(underLimitRule, {...context, reportTotal: -5000})).toBe(true);
                    expect(evaluateApprovalWorkflowRule(overLimitRule, {...context, reportTotal: -5000})).toBe(false);
                    expect(evaluateApprovalWorkflowRule(underLimitRule, {...context, reportTotal: -20000})).toBe(false);
                    expect(evaluateApprovalWorkflowRule(overLimitRule, {...context, reportTotal: -20000})).toBe(true);
                });

                const buildAmountRule = (operator: ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>, right: number): ApprovalWorkflowRule => ({
                    triggers: {'1': CONST.RULES.TRIGGERS.REPORT_SUBMIT},
                    filters: {operator, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, right},
                    actions: {'1': {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: adminEmail}},
                });

                it.each([
                    ['eq matches an exact amount', CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, 5000, -5000, true],
                    ['eq rejects a different amount', CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, 5000, -6000, false],
                    ['neq rejects an exact amount', CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, 5000, -5000, false],
                    ['neq matches a different amount', CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, 5000, -6000, true],
                    ['gt rejects an equal amount', CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN, 5000, -5000, false],
                    ['gt matches a strictly greater amount', CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN, 5000, -5001, true],
                    ['lte matches an equal amount', CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO, 5000, -5000, true],
                    ['lte rejects a greater amount', CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO, 5000, -5001, false],
                ])('%s', (_description, operator, right, reportTotal, expected) => {
                    expect(evaluateApprovalWorkflowRule(buildAmountRule(operator, right), {submitterEmail: employeeEmail, reportTotal})).toBe(expected);
                });

                it('does not match an amount filter whose right side is not numeric', () => {
                    const rule = buildAmountRule(CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, Number('not-a-number'));
                    expect(evaluateApprovalWorkflowRule(rule, {submitterEmail: employeeEmail, reportTotal: -5000})).toBe(false);
                });

                it('does not match an amount filter using an operator this client does not understand', () => {
                    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The unrecognized operator is the scenario under test (a future backend operator this client predates).
                    const rule = buildAmountRule('unsupportedOperator' as ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>, 5000);
                    expect(evaluateApprovalWorkflowRule(rule, {submitterEmail: employeeEmail, reportTotal: -5000})).toBe(false);
                });

                it('does not match a filter on a field this client does not understand', () => {
                    const rule: ApprovalWorkflowRule = {
                        triggers: {'1': CONST.RULES.TRIGGERS.REPORT_SUBMIT},
                        filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: 'unsupportedField', right: employeeEmail},
                        actions: {'1': {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: adminEmail}},
                    };
                    expect(evaluateApprovalWorkflowRule(rule, {submitterEmail: employeeEmail, reportTotal: 0})).toBe(false);
                });

                it('matches an OR filter when either side matches', () => {
                    const rule: ApprovalWorkflowRule = {
                        triggers: {'1': CONST.RULES.TRIGGERS.REPORT_SUBMIT},
                        filters: {
                            operator: CONST.SEARCH.SYNTAX_OPERATORS.OR,
                            left: submitFilter,
                            right: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: [adminEmail]},
                        },
                        actions: {'1': {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: adminEmail}},
                    };

                    // Only the left side matches this submitter, but OR only needs one side.
                    expect(evaluateApprovalWorkflowRule(rule, {submitterEmail: employeeEmail, reportTotal: 0})).toBe(true);
                    // Neither side names this submitter.
                    expect(evaluateApprovalWorkflowRule(rule, {submitterEmail: guideEmail, reportTotal: 0})).toBe(false);
                });
            });

            describe('getForwardsToFromRules', () => {
                it('returns the first approver from the submit rule', () => {
                    expect(getForwardsToFromRules(policy, {submitterEmail: employeeEmail, reportTotal: -5000}, rulesCollection)).toEqual({forwardsTo: adminEmail});
                });

                it('returns the next approver from the matching approve rule', () => {
                    expect(getForwardsToFromRules(policy, {submitterEmail: employeeEmail, currentApproverEmail: adminEmail, reportTotal: -5000}, rulesCollection)).toEqual({
                        forwardsTo: approverEmail,
                    });
                    expect(getForwardsToFromRules(policy, {submitterEmail: employeeEmail, currentApproverEmail: adminEmail, reportTotal: -20000}, rulesCollection)).toEqual({
                        forwardsTo: categoryApprover1Email,
                    });
                });

                it('matches with no forwardsTo when the rule finalizes the report', () => {
                    expect(getForwardsToFromRules(policy, {submitterEmail: employeeEmail, currentApproverEmail: approverEmail, reportTotal: -5000}, rulesCollection)).toEqual({
                        forwardsTo: undefined,
                    });
                });

                it('returns undefined when no rule covers the submitter', () => {
                    expect(getForwardsToFromRules(policy, {submitterEmail: guideEmail, reportTotal: -5000}, rulesCollection)).toBeUndefined();
                });

                it('ignores rules belonging to another workspace', () => {
                    expect(getForwardsToFromRules({...policy, id: 'OTHER_POLICY'}, {submitterEmail: employeeEmail, reportTotal: -5000}, rulesCollection)).toBeUndefined();
                });

                it.each([
                    ['the lowest key inserted last', false],
                    ['the lowest key inserted first', true],
                ])('picks the matching rule with the lowest key, with %s', (_description, isLowestKeyFirst) => {
                    // Given two submit rules that both cover the employee, inserted in either order so neither "first match" nor "last match" can pass, with IDs that sort differently as strings than as numbers
                    const competingSubmitRule: ApprovalWorkflowRule = {...submitRule, actions: {'1': {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: approverEmail}}};
                    const lowestKeyEntry = [`${ONYXKEYS.COLLECTION.RULE}10`, buildRule(submitRule)] as const;
                    const higherKeyEntry = [`${ONYXKEYS.COLLECTION.RULE}9`, buildRule(competingSubmitRule)] as const;
                    const rulesWithTie: OnyxCollection<Rule> = Object.fromEntries(isLowestKeyFirst ? [lowestKeyEntry, higherKeyEntry] : [higherKeyEntry, lowestKeyEntry]);

                    // When resolving where the employee's report is submitted to
                    const result = getForwardsToFromRules(policy, {submitterEmail: employeeEmail, reportTotal: -5000}, rulesWithTie);

                    // Then the rule under the lexicographically lowest key wins, so the pick stays stable across evaluations
                    expect(result).toEqual({forwardsTo: adminEmail});
                });
            });

            it('getManagerAccountID prefers the rules over the employee submitsTo', () => {
                expect(getManagerAccountID(policy, employeeEmail, rulesCollection, personalDetailsByLogins)).toBe(adminAccountID);
            });

            it('getForwardsToAccount follows the rules for the next hop', () => {
                expect(getForwardsToAccount(policy, adminEmail, -5000, rulesCollection, employeeEmail)).toBe(approverEmail);
                expect(getForwardsToAccount(policy, adminEmail, -20000, rulesCollection, employeeEmail)).toBe(categoryApprover1Email);
                expect(getForwardsToAccount(policy, approverEmail, -5000, rulesCollection, employeeEmail)).toBe('');
            });

            it('getApprovalChain walks the whole rule chain', () => {
                const report: Report = {...createRandomReport(0, undefined), policyID, ownerAccountID: employeeAccountID, total: -5000};
                expect(getApprovalChain(policy, report, employeeEmail, rulesCollection)).toEqual([adminEmail, approverEmail]);
            });

            it('getSubmitToEmail keeps the rules approver when that approver has no employeeList entry', () => {
                const report: Report = {...createRandomReport(0, undefined), policyID, ownerAccountID: employeeAccountID, total: -5000};
                expect(getSubmitToEmail(policy, report, employeeEmail, rulesCollection, true)).toBe(adminEmail);
            });
        });

        describe('getSubmitReportManagerAccountID', () => {
            beforeEach(() => {
                wrapOnyxWithWaitForBatchedUpdates(Onyx);
                Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);
            });
            afterEach(async () => {
                await Onyx.clear();
                await waitForBatchedUpdatesWithAct();
            });
            it('should return the default approver if the employee submitsTo is no longer a policy member and the policy use the advance workflow', () => {
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    approver: 'owner@test.com',
                    owner: 'owner@test.com',
                    employeeList: {
                        'owner@test.com': {
                            email: 'owner@test.com',
                            role: 'admin',
                            submitsTo: '',
                        },
                        [employeeEmail]: {
                            email: employeeEmail,
                            role: 'user',
                            submitsTo: 'removed-approver@test.com',
                        },
                    },
                    type: CONST.POLICY.TYPE.CORPORATE,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                };
                const expenseReport: Report = {
                    ...createRandomReport(0, undefined),
                    ownerAccountID: employeeAccountID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                };
                expect(getSubmitReportManagerAccountID(policy, expenseReport, employeeEmail, undefined, personalDetailsByLogins)).toBe(ownerAccountID);
            });
            it('should keep the submitsTo approver that is not a policy member when the policy uses HR advanced (manager) mode', () => {
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    approver: 'owner@test.com',
                    owner: 'owner@test.com',
                    employeeList: {
                        'owner@test.com': {
                            email: 'owner@test.com',
                            role: 'admin',
                            submitsTo: '',
                        },
                        [employeeEmail]: {
                            email: employeeEmail,
                            role: 'user',
                            submitsTo: adminEmail,
                        },
                    },
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.GUSTO]: {
                            config: {approvalMode: CONST.GUSTO.APPROVAL_MODE.MANAGER, finalApprover: 'owner@test.com'},
                        },
                    } as Policy['connections'],
                    type: CONST.POLICY.TYPE.CORPORATE,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                };
                const expenseReport: Report = {
                    ...createRandomReport(0, undefined),
                    ownerAccountID: employeeAccountID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                };
                expect(getSubmitReportManagerAccountID(policy, expenseReport, employeeEmail, undefined, personalDetailsByLogins)).toBe(adminAccountID);
            });
        });

        describe('isNonMemberApprover', () => {
            const ownerEmail = 'owner@example.com';
            const policy = createMock<Policy>({
                id: '1',
                owner: ownerEmail,
                employeeList: {
                    [employeeEmail]: {email: employeeEmail, role: CONST.POLICY.ROLE.USER},
                },
            });

            it('does not infer non-membership before members have loaded', () => {
                // Given an inactive workspace summary can already have reimbursement settings but only one employee
                const partialPolicy = {...policy, reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES};

                // When checking an approver absent from that partial list
                const isNonMember = isNonMemberApprover(partialPolicy, 'approver@example.com', false);

                // Then unknown membership must not show an error, regardless of the reimbursement or loading settings
                expect(isNonMember).toBe(false);
            });

            it('flags an approver who is no longer on the workspace, but not a member', () => {
                // Given a workspace with one member
                // When checking a removed approver and that member
                // Then only the removed approver is flagged
                expect(isNonMemberApprover(policy, 'removed@example.com', true)).toBe(true);
                expect(isNonMemberApprover(policy, employeeEmail, true)).toBe(false);
            });

            it('does not flag the owner when their employee entry is missing', () => {
                // Given a workspace whose employeeList has no entry for the owner
                // When checking the owner as an approver
                // Then they still count as a member, since the owner always belongs to the workspace
                expect(isNonMemberApprover(policy, ownerEmail, true)).toBe(false);
            });
        });
    });

    describe('isWorkspaceEligibleForReportChange', () => {
        beforeEach(() => {
            wrapOnyxWithWaitForBatchedUpdates(Onyx);
            Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);
        });
        afterEach(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });

        it('returns false if policy is personal', async () => {
            const currentUserLogin = employeeEmail;

            const newPolicy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.PERSONAL),
                employeeList: {
                    [currentUserLogin]: {email: currentUserLogin, role: CONST.POLICY.ROLE.USER},
                },
                pendingAction: null,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${newPolicy.id}`, newPolicy);

            const result = isWorkspaceEligibleForReportChange(currentUserLogin, newPolicy);
            expect(result).toBe(false);
        });

        it('returns true if policy is group and the manager is the payer', async () => {
            const currentUserLogin = employeeEmail;

            const newPolicy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                employeeList: {
                    [currentUserLogin]: {email: currentUserLogin, role: CONST.POLICY.ROLE.ADMIN},
                },
                pendingAction: null,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${newPolicy.id}`, newPolicy);

            const result = isWorkspaceEligibleForReportChange(currentUserLogin, newPolicy);
            expect(result).toBe(true);
        });

        it('returns true if the manager is not the payer of the new policy', async () => {
            const currentUserLogin = employeeEmail;

            const newPolicy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                role: CONST.POLICY.ROLE.ADMIN,
                employeeList: {
                    [approverEmail]: {email: approverEmail, role: CONST.POLICY.ROLE.USER},
                },
                pendingAction: null,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${newPolicy.id}`, newPolicy);

            const result = isWorkspaceEligibleForReportChange(currentUserLogin, newPolicy);
            expect(result).toBe(true);
        });

        it('returns true if policy is submit workspace', async () => {
            const currentUserLogin = employeeEmail;

            const newPolicy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.SUBMIT),
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                employeeList: {
                    [currentUserLogin]: {email: currentUserLogin, role: CONST.POLICY.ROLE.ADMIN},
                },
                pendingAction: null,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${newPolicy.id}`, newPolicy);

            const result = isWorkspaceEligibleForReportChange(currentUserLogin, newPolicy);
            expect(result).toBe(true);
        });

        it('returns false if policy is pending delete', async () => {
            const currentUserLogin = employeeEmail;
            const newPolicy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            };
            const result = isWorkspaceEligibleForReportChange(currentUserLogin, newPolicy);
            expect(result).toBe(false);
        });

        it.each([
            ['archived', {archivedDate: '2024-01-01'}],
            ['join-pending', {isJoinRequestPending: true}],
        ])('returns false if the new policy is %s', (_, overrides) => {
            // Given a workspace the submitter could otherwise move the report to
            const currentUserLogin = employeeEmail;
            const newPolicy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                role: CONST.POLICY.ROLE.USER,
                employeeList: {
                    [currentUserLogin]: {email: currentUserLogin, role: CONST.POLICY.ROLE.USER},
                },
                pendingAction: null,
                ...overrides,
            };

            // When checking whether the report can be moved there
            const result = isWorkspaceEligibleForReportChange(currentUserLogin, newPolicy);

            // Then it's rejected: an archived workspace is read-only, and with a pending join request the user isn't a member yet
            expect(result).toBe(false);
        });

        it('returns false if the submitter is approve-only on the new policy', async () => {
            const currentUserLogin = employeeEmail;

            const newPolicy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                role: CONST.POLICY.ROLE.APPROVE_ONLY,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                employeeList: {
                    [currentUserLogin]: {email: currentUserLogin, role: CONST.POLICY.ROLE.APPROVE_ONLY},
                },
                pendingAction: null,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${newPolicy.id}`, newPolicy);

            const result = isWorkspaceEligibleForReportChange(currentUserLogin, newPolicy);
            expect(result).toBe(false);
        });
    });

    describe('tag', () => {
        describe('getTagList', () => {
            it.each([
                ['when index is 0', 0, policyTags.TagListTest0.name],
                ['when index is 1', 1, policyTags.TagListTest2.name],
                ['when index is out of range', 2, ''],
            ])('%s', (_description, index, expected) => {
                const tagList = getTagList(policyTags, index);
                expect(tagList.name).toEqual(expected);
            });
        });
        describe('getTagListByOrderWeight', () => {
            it.each([
                ['when orderWeight is 0', 0, policyTags.TagListTest0.name],
                ['when orderWeight is 2', 2, policyTags.TagListTest2.name],
                ['when orderWeight is out of range', 1, ''],
            ])('%s', (_description, orderWeight, expected) => {
                const tagList = getTagListByOrderWeight(policyTags, orderWeight);
                expect(tagList.name).toEqual(expected);
            });
        });
        describe('getTagListEntryByOrderWeight', () => {
            // Given tag lists that share a name but are stored under unique Onyx keys, as a no-header import with
            // GL codes in adjacent columns can return them
            const tagListsWithDuplicateNames: PolicyTagLists = {
                Clients: {name: 'Clients', orderWeight: 0, required: false, tags: {}},
                'Sub-projects': {name: 'Sub-projects', orderWeight: 1, required: false, tags: {}},
                'Sub-projects_2': {name: 'Sub-projects', orderWeight: 2, required: false, tags: {}},
            };

            it.each([
                ['returns the entry of the first list with a repeated name', 1, 'Sub-projects'],
                ['returns the entry of the second list with a repeated name', 2, 'Sub-projects_2'],
            ])('%s', (_description, orderWeight, expectedKey) => {
                // When the entry is looked up by orderWeight
                const entry = getTagListEntryByOrderWeight(tagListsWithDuplicateNames, orderWeight);

                // Then the key and value of the matching list are returned, so callers write to its key, not its name
                expect(entry).toEqual([expectedKey, tagListsWithDuplicateNames[expectedKey]]);
            });

            it('returns undefined when no list has the orderWeight', () => {
                // Given tag lists without orderWeight 3
                // When / Then
                expect(getTagListEntryByOrderWeight(tagListsWithDuplicateNames, 3)).toBeUndefined();
            });

            it('returns undefined when there are no tag lists', () => {
                // Given no tag lists
                // When / Then
                expect(getTagListEntryByOrderWeight(undefined, 0)).toBeUndefined();
            });
        });
        describe('hasAnyTagGLCode', () => {
            it('returns false when the workspace has no tags', () => {
                // Given no tag lists, there is no GL code to pick, so the Tag GL code cell must stay read-only
                // When / Then
                expect(hasAnyTagGLCode(undefined)).toBe(false);
                expect(hasAnyTagGLCode({})).toBe(false);
            });

            it('returns false when every GL code is missing or blank', () => {
                // Given tags whose GL codes are missing, empty, whitespace or only quotes
                const policyTagLists: PolicyTagLists = {
                    Department: {
                        name: 'Department',
                        orderWeight: 0,
                        required: false,
                        tags: {
                            Engineering: {name: 'Engineering', enabled: true},
                            Marketing: {name: 'Marketing', enabled: true, 'GL Code': ''},
                            Sales: {name: 'Sales', enabled: true, 'GL Code': '   '},
                            Support: {name: 'Support', enabled: true, 'GL Code': '""'},
                        },
                    },
                };

                // When / Then a blank code does not count as a GL code
                expect(hasAnyTagGLCode(policyTagLists)).toBe(false);
            });

            it('returns true when at least one tag has a GL code', () => {
                // Given a mix of tags with and without a GL code
                const policyTagLists: PolicyTagLists = {
                    Department: {
                        name: 'Department',
                        orderWeight: 0,
                        required: false,
                        tags: {
                            Engineering: {name: 'Engineering', enabled: true, 'GL Code': '1234'},
                            Marketing: {name: 'Marketing', enabled: true},
                        },
                    },
                };

                // When / Then one code is enough to keep the cell editable
                expect(hasAnyTagGLCode(policyTagLists)).toBe(true);
            });

            it('returns false when the only GL codes are on disabled or pending-deletion tags', () => {
                // Given GL codes only on tags the tag picker won't let the user select
                const policyTagLists: PolicyTagLists = {
                    Department: {
                        name: 'Department',
                        orderWeight: 0,
                        required: false,
                        tags: {
                            Engineering: {name: 'Engineering', enabled: false, 'GL Code': '1234'},
                            Marketing: {name: 'Marketing', enabled: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, 'GL Code': '5678'},
                            Sales: {name: 'Sales', enabled: true},
                        },
                    },
                };

                // When / Then the cell stays read-only, because the picker would offer no GL code to pick
                expect(hasAnyTagGLCode(policyTagLists)).toBe(false);
            });
        });
        describe('getTagGLCode', () => {
            // Tag lists are intentionally declared out of orderWeight order to verify levels resolve by orderWeight
            const glCodePolicyTagLists: PolicyTagLists = {
                Project: {
                    name: 'Project',
                    orderWeight: 1,
                    required: false,
                    tags: {
                        Roadshow: {name: 'Roadshow', enabled: true, 'GL Code': '5678'},
                        Internal: {name: 'Internal', enabled: true},
                    },
                },
                Department: {
                    name: 'Department',
                    orderWeight: 0,
                    required: false,
                    tags: {
                        Engineering: {name: 'Engineering', enabled: true, 'GL Code': '1234'},
                        Marketing: {name: 'Marketing', enabled: true},
                        'Sales\\:EMEA': {name: 'Sales\\:EMEA', enabled: true, 'GL Code': '"4321"'},
                    },
                },
            };

            it('returns empty string when policy tags are undefined or empty', () => {
                expect(getTagGLCode(undefined, 'Engineering')).toBe('');
                expect(getTagGLCode({}, 'Engineering')).toBe('');
            });

            it('returns empty string when the transaction tag is undefined or empty', () => {
                expect(getTagGLCode(glCodePolicyTagLists, undefined)).toBe('');
                expect(getTagGLCode(glCodePolicyTagLists, '')).toBe('');
            });

            it('returns empty string when the tag is missing from the policy or has no GL code', () => {
                expect(getTagGLCode(glCodePolicyTagLists, 'Nonexistent')).toBe('');
                expect(getTagGLCode(glCodePolicyTagLists, 'Marketing')).toBe('');
            });

            it('returns the GL code of a single-level tag', () => {
                expect(getTagGLCode(glCodePolicyTagLists, 'Engineering')).toBe('1234');
            });

            it('joins the GL codes of multi-level tags in tag list order', () => {
                expect(getTagGLCode(glCodePolicyTagLists, 'Engineering:Roadshow')).toBe('1234, 5678');
            });

            it('skips multi-level tag levels without a GL code', () => {
                expect(getTagGLCode(glCodePolicyTagLists, 'Marketing:Roadshow')).toBe('5678');
                expect(getTagGLCode(glCodePolicyTagLists, 'Engineering:Internal')).toBe('1234');
            });

            it('resolves tags with escaped colons against the matching tag list level and strips double quotes', () => {
                expect(getTagGLCode(glCodePolicyTagLists, 'Sales\\:EMEA:Roadshow')).toBe('4321, 5678');
            });

            it('resolves dependent tags by name and parent filter when same-named children exist under different parents', () => {
                // Same-named child tags of dependent lists are stored under unique record keys,
                // so they can only be told apart by their parentTagsFilter
                const dependentPolicyTagLists: PolicyTagLists = {
                    Department: {
                        name: 'Department',
                        orderWeight: 0,
                        required: false,
                        tags: {
                            Engineering: {name: 'Engineering', enabled: true, 'GL Code': '1234'},
                            Marketing: {name: 'Marketing', enabled: true},
                        },
                    },
                    Project: {
                        name: 'Project',
                        orderWeight: 1,
                        required: false,
                        tags: {
                            Roadshow: {name: 'Roadshow', enabled: true, 'GL Code': '1111', rules: {parentTagsFilter: '^Marketing$'}},
                            'Roadshow-1': {name: 'Roadshow', enabled: true, 'GL Code': '2222', rules: {parentTagsFilter: '^Engineering$'}},
                        },
                    },
                };

                expect(getTagGLCode(dependentPolicyTagLists, 'Engineering:Roadshow')).toBe('1234, 2222');
                expect(getTagGLCode(dependentPolicyTagLists, 'Marketing:Roadshow')).toBe('1111');
            });

            it('matches a dependent tag deeper in the hierarchy against the accumulated parent tag path', () => {
                const deepDependentPolicyTagLists: PolicyTagLists = {
                    State: {
                        name: 'State',
                        orderWeight: 0,
                        required: false,
                        tags: {
                            California: {name: 'California', enabled: true},
                        },
                    },
                    City: {
                        name: 'City',
                        orderWeight: 1,
                        required: false,
                        tags: {
                            'San Francisco': {name: 'San Francisco', enabled: true, rules: {parentTagsFilter: '^California$'}},
                        },
                    },
                    District: {
                        name: 'District',
                        orderWeight: 2,
                        required: false,
                        tags: {
                            Mission: {name: 'Mission', enabled: true, 'GL Code': '9000', rules: {parentTagsFilter: '^California:San Francisco$'}},
                            'Mission-1': {name: 'Mission', enabled: true, 'GL Code': '9999', rules: {parentTagsFilter: '^Texas:Austin$'}},
                        },
                    },
                };

                expect(getTagGLCode(deepDependentPolicyTagLists, 'California:San Francisco:Mission')).toBe('9000');
            });

            it('returns the GL code as a string when malformed Onyx data stores it as a number', () => {
                const tagListsWithNumberGLCode: PolicyTagLists = {
                    Department: {
                        name: 'Department',
                        orderWeight: 0,
                        required: false,
                        tags: {
                            // @ts-expect-error - Defensively handles malformed Onyx data that violates the string type.
                            Engineering: {name: 'Engineering', enabled: true, 'GL Code': 1234},
                        },
                    },
                };
                expect(getTagGLCode(tagListsWithNumberGLCode, 'Engineering')).toBe('1234');
            });
        });

        describe('matchesParentTagPath', () => {
            it('matches any parent tag path when the tag has no parent filter', () => {
                expect(matchesParentTagPath({name: 'Roadshow', enabled: true}, '')).toBe(true);
                expect(matchesParentTagPath({name: 'Roadshow', enabled: true}, 'California:100:South')).toBe(true);
            });

            it('matches only the parent tag path allowed by the parent filter', () => {
                const tag = {name: '20', enabled: true, rules: {parentTagsFilter: '^California\\:100\\:North$'}};
                expect(matchesParentTagPath(tag, 'California:100:North')).toBe(true);
                expect(matchesParentTagPath(tag, 'California:100:South')).toBe(false);
            });

            it('reads the parent filter off the tag root when it is not nested under rules', () => {
                expect(matchesParentTagPath({name: 'Roadshow', enabled: true, parentTagsFilter: '^Marketing$'}, 'Marketing')).toBe(true);
                expect(matchesParentTagPath({name: 'Roadshow', enabled: true, parentTagsFilter: '^Marketing$'}, 'Engineering')).toBe(false);
            });

            it('prefers the parent filter nested under rules over the one on the tag root', () => {
                const tag = {name: 'Roadshow', enabled: true, parentTagsFilter: '^Marketing$', rules: {parentTagsFilter: '^Engineering$'}};
                expect(matchesParentTagPath(tag, 'Engineering')).toBe(true);
                expect(matchesParentTagPath(tag, 'Marketing')).toBe(false);
            });
        });

        describe('matchesParentTagsFilter', () => {
            it('matches an escaped literal filter against the exact parent tag path', () => {
                // Given literal filters with escaped characters, as the backend writes them
                const filter = '^TW Strategic Initiative \\- AI Workforce Design$';
                const colonFilter = '^Sales\\\\:EMEA$';

                // When matching them against parent tag paths
                // Then only the unescaped path matches, not a prefix or a longer path
                expect(matchesParentTagsFilter(filter, 'TW Strategic Initiative - AI Workforce Design')).toBe(true);
                expect(matchesParentTagsFilter(filter, 'TW Strategic Initiative')).toBe(false);
                expect(matchesParentTagsFilter(filter, 'TW Strategic Initiative - AI Workforce Design:Team')).toBe(false);
                expect(matchesParentTagsFilter(colonFilter, 'Sales\\:EMEA')).toBe(true);
                expect(matchesParentTagsFilter(colonFilter, 'Sales:EMEA')).toBe(false);
            });

            it('unescapes an escaped line terminator like RegExp does', () => {
                // Given a literal filter with a backslash before a newline, which RegExp reads as a literal newline
                const filter = '^Line\\\nBreak$';

                // When matching it against a parent tag path containing that newline
                // Then the literal fast path agrees with RegExp
                expect(new RegExp(filter).test('Line\nBreak')).toBe(true);
                expect(matchesParentTagsFilter(filter, 'Line\nBreak')).toBe(true);
            });

            it('evaluates filters with regex operators as regular expressions', () => {
                // Given filters that are not plain anchored literals
                // When matching them against parent tag paths
                // Then they keep regex semantics - character classes, alternation and unanchored matches
                expect(matchesParentTagsFilter('^Region\\d$', 'Region7')).toBe(true);
                expect(matchesParentTagsFilter('^Region\\d$', 'RegionX')).toBe(false);
                expect(matchesParentTagsFilter('^(Sales|Marketing)$', 'Marketing')).toBe(true);
                expect(matchesParentTagsFilter('Sales', 'EMEA Sales')).toBe(true);
            });
        });

        describe('findPolicyTagAtLevel', () => {
            it.each([undefined, null])('finds no selected tag in missing tags: %p', (tags) => {
                // Given a rule retaining a tag from a list with an omitted map.
                // When resolving that selected value for display.
                const result = findPolicyTagAtLevel(tags, 'Previous selection', 'Parent');

                // Then there is no matching policy tag rather than a render error.
                expect(result).toBeUndefined();
            });

            // Dependent tag lists key their tags by the full tag path, so the tag name alone is never a record key
            const dependentLevelTags: PolicyTags = {
                'California:100:North:20': {name: '20', enabled: true, rules: {parentTagsFilter: '^California\\:100\\:North$'}},
                'California:100:South:30': {name: '30', enabled: true, rules: {parentTagsFilter: '^California\\:100\\:South$'}},
            };

            // Independent tag lists key their tags by name and carry no parent filter
            const independentLevelTags: PolicyTags = {
                Engineering: {name: 'Engineering', enabled: true},
                Marketing: {name: 'Marketing', enabled: true},
            };

            it('returns undefined when no tag of the level carries the name', () => {
                expect(findPolicyTagAtLevel(dependentLevelTags, 'Nonexistent', 'California:100:North')).toBeUndefined();
            });

            it('returns the tag matching the record key when the level has no parent filters', () => {
                expect(findPolicyTagAtLevel(independentLevelTags, 'Engineering', '')?.name).toBe('Engineering');
            });

            it('resolves a dependent tag by name when the record key is the full tag path', () => {
                expect(findPolicyTagAtLevel(dependentLevelTags, '20', 'California:100:North')?.name).toBe('20');
                expect(findPolicyTagAtLevel(dependentLevelTags, '30', 'California:100:South')?.name).toBe('30');
            });

            it('finds no tag, and does not throw, in a level that is not stored as an object', () => {
                // @ts-expect-error - Defensively handles malformed Onyx data that violates the tags type.
                expect(findPolicyTagAtLevel('Engineering', 'Engineering', '')).toBeUndefined();
            });

            it('lists the tags of a level once, however many tags that are not stored under their name are looked up', () => {
                // Given a dependent level whose tags are stored under their full path and count how many times they are listed
                let listedCount = 0;
                const countedLevelTags = new Proxy<PolicyTags>(
                    {
                        'California:100:North:20': {name: '20', enabled: true, rules: {parentTagsFilter: '^California\\:100\\:North$'}},
                        'California:100:South:20': {name: '20', enabled: true, 'GL Code': '2222', rules: {parentTagsFilter: '^California\\:100\\:South$'}},
                        'California:100:South:30': {name: '30', enabled: true, rules: {parentTagsFilter: '^California\\:100\\:South$'}},
                    },
                    {
                        ownKeys: (target) => {
                            listedCount++;
                            return Reflect.ownKeys(target);
                        },
                    },
                );

                // When the tags of several expenses are looked up
                const glCodes = [
                    findPolicyTagAtLevel(countedLevelTags, '20', 'California:100:South'),
                    findPolicyTagAtLevel(countedLevelTags, '20', 'California:100:North'),
                    findPolicyTagAtLevel(countedLevelTags, '30', 'California:100:South'),
                    findPolicyTagAtLevel(countedLevelTags, '30', 'California:100:North'),
                    findPolicyTagAtLevel(countedLevelTags, 'Nonexistent', 'California:100:North'),
                ].map((tag) => (tag ? `${tag.name}/${tag['GL Code'] ?? ''}` : undefined));

                // Then every lookup is right, the first stored tag with the name and the parent wins, and the level was listed once
                expect(glCodes).toEqual(['20/2222', '20/', '30/', undefined, undefined]);
                expect(listedCount).toBe(1);

                // And a tag change that saves a new tags object is read again
                const changedLevelTags: PolicyTags = {'California:100:North:40': {name: '40', enabled: true, rules: {parentTagsFilter: '^California\\:100\\:North$'}}};
                expect(findPolicyTagAtLevel(changedLevelTags, '40', 'California:100:North')?.name).toBe('40');
                expect(findPolicyTagAtLevel(changedLevelTags, '20', 'California:100:North')).toBeUndefined();
            });

            it('gets a new tags object from Onyx when a tag of the level is written, and keeps it through a write to another level', async () => {
                // Given the tags of a workspace in Onyx, with a dependent level whose tags are stored under their full path
                const policyTagsKey = `${ONYXKEYS.COLLECTION.POLICY_TAGS}tagIndexTest` as const;
                await Onyx.set(policyTagsKey, {
                    State: {name: 'State', required: false, orderWeight: 0, tags: {California: {name: 'California', enabled: true}}},
                    City: {
                        name: 'City',
                        required: false,
                        orderWeight: 1,
                        tags: {'California:North': {name: 'North', enabled: true, 'GL Code': '1111', rules: {parentTagsFilter: '^California$'}}},
                    },
                });
                const storedPolicyTags = await getOnyxValue(policyTagsKey);
                expect(findPolicyTagAtLevel(storedPolicyTags?.City?.tags, 'North', 'California')?.['GL Code']).toBe('1111');
                expect(findPolicyTagAtLevel(storedPolicyTags?.City?.tags, 'South', 'California')).toBeUndefined();

                // When a tag of another level is written
                await Onyx.merge(policyTagsKey, {State: {tags: {Nevada: {name: 'Nevada', enabled: true}}}});
                const otherLevelPolicyTags = await getOnyxValue(policyTagsKey);

                // Then the tags object of the first level is the same one, so its grouping is still used
                expect(otherLevelPolicyTags?.State?.tags).not.toBe(storedPolicyTags?.State?.tags);
                expect(otherLevelPolicyTags?.City?.tags).toBe(storedPolicyTags?.City?.tags);
                expect(findPolicyTagAtLevel(otherLevelPolicyTags?.City?.tags, 'North', 'California')?.['GL Code']).toBe('1111');

                // When the GL code of a tag of the level is changed and a tag is added to the level
                await Onyx.merge(policyTagsKey, {
                    City: {
                        tags: {
                            'California:North': {'GL Code': '2222'},
                            'California:South': {name: 'South', enabled: true, 'GL Code': '3333', rules: {parentTagsFilter: '^California$'}},
                        },
                    },
                });
                const changedPolicyTags = await getOnyxValue(policyTagsKey);

                // Then the tags object is new, the old one is untouched, and the lookups follow
                expect(changedPolicyTags?.City?.tags).not.toBe(storedPolicyTags?.City?.tags);
                expect(findPolicyTagAtLevel(changedPolicyTags?.City?.tags, 'North', 'California')?.['GL Code']).toBe('2222');
                expect(findPolicyTagAtLevel(changedPolicyTags?.City?.tags, 'South', 'California')?.['GL Code']).toBe('3333');
                expect(findPolicyTagAtLevel(storedPolicyTags?.City?.tags, 'North', 'California')?.['GL Code']).toBe('1111');
                expect(findPolicyTagAtLevel(storedPolicyTags?.City?.tags, 'South', 'California')).toBeUndefined();
            });

            it('returns undefined when the name exists at the level but under a different parent', () => {
                expect(findPolicyTagAtLevel(dependentLevelTags, '20', 'California:100:South')).toBeUndefined();
                expect(findPolicyTagAtLevel(dependentLevelTags, '30', 'California:100:North')).toBeUndefined();
            });

            it('tells same-named children of different parents apart', () => {
                const sameNamedChildren: PolicyTags = {
                    Roadshow: {name: 'Roadshow', enabled: true, 'GL Code': '1111', rules: {parentTagsFilter: '^Marketing$'}},
                    'Roadshow-1': {name: 'Roadshow', enabled: true, 'GL Code': '2222', rules: {parentTagsFilter: '^Engineering$'}},
                };

                expect(findPolicyTagAtLevel(sameNamedChildren, 'Roadshow', 'Marketing')?.['GL Code']).toBe('1111');
                expect(findPolicyTagAtLevel(sameNamedChildren, 'Roadshow', 'Engineering')?.['GL Code']).toBe('2222');
                expect(findPolicyTagAtLevel(sameNamedChildren, 'Roadshow', 'Sales')).toBeUndefined();
            });

            it('skips a record key that collides with the name but fails the parent filter', () => {
                // The record key equals the name here, so the direct key lookup must still be parent filtered
                const collidingKey: PolicyTags = {
                    Roadshow: {name: 'Roadshow', enabled: true, 'GL Code': '1111', rules: {parentTagsFilter: '^Marketing$'}},
                    'Roadshow-1': {name: 'Roadshow', enabled: true, 'GL Code': '2222', rules: {parentTagsFilter: '^Engineering$'}},
                };

                expect(findPolicyTagAtLevel(collidingKey, 'Roadshow', 'Engineering')?.['GL Code']).toBe('2222');
            });

            it('matches a parent tag path holding escaped colons', () => {
                // Parent tag paths keep the escaped colons of getTagArrayFromName, so a parent filter of a tag
                // nested under a colon holding parent has to escape the backslash to match
                const escapedParentTags: PolicyTags = {
                    'Sales\\:EMEA:Roadshow': {name: 'Roadshow', enabled: true, rules: {parentTagsFilter: '^Sales\\\\:EMEA$'}},
                };

                expect(findPolicyTagAtLevel(escapedParentTags, 'Roadshow', 'Sales\\:EMEA')?.name).toBe('Roadshow');
                expect(findPolicyTagAtLevel(escapedParentTags, 'Roadshow', 'Sales')).toBeUndefined();
            });
        });

        describe('findPolicyTagEntryByParentFilter', () => {
            const dependentTags: PolicyTags = {
                Roadshow: {name: 'Roadshow', enabled: true, rules: {parentTagsFilter: '^Marketing$'}},
                'Roadshow-1': {name: 'Roadshow', enabled: true, 'GL Code': '2222', rules: {parentTagsFilter: '^Engineering$'}},
            };

            it('returns the tag and storage key when parentTagsFilter matches', () => {
                expect(findPolicyTagEntryByParentFilter(dependentTags, 'Roadshow', '^Engineering$')).toEqual({
                    tag: dependentTags['Roadshow-1'],
                    tagKey: 'Roadshow-1',
                });
            });

            it('returns the tag by name when parentTagsFilter is not provided', () => {
                expect(findPolicyTagEntryByParentFilter(dependentTags, 'Roadshow')).toEqual({
                    tag: dependentTags.Roadshow,
                    tagKey: 'Roadshow',
                });
            });

            it('returns undefined when parentTagsFilter does not match any tag', () => {
                expect(findPolicyTagEntryByParentFilter(dependentTags, 'Roadshow', '^Sales$')).toBeUndefined();
            });
        });

        describe('isTagInPolicy', () => {
            const dependentPolicyTagLists: PolicyTagLists = {
                Department: {
                    name: 'Department',
                    orderWeight: 0,
                    required: false,
                    tags: {
                        Engineering: {name: 'Engineering', enabled: true},
                        Marketing: {name: 'Marketing', enabled: true},
                    },
                },
                Project: {
                    name: 'Project',
                    orderWeight: 1,
                    required: false,
                    tags: {
                        Roadshow: {name: 'Roadshow', enabled: true, rules: {parentTagsFilter: '^Marketing$'}},
                        'Roadshow-1': {name: 'Roadshow', enabled: true, rules: {parentTagsFilter: '^Engineering$'}},
                    },
                },
            };

            it('returns false when policy tags are undefined', () => {
                expect(isTagInPolicy('Engineering', undefined)).toBe(false);
            });

            it('returns false when the tag list level is missing', () => {
                expect(isTagInPolicy('Engineering:Roadshow:Extra', dependentPolicyTagLists)).toBe(false);
            });

            it('returns false when the tag is not in the policy', () => {
                expect(isTagInPolicy('Nonexistent', dependentPolicyTagLists)).toBe(false);
            });

            it('returns true for every level of an existing multi-level tag', () => {
                expect(isTagInPolicy('Engineering:Roadshow', dependentPolicyTagLists)).toBe(true);
                expect(isTagInPolicy('Marketing:Roadshow', dependentPolicyTagLists)).toBe(true);
            });

            it('returns false when the dependent child matching the parent tag path is pending deletion', () => {
                // Only the Engineering child is deleted, so the same-named Marketing child must not keep the tag alive
                const tagListsWithDeletedChild: PolicyTagLists = {
                    ...dependentPolicyTagLists,
                    Project: {
                        ...dependentPolicyTagLists.Project,
                        tags: {
                            Roadshow: {name: 'Roadshow', enabled: true, rules: {parentTagsFilter: '^Marketing$'}},
                            'Roadshow-1': {name: 'Roadshow', enabled: true, rules: {parentTagsFilter: '^Engineering$'}, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                        },
                    },
                };

                expect(isTagInPolicy('Engineering:Roadshow', tagListsWithDeletedChild)).toBe(false);
                expect(isTagInPolicy('Marketing:Roadshow', tagListsWithDeletedChild)).toBe(true);
            });

            it('returns false when a non-dependent tag is pending deletion', () => {
                const tagListsWithDeletedTag: PolicyTagLists = {
                    Department: {
                        name: 'Department',
                        orderWeight: 0,
                        required: false,
                        tags: {
                            Engineering: {name: 'Engineering', enabled: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                        },
                    },
                };

                expect(isTagInPolicy('Engineering', tagListsWithDeletedTag)).toBe(false);
            });
        });

        describe('getGLCodeFromPolicyTag', () => {
            it('returns empty string when tag is undefined', () => {
                expect(getGLCodeFromPolicyTag(undefined)).toBe('');
            });

            it('returns empty string when tag has no GL code', () => {
                expect(getGLCodeFromPolicyTag({})).toBe('');
            });

            it('returns stripped GL code from tag', () => {
                expect(getGLCodeFromPolicyTag({'GL Code': '"1234"'})).toBe('1234');
            });
        });

        describe('hasDependentTags', () => {
            it('returns false when policy has no multiple tag lists', () => {
                const policy = createMock<Policy>({hasMultipleTagLists: false});
                const policyTagList: PolicyTagLists = {};
                expect(hasDependentTags(policy, policyTagList)).toBe(false);
            });

            it('returns false when policy is undefined', () => {
                expect(hasDependentTags(undefined, {})).toBe(false);
            });

            it('returns false when tags have no parentTagsFilter', () => {
                const policy = createMock<Policy>({hasMultipleTagLists: true});
                const policyTagList = createMock<PolicyTagLists>({
                    Department: {
                        name: 'Department',
                        tags: {
                            Engineering: {name: 'Engineering', enabled: true},
                        },
                        required: false,
                        orderWeight: 0,
                    },
                });
                expect(hasDependentTags(policy, policyTagList)).toBe(false);
            });

            it('returns true when a tag has rules.parentTagsFilter', () => {
                const policy = createMock<Policy>({hasMultipleTagLists: true});
                const policyTagList = createMock<PolicyTagLists>({
                    Department: {
                        name: 'Department',
                        tags: {
                            Engineering: {name: 'Engineering', enabled: true, rules: {parentTagsFilter: '^California$'}},
                        },
                        required: false,
                        orderWeight: 0,
                    },
                });
                expect(hasDependentTags(policy, policyTagList)).toBe(true);
            });

            it('returns true when a tag has parentTagsFilter at the top level', () => {
                const policy = createMock<Policy>({hasMultipleTagLists: true});
                const policyTagList = createMock<PolicyTagLists>({
                    Department: {
                        name: 'Department',
                        tags: {
                            Engineering: {name: 'Engineering', enabled: true, parentTagsFilter: '^California$'},
                        },
                        required: false,
                        orderWeight: 0,
                    },
                });
                expect(hasDependentTags(policy, policyTagList)).toBe(true);
            });

            it('returns true when a later tag list has a dependent tag', () => {
                const policy = createMock<Policy>({hasMultipleTagLists: true});
                const policyTagList: PolicyTagLists = {
                    Company: {name: 'Company', required: false, orderWeight: 0, tags: {acme: {name: 'Acme Corp', enabled: true}}},
                    Department: {name: 'Department', required: false, orderWeight: 1, tags: {admin: {name: 'Admin', enabled: true, rules: {parentTagsFilter: '^Acme Corp$'}}}},
                };

                expect(hasDependentTags(policy, policyTagList)).toBe(true);
            });

            it('skips a tag list left as null or without tags by an Onyx merge', () => {
                const policy = createMock<Policy>({hasMultipleTagLists: true});
                // An Onyx merge leaves a deleted tag list as null, and an empty one without the `tags` key
                const mergedTagLists = {
                    Company: {name: 'Company', required: false, orderWeight: 0},
                    Department: null,
                    GLCode: {name: 'GL code', required: false, orderWeight: 2, tags: {gl100: {name: 'GL-100', enabled: true, parentTagsFilter: '^Acme Corp:Admin$'}}},
                };
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                const policyTagList = mergedTagLists as unknown as PolicyTagLists;

                expect(hasDependentTags(policy, policyTagList)).toBe(true);
            });

            it('returns false when every tag list is empty or missing its tags', () => {
                const policy = createMock<Policy>({hasMultipleTagLists: true});
                // A tag list arrives without the `tags` key when it holds no tags
                const mergedTagLists = {
                    Company: {name: 'Company', required: false, orderWeight: 0, tags: {}},
                    Department: {name: 'Department', required: false, orderWeight: 1},
                };
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                const policyTagList = mergedTagLists as unknown as PolicyTagLists;

                expect(hasDependentTags(policy, policyTagList)).toBe(false);
            });
        });

        describe('hasIndependentTags', () => {
            it('returns false when policy has no multiple tag lists', () => {
                const policy = createMock<Policy>({hasMultipleTagLists: false});
                const policyTagList: PolicyTagLists = {};
                expect(hasIndependentTags(policy, policyTagList)).toBe(false);
            });

            it('returns false when policy is undefined', () => {
                expect(hasIndependentTags(undefined, {})).toBe(false);
            });

            it('returns false when tags are dependent (have parentTagsFilter)', () => {
                const policy = createMock<Policy>({hasMultipleTagLists: true});
                const policyTagList = createMock<PolicyTagLists>({
                    Department: {
                        name: 'Department',
                        tags: {
                            Engineering: {name: 'Engineering', enabled: true, rules: {parentTagsFilter: '^California$'}},
                        },
                        required: false,
                        orderWeight: 0,
                    },
                });
                expect(hasIndependentTags(policy, policyTagList)).toBe(false);
            });

            it('returns false when all tag lists are empty', () => {
                const policy = createMock<Policy>({hasMultipleTagLists: true});
                const policyTagList = createMock<PolicyTagLists>({
                    Department: {
                        name: 'Department',
                        tags: {},
                        required: false,
                        orderWeight: 0,
                    },
                    Location: {
                        name: 'Location',
                        tags: {},
                        required: false,
                        orderWeight: 1,
                    },
                });
                expect(hasIndependentTags(policy, policyTagList)).toBe(false);
            });

            it('returns true when tags are independent and at least one tag exists', () => {
                const policy = createMock<Policy>({hasMultipleTagLists: true});
                const policyTagList = createMock<PolicyTagLists>({
                    Department: {
                        name: 'Department',
                        tags: {
                            Engineering: {name: 'Engineering', enabled: true},
                        },
                        required: false,
                        orderWeight: 0,
                    },
                });
                expect(hasIndependentTags(policy, policyTagList)).toBe(true);
            });

            it('returns true when at least one tag list has tags and others are empty', () => {
                const policy = createMock<Policy>({hasMultipleTagLists: true});
                const policyTagList = createMock<PolicyTagLists>({
                    Department: {
                        name: 'Department',
                        tags: {},
                        required: false,
                        orderWeight: 0,
                    },
                    Location: {
                        name: 'Location',
                        tags: {
                            'New York': {name: 'New York', enabled: true},
                        },
                        required: false,
                        orderWeight: 1,
                    },
                });
                expect(hasIndependentTags(policy, policyTagList)).toBe(true);
            });

            it('returns false when policyTagList is undefined', () => {
                const policy = createMock<Policy>({hasMultipleTagLists: true});
                expect(hasIndependentTags(policy, undefined)).toBe(false);
            });
        });

        describe('getCleanedTagName', () => {
            it.each([
                ['unescapes colons used to build multi-level tags', 'Parent\\: Child', 'Parent: Child'],
                ['HTML-decodes encoded entities', 'R&amp;D', 'R&D'],
                ['unescapes colons and decodes entities together', 'R&amp;D\\: Lab', 'R&D: Lab'],
                ['returns a plain tag unchanged', 'Engineering', 'Engineering'],
                ['returns an empty string for an empty tag', '', ''],
            ])('%s', (_description, tag, expected) => {
                // Given a raw tag name as stored on a transaction or policy
                // When it is cleaned for display
                const result = getCleanedTagName(tag);

                // Then escaped colons are restored and HTML entities are decoded so the user sees the readable name
                expect(result).toBe(expected);
            });
        });

        describe('escapeTagName', () => {
            it.each([
                ['escapes a plain colon', 'Plain:Colon', 'Plain\\:Colon'],
                ['keeps an already escaped colon unchanged', 'Parent\\: Child', 'Parent\\: Child'],
                ['escapes consecutive colons', 'a::b', 'a\\:\\:b'],
                ['escapes a colon preceded by an escaped backslash', 'parent\\\\:child', 'parent\\\\\\:child'],
                ['keeps a colon preceded by an escaped backslash and an escaped colon unchanged', 'a\\\\\\:b', 'a\\\\\\:b'],
                ['returns a tag without colons unchanged', 'Engineering', 'Engineering'],
            ])('%s', (_description, tag, expected) => {
                // Given a tag name typed by the user
                // When it is escaped before being saved
                const result = escapeTagName(tag);

                // Then only colons that are not already escaped get a backslash, matching the backend
                expect(result).toBe(expected);
            });

            it('returns the same result when run twice', () => {
                // Given a tag name that has already been escaped once, as happens when an existing tag is re-saved
                const escapedOnce = escapeTagName('Parent: Child\\: Grandchild');

                // When it is escaped again
                const escapedTwice = escapeTagName(escapedOnce);

                // Then no extra backslashes are added, so re-saving a tag cannot change it
                expect(escapedTwice).toBe(escapedOnce);
            });

            it('keeps a tag with an already escaped colon as a single tag level', () => {
                // Given a tag created with an already escaped colon
                const escapedTag = escapeTagName('Parent\\: Child');

                // When the saved tag is split into tag levels
                const result = getTagArrayFromName(escapedTag);

                // Then it stays one tag level instead of being split into `Parent\\` and ` Child`
                expect(result).toEqual(['Parent\\: Child']);
            });

            it.each([
                ['an escaped backslash before a colon', 'parent\\\\:child', 'parent\\\\\\:child'],
                ['an escaped backslash and an escaped colon', 'a\\\\\\:b', 'a\\\\\\:b'],
            ])('keeps a tag with %s as a single tag level', (_description, tag, expected) => {
                // Given a tag whose colon is preceded by backslashes
                const escapedTag = escapeTagName(tag);

                // When the saved tag is split into tag levels
                const result = getTagArrayFromName(escapedTag);

                // Then it stays one tag level, because every saved colon has an odd number of backslashes before it
                expect(result).toEqual([expected]);
            });
        });

        describe('getTagLists', () => {
            it('returns an empty array when the policy tag lists are undefined', () => {
                // Given a policy whose tag lists have not loaded
                // When the tag lists are read
                const result = getTagLists(undefined);

                // Then no tag lists are returned
                expect(result).toEqual([]);
            });

            it('returns an empty array when the policy has no tag lists', () => {
                // Given a policy with an empty tag lists object
                // When the tag lists are read
                const result = getTagLists({});

                // Then no tag lists are returned
                expect(result).toEqual([]);
            });

            it('returns the tag lists sorted by orderWeight', () => {
                // Given tag lists stored out of orderWeight order, as they can arrive from Onyx
                const policyTagLists = createMock<PolicyTagLists>({
                    Project: {name: 'Project', orderWeight: 2, required: false, tags: {}},
                    Department: {name: 'Department', orderWeight: 0, required: false, tags: {}},
                    Location: {name: 'Location', orderWeight: 1, required: false, tags: {}},
                });

                // When the tag lists are read
                const result = getTagLists(policyTagLists);

                // Then they come back in level order so index N maps to the Nth tag level
                expect(result.map((tagList) => tagList.name)).toEqual(['Department', 'Location', 'Project']);
            });

            it('skips a tag list left as null by an Onyx merge', () => {
                // Given tag lists where an Onyx merge left a deleted list as null
                const mergedTagLists = {
                    Location: {name: 'Location', orderWeight: 1, required: false, tags: {}},
                    Project: null,
                    Department: {name: 'Department', orderWeight: 0, required: false, tags: {}},
                };
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                const policyTagLists = mergedTagLists as unknown as PolicyTagLists;

                // When the tag lists are read
                const result = getTagLists(policyTagLists);

                // Then the null list is dropped instead of crashing the orderWeight sort
                expect(result.map((tagList) => tagList.name)).toEqual(['Department', 'Location']);
            });
        });

        describe('getCommaSeparatedTagNameWithSanitizedColons', () => {
            it.each([
                ['joins each tag level with a comma', 'Department:Engineering:Backend', 'Department, Engineering, Backend'],
                ['skips empty tag levels', 'Department::Backend', 'Department, Backend'],
                ['keeps escaped colons inside a single level', 'Parent\\: Child:Engineering', 'Parent: Child, Engineering'],
                ['HTML-decodes each level', 'R&amp;D:Engineering', 'R&D, Engineering'],
                ['returns a single-level tag unchanged', 'Engineering', 'Engineering'],
                ['returns an empty string for an empty tag', '', ''],
            ])('%s', (_description, tag, expected) => {
                // Given a colon-delimited multi-level tag
                // When it is converted for display
                const result = getCommaSeparatedTagNameWithSanitizedColons(tag);

                // Then each non-empty level is cleaned and the levels are joined with commas
                expect(result).toBe(expected);
            });
        });

        describe('isMultiLevelTags', () => {
            it('returns false when the policy tag lists are undefined', () => {
                // Given a policy whose tag lists have not loaded
                // When checking for multi-level tags
                // Then it is not treated as multi-level
                expect(isMultiLevelTags(undefined)).toBe(false);
            });

            it('returns false when the policy has no tag lists', () => {
                // Given a policy with no tag lists
                // When checking for multi-level tags
                // Then it is not treated as multi-level
                expect(isMultiLevelTags({})).toBe(false);
            });

            it('returns false when the policy has a single tag list', () => {
                // Given a policy with only one tag list
                const policyTagLists = createMock<PolicyTagLists>({
                    Department: {name: 'Department', orderWeight: 0, required: false, tags: {}},
                });

                // When checking for multi-level tags
                // Then a single list is not multi-level
                expect(isMultiLevelTags(policyTagLists)).toBe(false);
            });

            it('returns true when the policy has more than one tag list', () => {
                // Given a policy with two tag lists
                const policyTagLists = createMock<PolicyTagLists>({
                    Department: {name: 'Department', orderWeight: 0, required: false, tags: {}},
                    Location: {name: 'Location', orderWeight: 1, required: false, tags: {}},
                });

                // When checking for multi-level tags
                // Then more than one list means the policy uses multi-level tags
                expect(isMultiLevelTags(policyTagLists)).toBe(true);
            });
        });
    });

    describe('payments', () => {
        describe('getReimburserEmail', () => {
            it('should return undefined when reimbursement is disabled', () => {
                const policy = createMock<Policy>({
                    id: '1',
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
                    reimburser: 'reimburser@example.com',
                    achAccount: {reimburser: 'ach@example.com'},
                    owner: 'owner@example.com',
                });
                expect(getReimburserEmail(policy)).toBeUndefined();
            });

            it('should resolve the payer for manual (indirect) reimbursement from achAccount.reimburser', () => {
                const policy = createMock<Policy>({
                    id: '1',
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                    achAccount: {reimburser: 'ach@example.com'},
                    owner: 'owner@example.com',
                });
                expect(getReimburserEmail(policy)).toBe('ach@example.com');
            });

            it('should prefer achAccount.reimburser over policy.reimburser', () => {
                // Given a workspace that names a payer in both fields
                const policy = createMock<Policy>({
                    id: '1',
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                    reimburser: 'reimburser@example.com',
                    achAccount: {reimburser: 'ach@example.com'},
                });

                // When the payer is resolved
                const reimburserEmail = getReimburserEmail(policy);

                // Then achAccount.reimburser wins, because it is the field the server updates on every payer change
                expect(reimburserEmail).toBe('ach@example.com');
            });

            it('should resolve the new payer after a payer change reaches only achAccount.reimburser', () => {
                // Given a workspace whose payer changed after the Search page last loaded it, so only achAccount.reimburser has the new payer
                const policy = createMock<Policy>({
                    id: '1',
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                    reimburser: 'old-payer@example.com',
                    achAccount: {reimburser: 'new-payer@example.com'},
                    owner: 'owner@example.com',
                });

                // When the payer is resolved
                const reimburserEmail = getReimburserEmail(policy);

                // Then the new payer is returned, so the old payer's stale policy.reimburser doesn't keep the Pay actions
                expect(reimburserEmail).toBe('new-payer@example.com');
            });

            it('should fall back to policy.reimburser when the policy has no achAccount', () => {
                // Given a member's copy of the workspace, which has no achAccount because they have no payments access
                const policy = createMock<Policy>({
                    id: '1',
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                    reimburser: 'payer@example.com',
                    owner: 'owner@example.com',
                });

                // When the payer is resolved
                const reimburserEmail = getReimburserEmail(policy);

                // Then policy.reimburser is used, so a payments admin who is the payer still gets the Pay action
                expect(reimburserEmail).toBe('payer@example.com');
            });

            it('should fall back to the owner for manual reimbursement when no reimburser is set', () => {
                const policy = createMock<Policy>({
                    id: '1',
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                    owner: 'owner@example.com',
                });
                expect(getReimburserEmail(policy)).toBe('owner@example.com');
            });

            it('should not fall back to the owner for auto reimbursement when no reimburser is set', () => {
                const policy = createMock<Policy>({
                    id: '1',
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                    owner: 'owner@example.com',
                });
                expect(getReimburserEmail(policy)).toBeUndefined();
            });

            it('should resolve the payer for deprecated manual reimbursement', () => {
                // Given a workspace on Indirect reimbursement that reports the deprecated value and names no payer
                const policy = createMock<Policy>({
                    id: '1',
                    reimbursementChoice: CONST.POLICY.DEPRECATED_REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                    owner: 'owner@example.com',
                });

                // When the payer is resolved
                const reimburserEmail = getReimburserEmail(policy);

                // Then it falls back to the owner, because the deprecated value means Indirect just like the plain one
                expect(reimburserEmail).toBe('owner@example.com');
            });

            it('should return undefined when deprecated reimbursement is disabled', () => {
                // Given a workspace that reports the deprecated disabled value but still names a payer
                const policy = createMock<Policy>({
                    id: '1',
                    reimbursementChoice: CONST.POLICY.DEPRECATED_REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
                    reimburser: 'reimburser@example.com',
                    owner: 'owner@example.com',
                });

                // When the payer is resolved
                const reimburserEmail = getReimburserEmail(policy);

                // Then nobody is returned, because a disabled workspace has no payer no matter who is named on it
                expect(reimburserEmail).toBeUndefined();
            });
        });

        describe('areApprovalsEnabled', () => {
            it('should be false when there is no policy', () => {
                // Given no policy, which happens while a workspace is still loading

                // When approvals are resolved
                // Then they read as off, rather than as on by virtue of the policy not saying they are off
                expect(areApprovalsEnabled(undefined)).toBe(false);
            });

            it('should be false when the policy has no approval mode yet', () => {
                // Given a workspace whose approval mode has not come back from the server
                const policy = createMock<Policy>({id: '1'});

                // When approvals are resolved
                // Then they read as off, which is what separates this from `!isSubmitAndClose(policy)`
                expect(areApprovalsEnabled(policy)).toBe(false);
            });

            it('should be false when the workspace submits and closes', () => {
                // Given a workspace that has approvals turned off
                const policy = createMock<Policy>({id: '1', approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL});

                // When approvals are resolved
                // Then they read as off
                expect(areApprovalsEnabled(policy)).toBe(false);
            });

            it.each([CONST.POLICY.APPROVAL_MODE.BASIC, CONST.POLICY.APPROVAL_MODE.ADVANCED])('should be true in %s mode', (approvalMode) => {
                // Given a workspace on an approval mode that submits to an approver
                const policy = createMock<Policy>({id: '1', approvalMode});

                // When approvals are resolved
                // Then they read as on
                expect(areApprovalsEnabled(policy)).toBe(true);
            });
        });

        describe('getReimbursementChoice', () => {
            it('should return undefined when there is no policy', () => {
                // Given no policy, which happens while a workspace is still loading

                // When the choice is resolved
                const choice = getReimbursementChoice(undefined);

                // Then nothing is returned, so callers fall back to their own defaults instead of guessing a choice
                expect(choice).toBeUndefined();
            });

            it('should return undefined when the policy has no choice', () => {
                // Given a workspace that reports no reimbursement choice at all
                const policy = createMock<Policy>({id: '1'});

                // When the choice is resolved
                const choice = getReimbursementChoice(policy);

                // Then nothing is returned, because an absent choice must stay absent rather than become a real value
                expect(choice).toBeUndefined();
            });

            it.each([CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES, CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO, CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL])(
                'should pass through the current value %s',
                (choice) => {
                    // Given a workspace on one of the three values the app already understands
                    const policy = createMock<Policy>({id: '1', reimbursementChoice: choice});

                    // When the choice is resolved
                    const resolvedChoice = getReimbursementChoice(policy);

                    // Then it is returned untouched, so resolving cannot change the meaning of a workspace that was already correct
                    expect(resolvedChoice).toBe(choice);
                },
            );

            it.each([
                [CONST.POLICY.DEPRECATED_REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO, CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO],
                [CONST.POLICY.DEPRECATED_REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL, CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL],
            ])('should resolve %s to %s', (deprecatedChoice, expectedChoice) => {
                // Given a workspace that reports a deprecated value
                const policy = createMock<Policy>({id: '1', reimbursementChoice: deprecatedChoice});

                // When the choice is resolved
                const resolvedChoice = getReimbursementChoice(policy);

                // Then it becomes the plain value it means, so every comparison downstream treats the workspace correctly
                expect(resolvedChoice).toBe(expectedChoice);
            });

            it('should not resolve a value that merely starts with the deprecated prefix', () => {
                // Given a workspace on an unknown value that only shares the deprecated prefix
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The value outside the type is the scenario under test.
                const policy = createMock<Policy>({id: '1', reimbursementChoice: 'deprecated_reimburseSomethingElse' as Policy['reimbursementChoice']});

                // When the choice is resolved
                const resolvedChoice = getReimbursementChoice(policy);

                // Then it is passed through, because matching on the prefix would silently invent a meaning for a value we do not know
                expect(resolvedChoice).toBe('deprecated_reimburseSomethingElse');
            });
        });

        describe('hasReimbursementCountries', () => {
            it('returns false when there is no policy', () => {
                // Given no policy, which happens while a workspace is still loading

                // When we check for selected countries before policy data has loaded
                const hasCountries = hasReimbursementCountries(undefined);

                // Then missing policy data does not imply any selected countries
                expect(hasCountries).toBe(false);
            });

            it('returns false when no countries are selected', () => {
                // Given a workspace with an empty countries list and no business bank account
                const policy = createMock<Policy>({id: '1', reimbursement: {countries: {}}});

                // When we check for selected countries on an unconfigured workspace
                const hasCountries = hasReimbursementCountries(policy);

                // Then an empty list does not count as a country selection
                expect(hasCountries).toBe(false);
            });

            it('returns false when every country has a falsy value', () => {
                // Given a workspace whose countries are all deselected
                // @ts-expect-error - Defensively handles malformed country entries that violate the object type.
                const policy = createMock<Policy>({id: '1', reimbursement: {countries: {US: false, GB: null}}});

                // When we check countries that retain deselected entries in Onyx
                const hasCountries = hasReimbursementCountries(policy);

                // Then deselected entries do not count as selected countries
                expect(hasCountries).toBe(false);
            });

            it('returns true when a country has a truthy value', () => {
                // Given a workspace with a selected business bank account country
                // @ts-expect-error - Defensively handles malformed country entries that violate the object type.
                const policy = createMock<Policy>({id: '1', reimbursement: {countries: {US: false, GB: []}}});

                // When we check a mixture of selected and deselected countries
                const hasCountries = hasReimbursementCountries(policy);

                // Then the truthy entry counts even when its array is empty
                expect(hasCountries).toBe(true);
            });

            it('returns false when only a business bank account is connected', () => {
                // Given a workspace with a connected business bank account and no countries
                const policy = createMock<Policy>({id: '1', achAccount: {bankAccountID: 123}});

                // When we check country selection independently of connected accounts
                const hasCountries = hasReimbursementCountries(policy);

                // Then a bank account alone does not count as a selected country
                expect(hasCountries).toBe(false);
            });

            it('returns false when the bank account ID is 0 and countries are missing', () => {
                // Given a workspace whose achAccount has no real bank account ID
                const policy = createMock<Policy>({id: '1', achAccount: {bankAccountID: 0}});

                // When we check a workspace without reimbursement country data
                const hasCountries = hasReimbursementCountries(policy);

                // Then missing countries do not count regardless of the bank account ID
                expect(hasCountries).toBe(false);
            });
        });

        describe('isCurrencyChangeBlockedByDirectReimbursement', () => {
            it('should allow a change to HKD on a NOK Direct workspace when the linked account currency only comes from the bank account list', () => {
                // Given a NOK Direct workspace whose achAccount has no bank currency and a linked non-US Corpay EUR account in the list
                const policy = createMock<Policy>({
                    id: '1',
                    outputCurrency: 'NOK',
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                    achAccount: {bankAccountID: 123, state: CONST.BANK_ACCOUNT.STATE.OPEN},
                });
                const bankAccountList = createMock<BankAccountList>({
                    '123': {
                        methodID: 123,
                        bankCurrency: 'EUR',
                        bankCountry: 'DE',
                        accountData: {state: CONST.BANK_ACCOUNT.STATE.OPEN, additionalData: {globalReimbursementProvider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.CORPAY}},
                    },
                });

                // When the admin picks HKD with the beta on
                const isBlocked = isCurrencyChangeBlockedByDirectReimbursement(policy, 'HKD', true, bankAccountList);

                // Then the change is allowed, because HKD differs from the EUR account currency
                expect(isBlocked).toBe(false);
            });

            it('should allow a change when the policy ACH state is absent but the reimbursement account is open', () => {
                // Given a NOK Direct workspace whose achAccount lacks a state, an open reimbursement account, and a linked non-US Corpay EUR account in the list
                const policy = createMock<Policy>({
                    id: '1',
                    outputCurrency: 'NOK',
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                    achAccount: {bankAccountID: 123, bankCurrency: 'EUR'},
                });
                const bankAccountList = createMock<BankAccountList>({
                    '123': {
                        methodID: 123,
                        bankCurrency: 'EUR',
                        bankCountry: 'DE',
                        accountData: {state: CONST.BANK_ACCOUNT.STATE.OPEN, additionalData: {globalReimbursementProvider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.CORPAY}},
                    },
                });

                // When the admin picks HKD with the beta on and the reimbursement account state passed in
                const isBlocked = isCurrencyChangeBlockedByDirectReimbursement(policy, 'HKD', true, bankAccountList, CONST.BANK_ACCOUNT.STATE.OPEN);

                // Then the change is allowed, because the effective ACH state is open
                expect(isBlocked).toBe(false);
            });

            it('should block a currency outside the direct reimbursement list on a Direct workspace', () => {
                // Given a USD workspace on Direct reimbursement, which the server only lets switch to a direct reimbursement currency
                const policy = createMock<Policy>({id: '1', outputCurrency: CONST.CURRENCY.USD, reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES});

                // When the admin picks HKD
                const isBlocked = isCurrencyChangeBlockedByDirectReimbursement(policy, 'HKD');

                // Then the change is blocked, so the picker explains it instead of sending a request the server rejects
                expect(isBlocked).toBe(true);
            });

            it.each([CONST.CURRENCY.AUD, CONST.CURRENCY.CAD, CONST.CURRENCY.EUR, CONST.CURRENCY.GBP, CONST.CURRENCY.SGD])('should allow %s on a Direct workspace', (currency) => {
                // Given a USD workspace on Direct reimbursement
                const policy = createMock<Policy>({id: '1', outputCurrency: CONST.CURRENCY.USD, reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES});

                // When the admin picks a currency the server accepts for Direct reimbursement
                const isBlocked = isCurrencyChangeBlockedByDirectReimbursement(policy, currency);

                // Then the change goes through, matching the server's direct reimbursement list
                expect(isBlocked).toBe(false);
            });

            it.each([CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL, CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO])(
                'should allow any currency when reimbursement is %s',
                (choice) => {
                    // Given a workspace that does not use Direct reimbursement, so the server has no currency restriction
                    const policy = createMock<Policy>({id: '1', outputCurrency: CONST.CURRENCY.USD, reimbursementChoice: choice});

                    // When the admin picks HKD
                    const isBlocked = isCurrencyChangeBlockedByDirectReimbursement(policy, 'HKD');

                    // Then the change goes through
                    expect(isBlocked).toBe(false);
                },
            );

            it('should allow a currency that differs from the VBA currency when a mismatched currency VBA is usable', () => {
                // Given a Direct workspace with an open EUR VBA and the mismatched currency beta on
                const policy = createMock<Policy>({
                    id: '1',
                    outputCurrency: CONST.CURRENCY.EUR,
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                    achAccount: {bankAccountID: 1, state: CONST.BANK_ACCOUNT.STATE.OPEN, bankCurrency: CONST.CURRENCY.EUR},
                });

                // When the admin picks NOK, which is outside the direct reimbursement list and differs from the VBA currency
                const isBlocked = isCurrencyChangeBlockedByDirectReimbursement(policy, 'NOK', true);

                // Then the change goes through, because the server accepts it
                expect(isBlocked).toBe(false);
            });

            it('should block a currency outside the direct reimbursement list when the linked account is a US USD account without a copy', () => {
                // Given a Direct workspace whose linked account is in USD and has no copy in the bank account list
                const policy = createMock<Policy>({
                    id: '1',
                    outputCurrency: CONST.CURRENCY.USD,
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                    achAccount: {bankAccountID: 1, state: CONST.BANK_ACCOUNT.STATE.OPEN, bankCurrency: CONST.CURRENCY.USD},
                });

                // When the admin picks NOK with the beta on
                const isBlocked = isCurrencyChangeBlockedByDirectReimbursement(policy, 'NOK', true, {});

                // Then the change is blocked, because the server rejects a US account
                expect(isBlocked).toBe(true);
            });

            it('should block a currency outside the direct reimbursement list when the linked account is a US Corpay account in the list', () => {
                // Given a Direct workspace whose linked account is a US account in the bank account list
                const policy = createMock<Policy>({
                    id: '1',
                    outputCurrency: CONST.CURRENCY.USD,
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                    achAccount: {bankAccountID: 1, state: CONST.BANK_ACCOUNT.STATE.OPEN, bankCurrency: CONST.CURRENCY.USD},
                });
                const bankAccountList = createMock<BankAccountList>({
                    '1': {
                        methodID: 1,
                        bankCurrency: CONST.CURRENCY.USD,
                        bankCountry: CONST.COUNTRY.US,
                        accountData: {state: CONST.BANK_ACCOUNT.STATE.OPEN, additionalData: {globalReimbursementProvider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.CORPAY}},
                    },
                });

                // When the admin picks NOK with the beta on
                const isBlocked = isCurrencyChangeBlockedByDirectReimbursement(policy, 'NOK', true, bankAccountList);

                // Then the change is blocked, because the server needs a non-US Corpay account
                expect(isBlocked).toBe(true);
            });

            it('should still block a currency outside the direct reimbursement list when the beta is off', () => {
                // Given a Direct workspace with an open EUR VBA and the mismatched currency beta off
                const policy = createMock<Policy>({
                    id: '1',
                    outputCurrency: CONST.CURRENCY.EUR,
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                    achAccount: {bankAccountID: 1, state: CONST.BANK_ACCOUNT.STATE.OPEN, bankCurrency: CONST.CURRENCY.EUR},
                });

                // When the admin picks NOK
                const isBlocked = isCurrencyChangeBlockedByDirectReimbursement(policy, 'NOK', false);

                // Then the change stays blocked
                expect(isBlocked).toBe(true);
            });

            it('should allow switching back to the VBA currency when it is a Corpay currency', () => {
                // Given a Direct workspace with an open NOK VBA and the beta on
                const policy = createMock<Policy>({
                    id: '1',
                    outputCurrency: CONST.CURRENCY.EUR,
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                    achAccount: {bankAccountID: 1, state: CONST.BANK_ACCOUNT.STATE.OPEN, bankCurrency: 'NOK'},
                });

                // When the admin picks NOK, the same currency as the VBA
                const isBlocked = isCurrencyChangeBlockedByDirectReimbursement(policy, 'NOK', true);

                // Then the change goes through, because the server only requires a Corpay currency
                expect(isBlocked).toBe(false);
            });

            it('should block a currency that Corpay does not support when a mismatched currency VBA is usable', () => {
                // Given a Direct workspace with an open EUR VBA and the beta on
                const policy = createMock<Policy>({
                    id: '1',
                    outputCurrency: CONST.CURRENCY.EUR,
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                    achAccount: {bankAccountID: 1, state: CONST.BANK_ACCOUNT.STATE.OPEN, bankCurrency: CONST.CURRENCY.EUR},
                });

                // When the admin picks CHF, which is not a Corpay currency
                const isBlocked = isCurrencyChangeBlockedByDirectReimbursement(policy, 'CHF', true);

                // Then the change is blocked, because the server rejects it
                expect(isBlocked).toBe(true);
            });

            it('should allow picking the current currency on a Direct workspace', () => {
                // Given an HKD workspace on Direct reimbursement, which can exist on legacy workspaces
                const policy = createMock<Policy>({id: '1', outputCurrency: 'HKD', reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES});

                // When the admin picks the currency the workspace already uses
                const isBlocked = isCurrencyChangeBlockedByDirectReimbursement(policy, 'HKD');

                // Then nothing is blocked, because nothing changes on the server either
                expect(isBlocked).toBe(false);
            });
        });

        describe('arePaymentsEnabled', () => {
            it.each([
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES, true],
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL, true],
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO, false],
                [CONST.POLICY.DEPRECATED_REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL, true],
                [CONST.POLICY.DEPRECATED_REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO, false],
            ])('should return %s -> %s', (choice, expected) => {
                // Given a workspace on one of the current or deprecated values
                const policy = createMock<Policy>({id: '1', reimbursementChoice: choice});

                // When payments availability is checked
                const paymentsEnabled = arePaymentsEnabled(policy);

                // Then only a disabled workspace turns payments off, whichever of the two values it reports
                expect(paymentsEnabled).toBe(expected);
            });
        });

        describe('getReimbursementAccountCountries', () => {
            it('should return countries with a connected bank account and the country of the workspace bank account', () => {
                // Given a workspace with an AU withdrawal account in its countries and a GB account the admin owns
                const policy = createMock<Policy>({
                    id: '1',
                    outputCurrency: CONST.CURRENCY.GBP,
                    achAccount: {bankAccountID: 2, accountNumber: '', routingNumber: '', addressName: '', bankName: '', reimburser: ''},
                    reimbursement: {countries: {AU: {bankAccountID: 1}, FR: {}}},
                });
                const bankAccountList = {2: createMock<BankAccount>({accountData: {additionalData: {country: 'GB'}}})};

                // When the countries that can't be deselected are read
                const countries = getReimbursementAccountCountries(policy, getPolicyBankAccountCountry(policy, bankAccountList));

                // Then both account countries are returned, because the server never removes either one
                expect(countries).toEqual(['AU', 'GB']);
            });

            it('should treat a workspace bank account with no country as a US account', () => {
                // Given a legacy bank account that the admin owns and that has no country
                const policy = createMock<Policy>({
                    id: '1',
                    achAccount: {bankAccountID: 2, accountNumber: '', routingNumber: '', addressName: '', bankName: '', reimburser: ''},
                });
                const bankAccountList = {2: createMock<BankAccount>({accountData: {additionalData: {}}})};

                // When the bank account's country is read
                const country = getPolicyBankAccountCountry(policy, bankAccountList);

                // Then it is US, because legacy US accounts were saved without a country
                expect(country).toBe(CONST.COUNTRY.US);
            });

            it('should read the top-level bankCountry when the bank account has no nested country', () => {
                // Given a GB bank account that the admin owns and that only has the top-level bankCountry
                const policy = createMock<Policy>({
                    id: '1',
                    achAccount: {bankAccountID: 2, accountNumber: '', routingNumber: '', addressName: '', bankName: '', reimburser: ''},
                });
                const bankAccountList = {2: createMock<BankAccount>({bankCountry: 'GB', accountData: {additionalData: {}}})};

                // When the bank account's country is read
                const country = getPolicyBankAccountCountry(policy, bankAccountList);

                // Then it is GB, so US isn't added and locked for a workspace whose bank account is outside the US
                expect(country).toBe('GB');
            });

            it('should fall back to US for a USD workspace whose bank account the admin does not own', () => {
                // Given a USD workspace whose bank account isn't in the admin's bank account list
                const policy = createMock<Policy>({
                    id: '1',
                    outputCurrency: CONST.CURRENCY.USD,
                    achAccount: {bankAccountID: 2, accountNumber: '', routingNumber: '', addressName: '', bankName: '', reimburser: ''},
                });

                // When the countries that can't be deselected are read
                const countries = getReimbursementAccountCountries(policy, getPolicyBankAccountCountry(policy, {}));

                // Then US is returned, because a USD workspace's bank account is always in the US
                expect(countries).toEqual([CONST.COUNTRY.US]);
            });
        });

        describe('canAdminPayReport', () => {
            describe.each([CONST.POLICY.ROLE.ADMIN, CONST.POLICY.ROLE.PAYMENTS_ADMIN])('for a non-payer %s', (role) => {
                it.each([
                    [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES, true],
                    [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL, true],
                    [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO, false],
                    [CONST.POLICY.DEPRECATED_REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL, true],
                    [CONST.POLICY.DEPRECATED_REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO, false],
                ])('should allow payment for %s: %s', (reimbursementChoice, expected) => {
                    // Given a non-payer admin on a workspace using a current or deprecated reimbursement choice
                    const policy = createMock<Policy>({
                        type: CONST.POLICY.TYPE.CORPORATE,
                        role,
                        reimbursementChoice,
                        reimburser: 'payer@example.com',
                        owner: 'payer@example.com',
                    });

                    // When the admin's permission to pay a report is checked
                    const canPay = canAdminPayReport(policy, 'admin@example.com');

                    // Then deprecated choices preserve the same payment access as their current equivalents
                    expect(canPay).toBe(expected);
                });
            });

            it.each([CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL, CONST.POLICY.DEPRECATED_REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL])(
                'should not allow a regular member to pay for %s',
                (reimbursementChoice) => {
                    // Given a regular member on a workspace with manual reimbursement enabled
                    const policy = createMock<Policy>({
                        type: CONST.POLICY.TYPE.CORPORATE,
                        role: CONST.POLICY.ROLE.USER,
                        reimbursementChoice,
                    });

                    // When payment access is checked with either representation of manual reimbursement
                    const canPay = canAdminPayReport(policy, 'member@example.com');

                    // Then normalizing the reimbursement choice does not grant payment permissions to regular members
                    expect(canPay).toBe(false);
                },
            );

            it.each([CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES, CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL])(
                'should not allow a card admin to pay for %s',
                (reimbursementChoice) => {
                    // Given a card admin on a workspace with payments enabled, who can read every report
                    const policy = createMock<Policy>({
                        type: CONST.POLICY.TYPE.CORPORATE,
                        role: CONST.POLICY.ROLE.CARD_ADMIN,
                        reimbursementChoice,
                        reimburser: 'payer@example.com',
                        owner: 'payer@example.com',
                    });

                    // When the card admin's permission to pay a report is checked
                    const canPay = canAdminPayReport(policy, 'cardadmin@example.com');

                    // Then reading every report does not grant payment, which needs write access to workspace payments
                    expect(canPay).toBe(false);
                },
            );
        });

        describe('canPayViaABA', () => {
            const AUWithdrawalAccount = {bankAccountID: 1, routingNumber: '762-133', accountNumber: 'XXXX4567', state: CONST.BANK_ACCOUNT.STATE.OPEN};
            const bankAccountList: BankAccountList = {
                1: createMock<BankAccount>({accountData: {bankAccountID: 1, routingNumber: '762-133', accountNumber: 'XXXX4567', state: CONST.BANK_ACCOUNT.STATE.OPEN}}),
            };

            it('should return true for an admin of an AUD workspace with an open AU withdrawal account', () => {
                // Given an AUD workspace's open AU withdrawal account that is shared with the admin
                const policy = createMock<Policy>({
                    id: '1',
                    role: CONST.POLICY.ROLE.ADMIN,
                    outputCurrency: CONST.CURRENCY.AUD,
                    reimbursement: {countries: {[CONST.COUNTRY.AU]: AUWithdrawalAccount}},
                });

                // When checking whether the admin can pay the workspace's reports via ABA
                const result = canPayViaABA(policy, true, bankAccountList);

                // Then they can, since the ABA file debits that withdrawal account
                expect(result).toBe(true);
            });

            it.each([
                ['the user is not an admin', {role: CONST.POLICY.ROLE.USER}],
                ['the workspace is not AUD', {outputCurrency: CONST.CURRENCY.USD}],
                ['the workspace has no AU withdrawal account', {reimbursement: {countries: {}}}],
                ['the AU withdrawal account is not open', {reimbursement: {countries: {[CONST.COUNTRY.AU]: {...AUWithdrawalAccount, state: CONST.BANK_ACCOUNT.STATE.PENDING}}}}],
                [
                    'the AU withdrawal account was set up through Corpay',
                    {reimbursement: {countries: {[CONST.COUNTRY.AU]: {...AUWithdrawalAccount, additionalData: {verifications: {corpay: {clientCode: 123}}}}}}},
                ],
            ])('should return false when %s', (_, overrides: Partial<Policy>) => {
                // Given a workspace that only misses one of the requirements
                const policy = createMock<Policy>({
                    id: '1',
                    role: CONST.POLICY.ROLE.ADMIN,
                    outputCurrency: CONST.CURRENCY.AUD,
                    reimbursement: {countries: {[CONST.COUNTRY.AU]: AUWithdrawalAccount}},
                    ...overrides,
                });

                // When checking whether its reports can be paid via ABA
                const result = canPayViaABA(policy, true, bankAccountList);

                // Then they can't, since only admins can pay via ABA, and the file needs an open AU withdrawal account
                expect(result).toBe(false);
            });

            it("should return false when the AU withdrawal account isn't shared with the admin", () => {
                // Given an AUD workspace's open AU withdrawal account that isn't shared with the admin
                const policy = createMock<Policy>({
                    id: '1',
                    role: CONST.POLICY.ROLE.ADMIN,
                    outputCurrency: CONST.CURRENCY.AUD,
                    reimbursement: {countries: {[CONST.COUNTRY.AU]: AUWithdrawalAccount}},
                });

                // When checking whether the admin can pay the workspace's reports via ABA
                const result = canPayViaABA(policy, true, {});

                // Then the admin can't pay, since they can only pay from an account shared with them
                expect(result).toBe(false);
            });
        });

        describe('getAccessibleABAWithdrawalAccount', () => {
            const policy = createMock<Policy>({
                id: '1',
                reimbursement: {countries: {[CONST.COUNTRY.AU]: {bankAccountID: 1, routingNumber: '762-133', accountNumber: 'XXXX4567', state: CONST.BANK_ACCOUNT.STATE.OPEN}}},
            });
            const sharedCopy = createMock<BankAccount>({
                accountData: {bankAccountID: 2, routingNumber: '762-133', accountNumber: 'XXXX4567', state: CONST.BANK_ACCOUNT.STATE.OPEN},
            });

            it('should return the copy of the workspace AU withdrawal account that was shared with the user', () => {
                // Given the workspace's AU withdrawal account was shared with the user
                const bankAccountList: BankAccountList = {2: sharedCopy};

                // When looking for a copy in the user's bank accounts
                const result = getAccessibleABAWithdrawalAccount(policy, bankAccountList);

                // Then their copy is found, even though its bankAccountID is different from the workspace's
                expect(result).toBe(sharedCopy);
            });

            it.each([
                ['the user has no bank accounts', undefined],
                ['the user deleted their copy', {2: {...sharedCopy, accountData: {...sharedCopy.accountData, state: CONST.BANK_ACCOUNT.STATE.DELETED}}}],
                ['the user only has another account with the same BSB', {3: {...sharedCopy, accountData: {...sharedCopy.accountData, bankAccountID: 3, accountNumber: 'XXXX9999'}}}],
                [
                    'the user only has another account with the same account number',
                    {3: {...sharedCopy, accountData: {...sharedCopy.accountData, bankAccountID: 3, routingNumber: '062-000'}}},
                ],
            ])('should return undefined when %s', (_, bankAccountList: BankAccountList | undefined) => {
                // Given the user has no copy of the workspace's AU withdrawal account they can pay from
                // When looking for a copy in the user's bank accounts
                const result = getAccessibleABAWithdrawalAccount(policy, bankAccountList);

                // Then none is found
                expect(result).toBeUndefined();
            });

            it('should return undefined when the workspace has no AU withdrawal account', () => {
                // Given a workspace without an AU withdrawal account
                const policyWithoutAUAccount = createMock<Policy>({id: '1', reimbursement: {countries: {}}});

                // When looking for a copy in the user's bank accounts
                const result = getAccessibleABAWithdrawalAccount(policyWithoutAUAccount, {2: sharedCopy});

                // Then none is found, even though the user has an AU bank account
                expect(result).toBeUndefined();
            });
        });

        describe('isPolicyPayingViaABA', () => {
            it('should return true when the AU withdrawal account was set up for ABA files', () => {
                // Given a workspace whose AU withdrawal account was added through the ABA form
                const policy = createMock<Policy>({id: '1', reimbursement: {countries: {[CONST.COUNTRY.AU]: {bankAccountID: 1, additionalData: {isForABA: true}}}}});

                // When checking whether it pays via ABA
                const result = isPolicyPayingViaABA(policy);

                // Then it does, so its members are sent to the ABA deposit account form
                expect(result).toBe(true);
            });

            it.each([
                ['the workspace has no AU withdrawal account', {countries: {}}],
                ['the AU withdrawal account was not set up for ABA files', {countries: {[CONST.COUNTRY.AU]: {bankAccountID: 1, additionalData: {}}}}],
            ])('should return false when %s', (_, reimbursement: Policy['reimbursement']) => {
                // Given a workspace without an AU withdrawal account made for ABA files
                const policy = createMock<Policy>({id: '1', reimbursement});

                // When checking whether it pays via ABA
                const result = isPolicyPayingViaABA(policy);

                // Then it doesn't, so its members get the usual deposit account form
                expect(result).toBe(false);
            });
        });

        describe('isPolicyPayer', () => {
            // The owner is the payer under Indirect reimbursement, so both values have to resolve to the same payer.
            it.each([CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL, CONST.POLICY.DEPRECATED_REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL])(
                'should treat the owner as the payer for %s',
                (choice) => {
                    // Given an owner who administers a workspace on Indirect reimbursement
                    const policy = createMock<Policy>({
                        id: '1',
                        role: CONST.POLICY.ROLE.ADMIN,
                        reimbursementChoice: choice,
                        owner: 'owner@example.com',
                    });

                    // When they are checked against the workspace
                    const isPayer = isPolicyPayer(policy, 'owner@example.com');

                    // Then they can pay, so the deprecated value does not strip an owner of the Pay button
                    expect(isPayer).toBe(true);
                },
            );

            it.each([CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO, CONST.POLICY.DEPRECATED_REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO])(
                'should treat nobody as the payer for %s',
                (choice) => {
                    // Given an owner who administers a workspace with reimbursement disabled
                    const policy = createMock<Policy>({
                        id: '1',
                        role: CONST.POLICY.ROLE.ADMIN,
                        reimbursementChoice: choice,
                        owner: 'owner@example.com',
                    });

                    // When they are checked against the workspace
                    const isPayer = isPolicyPayer(policy, 'owner@example.com');

                    // Then not even the owner can pay, so resolving the deprecated value does not hand out Pay where it was switched off
                    expect(isPayer).toBe(false);
                },
            );
        });

        describe('getOwnerChangePayerSuccessData', () => {
            it('should reassign policy.reimburser when the outgoing owner is the payer', () => {
                const policy = createMock<Policy>({
                    id: '1',
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                    reimburser: 'owner@example.com',
                    owner: 'owner@example.com',
                });

                expect(getOwnerChangePayerSuccessData(policy, 'new@example.com')).toEqual({reimburser: 'new@example.com'});
            });

            it('should reassign achAccount.reimburser when that is where the payer is stored', () => {
                const policy = createMock<Policy>({
                    id: '1',
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                    achAccount: {reimburser: 'owner@example.com'},
                    owner: 'owner@example.com',
                });

                expect(getOwnerChangePayerSuccessData(policy, 'new@example.com')).toEqual({achAccount: {reimburser: 'new@example.com'}});
            });

            it('should not reassign when the workspace has a bank account, because the backend keeps the former payer', () => {
                const policy = createMock<Policy>({
                    id: '1',
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                    reimburser: 'owner@example.com',
                    achAccount: {bankAccountID: 1234, reimburser: 'owner@example.com'},
                    owner: 'owner@example.com',
                });

                expect(getOwnerChangePayerSuccessData(policy, 'new@example.com')).toEqual({});
            });

            it('should not reassign when someone other than the outgoing owner is the payer', () => {
                const policy = createMock<Policy>({
                    id: '1',
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                    reimburser: 'payer@example.com',
                    owner: 'owner@example.com',
                });

                expect(getOwnerChangePayerSuccessData(policy, 'new@example.com')).toEqual({});
            });

            it('should not reassign when reimbursement is disabled', () => {
                const policy = createMock<Policy>({
                    id: '1',
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
                    reimburser: 'owner@example.com',
                    owner: 'owner@example.com',
                });

                expect(getOwnerChangePayerSuccessData(policy, 'new@example.com')).toEqual({});
            });

            it('should return no payer fields for an undefined policy', () => {
                expect(getOwnerChangePayerSuccessData(undefined, 'new@example.com')).toEqual({});
            });
        });
    });

    describe('errors', () => {
        describe('getPolicyBrickRoadIndicatorStatus', () => {
            const baseAdminPolicy: OnyxEntry<Policy> = createMock<OnyxEntry<Policy>>({
                id: 'ABC123',
                name: 'Test Workspace',
                type: CONST.POLICY.TYPE.TEAM,
                role: CONST.POLICY.ROLE.ADMIN,
                employeeList: {},
                connections: {},
                errors: {},
                errorFields: {},
            });

            const baseUserPolicy: OnyxEntry<Policy> = createMock<OnyxEntry<Policy>>({
                id: 'DEF456',
                name: 'User Workspace',
                type: CONST.POLICY.TYPE.TEAM,
                role: CONST.POLICY.ROLE.USER,
                employeeList: {},
                connections: {},
                errors: {},
                errorFields: {},
            });

            it('does return an ERROR RBR when a sync error exists for an admin', () => {
                const policyWithConnectionFailures = createMock<OnyxEntry<Policy>>({
                    ...baseAdminPolicy,
                    // Failed sync
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {
                            verified: false,
                            lastSync: {
                                errorDate: new Date().toISOString(),
                                errorMessage: 'Error',
                                isAuthenticationError: true,
                                isConnected: false,
                                isSuccessful: false,
                                source: 'NEWEXPENSIFY',
                                successfulDate: '',
                            },
                        },
                    }),
                });

                const result = getPolicyBrickRoadIndicatorStatus(policyWithConnectionFailures, false);
                expect(result).toEqual(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
            });

            it('does not return an ERROR RBR when a sync error exists for a user', () => {
                const policyWithConnectionFailures = createMock<OnyxEntry<Policy>>({
                    ...baseUserPolicy,
                    // Failed sync
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {
                            verified: false,
                            lastSync: {
                                errorDate: new Date().toISOString(),
                                errorMessage: 'Error',
                                isAuthenticationError: true,
                                isConnected: false,
                                isSuccessful: false,
                                source: 'NEWEXPENSIFY',
                                successfulDate: '',
                            },
                        },
                    }),
                });

                const result = getPolicyBrickRoadIndicatorStatus(policyWithConnectionFailures, false);
                expect(result).toBeUndefined();
            });

            it('does not return an ERROR RBR when no sync errors exist for an admin', () => {
                const policyWithoutConnections = createMock<OnyxEntry<Policy>>({
                    ...baseAdminPolicy,
                    connections: createMock<Connections>({}),
                });

                const policyWithoutConnectionFailures = createMock<OnyxEntry<Policy>>({
                    ...baseAdminPolicy,
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {
                            verified: true,
                            lastSync: {
                                errorDate: '',
                                errorMessage: '',
                                isAuthenticationError: false,
                                isConnected: true,
                                isSuccessful: true,
                                source: 'NEWEXPENSIFY',
                                successfulDate: '',
                            },
                        },
                    }),
                });

                const result = getPolicyBrickRoadIndicatorStatus(policyWithoutConnectionFailures, false);
                expect(result).toBeUndefined();

                const result2 = getPolicyBrickRoadIndicatorStatus(policyWithoutConnections, false);
                expect(result2).toBeUndefined();
            });

            it('does not return an ERROR RBR when no sync error exists for a user', () => {
                const policyWithoutConnections = createMock<OnyxEntry<Policy>>({
                    ...baseUserPolicy,
                    connections: createMock<Connections>({}),
                });

                const policyWithoutConnectionFailures = createMock<OnyxEntry<Policy>>({
                    ...baseUserPolicy,
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {
                            verified: true,
                            lastSync: {
                                errorDate: '',
                                errorMessage: '',
                                isAuthenticationError: false,
                                isConnected: true,
                                isSuccessful: true,
                                source: 'NEWEXPENSIFY',
                                successfulDate: '',
                            },
                        },
                    }),
                });

                const result = getPolicyBrickRoadIndicatorStatus(policyWithoutConnections, false);
                expect(result).toBeUndefined();

                const result2 = getPolicyBrickRoadIndicatorStatus(policyWithoutConnectionFailures, false);
                expect(result2).toBeUndefined();
            });

            describe('QBO Export Errors', () => {
                it('does return an ERROR RBR when a QBO sync error exists for an admin', () => {
                    const policyWithQBOSyncError = createMock<OnyxEntry<Policy>>({
                        ...baseAdminPolicy,
                        connections: createMock<Connections>({
                            [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                                lastSync: {
                                    errorDate: new Date().toISOString(),
                                    errorMessage: 'QBO sync failed',
                                    isAuthenticationError: true,
                                    isConnected: false,
                                    isSuccessful: false,
                                    source: 'NEWEXPENSIFY',
                                    successfulDate: '',
                                },
                            },
                        }),
                    });

                    const result = getPolicyBrickRoadIndicatorStatus(policyWithQBOSyncError, false);
                    expect(result).toEqual(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
                });

                it('does not return an ERROR RBR when a QBO sync error exists for a user', () => {
                    const policyWithQBOSyncError = createMock<OnyxEntry<Policy>>({
                        ...baseUserPolicy,
                        connections: createMock<Connections>({
                            [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                                lastSync: {
                                    errorDate: new Date().toISOString(),
                                    errorMessage: 'QBO sync failed',
                                    isAuthenticationError: true,
                                    isConnected: false,
                                    isSuccessful: false,
                                    source: 'NEWEXPENSIFY',
                                    successfulDate: '',
                                },
                            },
                        }),
                    });

                    const result = getPolicyBrickRoadIndicatorStatus(policyWithQBOSyncError, false);
                    expect(result).toBeUndefined();
                });

                it('does not return an ERROR RBR when no QBO sync errors exist for an admin', () => {
                    const policyWithSuccessfulQBOSync = createMock<OnyxEntry<Policy>>({
                        ...baseAdminPolicy,
                        connections: createMock<Connections>({
                            [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                                lastSync: {
                                    errorDate: '',
                                    errorMessage: '',
                                    isAuthenticationError: false,
                                    isConnected: true,
                                    isSuccessful: true,
                                    source: 'NEWEXPENSIFY',
                                    successfulDate: new Date().toISOString(),
                                },
                            },
                        }),
                    });

                    const result = getPolicyBrickRoadIndicatorStatus(policyWithSuccessfulQBOSync, false);
                    expect(result).toBeUndefined();
                });

                it('does not return an ERROR RBR when QBO sync is in progress for an admin', () => {
                    const policyWithQBOSyncError = createMock<OnyxEntry<Policy>>({
                        ...baseAdminPolicy,
                        connections: createMock<Connections>({
                            [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                                lastSync: {
                                    errorDate: new Date().toISOString(),
                                    errorMessage: 'QBO sync failed',
                                    isAuthenticationError: true,
                                    isConnected: false,
                                    isSuccessful: false,
                                    source: 'NEWEXPENSIFY',
                                    successfulDate: '',
                                },
                            },
                        }),
                    });

                    // When sync is in progress (second parameter is true), should not show error
                    const result = getPolicyBrickRoadIndicatorStatus(policyWithQBOSyncError, true);
                    expect(result).toBeUndefined();
                });

                it('does return an ERROR RBR when QBO reimbursable export destination account is missing for an admin', () => {
                    const policyWithMissingQBOAccount = createMock<OnyxEntry<Policy>>({
                        ...baseAdminPolicy,
                        connections: createMock<Connections>({
                            [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                                config: {
                                    reimbursableExpensesExportDestination: CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL,
                                    reimbursableExpensesAccount: undefined,
                                },
                            },
                        }),
                    });

                    const result = getPolicyBrickRoadIndicatorStatus(policyWithMissingQBOAccount, false);
                    expect(result).toEqual(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
                });

                it('does not return an ERROR RBR when QBO reimbursable export destination account is missing for a user', () => {
                    const policyWithMissingQBOAccount = createMock<OnyxEntry<Policy>>({
                        ...baseUserPolicy,
                        connections: createMock<Connections>({
                            [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                                config: {
                                    reimbursableExpensesExportDestination: CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL,
                                    reimbursableExpensesAccount: undefined,
                                },
                            },
                        }),
                    });

                    const result = getPolicyBrickRoadIndicatorStatus(policyWithMissingQBOAccount, false);
                    expect(result).toBeUndefined();
                });

                it('does not return an ERROR RBR when QBO reimbursable export destination account is configured for an admin', () => {
                    const policyWithQBOConfigured = createMock<OnyxEntry<Policy>>({
                        ...baseAdminPolicy,
                        connections: createMock<Connections>({
                            [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                                config: {
                                    reimbursableExpensesExportDestination: CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL,
                                    reimbursableExpensesAccount: {id: '123', name: 'Test Account'},
                                },
                            },
                        }),
                    });

                    const result = getPolicyBrickRoadIndicatorStatus(policyWithQBOConfigured, false);
                    expect(result).toBeUndefined();
                });

                it('does not return an ERROR RBR when QBO connection does not exist for an admin', () => {
                    const policyWithoutQBOConnection = createMock<OnyxEntry<Policy>>({
                        ...baseAdminPolicy,
                        connections: {},
                    });

                    const result = getPolicyBrickRoadIndicatorStatus(policyWithoutQBOConnection, false);
                    expect(result).toBeUndefined();
                });

                it('does not return an ERROR RBR when QBO reimbursable export destination is not set for an admin', () => {
                    const policyWithQBONoExportDestination = createMock<OnyxEntry<Policy>>({
                        ...baseAdminPolicy,
                        connections: createMock<Connections>({
                            [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                                config: {
                                    reimbursableExpensesExportDestination: undefined,
                                    reimbursableExpensesAccount: undefined,
                                },
                            },
                        }),
                    });

                    const result = getPolicyBrickRoadIndicatorStatus(policyWithQBONoExportDestination, false);
                    expect(result).toBeUndefined();
                });
            });
        });

        describe('hasPolicyRulesError', () => {
            // Whether a merchant rule failed is reduced by the caller's selector and covered in
            // ExpenseDefaultRuleUtilsTest, so only the agent rules and the pass-through are checked here.
            const POLICY_ID = 'policy-with-rules';

            it('returns false for an undefined policy', () => {
                expect(hasPolicyRulesError(undefined, false)).toBe(false);
            });

            it('returns false when no merchant or agent rules exist', () => {
                const policy: Policy = {...createRandomPolicy(0), id: POLICY_ID, rules: {}};
                expect(hasPolicyRulesError(policy, false)).toBe(false);
            });

            it('returns false when agent rules exist but none have errors', () => {
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    id: POLICY_ID,
                    rules: {agentRules: {ai1: {ruleID: 'ai1', prompt: 'p', created: '2026-06-08'}}},
                };
                expect(hasPolicyRulesError(policy, false)).toBe(false);
            });

            it('returns true when a merchant rule has errors', () => {
                const policy: Policy = {...createRandomPolicy(0), id: POLICY_ID, rules: {}};
                expect(hasPolicyRulesError(policy, true)).toBe(true);
            });

            it('returns true when an agent rule has errors', () => {
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    id: POLICY_ID,
                    rules: {
                        agentRules: {ai1: {ruleID: 'ai1', prompt: 'p', created: '2026-06-08', errors: {123: 'boom'}}},
                    },
                };
                expect(hasPolicyRulesError(policy, false)).toBe(true);
            });
        });

        describe('isQBORefreshTokenExpiringSoonSelector', () => {
            const buildQBOPolicy = (role: string, refreshTokenExpiresAt: number): Policy =>
                Object.assign(createRandomPolicy(1), {
                    role,
                    connections: {quickbooksOnline: {config: {credentials: {companyID: '12345', refreshTokenExpiresAt}}, lastSync: {isAuthenticationError: false}}},
                });
            const expiringSoon = Math.floor(Date.now() / 1000) + 3 * 86400;

            it('returns true for an admin whose QBO refresh token expires within the warning window', () => {
                expect(isQBORefreshTokenExpiringSoonSelector(buildQBOPolicy(CONST.POLICY.ROLE.ADMIN, expiringSoon))).toBe(true);
            });

            it('returns false for a member, since only admins can reconnect', () => {
                expect(isQBORefreshTokenExpiringSoonSelector(buildQBOPolicy(CONST.POLICY.ROLE.USER, expiringSoon))).toBe(false);
            });

            it('returns false when the token is still far from expiring or the policy is undefined', () => {
                expect(isQBORefreshTokenExpiringSoonSelector(buildQBOPolicy(CONST.POLICY.ROLE.ADMIN, Math.floor(Date.now() / 1000) + 60 * 86400))).toBe(false);
                expect(isQBORefreshTokenExpiringSoonSelector(undefined)).toBe(false);
            });
        });

        describe('isMergeHRCompleteSetupNeededSelector', () => {
            // Only the fields read by the selector are modeled here; `Object.assign` attaches the connection
            // to a real policy without an unsafe cast.
            type MergeHRTestConnection = {
                lastSync?: {syncStatus?: string};
                data?: {groups?: unknown[]};
                config?: {groups?: unknown[] | null};
            };
            const buildMergeHRPolicy = (seed: number, mergeHR: MergeHRTestConnection): Policy => Object.assign(createRandomPolicy(seed), {connections: {merge_hris: mergeHR}});
            const mergeHRBase = {
                lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.DONE},
                data: {groups: [{id: 'g1', name: 'Engineering'}]},
            };

            it('returns false when policy is undefined', () => {
                expect(isMergeHRCompleteSetupNeededSelector(undefined)).toBe(false);
            });

            it('returns false when policy has no merge_hris connection', () => {
                const policy = createRandomPolicy(1);
                expect(isMergeHRCompleteSetupNeededSelector(policy)).toBe(false);
            });

            it('returns false when sync is not done', () => {
                const policy = buildMergeHRPolicy(2, {...mergeHRBase, lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.SYNCING}});
                expect(isMergeHRCompleteSetupNeededSelector(policy)).toBe(false);
            });

            it('returns false when sync is done but there are no groups', () => {
                const policy = buildMergeHRPolicy(3, {...mergeHRBase, data: {groups: []}});
                expect(isMergeHRCompleteSetupNeededSelector(policy)).toBe(false);
            });

            it('returns false when setup is already complete (groups configured)', () => {
                const policy = buildMergeHRPolicy(4, {...mergeHRBase, config: {groups: ['g1']}});
                expect(isMergeHRCompleteSetupNeededSelector(policy)).toBe(false);
            });

            it('returns true when sync is done, groups exist, and setup is not yet complete', () => {
                const policy = buildMergeHRPolicy(5, mergeHRBase);
                expect(isMergeHRCompleteSetupNeededSelector(policy)).toBe(true);
            });
        });

        describe('areSettingsInErrorFields', () => {
            it('returns false when the settings or the error fields are undefined', () => {
                // Given settings without error fields, and error fields without settings
                const errorFields = {autoSync: {error: 'Sync failed'}};

                // When checking either incomplete input
                // Then there is nothing to match, so no error is reported
                expect(areSettingsInErrorFields(undefined, errorFields)).toBe(false);
                expect(areSettingsInErrorFields(['autoSync'], undefined)).toBe(false);
            });

            it('returns true when one of the settings has an error field', () => {
                // Given error fields where only one of the requested settings has an error
                const errorFields = {exporter: {error: 'Invalid exporter'}};

                // When checking a list of settings that includes it
                const result = areSettingsInErrorFields(['autoSync', 'exporter'], errorFields);

                // Then the error is reported because a single matching setting is enough
                expect(result).toBe(true);
            });

            it('returns false when none of the settings has an error field', () => {
                // Given error fields for a setting that was not requested
                const errorFields = {exporter: {error: 'Invalid exporter'}};

                // When checking unrelated settings
                const result = areSettingsInErrorFields(['autoSync', 'syncReimbursedReports'], errorFields);

                // Then no error is reported for those settings
                expect(result).toBe(false);
            });
        });

        describe('settingsPendingAction', () => {
            it('returns null when the settings or the pending fields are undefined', () => {
                // Given settings without pending fields, and pending fields without settings
                const pendingFields = {autoSync: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE};

                // When reading the pending action from either incomplete input
                // Then null is returned to signal there is no pending action to show
                expect(settingsPendingAction(undefined, pendingFields)).toBeNull();
                expect(settingsPendingAction(['autoSync'], undefined)).toBeNull();
            });

            it('returns the pending action of the setting that has one', () => {
                // Given pending fields where one of the requested settings is being updated
                const pendingFields = {exporter: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE};

                // When reading the pending action for a list of settings that includes it
                const result = settingsPendingAction(['autoSync', 'exporter'], pendingFields);

                // Then that setting's pending action is returned so the UI can show it as pending
                expect(result).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            });

            it('returns undefined when none of the settings has a pending field', () => {
                // Given pending fields for a setting that was not requested
                const pendingFields = {exporter: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE};

                // When reading the pending action for unrelated settings
                const result = settingsPendingAction(['autoSync', 'syncReimbursedReports'], pendingFields);

                // Then no pending action is returned
                expect(result).toBeUndefined();
            });
        });
    });

    describe('workflows', () => {
        describe('hasDynamicExternalWorkflow', () => {
            it('should return true when policy has DYNAMICEXTERNAL approval mode', () => {
                const policy: Policy = {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
                };
                const result = hasDynamicExternalWorkflow(policy);
                expect(result).toBe(true);
            });

            it('should return false when policy has BASIC approval mode', () => {
                const policy: Policy = {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                };
                const result = hasDynamicExternalWorkflow(policy);
                expect(result).toBe(false);
            });

            it('should return false when policy has ADVANCED approval mode', () => {
                const policy: Policy = {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                };
                const result = hasDynamicExternalWorkflow(policy);
                expect(result).toBe(false);
            });

            it('should return false when policy has OPTIONAL approval mode', () => {
                const policy: Policy = {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                };
                const result = hasDynamicExternalWorkflow(policy);
                expect(result).toBe(false);
            });

            it('should return false when policy is undefined', () => {
                const result = hasDynamicExternalWorkflow(undefined);
                expect(result).toBe(false);
            });

            it('should return false when policy has no approvalMode', () => {
                const policy: Policy = {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    approvalMode: undefined,
                };
                const result = hasDynamicExternalWorkflow(policy);
                expect(result).toBe(false);
            });
        });

        describe('shouldHideDynamicExternalWorkflowPeople', () => {
            it('returns false when the policy is undefined', () => {
                expect(shouldHideDynamicExternalWorkflowPeople(undefined)).toBe(false);
            });

            it('returns true for a Dynamic External Workflow policy with the flag set', () => {
                const policy: Policy = {...createRandomPolicy(0), approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL, dynamicExternalWorkflowHidePeople: true};
                expect(shouldHideDynamicExternalWorkflowPeople(policy)).toBe(true);
            });

            // The backend only returns the flag when it is `true`, so an absent flag is the normal DEW case.
            it('returns false for a Dynamic External Workflow policy without the flag', () => {
                const policy: Policy = {...createRandomPolicy(0), approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL};
                expect(shouldHideDynamicExternalWorkflowPeople(policy)).toBe(false);
            });

            it('returns false when a stale flag is left on a policy that no longer uses a Dynamic External Workflow', () => {
                const policy: Policy = {...createRandomPolicy(0), approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED, dynamicExternalWorkflowHidePeople: true};
                expect(shouldHideDynamicExternalWorkflowPeople(policy)).toBe(false);
            });
        });
    });

    describe('members', () => {
        describe('isPolicyMemberWithoutPendingDelete', () => {
            it('should return true if the policy member is not pending delete', () => {
                const policy = createMock<Policy>({
                    id: '1',
                    employeeList: {
                        [employeeEmail]: {email: employeeEmail, role: CONST.POLICY.ROLE.USER},
                    },
                });
                const result = isPolicyMemberWithoutPendingDelete(employeeEmail, policy);
                expect(result).toBe(true);
            });

            it('should return false if the policy member is pending delete', () => {
                const policy = createMock<Policy>({
                    id: '1',
                    employeeList: {
                        [employeeEmail]: {email: employeeEmail, role: CONST.POLICY.ROLE.USER, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                    },
                });
                const result = isPolicyMemberWithoutPendingDelete(employeeEmail, policy);
                expect(result).toBe(false);
            });

            it('should return false if the policy member is not found', () => {
                const policy = createMock<Policy>({
                    id: '1',
                    employeeList: {
                        [employeeEmail]: {email: employeeEmail, role: CONST.POLICY.ROLE.USER},
                    },
                });
                const result = isPolicyMemberWithoutPendingDelete('fakeEmail', policy);
                expect(result).toBe(false);
            });
        });

        const bankAccount = createMock<BankAccount>({methodID: 12345, accountData: {additionalData: {policyID: '1'}}});

        describe('getEligibleBankAccountShareRecipientEmails', () => {
            beforeEach(() => {
                wrapOnyxWithWaitForBatchedUpdates(Onyx);
                Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);
            });
            afterEach(async () => {
                await Onyx.clear();
                await waitForBatchedUpdatesWithAct();
            });
            it('should return empty array if no admins in policies', () => {
                const policies = {
                    '1': {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), pendingAction: undefined},
                    '2': {...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM), pendingAction: undefined},
                };
                const result = getEligibleBankAccountShareRecipientEmails(policies, approverEmail, bankAccount);
                expect(result).toHaveLength(0);
            });
            it('should return array with admins from the bank account workspace', () => {
                const currentUserLogin = adminEmail;

                const policies = {
                    '1': {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                        pendingAction: undefined,
                        role: CONST.POLICY.ROLE.ADMIN,
                        employeeList: {
                            [currentUserLogin]: {email: currentUserLogin, role: CONST.POLICY.ROLE.ADMIN},
                        },
                    },
                    '2': {...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM), pendingAction: undefined},
                };
                const result = getEligibleBankAccountShareRecipientEmails(policies, approverEmail, bankAccount);
                expect(result).toHaveLength(1);
            });
            it('should not return user with already shared bank account', () => {
                const currentUserLogin = adminEmail;
                const sharedBankAccount = {...bankAccount, accountData: {...bankAccount.accountData, sharees: [adminEmail]}};

                const policies = {
                    '1': {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                        pendingAction: undefined,
                        role: CONST.POLICY.ROLE.ADMIN,
                        employeeList: {
                            [currentUserLogin]: {email: currentUserLogin, role: CONST.POLICY.ROLE.ADMIN},
                        },
                    },
                    '2': {...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM), pendingAction: undefined},
                };
                const result = getEligibleBankAccountShareRecipientEmails(policies, approverEmail, sharedBankAccount);
                expect(result).toHaveLength(0);
            });
            it('should not return current user for sharing account', () => {
                const policies = {
                    '1': {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                        pendingAction: undefined,
                        role: CONST.POLICY.ROLE.ADMIN,
                        employeeList: {
                            [adminEmail]: {email: adminEmail, role: CONST.POLICY.ROLE.ADMIN},
                            [approverEmail]: {email: approverEmail, role: CONST.POLICY.ROLE.ADMIN},
                        },
                    },
                };
                const result = getEligibleBankAccountShareRecipientEmails(policies, adminEmail, bankAccount);
                expect(result).toHaveLength(1);
            });
            it('should allow Payments Admins to share with and receive from members who can manage payments', () => {
                const policies = {
                    '1': {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                        pendingAction: undefined,
                        role: CONST.POLICY.ROLE.PAYMENTS_ADMIN,
                        employeeList: {
                            [adminEmail]: {email: adminEmail, role: CONST.POLICY.ROLE.PAYMENTS_ADMIN},
                            [approverEmail]: {email: approverEmail, role: CONST.POLICY.ROLE.PAYMENTS_ADMIN},
                        },
                    },
                };

                const result = getEligibleBankAccountShareRecipientEmails(policies, adminEmail, undefined);

                expect(result).toHaveLength(1);
                expect(result.at(0)).toBe(approverEmail);
            });
            it('should not return members who cannot manage payments', () => {
                const policies = {
                    '1': {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                        pendingAction: undefined,
                        role: CONST.POLICY.ROLE.PAYMENTS_ADMIN,
                        employeeList: {
                            [adminEmail]: {email: adminEmail, role: CONST.POLICY.ROLE.PAYMENTS_ADMIN},
                            [approverEmail]: {email: approverEmail, role: CONST.POLICY.ROLE.PEOPLE_ADMIN},
                        },
                    },
                };

                const result = getEligibleBankAccountShareRecipientEmails(policies, adminEmail, undefined);

                expect(result).toHaveLength(0);
            });
            it('should not fall back to the current user role when a recipient role is missing', () => {
                const policies = {
                    '1': {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                        pendingAction: undefined,
                        role: CONST.POLICY.ROLE.PAYMENTS_ADMIN,
                        employeeList: {
                            [adminEmail]: {email: adminEmail, role: CONST.POLICY.ROLE.PAYMENTS_ADMIN},
                            [approverEmail]: {email: approverEmail},
                        },
                    },
                };

                const recipients = getEligibleBankAccountShareRecipientEmails(policies, adminEmail, undefined);
                const hasEligibleRecipient = hasEligibleBankAccountShareRecipient(policies, adminEmail, undefined);

                expect(recipients).toHaveLength(0);
                expect(hasEligibleRecipient).toBe(false);
            });
            it('should not return Expensify guide when policy owner is not Expensify team', () => {
                const policies = {
                    '1': {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                        pendingAction: undefined,
                        role: CONST.POLICY.ROLE.ADMIN,
                        owner: 'normalowner@test.com',
                        employeeList: {
                            [guideEmail]: {email: guideEmail, role: CONST.POLICY.ROLE.ADMIN},
                        },
                    },
                };
                const result = getEligibleBankAccountShareRecipientEmails(policies, adminEmail, undefined);
                expect(result).toHaveLength(0);
            });
            it('should return Expensify guide when policy owner is Expensify team', () => {
                const policies = {
                    '1': {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                        pendingAction: undefined,
                        role: CONST.POLICY.ROLE.ADMIN,
                        owner: 'owner@expensify.com',
                        employeeList: {
                            [guideEmail]: {email: guideEmail, role: CONST.POLICY.ROLE.ADMIN},
                        },
                    },
                };
                const result = getEligibleBankAccountShareRecipientEmails(policies, adminEmail, undefined);
                expect(result).toHaveLength(1);
            });
            it('should return Expensify guide when current user is Expensify team', () => {
                const policies = {
                    '1': {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                        pendingAction: undefined,
                        role: CONST.POLICY.ROLE.ADMIN,
                        owner: 'normalowner@test.com',
                        employeeList: {
                            [guideEmail]: {email: guideEmail, role: CONST.POLICY.ROLE.ADMIN},
                        },
                    },
                };
                const result = getEligibleBankAccountShareRecipientEmails(policies, 'someone@expensify.com', undefined);
                expect(result).toHaveLength(1);
            });
        });

        describe('hasEligibleBankAccountShareRecipient', () => {
            beforeEach(() => {
                wrapOnyxWithWaitForBatchedUpdates(Onyx);
                Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);
            });
            afterEach(async () => {
                await Onyx.clear();
                await waitForBatchedUpdatesWithAct();
            });
            it('should return false when the only admin is an Expensify guide on a non-Expensify policy', () => {
                const policies = {
                    '1': {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                        pendingAction: undefined,
                        role: CONST.POLICY.ROLE.ADMIN,
                        owner: 'normalowner@test.com',
                        employeeList: {
                            [guideEmail]: {email: guideEmail, role: CONST.POLICY.ROLE.ADMIN},
                        },
                    },
                };
                const result = hasEligibleBankAccountShareRecipient(policies, adminEmail, undefined);
                expect(result).toBe(false);
            });
            it('should return true when there is a non-guide admin', () => {
                const policies = {
                    '1': {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                        pendingAction: undefined,
                        role: CONST.POLICY.ROLE.ADMIN,
                        owner: 'normalowner@test.com',
                        employeeList: {
                            [guideEmail]: {email: guideEmail, role: CONST.POLICY.ROLE.ADMIN},
                            [approverEmail]: {email: approverEmail, role: CONST.POLICY.ROLE.ADMIN},
                        },
                    },
                };
                const result = hasEligibleBankAccountShareRecipient(policies, adminEmail, undefined);
                expect(result).toBe(true);
            });
            it('should return true when the guide is on an Expensify-owned policy', () => {
                const policies = {
                    '1': {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                        pendingAction: undefined,
                        role: CONST.POLICY.ROLE.ADMIN,
                        owner: 'owner@expensify.com',
                        employeeList: {
                            [guideEmail]: {email: guideEmail, role: CONST.POLICY.ROLE.ADMIN},
                        },
                    },
                };
                const result = hasEligibleBankAccountShareRecipient(policies, adminEmail, undefined);
                expect(result).toBe(true);
            });
            it('should return true when another admin is available in the bank account workspace', () => {
                const policies = {
                    '1': {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                        pendingAction: undefined,
                        role: CONST.POLICY.ROLE.ADMIN,
                        employeeList: {
                            [adminEmail]: {email: adminEmail, role: CONST.POLICY.ROLE.ADMIN},
                            [approverEmail]: {email: approverEmail, role: CONST.POLICY.ROLE.ADMIN},
                        },
                    },
                };
                const result = hasEligibleBankAccountShareRecipient(policies, adminEmail, bankAccount);
                expect(result).toBe(true);
            });
            it('should return true when a Payments Admin can share with another payment-capable member', () => {
                const policies = {
                    '1': {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                        pendingAction: undefined,
                        role: CONST.POLICY.ROLE.PAYMENTS_ADMIN,
                        employeeList: {
                            [adminEmail]: {email: adminEmail, role: CONST.POLICY.ROLE.PAYMENTS_ADMIN},
                            [approverEmail]: {email: approverEmail, role: CONST.POLICY.ROLE.ADMIN},
                        },
                    },
                };

                const result = hasEligibleBankAccountShareRecipient(policies, adminEmail, undefined);

                expect(result).toBe(true);
            });
            it('should return false when the user only joined another workspace as a member', () => {
                const policies = {
                    // The bank account's own workspace - current user is the only admin, no one to share with
                    '1': {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                        pendingAction: undefined,
                        role: CONST.POLICY.ROLE.ADMIN,
                        employeeList: {
                            [adminEmail]: {email: adminEmail, role: CONST.POLICY.ROLE.ADMIN},
                        },
                    },
                    // Another user's workspace the current user only joined as a member - has its own admin
                    '2': {
                        ...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM),
                        pendingAction: undefined,
                        role: CONST.POLICY.ROLE.USER,
                        employeeList: {
                            [approverEmail]: {email: approverEmail, role: CONST.POLICY.ROLE.ADMIN},
                            [adminEmail]: {email: adminEmail, role: CONST.POLICY.ROLE.USER},
                        },
                    },
                };
                const result = hasEligibleBankAccountShareRecipient(policies, adminEmail, bankAccount);
                expect(result).toBe(false);
            });
        });

        describe('getExpensifyTeamExclusions', () => {
            const buildPersonalDetails = (logins: string[]): PersonalDetailsList => {
                const result: PersonalDetailsList = {};
                for (const [index, login] of logins.entries()) {
                    const accountID = index + 1;
                    result[accountID] = {accountID, login};
                }
                return result;
            };
            const buildPolicies = (
                specs: Array<{
                    owner: string;
                    employeeLogins: string[];
                }>,
            ): OnyxCollection<Policy> => {
                const result: OnyxCollection<Policy> = {};
                for (const [index, {owner, employeeLogins}] of specs.entries()) {
                    const memberList: PolicyEmployeeList = {};
                    for (const login of employeeLogins) {
                        memberList[login] = {email: login};
                    }
                    result[`policy_${index + 1}`] = createMock<Policy>({id: `${index + 1}`, owner, employeeList: memberList});
                }
                return result;
            };

            it('returns empty when currentUserLogin is undefined', () => {
                const details = buildPersonalDetails(['am@expensify.com', 'bob@acme.com']);
                const policies = buildPolicies([{owner: 'customer@acme.com', employeeLogins: ['bob@acme.com']}]);
                expect(getExpensifyTeamExclusions(details, policies, undefined)).toEqual({});
            });

            it('returns empty when currentUserLogin is on the Expensify team (exception)', () => {
                const details = buildPersonalDetails(['am@expensify.com', 'bob@acme.com']);
                const policies = buildPolicies([{owner: 'customer@acme.com', employeeLogins: ['am@expensify.com', 'bob@acme.com']}]);
                expect(getExpensifyTeamExclusions(details, policies, 'staff@expensify.com')).toEqual({});
            });

            it('excludes all Expensify-team logins from personalDetails when current user is non-Expensify and has no Expensify-owned policies', () => {
                const details = buildPersonalDetails(['am@expensify.com', 'guide@team.expensify.com', 'bob@acme.com']);
                const policies = buildPolicies([{owner: 'customer@acme.com', employeeLogins: ['bob@acme.com']}]);
                const result = getExpensifyTeamExclusions(details, policies, 'customer@acme.com');
                expect(result['am@expensify.com']).toBe(true);
                expect(result['guide@team.expensify.com']).toBe(true);
                expect(result['bob@acme.com']).toBeUndefined();
            });

            it('preserves Expensify-team members of an Expensify-owned policy the current user belongs to', () => {
                const details = buildPersonalDetails(['lead@expensify.com', 'unrelated_am@expensify.com', 'contractor@acme.com']);
                const policies = buildPolicies([{owner: 'lead@expensify.com', employeeLogins: ['contractor@acme.com', 'lead@expensify.com']}]);
                const result = getExpensifyTeamExclusions(details, policies, 'contractor@acme.com');
                expect(result['lead@expensify.com']).toBeUndefined();
                expect(result['unrelated_am@expensify.com']).toBe(true);
                expect(result['contractor@acme.com']).toBeUndefined();
            });

            it('does not preserve Expensify-team members of policies the current user is not in', () => {
                const details = buildPersonalDetails(['lead@expensify.com', 'bob@acme.com']);
                const policies = buildPolicies([{owner: 'lead@expensify.com', employeeLogins: ['lead@expensify.com', 'someone_else@acme.com']}]);
                const result = getExpensifyTeamExclusions(details, policies, 'bob@acme.com');
                expect(result['lead@expensify.com']).toBe(true);
            });

            it('does not preserve when policy owner is non-Expensify', () => {
                const details = buildPersonalDetails(['am@expensify.com', 'bob@acme.com']);
                const policies = buildPolicies([{owner: 'bob@acme.com', employeeLogins: ['am@expensify.com', 'bob@acme.com']}]);
                const result = getExpensifyTeamExclusions(details, policies, 'bob@acme.com');
                expect(result['am@expensify.com']).toBe(true);
            });

            it('handles undefined and empty inputs gracefully', () => {
                expect(getExpensifyTeamExclusions(undefined, undefined, 'customer@acme.com')).toEqual({});
                // The null values deliberately exercise the runtime guard for malformed Onyx data.
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Null is the malformed-input scenario under test.
                const nullPersonalDetails = null as unknown as Parameters<typeof getExpensifyTeamExclusions>[0];
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Null is the malformed-input scenario under test.
                const nullPolicies = null as unknown as Parameters<typeof getExpensifyTeamExclusions>[1];
                expect(getExpensifyTeamExclusions(nullPersonalDetails, nullPolicies, 'customer@acme.com')).toEqual({});
                expect(getExpensifyTeamExclusions({}, {}, 'customer@acme.com')).toEqual({});
            });

            it('lowercases comparison keys for current user and employeeList matching', () => {
                const details = buildPersonalDetails(['AM@expensify.com', 'Bob@Acme.com']);
                const policies = buildPolicies([{owner: 'lead@expensify.com', employeeLogins: ['AM@expensify.com', 'Contractor@Acme.com']}]);
                const result = getExpensifyTeamExclusions(details, policies, 'Contractor@Acme.com');
                expect(result['am@expensify.com']).toBeUndefined();
                expect(result['bob@acme.com']).toBeUndefined();
            });
        });

        describe('getExcludedUsers', () => {
            it('marks every active policy member as excluded', () => {
                const result = getExcludedUsers(employeeList);
                expect(result['owner@test.com']).toBe(true);
                expect(result['admin@test.com']).toBe(true);
                expect(result['employee@test.com']).toBe(true);
            });

            it('always excludes Expensify emails', () => {
                const result = getExcludedUsers(employeeList);
                for (const email of CONST.EXPENSIFY_EMAILS) {
                    expect(result[email]).toBe(true);
                }
            });

            it('does not exclude a member that is pending delete', () => {
                const list: PolicyEmployeeList = {
                    'employee@test.com': {email: 'employee@test.com', role: 'user', submitsTo: '', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                };
                const result = getExcludedUsers(list);
                expect(result['employee@test.com']).toBeUndefined();
            });

            it('does not exclude a member that has errors', () => {
                const list: PolicyEmployeeList = {
                    'employee@test.com': {email: 'employee@test.com', role: 'user', submitsTo: '', errors: {error1: 'Something went wrong'}},
                };
                const result = getExcludedUsers(list);
                expect(result['employee@test.com']).toBeUndefined();
            });

            it('returns only Expensify emails when the employee list is undefined', () => {
                const result = getExcludedUsers(undefined);
                expect(Object.keys(result)).toEqual([...CONST.EXPENSIFY_EMAILS]);
            });
        });

        describe('hasActiveExpensifyCard', () => {
            it('returns false when policy is undefined', () => {
                expect(hasActiveExpensifyCard(undefined, 'cardholder@test.com')).toBe(false);
            });

            it('returns true when the backend flags the member as holding an active Expensify Card', () => {
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    employeeList: {
                        'cardholder@test.com': {email: 'cardholder@test.com', hasActiveExpensifyCard: true},
                    },
                };
                expect(hasActiveExpensifyCard(policy, 'cardholder@test.com')).toBe(true);
            });

            it('returns false when the flag is false or missing', () => {
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    employeeList: {
                        'former-cardholder@test.com': {email: 'former-cardholder@test.com', hasActiveExpensifyCard: false},
                        'employee@test.com': {email: 'employee@test.com'},
                    },
                };
                expect(hasActiveExpensifyCard(policy, 'former-cardholder@test.com')).toBe(false);
                expect(hasActiveExpensifyCard(policy, 'employee@test.com')).toBe(false);
            });

            it('returns false when the member is not in the employeeList', () => {
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    employeeList: {
                        'cardholder@test.com': {email: 'cardholder@test.com', hasActiveExpensifyCard: true},
                    },
                };
                expect(hasActiveExpensifyCard(policy, 'someone-else@test.com')).toBe(false);
            });

            it('returns true when the secondary login is checked and the backend flags its paired primary login', () => {
                const policy: Policy = {
                    ...createRandomPolicy(0),
                    primaryLoginsInvited: {'secondary@test.com': 'primary@test.com'},
                    employeeList: {
                        'secondary@test.com': {email: 'secondary@test.com'},
                        'primary@test.com': {email: 'primary@test.com', hasActiveExpensifyCard: true},
                    },
                };
                expect(hasActiveExpensifyCard(policy, 'secondary@test.com')).toBe(true);
            });
        });

        describe('isMemberInHomeAndOfficeWorkspace', () => {
            it('only allows members of home and office workspaces', () => {
                // Given a workspace whose employee list contains one member
                const memberLogin = 'member@example.com';
                const policy = createMock<Policy>({
                    commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE},
                    employeeList: {[memberLogin]: {email: memberLogin}},
                });
                const otherWorkspace = {...policy, commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE}};

                // When workspace mode and membership are checked
                const isEligibleMember = isMemberInHomeAndOfficeWorkspace(policy, memberLogin);
                const isEligibleForOtherWorkspaceMode = isMemberInHomeAndOfficeWorkspace(otherWorkspace, memberLogin);
                const isEligibleForUnknownMember = isMemberInHomeAndOfficeWorkspace(policy, 'unknown@example.com');

                // Then only the known member in a home and office workspace is eligible
                expect(isEligibleMember).toBe(true);
                expect(isEligibleForOtherWorkspaceMode).toBe(false);
                expect(isEligibleForUnknownMember).toBe(false);
            });
        });

        describe('isExpensifyTeam', () => {
            it('returns true for emails on the Expensify and guides domains', () => {
                // Given emails on the Expensify partner domain and the guides domain
                // When checking whether they belong to the Expensify team
                // Then both count as Expensify team members
                expect(isExpensifyTeam(guideEmail)).toBe(true);
                expect(isExpensifyTeam('guide@team.expensify.com')).toBe(true);
            });

            it('returns false for emails on other domains', () => {
                // Given an email on a customer domain and one on another subdomain of expensify.com
                // When checking whether they belong to the Expensify team
                // Then neither counts, because only an exact domain match is treated as Expensify
                expect(isExpensifyTeam(employeeEmail)).toBe(false);
                expect(isExpensifyTeam('someone@sub.expensify.com')).toBe(false);
            });

            it('returns false for a missing or empty email', () => {
                // Given no email at all
                // When checking whether it belongs to the Expensify team
                // Then it does not, so callers can pass optional logins safely
                expect(isExpensifyTeam(undefined)).toBe(false);
                expect(isExpensifyTeam('')).toBe(false);
            });
        });

        describe('shouldHideExpensifyTeamCardholder', () => {
            const customerOwner = 'owner@test.com';

            it('hides Expensify team logins on a customer workspace', () => {
                // Given a customer-owned workspace viewed by a customer admin
                // When checking an Expensify team login that is not the current cardholder
                // Then it is hidden, matching the Workspace Members page
                expect(shouldHideExpensifyTeamCardholder(guideEmail, undefined, customerOwner, employeeEmail)).toBe(true);
            });

            it('keeps non-Expensify logins and missing logins visible', () => {
                // Given a customer-owned workspace viewed by a customer admin
                // When checking a customer login or no login at all
                // Then neither is hidden, because only Expensify team logins are filtered
                expect(shouldHideExpensifyTeamCardholder(employeeEmail, undefined, customerOwner, employeeEmail)).toBe(false);
                expect(shouldHideExpensifyTeamCardholder(undefined, undefined, customerOwner, employeeEmail)).toBe(false);
            });

            it('keeps the current cardholder visible even if they are on the Expensify team', () => {
                // Given an Expensify team login that is already the cardholder being edited
                // When checking whether to hide it
                // Then it stays visible so editing the assignment doesn't blank out the selection
                expect(shouldHideExpensifyTeamCardholder(guideEmail, guideEmail, customerOwner, employeeEmail)).toBe(false);
            });

            it('shows Expensify team logins on Expensify-owned workspaces or to Expensify staff', () => {
                // Given a workspace owned by Expensify, or a viewer on the Expensify team
                // When checking an Expensify team login
                // Then it is not hidden, matching the Workspace Members page behavior
                expect(shouldHideExpensifyTeamCardholder(guideEmail, undefined, 'owner@expensify.com', employeeEmail)).toBe(false);
                expect(shouldHideExpensifyTeamCardholder(guideEmail, undefined, customerOwner, 'support@team.expensify.com')).toBe(false);
            });
        });

        describe('getMemberAccountIDsForWorkspace', () => {
            it('maps every member email to its accountID from personal details', () => {
                // Given a workspace whose members all have personal details
                // When building the email-to-accountID map
                const result = getMemberAccountIDsForWorkspace(employeeList, personalDetailsByLogins);

                // Then every member resolves to its accountID
                expect(result).toEqual({
                    'owner@test.com': ownerAccountID,
                    [adminEmail]: adminAccountID,
                    [employeeEmail]: employeeAccountID,
                    [categoryApprover1Email]: categoryApprover1AccountID,
                    'categoryapprover2@test.com': categoryApprover2AccountID,
                    'tagapprover1@test.com': tagApprover1AccountID,
                    'tagapprover2@test.com': tagApprover2AccountID,
                });
            });

            it('skips members without personal details', () => {
                // Given a member whose login is not in personal details yet
                const list: PolicyEmployeeList = {
                    [employeeEmail]: {email: employeeEmail, role: CONST.POLICY.ROLE.USER},
                    'unknown@test.com': {email: 'unknown@test.com', role: CONST.POLICY.ROLE.USER},
                };

                // When building the email-to-accountID map
                const result = getMemberAccountIDsForWorkspace(list, personalDetailsByLogins);

                // Then that member is left out, since there is no accountID to map to
                expect(result).toEqual({[employeeEmail]: employeeAccountID});
            });

            it('excludes members with errors unless includeMemberWithErrors is true', () => {
                // Given a member with an error, such as a failed invite
                const list: PolicyEmployeeList = {
                    [adminEmail]: {email: adminEmail, role: CONST.POLICY.ROLE.ADMIN},
                    [employeeEmail]: {email: employeeEmail, role: CONST.POLICY.ROLE.USER, errors: {error1: 'Something went wrong'}},
                };

                // When building the map with and without includeMemberWithErrors
                const withoutErrors = getMemberAccountIDsForWorkspace(list, personalDetailsByLogins);
                const withErrors = getMemberAccountIDsForWorkspace(list, personalDetailsByLogins, true);

                // Then the member is only kept when asked for, so the error stays visible until the user reads it
                expect(withoutErrors).toEqual({[adminEmail]: adminAccountID});
                expect(withErrors).toEqual({[adminEmail]: adminAccountID, [employeeEmail]: employeeAccountID});
            });

            it('excludes members pending delete only when includeMemberWithPendingDelete is false', () => {
                // Given a member who is pending removal
                const list: PolicyEmployeeList = {
                    [adminEmail]: {email: adminEmail, role: CONST.POLICY.ROLE.ADMIN},
                    [employeeEmail]: {email: employeeEmail, role: CONST.POLICY.ROLE.USER, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                };

                // When building the map with the default and with includeMemberWithPendingDelete set to false
                const withPendingDelete = getMemberAccountIDsForWorkspace(list, personalDetailsByLogins);
                const withoutPendingDelete = getMemberAccountIDsForWorkspace(list, personalDetailsByLogins, false, false);

                // Then the member is kept by default and dropped when pending deletes are excluded
                expect(withPendingDelete).toEqual({[adminEmail]: adminAccountID, [employeeEmail]: employeeAccountID});
                expect(withoutPendingDelete).toEqual({[adminEmail]: adminAccountID});
            });

            it('returns an empty object when the employee list is undefined', () => {
                // Given a workspace with no employee list loaded
                // When building the email-to-accountID map
                // Then there are no members to map
                expect(getMemberAccountIDsForWorkspace(undefined, personalDetailsByLogins)).toEqual({});
            });
        });
    });

    describe('tax', () => {
        describe('getAllTaxRatesNamesAndValues', () => {
            it('returns empty object when there are no policies or no tax rates', () => {
                expect(getAllTaxRatesNamesAndValues(undefined)).toEqual({});
                expect(getAllTaxRatesNamesAndValues({})).toEqual({});
                const policiesWithoutTaxes: OnyxCollection<Policy> = {
                    policy1: {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                        taxRates: undefined,
                    },
                };
                expect(getAllTaxRatesNamesAndValues(policiesWithoutTaxes)).toEqual({});
            });

            it('aggregates tax rates across policies', () => {
                const policies: OnyxCollection<Policy> = {
                    p1: {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                        taxRates: {
                            taxes: {
                                TAX_A: {name: 'A', value: '5'},
                                TAX_B: {name: 'B', value: '10'},
                            },
                            name: '',
                            defaultExternalID: '',
                            defaultValue: '',
                            foreignTaxDefault: '',
                        },
                    },
                    p2: {
                        ...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM),
                        taxRates: {
                            taxes: {
                                TAX_C: {name: 'C', value: '15'},
                            },
                            name: '',
                            defaultExternalID: '',
                            defaultValue: '',
                            foreignTaxDefault: '',
                        },
                    },
                };
                const result = getAllTaxRatesNamesAndValues(policies);
                expect(Object.keys(result).sort()).toEqual(['TAX_A', 'TAX_B', 'TAX_C']);
                expect(result.TAX_B).toEqual({name: 'B', value: '10'});
            });

            it('preserves the first occurrence when duplicate tax keys appear in multiple policies', () => {
                const policies: OnyxCollection<Policy> = {
                    first: {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                        taxRates: {
                            taxes: {
                                DUP_TAX: {name: 'First', value: '1'},
                            },
                            name: '',
                            defaultExternalID: '',
                            defaultValue: '',
                            foreignTaxDefault: '',
                        },
                    },
                    second: {
                        ...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM),
                        taxRates: {
                            taxes: {
                                DUP_TAX: {name: 'Second', value: '2'},
                            },
                            name: '',
                            defaultExternalID: '',
                            defaultValue: '',
                            foreignTaxDefault: '',
                        },
                    },
                };
                const result = getAllTaxRatesNamesAndValues(policies);
                expect(result.DUP_TAX).toEqual({name: 'First', value: '1'});
            });
        });

        describe('getCurrentTaxID', () => {
            function buildPolicyWithTaxes(taxes: TaxRates): Policy {
                return {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    taxRates: {
                        taxes,
                        name: '',
                        defaultExternalID: '',
                        defaultValue: '',
                        foreignTaxDefault: '',
                    },
                };
            }

            it('returns the tax code itself when a rate still owns it', () => {
                const policy = buildPolicyWithTaxes({id_A: {name: 'VAT', value: '20%'}});

                expect(getCurrentTaxID(policy, 'id_A')).toBe('id_A');
            });

            it('prefers the rate that currently owns the code over a rate that was renamed away from it', () => {
                const policy = buildPolicyWithTaxes({
                    id_B: {name: 'Renamed tax', value: '5%', previousTaxCode: 'id_A', previousTaxCodes: ['id_A']},
                    id_A: {name: 'Reused tax code', value: '10%'},
                });

                expect(getCurrentTaxID(policy, 'id_A')).toBe('id_A');
            });

            it('resolves every code in the rename chain to the current key', () => {
                const policy = buildPolicyWithTaxes({
                    id_D: {name: 'VAT', value: '20%', previousTaxCode: 'id_C', previousTaxCodes: ['id_A', 'id_B', 'id_C']},
                });

                expect(getCurrentTaxID(policy, 'id_A')).toBe('id_D');
                expect(getCurrentTaxID(policy, 'id_B')).toBe('id_D');
                expect(getCurrentTaxID(policy, 'id_C')).toBe('id_D');
            });

            it('resolves from previousTaxCode for rates renamed before the back-end returned the full chain', () => {
                const policy = buildPolicyWithTaxes({id_B: {name: 'VAT', value: '20%', previousTaxCode: 'id_A'}});

                expect(getCurrentTaxID(policy, 'id_A')).toBe('id_B');
            });

            it('resolves from optimisticPreviousTaxCode while a rename is still in flight', () => {
                const policy = buildPolicyWithTaxes({id_B: {name: 'VAT', value: '20%', optimisticPreviousTaxCode: 'id_A'}});

                expect(getCurrentTaxID(policy, 'id_A')).toBe('id_B');
            });

            it('returns undefined for a code that was never used by any rate', () => {
                const policy = buildPolicyWithTaxes({id_A: {name: 'VAT', value: '20%'}});

                expect(getCurrentTaxID(policy, 'id_UNKNOWN')).toBeUndefined();
            });
        });

        describe('getAllTaxRates (getAllTaxRatesNamesAndKeys)', () => {
            it('returns empty object when there are no policies or no tax rates', () => {
                expect(getAllTaxRates(undefined)).toEqual({});
                expect(getAllTaxRates({})).toEqual({});
                const policiesWithoutTaxes: OnyxCollection<Policy> = {
                    policy1: {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                        taxRates: undefined,
                    },
                };
                expect(getAllTaxRates(policiesWithoutTaxes)).toEqual({});
            });

            it('maps tax rate names to their keys across policies', () => {
                const policies: OnyxCollection<Policy> = {
                    p1: {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                        taxRates: {
                            taxes: {
                                id_vat: {name: 'VAT', value: '20'},
                                id_gst: {name: 'GST', value: '10'},
                            },
                            name: '',
                            defaultExternalID: '',
                            defaultValue: '',
                            foreignTaxDefault: '',
                        },
                    },
                    p2: {
                        ...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM),
                        taxRates: {
                            taxes: {
                                id_sales: {name: 'Sales Tax', value: '8'},
                            },
                            name: '',
                            defaultExternalID: '',
                            defaultValue: '',
                            foreignTaxDefault: '',
                        },
                    },
                };
                const result = getAllTaxRates(policies);
                expect(result).toEqual({
                    VAT: ['id_vat'],
                    GST: ['id_gst'],
                    'Sales Tax': ['id_sales'],
                });
            });

            it('groups different keys under the same tax name', () => {
                const policies: OnyxCollection<Policy> = {
                    p1: {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                        taxRates: {
                            taxes: {
                                key_a: {name: 'VAT', value: '20'},
                            },
                            name: '',
                            defaultExternalID: '',
                            defaultValue: '',
                            foreignTaxDefault: '',
                        },
                    },
                    p2: {
                        ...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM),
                        taxRates: {
                            taxes: {
                                key_b: {name: 'VAT', value: '15'},
                            },
                            name: '',
                            defaultExternalID: '',
                            defaultValue: '',
                            foreignTaxDefault: '',
                        },
                    },
                };
                const result = getAllTaxRates(policies);
                expect(result.VAT).toEqual(['key_a', 'key_b']);
            });

            it('deduplicates identical keys for the same tax name', () => {
                const policies: OnyxCollection<Policy> = {
                    p1: {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                        taxRates: {
                            taxes: {
                                same_key: {name: 'VAT', value: '20'},
                            },
                            name: '',
                            defaultExternalID: '',
                            defaultValue: '',
                            foreignTaxDefault: '',
                        },
                    },
                    p2: {
                        ...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM),
                        taxRates: {
                            taxes: {
                                same_key: {name: 'VAT', value: '20'},
                            },
                            name: '',
                            defaultExternalID: '',
                            defaultValue: '',
                            foreignTaxDefault: '',
                        },
                    },
                };
                const result = getAllTaxRates(policies);
                expect(result.VAT).toEqual(['same_key']);
            });

            it('skips undefined policy entries', () => {
                const policies: OnyxCollection<Policy> = {
                    p1: {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                        taxRates: {
                            taxes: {id_vat: {name: 'VAT', value: '20'}},
                            name: '',
                            defaultExternalID: '',
                            defaultValue: '',
                            foreignTaxDefault: '',
                        },
                    },
                    p2: undefined,
                };
                const result = getAllTaxRates(policies);
                expect(result).toEqual({VAT: ['id_vat']});
            });
        });

        describe('isTaxCodeCustomized', () => {
            const policy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                taxRates: {
                    taxes: {
                        id_vat: {name: 'VAT', value: '20'},
                        id_gst: {name: 'GST', value: '10', previousTaxCode: 'id_gst_prev'},
                        id_sales: {name: 'Sales Tax', value: '8', previousTaxCode: ''},
                    },
                    name: '',
                    defaultExternalID: '',
                    defaultValue: '',
                    foreignTaxDefault: '',
                },
            };

            it('returns false when there is no policy, tax code, or tax rate', () => {
                expect(isTaxCodeCustomized(undefined, policy)).toEqual(false);
                expect(isTaxCodeCustomized('', policy)).toEqual(false);
                expect(isTaxCodeCustomized('id_vat', undefined)).toEqual(false);
                expect(isTaxCodeCustomized('id_INVALID', policy)).toEqual(false);
            });

            it('returns true only when the tax rate has a non-empty `previousTaxCode` value', () => {
                expect(isTaxCodeCustomized('id_vat', policy)).toEqual(false);
                expect(isTaxCodeCustomized('id_gst', policy)).toEqual(true);
                expect(isTaxCodeCustomized('id_sales', policy)).toEqual(false);
            });
        });
    });

    describe('features', () => {
        describe('getDefaultTimeTrackingRate', () => {
            it('should return rate in subunits', () => {
                const policy: Policy = {
                    ...createRandomPolicy(1),
                    units: {
                        time: {
                            enabled: true,
                            rate: 20,
                        },
                    },
                };
                expect(getDefaultTimeTrackingRate(policy)).toBe(2000);
            });

            it('should return 0 when the rate is 0, not undefined', () => {
                const policy: Policy = {
                    ...createRandomPolicy(1),
                    units: {
                        time: {
                            enabled: true,
                            rate: 0,
                        },
                    },
                };
                expect(getDefaultTimeTrackingRate(policy)).toBe(0);
            });

            it('should return undefined when the rate is not defined on the policy', () => {
                const policy = createRandomPolicy(1);
                expect(getDefaultTimeTrackingRate(policy)).toBeUndefined();
            });
        });

        describe('isInvoiceFieldsEnabled', () => {
            it('returns true for a control policy with areInvoiceFieldsEnabled explicitly true', () => {
                const policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), areInvoiceFieldsEnabled: true};
                expect(isInvoiceFieldsEnabled(policy)).toBe(true);
            });

            it('returns false for a control policy with areInvoiceFieldsEnabled explicitly false', () => {
                const policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), areInvoiceFieldsEnabled: false};
                expect(isInvoiceFieldsEnabled(policy)).toBe(false);
            });

            it('returns false for a collect policy even when areInvoiceFieldsEnabled is true', () => {
                const policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), areInvoiceFieldsEnabled: true};
                expect(isInvoiceFieldsEnabled(policy)).toBe(false);
            });

            it('returns false for an undefined policy', () => {
                expect(isInvoiceFieldsEnabled(undefined)).toBe(false);
            });
        });

        describe('isConnectionFeature', () => {
            it('returns true for the features that connecting an integration turns on', () => {
                // Given the features Connections turns on, which have no toggle on More features
                // When each one is checked
                // Then each counts as a connection feature, so a page gated on it sends users to Connections instead
                expect(isConnectionFeature(CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED)).toBe(true);
                expect(isConnectionFeature(CONST.POLICY.MORE_FEATURES.IS_HR_ENABLED)).toBe(true);
                expect(isConnectionFeature(CONST.POLICY.MORE_FEATURES.IS_RECRUITING_ENABLED)).toBe(true);
                expect(isConnectionFeature(CONST.POLICY.MORE_FEATURES.ARE_RECEIPT_PARTNERS_ENABLED)).toBe(true);
                expect(isConnectionFeature(CONST.POLICY.MORE_FEATURES.IS_MCP_ENABLED)).toBe(true);
            });

            it('returns false for a feature that has a toggle on More features', () => {
                // Given a feature that is still turned on from More features
                // When it is checked
                // Then it is not a connection feature, so a page gated on it keeps sending users to More features
                expect(isConnectionFeature(CONST.POLICY.MORE_FEATURES.ARE_CATEGORIES_ENABLED)).toBe(false);
            });
        });

        describe('isPolicyFeatureEnabled for ARE_INVOICE_FIELDS_ENABLED', () => {
            it('returns true for a control policy with invoice fields enabled', () => {
                const policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), areInvoiceFieldsEnabled: true};
                expect(isPolicyFeatureEnabled(policy, CONST.POLICY.MORE_FEATURES.ARE_INVOICE_FIELDS_ENABLED)).toBe(true);
            });

            it('returns false for a collect policy even with areInvoiceFieldsEnabled true', () => {
                const policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), areInvoiceFieldsEnabled: true};
                expect(isPolicyFeatureEnabled(policy, CONST.POLICY.MORE_FEATURES.ARE_INVOICE_FIELDS_ENABLED)).toBe(false);
            });

            it('returns false for a control policy with invoice fields disabled', () => {
                const policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), areInvoiceFieldsEnabled: false};
                expect(isPolicyFeatureEnabled(policy, CONST.POLICY.MORE_FEATURES.ARE_INVOICE_FIELDS_ENABLED)).toBe(false);
            });
        });

        describe('arePolicyRulesEnabled', () => {
            const corporateBase = createMock<Policy>({id: 'policy1', type: CONST.POLICY.TYPE.CORPORATE});
            const teamBase = createMock<Policy>({id: 'policy2', type: CONST.POLICY.TYPE.TEAM});

            it('returns true for a corporate policy with areRulesEnabled explicitly true', () => {
                expect(arePolicyRulesEnabled({...corporateBase, areRulesEnabled: true})).toBe(true);
            });

            it('returns false for a corporate policy with areRulesEnabled explicitly false', () => {
                expect(arePolicyRulesEnabled({...corporateBase, areRulesEnabled: false})).toBe(false);
            });

            it('returns false for a corporate policy with areRulesEnabled undefined and no categories', () => {
                expect(arePolicyRulesEnabled({...corporateBase, areRulesEnabled: undefined})).toBe(false);
            });

            it('returns false for a corporate policy with areRulesEnabled undefined and categories with no rule fields', () => {
                const categories = {Advertising: {name: 'Advertising', enabled: true, 'GL Code': '1234'}};
                expect(arePolicyRulesEnabled({...corporateBase, areRulesEnabled: undefined}, categories)).toBe(false);
            });

            it('returns true for a corporate policy with areRulesEnabled undefined and a category with maxExpenseAmount set', () => {
                const categories = {Advertising: {name: 'Advertising', enabled: true, maxExpenseAmount: 50000}};
                expect(arePolicyRulesEnabled({...corporateBase, areRulesEnabled: undefined}, categories)).toBe(true);
            });

            it('returns true for a corporate policy with areRulesEnabled undefined and a category with maxAmountNoReceipt = 0', () => {
                const categories = {Travel: {name: 'Travel', enabled: true, maxAmountNoReceipt: 0}};
                expect(arePolicyRulesEnabled({...corporateBase, areRulesEnabled: undefined}, categories)).toBe(true);
            });

            it('returns true for a corporate policy with areRulesEnabled undefined and a category with areCommentsRequired = true', () => {
                const categories = {Meals: {name: 'Meals', enabled: true, areCommentsRequired: true}};
                expect(arePolicyRulesEnabled({...corporateBase, areRulesEnabled: undefined}, categories)).toBe(true);
            });

            it('returns true for a corporate policy with areRulesEnabled undefined and a category with commentHint set', () => {
                const categories = {Car: {name: 'Car', enabled: true, commentHint: 'Enter purpose'}};
                expect(arePolicyRulesEnabled({...corporateBase, areRulesEnabled: undefined}, categories)).toBe(true);
            });

            it('returns false for a team policy with areRulesEnabled undefined', () => {
                expect(arePolicyRulesEnabled({...teamBase, areRulesEnabled: undefined})).toBe(false);
            });

            it('uses an already computed category rules flag only for a migrated corporate policy', () => {
                // Given callers that select only whether any category has rules, instead of passing the categories themselves

                // When that flag is passed for policies in different Rules states
                const migratedCorporateResult = arePolicyRulesEnabled({...corporateBase, areRulesEnabled: undefined}, undefined, true);
                const rulesOffResult = arePolicyRulesEnabled({...corporateBase, areRulesEnabled: false}, undefined, true);
                const teamResult = arePolicyRulesEnabled({...teamBase, areRulesEnabled: undefined}, undefined, true);
                const noCategoryRulesResult = arePolicyRulesEnabled({...corporateBase, areRulesEnabled: undefined}, undefined, false);

                // Then it only stands in for category rules on a migrated Control policy, so Rules turned off or a Collect policy stay off
                expect(migratedCorporateResult).toBe(true);
                expect(rulesOffResult).toBe(false);
                expect(teamResult).toBe(false);
                expect(noCategoryRulesResult).toBe(false);
            });

            it('returns true for a team policy with areRulesEnabled explicitly true', () => {
                expect(arePolicyRulesEnabled({...teamBase, areRulesEnabled: true}, undefined)).toBe(true);
            });

            it('returns false for a team policy with areRulesEnabled explicitly false', () => {
                expect(arePolicyRulesEnabled({...teamBase, areRulesEnabled: false})).toBe(false);
            });
        });
    });

    describe('rules', () => {
        describe('getTagApproverRule', () => {
            it('should return undefined when no approval rules are present', () => {
                const policy: Policy = {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    rules: {
                        approvalRules: [],
                    },
                };
                const result = getTagApproverRule(policy, '');
                expect(result).toBeUndefined();
            });

            it('should return undefined when no tag approver rule is present', () => {
                const policy: Policy = {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    rules: {
                        approvalRules: [
                            {
                                id: 'rule-1',
                                applyWhen: [
                                    {
                                        field: CONST.POLICY.FIELDS.TAG,
                                        condition: CONST.POLICY.RULE_CONDITIONS.MATCHES,
                                        value: 'Fake tag',
                                    },
                                ],
                                approver: 'lol@hhh.com',
                            },
                        ],
                    },
                };
                const result = getTagApproverRule(policy, 'NonExistentTag');
                expect(result).toBeUndefined();
            });

            it('should return the tag approver rule when present', () => {
                const tagName = 'ImportantTag';
                const policy: Policy = {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    rules: {
                        approvalRules: [
                            {
                                id: 'rule-1',
                                applyWhen: [
                                    {
                                        field: CONST.POLICY.FIELDS.TAG,
                                        condition: CONST.POLICY.RULE_CONDITIONS.MATCHES,
                                        value: tagName,
                                    },
                                ],
                                approver: 'approver@example.com',
                            },
                        ],
                    },
                };
                const result = getTagApproverRule(policy, tagName);
                expect(result).toEqual({
                    id: 'rule-1',
                    applyWhen: [
                        {
                            field: CONST.POLICY.FIELDS.TAG,
                            condition: CONST.POLICY.RULE_CONDITIONS.MATCHES,
                            value: tagName,
                        },
                    ],
                    approver: 'approver@example.com',
                });
            });
        });

        describe('hasSetUpCategories', () => {
            const buildCategories = (overrides: Record<string, Partial<PolicyCategory>> = {}): PolicyCategories =>
                Object.fromEntries(Object.values(CONST.POLICY.DEFAULT_CATEGORIES).map((name) => [name, createMock<PolicyCategory>({name, enabled: true, ...overrides[name]})]));

            it('returns false when the categories are not loaded', () => {
                // Given no categories in Onyx yet
                // When checking whether the categories were set up
                // Then nothing counts as set up, because there is no user action to point at
                expect(hasSetUpCategories(undefined)).toBe(false);
            });

            it('returns false when every default category is still enabled', () => {
                // Given the categories a new workspace is created with
                const categories = buildCategories();

                // When checking whether the categories were set up
                // Then they are not, because the user has not changed anything yet
                expect(hasSetUpCategories(categories)).toBe(false);
            });

            it('returns true when a default category is disabled', () => {
                // Given the default categories with one of them turned off
                const categories = buildCategories({[CONST.POLICY.DEFAULT_CATEGORIES.ADVERTISING]: {enabled: false}});

                // When checking whether the categories were set up
                // Then they are, because new workspaces start with every category enabled so only the user could have disabled one
                expect(hasSetUpCategories(categories)).toBe(true);
            });

            it('returns true when a custom category exists', () => {
                // Given the default categories plus one the user added
                const categories = {...buildCategories(), Custom: createMock<PolicyCategory>({name: 'Custom', enabled: true})};

                // When checking whether the categories were set up
                // Then they are, because adding a category keeps completing the setup as it did before
                expect(hasSetUpCategories(categories)).toBe(true);
            });

            it('returns false when the only disabled category is pending deletion', () => {
                // Given the default categories where the disabled one is being deleted
                const categories = buildCategories({[CONST.POLICY.DEFAULT_CATEGORIES.ADVERTISING]: {enabled: false, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}});

                // When checking whether the categories were set up
                // Then they are not, because a category that is going away is not part of the setup
                expect(hasSetUpCategories(categories)).toBe(false);
            });
        });

        describe('hasConfiguredRules', () => {
            it.each(['maxExpenseAmountNoReceipt', 'maxExpenseAmountNoItemizedReceipt'] as const)('treats $0 %s as a configured receipt rule', (field) => {
                // Given an explicit zero limit enables a receipt requirement.
                // When no other rules can complete the Getting started task.
                const hasRules = hasConfiguredRules(createMock<Policy>({[field]: 0}), undefined, false);
                // Then the saved zero limit must not be mistaken for an unset rule.
                expect(hasRules).toBe(true);
            });
            it('returns false when policy is undefined', () => {
                expect(hasConfiguredRules(undefined, undefined, false)).toBe(false);
            });

            it('returns false when policy has no rules configured', () => {
                expect(hasConfiguredRules(createMock<Policy>({}), undefined, false)).toBe(false);
            });

            describe('customRules', () => {
                it('returns true when customRules is non-empty', () => {
                    expect(hasConfiguredRules(createMock<Policy>({customRules: 'some rule'}), undefined, false)).toBe(true);
                });

                it('returns false when customRules is an empty string', () => {
                    expect(hasConfiguredRules(createMock<Policy>({customRules: ''}), undefined, false)).toBe(false);
                });

                it('returns false when customRules is only whitespace', () => {
                    expect(hasConfiguredRules(createMock<Policy>({customRules: '   '}), undefined, false)).toBe(false);
                });
            });

            describe('rules.approvalRules', () => {
                it('returns true when approvalRules has items', () => {
                    const policy = createMock<Policy>({rules: {approvalRules: [{id: '1', applyWhen: [], approver: 'approver@test.com'}]}});
                    expect(hasConfiguredRules(policy, undefined, false)).toBe(true);
                });

                it('returns false when approvalRules is empty', () => {
                    expect(hasConfiguredRules(createMock<Policy>({rules: {approvalRules: []}}), undefined, false)).toBe(false);
                });
            });

            describe('rules.expenseRules', () => {
                it('returns true when expenseRules has items', () => {
                    const policy = createMock<Policy>({
                        rules: {
                            expenseRules: [
                                {
                                    id: '1',
                                    applyWhen: [],
                                    tax: {field_id_TAX: {externalID: 'TAX_US'}},
                                },
                            ],
                        },
                    });
                    expect(hasConfiguredRules(policy, undefined, false)).toBe(true);
                });

                it('returns false when expenseRules is empty', () => {
                    expect(hasConfiguredRules(createMock<Policy>({rules: {expenseRules: []}}), undefined, false)).toBe(false);
                });
            });

            describe('merchant rules', () => {
                // Which rules count towards this is decided by the caller's selector and covered in
                // ExpenseDefaultRuleUtilsTest, so only the pass-through is checked here.
                const policy = createMock<Policy>({id: 'policy1', rules: {}});

                it('returns true when the policy has a merchant rule', () => {
                    expect(hasConfiguredRules(policy, undefined, true)).toBe(true);
                });

                it('returns false when it has none', () => {
                    expect(hasConfiguredRules(policy, undefined, false)).toBe(false);
                });
            });

            describe('maxExpenseAmount', () => {
                it('returns true when maxExpenseAmount is set to a non-default value', () => {
                    expect(hasConfiguredRules(createMock<Policy>({maxExpenseAmount: 500000}), undefined, false)).toBe(true);
                });

                it('returns false when maxExpenseAmount is the default value', () => {
                    expect(hasConfiguredRules(createMock<Policy>({maxExpenseAmount: CONST.POLICY.DEFAULT_MAX_EXPENSE_AMOUNT}), undefined, false)).toBe(false);
                });

                it('returns false when maxExpenseAmount is the disabled value', () => {
                    expect(hasConfiguredRules(createMock<Policy>({maxExpenseAmount: CONST.DISABLED_MAX_EXPENSE_VALUE}), undefined, false)).toBe(false);
                });
            });

            describe('maxExpenseAge', () => {
                it('returns true when maxExpenseAge is set to a non-default value', () => {
                    expect(hasConfiguredRules(createMock<Policy>({maxExpenseAge: 30}), undefined, false)).toBe(true);
                });

                it('returns false when maxExpenseAge is the default value', () => {
                    expect(hasConfiguredRules(createMock<Policy>({maxExpenseAge: CONST.POLICY.DEFAULT_MAX_EXPENSE_AGE}), undefined, false)).toBe(false);
                });

                it('returns false when maxExpenseAge is the disabled value', () => {
                    expect(hasConfiguredRules(createMock<Policy>({maxExpenseAge: CONST.DISABLED_MAX_EXPENSE_VALUE}), undefined, false)).toBe(false);
                });
            });

            describe('maxExpenseAmountNoReceipt', () => {
                it('returns true when maxExpenseAmountNoReceipt is set to a non-default value', () => {
                    expect(hasConfiguredRules(createMock<Policy>({maxExpenseAmountNoReceipt: 5000}), undefined, false)).toBe(true);
                });

                it('returns false when maxExpenseAmountNoReceipt is the default value', () => {
                    expect(hasConfiguredRules(createMock<Policy>({maxExpenseAmountNoReceipt: CONST.POLICY.DEFAULT_MAX_AMOUNT_NO_RECEIPT}), undefined, false)).toBe(false);
                });

                it('returns false when maxExpenseAmountNoReceipt is the disabled value', () => {
                    expect(hasConfiguredRules(createMock<Policy>({maxExpenseAmountNoReceipt: CONST.DISABLED_MAX_EXPENSE_VALUE}), undefined, false)).toBe(false);
                });
            });

            describe('maxExpenseAmountNoItemizedReceipt', () => {
                it('returns true when maxExpenseAmountNoItemizedReceipt is set to a non-default value', () => {
                    expect(hasConfiguredRules(createMock<Policy>({maxExpenseAmountNoItemizedReceipt: 10000}), undefined, false)).toBe(true);
                });

                it('returns false when maxExpenseAmountNoItemizedReceipt is the default value', () => {
                    expect(hasConfiguredRules(createMock<Policy>({maxExpenseAmountNoItemizedReceipt: CONST.POLICY.DEFAULT_MAX_AMOUNT_NO_ITEMIZED_RECEIPT}), undefined, false)).toBe(false);
                });

                it('returns false when maxExpenseAmountNoItemizedReceipt is the disabled value', () => {
                    expect(hasConfiguredRules(createMock<Policy>({maxExpenseAmountNoItemizedReceipt: CONST.DISABLED_MAX_EXPENSE_VALUE}), undefined, false)).toBe(false);
                });
            });

            describe('defaultBillable', () => {
                it('returns true when defaultBillable is true', () => {
                    expect(hasConfiguredRules(createMock<Policy>({defaultBillable: true}), undefined, false)).toBe(true);
                });

                it('returns false when defaultBillable is false', () => {
                    expect(hasConfiguredRules(createMock<Policy>({defaultBillable: false}), undefined, false)).toBe(false);
                });
            });

            describe('defaultReimbursable', () => {
                it('returns true when defaultReimbursable is false', () => {
                    expect(hasConfiguredRules(createMock<Policy>({defaultReimbursable: false}), undefined, false)).toBe(true);
                });

                it('returns false when defaultReimbursable is true', () => {
                    expect(hasConfiguredRules(createMock<Policy>({defaultReimbursable: true}), undefined, false)).toBe(false);
                });
            });

            describe('eReceipts', () => {
                it('returns true when eReceipts is true', () => {
                    expect(hasConfiguredRules(createMock<Policy>({eReceipts: true}), undefined, false)).toBe(true);
                });

                it('returns false when eReceipts is false', () => {
                    expect(hasConfiguredRules(createMock<Policy>({eReceipts: false}), undefined, false)).toBe(false);
                });
            });

            describe('requireCompanyCardsEnabled', () => {
                it('returns true when requireCompanyCardsEnabled is true', () => {
                    expect(hasConfiguredRules(createMock<Policy>({requireCompanyCardsEnabled: true}), undefined, false)).toBe(true);
                });

                it('returns false when requireCompanyCardsEnabled is false', () => {
                    expect(hasConfiguredRules(createMock<Policy>({requireCompanyCardsEnabled: false}), undefined, false)).toBe(false);
                });
            });

            describe('prohibitedExpenses', () => {
                it('returns true when a prohibitedExpenses value differs from its default', () => {
                    // alcohol defaults to false — setting it to true triggers the rule
                    expect(hasConfiguredRules(createMock<Policy>({prohibitedExpenses: {alcohol: true}}), undefined, false)).toBe(true);
                });

                it('returns true when gambling is disabled (differs from default true)', () => {
                    expect(hasConfiguredRules(createMock<Policy>({prohibitedExpenses: {gambling: false}}), undefined, false)).toBe(true);
                });

                it('returns false when prohibitedExpenses matches all defaults', () => {
                    expect(hasConfiguredRules(createMock<Policy>({prohibitedExpenses: {...CONST.POLICY.DEFAULT_PROHIBITED_EXPENSES}}), undefined, false)).toBe(false);
                });

                it('returns false when prohibitedExpenses is an empty object', () => {
                    expect(hasConfiguredRules(createMock<Policy>({prohibitedExpenses: {}}), undefined, false)).toBe(false);
                });
            });

            it('returns true when only Classic category rules exist', () => {
                const categories = {Travel: {name: 'Travel', enabled: true, maxAmountNoReceipt: 0}};
                expect(hasConfiguredRules(createMock<Policy>({}), categories, false)).toBe(true);
            });

            it('returns false when categories have no active rule fields', () => {
                const categories = {Advertising: {name: 'Advertising', enabled: true, 'GL Code': '1234'}};
                expect(hasConfiguredRules(createMock<Policy>({}), categories, false)).toBe(false);
            });
        });

        describe('isMaxExpenseAmountSet', () => {
            it('returns false when the amount was never set', () => {
                expect(isMaxExpenseAmountSet(undefined)).toBe(false);
            });

            it('returns false when the amount is explicitly disabled', () => {
                expect(isMaxExpenseAmountSet(CONST.DISABLED_MAX_EXPENSE_VALUE)).toBe(false);
            });

            it('returns true for an explicit 0, which means the receipt is always required', () => {
                expect(isMaxExpenseAmountSet(0)).toBe(true);
            });

            it('returns true for a positive amount', () => {
                expect(isMaxExpenseAmountSet(5000)).toBe(true);
            });
        });
    });

    describe('navigation', () => {
        describe('tryNavigateToSubmitWorkspaceUpgrade', () => {
            const submitPolicyForNavTest: Policy = {...createRandomPolicy(99003, CONST.POLICY.TYPE.SUBMIT), id: 'policy-submit-nav-test'};
            const teamPolicyForNavTest: Policy = {...createRandomPolicy(99004, CONST.POLICY.TYPE.TEAM), id: 'policy-team-nav-test'};
            const featureAlias = CONST.UPGRADE_FEATURE_INTRO_MAPPING.accounting.alias;

            beforeEach(() => {
                jest.clearAllMocks();
            });

            it('returns false and does not navigate when isEnabling is false', () => {
                expect(tryNavigateToSubmitWorkspaceUpgrade(submitPolicyForNavTest, false, featureAlias)).toBe(false);
                expect(Navigation.navigate).not.toHaveBeenCalled();
            });

            it('returns false when policy is not Submit', () => {
                expect(tryNavigateToSubmitWorkspaceUpgrade(teamPolicyForNavTest, true, featureAlias)).toBe(false);
                expect(Navigation.navigate).not.toHaveBeenCalled();
            });

            it('navigates to workspace upgrade and returns true for Submit policy regardless of beta', () => {
                const policyID = submitPolicyForNavTest.id;
                const expectedRoute = ROUTES.WORKSPACE_UPGRADE.getRoute(policyID, featureAlias, ROUTES.WORKSPACE_MORE_FEATURES.getRoute(policyID));

                expect(tryNavigateToSubmitWorkspaceUpgrade(submitPolicyForNavTest, true, featureAlias)).toBe(true);

                expect(Navigation.navigate).toHaveBeenCalledTimes(1);
                expect(Navigation.navigate).toHaveBeenCalledWith(expectedRoute);
            });
        });
    });

    describe('vendor', () => {
        const buildQBOPolicy = (
            exportDestination: QBONonReimbursableExportAccountType | undefined,
            vendors: Array<{id: string; name: string; currency: string}> = [{id: 'v-1', name: 'Acme Co', currency: 'USD'}],
        ): Policy =>
            createMock<Policy>({
                ...createRandomPolicy(0),
                connections: createMock<Connections>({
                    [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                        config: exportDestination ? {nonReimbursableExpensesExportDestination: exportDestination} : {},
                        data: {vendors},
                    },
                }),
            });

        const buildIntacctPolicy = (
            nonReimbursable: SageIntacctExportConfig['nonReimbursable'] | undefined,
            vendors: Array<{id: string; name: string; value: string}> = [{id: 'iv-1', name: 'V001', value: 'Acme Intacct'}],
        ): Policy =>
            createMock<Policy>({
                ...createRandomPolicy(0),
                connections: createMock<Connections>({
                    [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                        config: nonReimbursable ? {export: {nonReimbursable}} : {export: {}},
                        data: {vendors},
                    },
                }),
            });

        // Placeholder for "Xero connected but Integration-Server has not yet synced suppliers"
        // (i.e. `data.contacts` is undefined on the connection). Distinct from the populated
        // default so callers can opt into the unsynced state without colliding with the
        // default-parameter mechanic, which would otherwise replace an explicit `undefined`
        // with the default contacts list.
        const XERO_CONTACTS_UNSYNCED = Symbol('XERO_CONTACTS_UNSYNCED');
        const buildXeroPolicy = (
            contacts: Record<string, {id: string; name: string; email: string}> | typeof XERO_CONTACTS_UNSYNCED = {xc1: {id: 'xc1', name: 'Acme Xero', email: 'acme@example.com'}},
            {isConfigured = true}: {isConfigured?: boolean} = {},
        ): Policy =>
            createMock<Policy>({
                ...createRandomPolicy(0),
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.XERO]: {
                        config: {isConfigured},
                        data: contacts === XERO_CONTACTS_UNSYNCED ? {} : {contacts},
                    },
                },
            });

        const RILLET_VENDORS_UNSYNCED = Symbol('RILLET_VENDORS_UNSYNCED');
        const buildRilletPolicy = (
            vendors: Array<{id: string; name: string; email?: string}> | typeof RILLET_VENDORS_UNSYNCED = [{id: 'rv-1', name: 'Acme Rillet', email: 'acme@rillet.com'}],
            {isConfigured = true}: {isConfigured?: boolean} = {},
        ): Policy =>
            createMock<Policy>({
                ...createRandomPolicy(0),
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.RILLET]: {
                        config: {isConfigured},
                        data: vendors === RILLET_VENDORS_UNSYNCED ? {} : {vendors},
                    },
                },
            });

        const BUSINESS_CENTRAL_VENDORS_UNSYNCED = Symbol('BUSINESS_CENTRAL_VENDORS_UNSYNCED');
        const businessCentralVendor = (id: string, name: string, email = '', blocked: string = CONST.BUSINESS_CENTRAL_VENDOR_BLOCKED.NONE) => ({
            id,
            number: '',
            name,
            email,
            blocked,
            expensifyVendorId: '',
            lastModifiedDateTime: '',
        });
        const buildBusinessCentralPolicy = (
            vendors: Array<ReturnType<typeof businessCentralVendor>> | typeof BUSINESS_CENTRAL_VENDORS_UNSYNCED = [businessCentralVendor('bc-1', 'Contoso Supplies', 'ap@contoso.com')],
            {isConfigured = true}: {isConfigured?: boolean} = {},
        ): Policy =>
            createMock<Policy>({
                ...createRandomPolicy(0),
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]: {
                        config: {isConfigured},
                        data: vendors === BUSINESS_CENTRAL_VENDORS_UNSYNCED ? {} : {vendors},
                    },
                },
            });

        describe('Business Central vendors', () => {
            it('requires a configured connection but not the matching beta', () => {
                const policy = buildBusinessCentralPolicy();
                expect(isBusinessCentralVendorMatchingActive(policy)).toBe(true);
                expect(hasVendorFeature(policy, true)).toBe(true);
                expect(hasVendorFeature(policy, false)).toBe(true);
                expect(hasVendorFeature(buildBusinessCentralPolicy(undefined, {isConfigured: false}), true)).toBe(false);
                expect(hasVendorFeature(buildBusinessCentralPolicy(undefined, {isConfigured: false}), false)).toBe(false);
                expect(isBusinessCentralVendorMatchingActive(undefined)).toBe(false);
            });

            it('normalizes the synced vendors for matching', () => {
                const policy = buildBusinessCentralPolicy();
                expect(getMatchingVendors(policy)).toEqual([{id: 'bc-1', name: 'Contoso Supplies', currency: '', email: 'ap@contoso.com'}]);
                expect(getActiveVendorMatchingIntegration(policy)).toBe(CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL);
            });

            // A company switch removes data.vendors while the connection stays configured, so the
            // unloaded state has to stay distinguishable from a company that has no vendors.
            it('distinguishes an unloaded list from a loaded empty list', () => {
                expect(isMatchingVendorListLoaded(buildBusinessCentralPolicy(BUSINESS_CENTRAL_VENDORS_UNSYNCED))).toBe(false);
                expect(isMatchingVendorListLoaded(buildBusinessCentralPolicy([]))).toBe(true);
                expect(getMatchingVendors(buildBusinessCentralPolicy(BUSINESS_CENTRAL_VENDORS_UNSYNCED))).toEqual([]);
            });

            it('uses Campfire vendors when Campfire and Business Central are both configured', () => {
                // Given a workspace configured with both Business Central and Campfire connections
                const policy = buildBusinessCentralPolicy();
                policy.connections = createMock<Connections>({
                    ...policy.connections,
                    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                        config: {isConfigured: true},
                        data: {vendors: [{id: 'cf-1', name: 'Campfire vendor', isActive: true, vendorType: CONST.CAMPFIRE_VENDOR_TYPE.VENDOR}]},
                    },
                });

                // When resolving the vendor source without the vendorMatching beta
                const isVendorFeatureAvailable = hasVendorFeature(policy, false);

                // Then Campfire is the source, so the vendor field uses its list
                expect(isVendorFeatureAvailable).toBe(true);
                expect(getActiveVendorMatchingIntegration(policy)).toBe(CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE);
                expect(getMatchingVendors(policy).map((vendor) => vendor.id)).toEqual(['cf-1']);
            });

            it('uses only active Zoho Books vendors when Zoho Books and Business Central are both configured', () => {
                // Given a workspace configured with both Business Central and Zoho Books, whose list also has a customer and an inactive vendor
                const policy = buildBusinessCentralPolicy();
                policy.connections = createMock<Connections>({
                    ...policy.connections,
                    [CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS]: {
                        config: {isConfigured: true},
                        data: {
                            vendors: [
                                {id: 'zb-1', name: 'Zoho Books vendor', isActive: true, vendorType: CONST.ZOHO_BOOKS_VENDOR_TYPE.VENDOR},
                                {id: 'zb-2', name: 'Zoho Books customer', isActive: true, vendorType: CONST.ZOHO_BOOKS_VENDOR_TYPE.CUSTOMER},
                                {id: 'zb-3', name: 'Inactive Zoho Books vendor', isActive: false, vendorType: CONST.ZOHO_BOOKS_VENDOR_TYPE.VENDOR},
                            ],
                        },
                    },
                });

                // When resolving the vendor source without the vendorMatching beta
                const isVendorFeatureAvailable = hasVendorFeature(policy, false);

                // Then Zoho Books is the source, so the vendor field never shows the Business Central list,
                // and only active vendor-type records can be picked
                expect(isVendorFeatureAvailable).toBe(true);
                expect(getActiveVendorMatchingIntegration(policy)).toBe(CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS);
                expect(getMatchingVendors(policy).map((vendor) => vendor.id)).toEqual(['zb-1']);
            });

            it('uses the Zoho Books empty state when the synced list has no vendors', () => {
                // Given a configured Zoho Books workspace whose synced vendor list is empty
                const translate = TestHelper.translateLocal;
                const policy = createMock<Policy>({connections: createMock<Connections>({[CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS]: {config: {isConfigured: true}, data: {vendors: []}}})});

                // When the vendor picker asks for its empty state
                const emptyState = getVendorEmptyState(policy, translate);

                // Then it points the admin to Zoho Books, where the vendors have to be added
                expect(emptyState).toEqual({
                    title: translate('workspace.common.noVendorsFound'),
                    subtitle: translate('workspace.zohoBooks.noVendorsFoundDescription'),
                });
            });

            it('uses the Digits vendors when Digits and Business Central are both configured', () => {
                // Given a workspace configured with both Business Central and Digits, whose list also has a vendor Digits sent without an ID
                const policy = buildBusinessCentralPolicy();
                policy.connections = createMock<Connections>({
                    ...policy.connections,
                    [CONST.POLICY.CONNECTIONS.NAME.DIGITS]: {
                        config: {isConfigured: true},
                        data: {
                            vendors: [
                                {id: '{"issuer":"digits","id":"v-1"}', name: 'Digits vendor', roles: ['EntityVendorRole']},
                                {id: '{"issuer":"digits","id":"v-2"}', name: 'Digits vendor without activity', roles: []},
                                {id: '', name: 'Digits vendor without ID', roles: ['EntityVendorRole']},
                            ],
                        },
                    },
                });

                // When resolving the vendor source without the vendorMatching beta
                const isVendorFeatureAvailable = hasVendorFeature(policy, false);

                // Then Digits is the source, so the vendor field never shows the Business Central list,
                // and every Digits vendor with an ID can be picked, including one without ledger activity yet
                expect(isVendorFeatureAvailable).toBe(true);
                expect(getActiveVendorMatchingIntegration(policy)).toBe(CONST.POLICY.CONNECTIONS.NAME.DIGITS);
                expect(getMatchingVendors(policy).map((vendor) => vendor.id)).toEqual(['{"issuer":"digits","id":"v-1"}', '{"issuer":"digits","id":"v-2"}']);
            });

            it('treats the Digits vendor list as loaded only once a sync saves it, even when it is empty', () => {
                // Given configured Digits workspaces before the first sync and after a sync that found no vendors
                const policyBeforeSync = createMock<Policy>({connections: createMock<Connections>({[CONST.POLICY.CONNECTIONS.NAME.DIGITS]: {config: {isConfigured: true}, data: {}}})});
                const policyAfterSync = createMock<Policy>({
                    connections: createMock<Connections>({[CONST.POLICY.CONNECTIONS.NAME.DIGITS]: {config: {isConfigured: true}, data: {vendors: []}}}),
                });

                // When checking whether each vendor list has loaded
                const isLoadedBeforeSync = isMatchingVendorListLoaded(policyBeforeSync);
                const isLoadedAfterSync = isMatchingVendorListLoaded(policyAfterSync);

                // Then only the synced list counts as loaded, so a vendor saved on an expense isn't flagged as inactive
                // while the list is still on its way
                expect(isLoadedBeforeSync).toBe(false);
                expect(isLoadedAfterSync).toBe(true);
            });

            it('uses the Digits empty state when the synced list has no vendors', () => {
                // Given a configured Digits workspace whose synced vendor list is empty
                const translate = TestHelper.translateLocal;
                const policy = createMock<Policy>({connections: createMock<Connections>({[CONST.POLICY.CONNECTIONS.NAME.DIGITS]: {config: {isConfigured: true}, data: {vendors: []}}})});

                // When the vendor picker asks for its empty state
                const emptyState = getVendorEmptyState(policy, translate);

                // Then it points the admin to Digits, where the vendors have to be added
                expect(emptyState).toEqual({
                    title: translate('workspace.common.noVendorsFound'),
                    subtitle: translate('workspace.digits.noVendorsFoundDescription'),
                });
            });

            it('uses the COUNT vendors once COUNT is configured', () => {
                // Given a workspace configured with COUNT, whose list also has an inactive vendor and a vendor COUNT sent without an ID
                const policy = createMock<Policy>({
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.COUNT]: {
                            config: {isConfigured: true},
                            data: {
                                vendors: [
                                    {id: 'count-vendor-1', name: 'Acme Supplies', isActive: true},
                                    {id: 'count-vendor-2', name: 'Retired Vendor', isActive: false},
                                    {id: '', name: 'COUNT vendor without ID', isActive: true},
                                ],
                            },
                        },
                    }),
                });

                // When resolving the vendor source without the vendorMatching beta
                const isVendorFeatureAvailable = hasVendorFeature(policy, false);

                // Then COUNT is the source, and expenses can only be coded to the active vendors COUNT sent with an ID,
                // since the backend skips inactive ones
                expect(isVendorFeatureAvailable).toBe(true);
                expect(getActiveVendorMatchingIntegration(policy)).toBe(CONST.POLICY.CONNECTIONS.NAME.COUNT);
                expect(getMatchingVendors(policy).map((vendor) => vendor.id)).toEqual(['count-vendor-1']);
            });

            it('keeps the vendor feature off until COUNT is configured', () => {
                // Given a workspace connected to COUNT whose first sync hasn't finished, so COUNT isn't configured yet
                const policy = createMock<Policy>({connections: createMock<Connections>({[CONST.POLICY.CONNECTIONS.NAME.COUNT]: {config: {isConfigured: false}, data: {}}})});

                // When checking whether expenses show the Vendor field, with and without the vendorMatching beta
                const isVendorFeatureAvailable = hasVendorFeature(policy, false);
                const isVendorFeatureAvailableWithBeta = hasVendorFeature(policy, true);

                // Then they don't, so expenses never show the Vendor field with an empty vendor list
                expect(isVendorFeatureAvailable).toBe(false);
                expect(isVendorFeatureAvailableWithBeta).toBe(false);
            });

            it('treats the COUNT vendor list as loaded only once a sync saves it, even when it is empty', () => {
                // Given configured COUNT workspaces before the first sync and after a sync that found no vendors
                const policyBeforeSync = createMock<Policy>({connections: createMock<Connections>({[CONST.POLICY.CONNECTIONS.NAME.COUNT]: {config: {isConfigured: true}, data: {}}})});
                const policyAfterSync = createMock<Policy>({
                    connections: createMock<Connections>({[CONST.POLICY.CONNECTIONS.NAME.COUNT]: {config: {isConfigured: true}, data: {vendors: []}}}),
                });

                // When checking whether each vendor list has loaded
                const isLoadedBeforeSync = isMatchingVendorListLoaded(policyBeforeSync);
                const isLoadedAfterSync = isMatchingVendorListLoaded(policyAfterSync);

                // Then only the synced list counts as loaded, so a vendor saved on an expense isn't flagged as inactive
                // while the list is still on its way
                expect(isLoadedBeforeSync).toBe(false);
                expect(isLoadedAfterSync).toBe(true);
            });

            it('uses the COUNT empty state when the synced list has no vendors', () => {
                // Given a configured COUNT workspace whose synced vendor list is empty
                const translate = TestHelper.translateLocal;
                const policy = createMock<Policy>({connections: createMock<Connections>({[CONST.POLICY.CONNECTIONS.NAME.COUNT]: {config: {isConfigured: true}, data: {vendors: []}}})});

                // When the vendor picker asks for its empty state
                const emptyState = getVendorEmptyState(policy, translate);

                // Then it points the admin to COUNT, where the vendors have to be added
                expect(emptyState).toEqual({
                    title: translate('workspace.common.noVendorsFound'),
                    subtitle: translate('workspace.count.noVendorsFoundDescription'),
                });
            });

            it('uses the Business Central empty state when the synced list has no vendors', () => {
                const translate = TestHelper.translateLocal;
                expect(getVendorEmptyState(buildBusinessCentralPolicy([]), translate)).toEqual({
                    title: translate('workspace.common.noVendorsFound'),
                    subtitle: translate('workspace.businessCentral.noVendorsFoundDescription'),
                });
            });

            it('excludes vendors blocked as All but keeps ones blocked as Payment', () => {
                // Given a synced list holding one unblocked, one payment-blocked, and one fully blocked vendor
                const policy = buildBusinessCentralPolicy([
                    businessCentralVendor('bc-1', 'Contoso Supplies', 'ap@contoso.com'),
                    businessCentralVendor('bc-2', 'Fabrikam', '', CONST.BUSINESS_CENTRAL_VENDOR_BLOCKED.PAYMENT),
                    businessCentralVendor('bc-3', 'Adventure Works', '', CONST.BUSINESS_CENTRAL_VENDOR_BLOCKED.ALL),
                ]);

                // When the matching list is read
                const vendorIDs = getMatchingVendors(policy).map((vendor) => vendor.id);

                // Then only the All-blocked vendor is dropped, because Business Central still posts
                // purchase invoices for a payment-blocked vendor but rejects every transaction for an All-blocked one
                expect(vendorIDs).toEqual(['bc-1', 'bc-2']);
                expect(getMatchingVendorByID(policy, 'bc-3')).toBeUndefined();

                // And the permissive historical lookup still resolves its name, so an expense coded
                // before the block renders the vendor instead of the raw external ID
                expect(findVendorByID(policy, 'bc-3')?.name).toBe('Adventure Works');
            });

            it('yields to Rillet, which precedes it in the matching order', () => {
                const policy = buildBusinessCentralPolicy();
                policy.connections = {...policy.connections, ...buildRilletPolicy().connections};
                expect(getActiveVendorMatchingIntegration(policy)).toBe(CONST.POLICY.CONNECTIONS.NAME.RILLET);
                expect(getMatchingVendors(policy).map((vendor) => vendor.id)).toEqual(['rv-1']);
            });
        });

        describe('DualEntry vendors', () => {
            const vendors: DualEntryVendor[] = [
                {id: '1', name: 'Company vendor', companyID: '10', email: 'vendor@example.com', isActive: true},
                {id: '2', name: 'Organization vendor', isActive: true},
                {id: '3', name: 'Empty company', companyID: '', isActive: true},
                {id: '4', name: 'Other company', companyID: '20', isActive: true},
                {id: '5', name: 'Inactive vendor', companyID: '10', isActive: false},
                {id: '', name: 'Missing ID', isActive: true},
            ];
            const buildDualEntryPolicy = (vendorList: DualEntryVendor[] | undefined, isConfigured = true, subsidiaryID = '10'): Policy =>
                createMock<Policy>({
                    ...createRandomPolicy(0),
                    connections: {
                        dualEntry: {config: {isConfigured, subsidiaryID}, data: {vendors: vendorList}},
                    },
                });

            it('requires a configured connection but not the matching beta', () => {
                const policy = buildDualEntryPolicy(vendors);
                expect(isDualEntryVendorMatchingActive(policy)).toBe(true);
                expect(hasVendorFeature(policy, true)).toBe(true);
                expect(hasVendorFeature(policy, false)).toBe(true);
                expect(hasVendorFeature(buildDualEntryPolicy(vendors, false), true)).toBe(false);
                expect(hasVendorFeature(buildDualEntryPolicy(vendors, false), false)).toBe(false);
                expect(isDualEntryVendorMatchingActive(undefined)).toBe(false);
            });

            it('normalizes only eligible vendors for matching and the default picker', () => {
                const policy = buildDualEntryPolicy(vendors);
                const expected = [
                    {id: '1', name: 'Company vendor', currency: '', email: 'vendor@example.com'},
                    {id: '2', name: 'Organization vendor', currency: '', email: ''},
                    {id: '3', name: 'Empty company', currency: '', email: ''},
                ];
                expect(getMatchingVendors(policy)).toEqual(expected);
                expect(getDualEntryVendors(policy)).toEqual(expected);
                expect(getActiveVendorMatchingIntegration(policy)).toBe(CONST.POLICY.CONNECTIONS.NAME.DUALENTRY);
            });

            it('distinguishes an unloaded list from a loaded list with no eligible vendors', () => {
                expect(isMatchingVendorListLoaded(buildDualEntryPolicy(undefined))).toBe(false);
                expect(isMatchingVendorListLoaded(buildDualEntryPolicy([]))).toBe(true);
                expect(isMatchingVendorListLoaded(buildDualEntryPolicy([{id: '5', name: 'Inactive', isActive: false}]))).toBe(true);
                expect(getMatchingVendors(buildDualEntryPolicy(undefined))).toEqual([]);
            });

            it('filters historical names and rule values after a company switch', () => {
                // Given a vendor selected before the workspace changed companies
                const policy = buildDualEntryPolicy(vendors, true, '20');

                // Then the old company vendor is unavailable while shared vendors still resolve
                expect(getMatchingVendorByID(policy, '1')).toBeUndefined();
                expect(findVendorByID(policy, '1')).toBeUndefined();
                expect(findVendorByID(policy, '5')).toBeUndefined();
                expect(findVendorByID(policy, '4')?.name).toBe('Other company');
                expect(findVendorByID(policy, '2')?.name).toBe('Organization vendor');
                expect(getVendorRuleDisplayValue(policy, '1', 'Unavailable', 'None')).toBe('Unavailable');
                expect(getVendorRuleDisplayValue(policy, '2', 'Unavailable', 'None')).toBe('Organization vendor');
            });

            it('keeps an offline rule ID while the vendor list loads', () => {
                expect(getVendorRuleDisplayValue(buildDualEntryPolicy(undefined), '1', 'Unavailable', 'None')).toBe('1');
            });

            it('keeps the DualEntry default picker bound to DualEntry when Rillet takes precedence', () => {
                const policy = buildDualEntryPolicy(vendors);
                policy.connections = {...policy.connections, ...buildRilletPolicy().connections};
                expect(getActiveVendorMatchingIntegration(policy)).toBe(CONST.POLICY.CONNECTIONS.NAME.RILLET);
                expect(getMatchingVendors(policy).map((vendor) => vendor.id)).toEqual(['rv-1']);
                expect(getDualEntryVendors(policy).map((vendor) => vendor.id)).toEqual(['1', '2', '3']);
            });

            it('uses the existing DualEntry empty state', () => {
                const translate = TestHelper.translateLocal;
                expect(getVendorEmptyState(buildDualEntryPolicy([]), translate)).toEqual({
                    title: translate('workspace.common.noVendorsFound'),
                    subtitle: translate('workspace.dualEntry.noVendorsFoundDescription'),
                });
            });
        });

        describe('Digits vendors', () => {
            it('lists every cached vendor with an ID for the default vendor picker', () => {
                // Given cached Digits vendors, including one without ledger activity yet and one Digits sent without an ID
                const vendors: DigitsVendor[] = [
                    {id: '{"issuer":"digits","id":"v-1"}', name: 'Acme Supplies', email: 'billing@acme.com', roles: ['EntityVendorRole']},
                    {id: '{"issuer":"digits","id":"v-2"}', name: 'New Vendor', roles: []},
                    {id: '', name: 'Missing ID', roles: ['EntityVendorRole']},
                ];
                const policy = createMock<Policy>({...createRandomPolicy(0), connections: {digits: {data: {vendors}}}});

                // When the default vendor picker reads the Digits vendors
                const digitsVendors = getDigitsVendors(policy);

                // Then every vendor with an ID is offered, since the import already left out parties that are only customers
                expect(digitsVendors).toEqual([
                    {id: '{"issuer":"digits","id":"v-1"}', name: 'Acme Supplies', currency: '', email: 'billing@acme.com'},
                    {id: '{"issuer":"digits","id":"v-2"}', name: 'New Vendor', currency: '', email: ''},
                ]);
            });

            it('returns no vendors before the first sync', () => {
                // Given a workspace connected to Digits whose first sync hasn't saved any vendor
                const policy = createMock<Policy>({...createRandomPolicy(0), connections: {digits: {data: {}}}});

                // When the default vendor picker reads the Digits vendors
                // Then the list is empty, so the picker shows its empty state
                expect(getDigitsVendors(policy)).toEqual([]);
            });

            it('still names a Digits vendor on a past expense after the connection stops being configured', () => {
                // Given a Digits connection that is no longer configured, but still has the vendor an expense was coded to
                const vendors: DigitsVendor[] = [{id: '{"issuer":"digits","id":"v-1"}', name: 'Acme Supplies', roles: ['EntityVendorRole']}];
                const policy = createMock<Policy>({...createRandomPolicy(0), connections: {digits: {config: {isConfigured: false}, data: {vendors}}}});

                // When the expense shows its vendor
                const vendorName = getVendorDisplayName(policy, {externalID: '{"issuer":"digits","id":"v-1"}', wasManuallySet: true});

                // Then it shows the Digits vendor name instead of the raw Digits ID
                expect(vendorName).toBe('Acme Supplies');
            });
        });

        describe('COUNT vendors', () => {
            it('lists only the active vendors with an ID for the default vendor picker', () => {
                // Given cached COUNT vendors, including an inactive one and one COUNT sent without an ID
                const vendors: CountVendor[] = [
                    {id: 'count-vendor-1', name: 'Acme Supplies', isActive: true},
                    {id: 'count-vendor-2', name: 'Retired Vendor', isActive: false},
                    {id: '', name: 'Missing ID', isActive: true},
                ];
                const policy = createMock<Policy>({...createRandomPolicy(0), connections: {count: {data: {vendors}}}});

                // When the default vendor picker reads the COUNT vendors
                const countVendors = getCountVendors(policy);

                // Then only the active vendor with an ID is offered, since the backend rejects an inactive default vendor
                expect(countVendors).toEqual([{id: 'count-vendor-1', name: 'Acme Supplies', currency: '', email: ''}]);
            });

            it('builds the vendor list once per synced list, so expense rows reuse it', () => {
                // Given a configured COUNT connection whose sync saved its vendors
                const vendors: CountVendor[] = [{id: 'count-vendor-1', name: 'Acme Supplies', isActive: true}];
                const policy = createMock<Policy>({...createRandomPolicy(0), connections: {count: {config: {isConfigured: true}, data: {vendors}}}});

                // When several expense rows read the vendors and their vendor names
                const firstRead = getCountVendors(policy);
                const secondRead = getCountVendors(policy);
                const vendorName = getVendorDisplayName(policy, {externalID: 'count-vendor-1', wasManuallySet: true});

                // Then they share one list instead of each row rebuilding it, and the vendor is still found by its ID
                expect(secondRead).toBe(firstRead);
                expect(vendorName).toBe('Acme Supplies');
            });

            it('finds the active COUNT vendor by ID for vendor rules', () => {
                // Given a configured COUNT connection whose sync saved its vendors, one of them inactive
                const vendors: CountVendor[] = [
                    {id: 'count-vendor-1', name: 'Acme Supplies', isActive: true},
                    {id: 'count-vendor-2', name: 'Globex', isActive: true},
                    {id: 'count-vendor-4', name: 'Retired Vendor', isActive: false},
                ];
                const policy = createMock<Policy>({...createRandomPolicy(0), connections: {count: {config: {isConfigured: true}, data: {vendors}}}});

                // When a vendor rule resolves its saved vendor, another rule points at a vendor COUNT no longer has, and a
                // third points at the inactive vendor
                const ruleVendor = getMatchingVendorByID(policy, 'count-vendor-2');
                const removedVendor = getMatchingVendorByID(policy, 'count-vendor-3');
                const inactiveVendor = getMatchingVendorByID(policy, 'count-vendor-4');

                // Then the rule shows the COUNT vendor, and the removed and inactive ones are reported as missing, since the
                // backend skips an inactive vendor without an error
                expect(ruleVendor).toEqual({id: 'count-vendor-2', name: 'Globex', currency: '', email: ''});
                expect(removedVendor).toBeUndefined();
                expect(inactiveVendor).toBeUndefined();
            });

            it('rebuilds the vendor list after a sync saves new vendors', () => {
                // Given a COUNT connection read before and after a sync that added a vendor
                const policyBeforeSync = createMock<Policy>({
                    ...createRandomPolicy(0),
                    connections: {count: {data: {vendors: [{id: 'count-vendor-1', name: 'Acme Supplies', isActive: true}]}}},
                });
                const policyAfterSync = createMock<Policy>({
                    ...createRandomPolicy(0),
                    connections: {
                        count: {
                            data: {
                                vendors: [
                                    {id: 'count-vendor-1', name: 'Acme Supplies', isActive: true},
                                    {id: 'count-vendor-2', name: 'Globex', isActive: true},
                                ],
                            },
                        },
                    },
                });

                // When the vendors are read for each version
                getCountVendors(policyBeforeSync);
                const vendorsAfterSync = getCountVendors(policyAfterSync);

                // Then the new vendor shows, because a sync saves a new list that isn't served from the old one
                expect(vendorsAfterSync.map((vendor) => vendor.id)).toEqual(['count-vendor-1', 'count-vendor-2']);
            });

            it('still names a COUNT vendor on a past expense after the connection stops being configured', () => {
                // Given a COUNT connection that is no longer configured, but still has the vendor an expense was coded to
                const vendors: CountVendor[] = [{id: 'count-vendor-1', name: 'Acme Supplies', isActive: true}];
                const policy = createMock<Policy>({...createRandomPolicy(0), connections: {count: {config: {isConfigured: false}, data: {vendors}}}});

                // When the expense shows its vendor
                const vendorName = getVendorDisplayName(policy, {externalID: 'count-vendor-1', wasManuallySet: true});

                // Then it shows the COUNT vendor name instead of the raw COUNT ID
                expect(vendorName).toBe('Acme Supplies');
            });

            it('treats the COUNT preferred exporter as an exporter', () => {
                // Given a COUNT connection whose export settings name a preferred exporter
                const policy = createMock<Policy>({...createRandomPolicy(0), connections: {count: {config: {export: {exporter: 'exporter@example.com'}}}}});

                // When checking whether that member exports the workspace's reports
                // Then they do, so the Export option shows for them on approved reports
                expect(isPreferredExporter(policy, 'exporter@example.com')).toBe(true);
            });

            it('reads the default vendor from the COUNT export settings', () => {
                // Given a COUNT connection whose export settings pick a default vendor for company card expenses
                const policy = createMock<Policy>({...createRandomPolicy(0), connections: {count: {config: {export: {defaultVendorID: 'count-vendor-1'}}}}});

                // When an expense coded through COUNT asks for its fallback vendor
                // Then it gets the vendor the admin picked on the Export page
                expect(getDefaultVendorID(policy, CONST.POLICY.CONNECTIONS.NAME.COUNT)).toBe('count-vendor-1');
            });
        });

        describe('Certinia vendors', () => {
            const vendors: FinancialForceSyncedEntity[] = [
                {id: 'certinia-1', name: 'Acme Supplies'},
                {id: 'certinia-2', name: 'Globex'},
            ];
            const buildCertiniaPolicy = (
                vendorList: FinancialForceSyncedEntity[] | undefined,
                config: {isConfigured?: boolean; hasPSA?: boolean} = {isConfigured: true, hasPSA: false},
            ): Policy =>
                createMock<Policy>({
                    ...createRandomPolicy(0),
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.CERTINIA]: {
                            config,
                            data: {vendors: vendorList},
                        },
                    },
                });

            it('requires a configured FFA connection and works without the matching beta', () => {
                // Given a workspace configured with Certinia FFA
                const policy = buildCertiniaPolicy(vendors);

                // When checking vendor matching availability

                // Then matching is active and available regardless of the vendor matching beta
                expect(isCertiniaVendorMatchingActive(policy)).toBe(true);
                expect(hasVendorFeature(policy, true)).toBe(true);
                expect(hasVendorFeature(policy, false)).toBe(true);
                expect(isCertiniaVendorMatchingActive(undefined)).toBe(false);
            });

            it('excludes PSA and unconfigured connections, treats missing hasPSA as FFA', () => {
                // Given Certinia connections that are PSA, unconfigured, or omitting hasPSA
                const psaPolicy = buildCertiniaPolicy(vendors, {isConfigured: true, hasPSA: true});
                const unconfiguredPolicy = buildCertiniaPolicy(vendors, {isConfigured: false, hasPSA: false});
                const defaultFfaPolicy = buildCertiniaPolicy(vendors, {isConfigured: true});

                // When checking vendor matching availability

                // Then PSA and unconfigured connections are inactive, while missing hasPSA defaults to FFA
                expect(isCertiniaVendorMatchingActive(psaPolicy)).toBe(false);
                expect(isCertiniaVendorMatchingActive(unconfiguredPolicy)).toBe(false);
                expect(hasVendorFeature(psaPolicy, true)).toBe(false);

                // The OAuth callback persists null when Salesforce omits hasPSA, and the rest of the product reads that as FFA
                expect(isCertiniaVendorMatchingActive(defaultFfaPolicy)).toBe(true);
            });

            it('normalizes synced vendors and resolves them by ID', () => {
                // Given a workspace with synced Certinia FFA vendors
                const policy = buildCertiniaPolicy(vendors);
                const expected = [
                    {id: 'certinia-1', name: 'Acme Supplies', currency: '', email: ''},
                    {id: 'certinia-2', name: 'Globex', currency: '', email: ''},
                ];

                // When reading matching vendors and querying them by ID

                // Then vendors are normalized to standard vendor shapes and resolvable by ID
                expect(getMatchingVendors(policy)).toEqual(expected);
                expect(getCertiniaVendors(policy)).toEqual(expected);
                expect(getActiveVendorMatchingIntegration(policy)).toBe(CONST.POLICY.CONNECTIONS.NAME.CERTINIA);
                expect(getMatchingVendorByID(policy, 'certinia-2')?.name).toBe('Globex');
                expect(findVendorByID(policy, 'certinia-1')?.name).toBe('Acme Supplies');
            });

            it('distinguishes an unloaded list from a loaded-empty list', () => {
                // Given an unloaded vendor list and a loaded empty vendor list
                const unloadedPolicy = buildCertiniaPolicy(undefined);
                const emptyPolicy = buildCertiniaPolicy([]);

                // When checking list load status and reading matching vendors

                // Then the unloaded list returns empty without being marked loaded, while an empty array is marked loaded
                expect(isMatchingVendorListLoaded(unloadedPolicy)).toBe(false);
                expect(isMatchingVendorListLoaded(emptyPolicy)).toBe(true);
                expect(getMatchingVendors(unloadedPolicy)).toEqual([]);
            });

            it('stays last in precedence behind DualEntry', () => {
                // Given a workspace configured with both Certinia FFA and DualEntry connections
                const policy = buildCertiniaPolicy(vendors);
                policy.connections = {
                    ...policy.connections,
                    dualEntry: {config: {isConfigured: true, subsidiaryID: '10', enableNewCategories: false}, data: {vendors: [{id: '1', name: 'DualEntry vendor', isActive: true}]}},
                };

                // When resolving the active vendor matching integration and vendor lists

                // Then DualEntry takes precedence for matching while Certinia vendors remain accessible directly
                expect(getActiveVendorMatchingIntegration(policy)).toBe(CONST.POLICY.CONNECTIONS.NAME.DUALENTRY);
                expect(getMatchingVendors(policy).map((vendor) => vendor.id)).toEqual(['1']);
                expect(getCertiniaVendors(policy).map((vendor) => vendor.id)).toEqual(['certinia-1', 'certinia-2']);
            });

            it('uses the existing Certinia empty state', () => {
                // Given a Certinia workspace with an empty vendor list and the localizer
                const policy = buildCertiniaPolicy([]);
                const translate = TestHelper.translateLocal;

                // When retrieving the vendor empty state

                // Then localized messages specific to Certinia are returned
                expect(getVendorEmptyState(policy, translate)).toEqual({
                    title: translate('workspace.common.noVendorsFound'),
                    subtitle: translate('workspace.certinia.noVendorsFoundDescription'),
                });
            });
        });

        describe('QBD vendors', () => {
            const QBD_VENDORS_UNSYNCED = Symbol('QBD_VENDORS_UNSYNCED');
            const buildQBDPolicy = (
                nonReimbursable: QBDNonReimbursableExportAccountType | undefined,
                vendors: Array<{id: string; name: string; currency: string; email: string}> | typeof QBD_VENDORS_UNSYNCED = [{id: 'qbd-1', name: 'Acme QBD', currency: 'USD', email: ''}],
                {apiProvider = CONST.QUICKBOOKS_DESKTOP_CONFIG.API_PROVIDER.CODAT}: {apiProvider?: string} = {},
            ): Policy =>
                createMock<Policy>({
                    ...createRandomPolicy(0),
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.QBD]: {
                            config: createMock({apiProvider, export: {nonReimbursable}}),
                            data: vendors === QBD_VENDORS_UNSYNCED ? undefined : {vendors},
                        },
                    },
                });

            it('requires Codat apiProvider and CREDIT_CARD_CHARGE export for matching predicate while workspace Vendors is available without beta', () => {
                // Given a QBD workspace correctly configured for vendor matching
                const policy = buildQBDPolicy(CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD);

                // When checking activation
                // Then the predicate is true and workspace Vendors is available regardless of beta
                expect(isQuickbooksDesktopVendorMatchingActive(policy)).toBe(true);
                expect(hasVendorFeature(policy, true)).toBe(true);
                expect(hasVendorFeature(policy, false)).toBe(true);
                expect(isQuickbooksDesktopVendorMatchingActive(undefined)).toBe(false);
            });

            it('prefers Business Central when QuickBooks Desktop is configured and the beta is off', () => {
                // Given a workspace with both Business Central and QuickBooks Desktop vendor connections
                const policy = buildQBDPolicy(CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD);
                policy.connections = createMock<Connections>({...policy.connections, ...buildBusinessCentralPolicy().connections});

                // When resolving the vendor feature and its source without the beta
                const isVendorFeatureAvailable = hasVendorFeature(policy, false);
                const activeIntegration = getActiveVendorMatchingIntegration(policy);
                const vendorIDs = getMatchingVendors(policy).map((vendor) => vendor.id);

                // Then the generally available Business Central connection supplies the vendors
                expect(isVendorFeatureAvailable).toBe(true);
                expect(activeIntegration).toBe(CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL);
                expect(vendorIDs).toEqual(['bc-1']);
            });

            it.each([
                {label: 'missing connection', policy: createMock<Policy>({connections: {}})},
                {label: 'missing config', policy: createMock<Policy>({connections: {[CONST.POLICY.CONNECTIONS.NAME.QBD]: {}}})},
                {
                    label: 'missing apiProvider',
                    policy: buildQBDPolicy(CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD, undefined, {apiProvider: ''}),
                },
                {
                    label: 'non-codat apiProvider',
                    policy: buildQBDPolicy(CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD, undefined, {apiProvider: 'legacy-provider'}),
                },
                {label: 'CHECK export', policy: buildQBDPolicy(CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CHECK)},
                {label: 'VENDOR_BILL export', policy: buildQBDPolicy(CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.VENDOR_BILL)},
                {label: 'absent nonReimbursable', policy: buildQBDPolicy(undefined)},
            ])('is inactive for $label', ({policy}) => {
                // Given a QBD workspace that does not meet all activation conditions
                // When checking the predicate
                // Then it returns false
                expect(isQuickbooksDesktopVendorMatchingActive(policy)).toBe(false);
            });

            it('returns the eligible vendor list, excluding the Credit Card Misc. fallback and empty-id records', () => {
                // Given a QBD workspace with a normal vendor, the reserved fallback, and a vendor with no ID
                const policy = buildQBDPolicy(CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD, [
                    {id: 'qbd-1', name: 'Acme QBD', currency: 'USD', email: ''},
                    {id: 'qbd-2', name: 'Credit Card Misc.', currency: 'USD', email: ''},
                    {id: '', name: 'No ID Vendor', currency: 'USD', email: ''},
                ]);

                // When reading the eligible vendor list
                const vendors = getMatchingVendors(policy);

                // Then only the normal vendor is returned
                expect(vendors).toEqual([{id: 'qbd-1', name: 'Acme QBD', currency: 'USD', email: ''}]);
            });

            it('distinguishes an unloaded list from a loaded-empty list', () => {
                // Given an unloaded vendor list and a loaded empty vendor list
                const unloadedPolicy = buildQBDPolicy(CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD, QBD_VENDORS_UNSYNCED);
                const emptyPolicy = buildQBDPolicy(CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD, []);

                // When checking list load status and reading matching vendors
                // Then the unloaded list is not marked loaded, while an empty array is marked loaded
                expect(isMatchingVendorListLoaded(unloadedPolicy)).toBe(false);
                expect(isMatchingVendorListLoaded(emptyPolicy)).toBe(true);
                expect(getMatchingVendors(unloadedPolicy)).toEqual([]);
            });

            it('returns loaded-empty when the only vendor is the reserved Credit Card Misc. record', () => {
                // Given a QBD workspace whose only vendor is the reserved fallback
                const policy = buildQBDPolicy(CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD, [
                    {id: 'ccm', name: 'Credit Card Misc.', currency: 'USD', email: ''},
                ]);

                // When reading the eligible list
                // Then it is loaded-empty, not unloaded — any stored ID triggers inactive-vendor
                expect(isMatchingVendorListLoaded(policy)).toBe(true);
                expect(getMatchingVendors(policy)).toEqual([]);
            });

            it('resolves a normal QBD vendor by ID from the eligible list', () => {
                // Given a QBD workspace with a normal vendor
                const policy = buildQBDPolicy(CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD, [{id: 'qbd-1', name: 'Acme QBD', currency: 'USD', email: ''}]);

                // When resolving by ID through the matching path
                // Then it resolves
                expect(getMatchingVendorByID(policy, 'qbd-1')?.name).toBe('Acme QBD');
            });

            it('cannot resolve the reserved Credit Card Misc. record through getMatchingVendorByID (inactive-vendor violation path)', () => {
                // Given a QBD workspace containing the reserved fallback vendor
                const policy = buildQBDPolicy(CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD, [
                    {id: 'qbd-1', name: 'Acme QBD', currency: 'USD', email: ''},
                    {id: 'ccm', name: 'Credit Card Misc.', currency: 'USD', email: ''},
                ]);

                // When attempting to resolve the reserved record through the matching path
                // Then it is not found, triggering the inactive-vendor path
                expect(getMatchingVendorByID(policy, 'ccm')).toBeUndefined();
            });

            it('can resolve the reserved Credit Card Misc. record through findVendorByID for historical display', () => {
                // Given a QBD workspace with the reserved vendor in the raw list
                const policy = buildQBDPolicy(CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD, [
                    {id: 'ccm', name: 'Credit Card Misc.', currency: 'USD', email: ''},
                ]);

                // When looking up for display only (not for matching)
                // Then the raw fallback resolves it for historical display
                expect(findVendorByID(policy, 'ccm')?.name).toBe('Credit Card Misc.');
            });

            it('resolves a normal QBD vendor from raw list after the export mode is switched away (historical display)', () => {
                // Given a QBD workspace that switched to CHECK mode (vendor matching no longer active)
                const policy = buildQBDPolicy(CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CHECK, [{id: 'qbd-1', name: 'Acme QBD', currency: 'USD', email: ''}]);

                // When looking up a vendor stored on a historical transaction
                // Then findVendorByID resolves it from the raw list
                expect(findVendorByID(policy, 'qbd-1')?.name).toBe('Acme QBD');
            });

            it('stays last in source order (loses to active Certinia)', () => {
                // Given a workspace configured for both Certinia FFA and QBD vendor matching
                const policy = createMock<Policy>({
                    ...createRandomPolicy(0),
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.CERTINIA]: {
                            config: {isConfigured: true, hasPSA: false},
                            data: {vendors: [{id: 'certinia-1', name: 'Certinia Vendor'}]},
                        },
                        [CONST.POLICY.CONNECTIONS.NAME.QBD]: {
                            config: createMock({
                                apiProvider: CONST.QUICKBOOKS_DESKTOP_CONFIG.API_PROVIDER.CODAT,
                                export: {nonReimbursable: CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                            }),
                            data: {vendors: [{id: 'qbd-1', name: 'QBD Vendor', currency: 'USD', email: ''}]},
                        },
                    },
                });

                // When resolving the active integration
                // Then Certinia takes precedence and QBD vendors are not returned
                expect(getActiveVendorMatchingIntegration(policy)).toBe(CONST.POLICY.CONNECTIONS.NAME.CERTINIA);
                expect(getMatchingVendors(policy).map((v) => v.id)).toEqual(['certinia-1']);
            });

            it('uses QBD-specific empty state copy', () => {
                // Given a QBD workspace with an empty vendor list
                const policy = buildQBDPolicy(CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD, []);
                const translate = TestHelper.translateLocal;

                // When retrieving the vendor empty state
                // Then QBD-specific messages are returned, not the accounts copy
                expect(getVendorEmptyState(policy, translate)).toEqual({
                    title: translate('workspace.common.noVendorsFound'),
                    subtitle: translate('workspace.qbd.noVendorsFoundDescription'),
                });
            });
        });

        describe('NetSuite vendor matching', () => {
            const NETSUITE_VENDORS_UNSYNCED = Symbol('NETSUITE_VENDORS_UNSYNCED');
            const buildNetSuitePolicy = (
                nonreimbursableExpensesExportDestination: ValueOf<typeof CONST.NETSUITE_EXPORT_DESTINATION> | undefined,
                vendors: Array<{id: string; name: string; email?: string}> | typeof NETSUITE_VENDORS_UNSYNCED = [{id: 'ns-1', name: 'Acme NetSuite', email: 'ap@acme.test'}],
                {
                    authType = CONST.NETSUITE_CONFIG.AUTH_TYPE.OAUTH2,
                    shouldPlaceAuthTypeAtRoot = false,
                    defaultVendor,
                    verified = true,
                }: {authType?: 'tba' | 'oauth2' | null; shouldPlaceAuthTypeAtRoot?: boolean; defaultVendor?: string; verified?: boolean} = {},
            ): Policy => {
                const resolvedAuthType = authType ?? undefined;
                return createMock<Policy>({
                    ...createRandomPolicy(0),
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {
                            verified,
                            config: shouldPlaceAuthTypeAtRoot ? createMock({authType: resolvedAuthType}) : createMock({}),
                            options: {
                                config: createMock({
                                    authType: shouldPlaceAuthTypeAtRoot ? undefined : resolvedAuthType,
                                    nonreimbursableExpensesExportDestination,
                                    defaultVendor,
                                }),
                                data: createMock({
                                    vendors: vendors === NETSUITE_VENDORS_UNSYNCED ? undefined : vendors,
                                }),
                            },
                        },
                    },
                });
            };

            it('requires REST oauth2 and CREDIT_CARD_CHARGE export for matching predicate while workspace Vendors is available without beta', () => {
                // Given NetSuite REST workspaces with authType in options.config or root config
                const optionsAuthPolicy = buildNetSuitePolicy(CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE);
                const rootAuthPolicy = buildNetSuitePolicy(CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE, undefined, {shouldPlaceAuthTypeAtRoot: true});

                // When checking activation
                // Then both activate for matching and workspace Vendors is available regardless of beta
                expect(isNetSuiteVendorMatchingActive(optionsAuthPolicy)).toBe(true);
                expect(isNetSuiteVendorMatchingActive(rootAuthPolicy)).toBe(true);
                expect(hasVendorFeature(optionsAuthPolicy, true)).toBe(true);
                expect(hasVendorFeature(optionsAuthPolicy, false)).toBe(true);
                expect(hasVendorFeature(rootAuthPolicy, true)).toBe(true);
                expect(hasVendorFeature(rootAuthPolicy, false)).toBe(true);
                expect(isNetSuiteVendorMatchingActive(undefined)).toBe(false);
            });

            it.each([
                {
                    label: 'SOAP tba connection',
                    policy: buildNetSuitePolicy(CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE, undefined, {authType: CONST.NETSUITE_CONFIG.TOKEN_INPUT.AUTH_TYPE.TBA}),
                },
                {label: 'missing authType', policy: buildNetSuitePolicy(CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE, undefined, {authType: null})},
                {label: 'VENDOR_BILL export', policy: buildNetSuitePolicy(CONST.NETSUITE_EXPORT_DESTINATION.VENDOR_BILL)},
                {label: 'JOURNAL_ENTRY export', policy: buildNetSuitePolicy(CONST.NETSUITE_EXPORT_DESTINATION.JOURNAL_ENTRY)},
                {label: 'EXPENSE_REPORT export', policy: buildNetSuitePolicy(CONST.NETSUITE_EXPORT_DESTINATION.EXPENSE_REPORT)},
                {label: 'missing export destination', policy: buildNetSuitePolicy(undefined)},
                {label: 'unverified connection', policy: buildNetSuitePolicy(CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE, undefined, {verified: false})},
            ])('is inactive for $label', ({policy}) => {
                // Given a NetSuite workspace that does not meet REST + CREDIT_CARD_CHARGE conditions
                // When checking the predicate
                // Then it returns false
                expect(isNetSuiteVendorMatchingActive(policy)).toBe(false);
            });

            it('reads options.data.vendors, distinguishes loaded-empty from unloaded, and resolves defaultVendor', () => {
                // Given loaded, loaded-empty, and unloaded NetSuite vendor lists
                const loadedPolicy = buildNetSuitePolicy(
                    CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE,
                    [
                        {id: 'ns-1', name: 'Acme NetSuite', email: 'ap@acme.test'},
                        {id: '', name: 'No ID Vendor', email: ''},
                    ],
                    {defaultVendor: 'ns-1'},
                );
                const emptyPolicy = buildNetSuitePolicy(CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE, []);
                const unloadedPolicy = buildNetSuitePolicy(CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE, NETSUITE_VENDORS_UNSYNCED);

                // When reading integration metadata, vendors, load state, and default vendor
                // Then active NetSuite metadata and vendors match options.data.vendors and options.config.defaultVendor
                expect(getActiveVendorMatchingIntegration(loadedPolicy)).toBe(CONST.POLICY.CONNECTIONS.NAME.NETSUITE);
                expect(getMatchingVendors(loadedPolicy)).toEqual([{id: 'ns-1', name: 'Acme NetSuite', currency: '', email: 'ap@acme.test'}]);
                expect(getDefaultVendorID(loadedPolicy)).toBe('ns-1');
                expect(isMatchingVendorListLoaded(loadedPolicy)).toBe(true);
                expect(isMatchingVendorListLoaded(emptyPolicy)).toBe(true);
                expect(isMatchingVendorListLoaded(unloadedPolicy)).toBe(false);
            });

            it('falls back to historical NetSuite vendors in findVendorByID and returns NetSuite empty state copy', () => {
                // Given a NetSuite workspace that switched away from CREDIT_CARD_CHARGE and an active empty workspace
                const switchedPolicy = buildNetSuitePolicy(CONST.NETSUITE_EXPORT_DESTINATION.VENDOR_BILL, [{id: 'ns-hist', name: 'Historical Vendor', email: ''}]);
                const emptyActivePolicy = buildNetSuitePolicy(CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE, []);
                const translate = TestHelper.translateLocal;

                // When resolving historical vendor display and empty state copy
                // Then findVendorByID still finds the NetSuite vendor and empty state uses NetSuite copy
                expect(findVendorByID(switchedPolicy, 'ns-hist')).toEqual({id: 'ns-hist', name: 'Historical Vendor', currency: '', email: ''});
                expect(getVendorEmptyState(emptyActivePolicy, translate)).toEqual({
                    title: translate('workspace.common.noVendorsFound'),
                    subtitle: translate('workspace.netsuite.noVendorsFoundDescription'),
                });
            });
        });

        describe('Campfire vendors', () => {
            const buildCampfirePolicy = (vendors: CampfireVendor[] | undefined, isConfigured = true): Policy =>
                createMock<Policy>({
                    ...createRandomPolicy(0),
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                            config: {isConfigured},
                            data: vendors === undefined ? undefined : {vendors},
                        },
                    },
                });

            it('returns only active vendor-type records, excluding customers and inactive vendors', () => {
                // Given a Campfire workspace with a mix of active vendors, inactive vendors, and customers
                const policy = buildCampfirePolicy([
                    {id: 'cf-1', name: 'Active Vendor', isActive: true, vendorType: CONST.CAMPFIRE_VENDOR_TYPE.VENDOR},
                    {id: 'cf-2', name: 'Inactive Vendor', isActive: false, vendorType: CONST.CAMPFIRE_VENDOR_TYPE.VENDOR},
                    {id: 'cf-3', name: 'Active Customer', isActive: true, vendorType: CONST.CAMPFIRE_VENDOR_TYPE.CUSTOMER},
                    {id: 'cf-4', name: 'Active Vendor 2', isActive: true, vendorType: CONST.CAMPFIRE_VENDOR_TYPE.VENDOR},
                ]);

                // When reading the eligible vendor list
                const vendors = getCampfireVendors(policy);

                // Then only active vendor-type records are returned
                expect(vendors.map((v) => v.id)).toEqual(['cf-1', 'cf-4']);
            });

            it('excludes vendors with an empty id', () => {
                // Given a Campfire workspace with a vendor with no id
                const policy = buildCampfirePolicy([
                    {id: '', name: 'No ID Vendor', isActive: true, vendorType: CONST.CAMPFIRE_VENDOR_TYPE.VENDOR},
                    {id: 'cf-1', name: 'Valid Vendor', isActive: true, vendorType: CONST.CAMPFIRE_VENDOR_TYPE.VENDOR},
                ]);

                // When reading the eligible vendor list
                const vendors = getCampfireVendors(policy);

                // Then only the vendor with a valid id is returned
                expect(vendors).toEqual([{id: 'cf-1', name: 'Valid Vendor', currency: '', email: ''}]);
            });

            it('returns an empty array when the vendor list is undefined', () => {
                // Given a Campfire workspace with no synced vendor data
                const policy = buildCampfirePolicy(undefined);

                // When reading the vendor list
                // Then an empty array is returned (not undefined)
                expect(getCampfireVendors(policy)).toEqual([]);
            });

            it('preserves the vendor email when present', () => {
                // Given a Campfire vendor with an email address
                const policy = buildCampfirePolicy([{id: 'cf-1', name: 'Vendor With Email', isActive: true, vendorType: CONST.CAMPFIRE_VENDOR_TYPE.VENDOR, email: 'vendor@example.com'}]);

                // When reading the eligible vendor list
                const vendors = getCampfireVendors(policy);

                // Then the email is preserved in the normalized shape
                expect(vendors).toEqual([{id: 'cf-1', name: 'Vendor With Email', currency: '', email: 'vendor@example.com'}]);
            });
        });

        describe('Zoho Books vendors', () => {
            const buildZohoBooksPolicy = (vendors: ZohoBooksVendor[] | undefined, isConfigured = true): Policy =>
                createMock<Policy>({
                    ...createRandomPolicy(0),
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS]: {
                            config: {isConfigured},
                            data: vendors === undefined ? undefined : {vendors},
                        },
                    },
                });

            it('returns only active vendor-type records, excluding customers and inactive vendors', () => {
                // Given a Zoho Books workspace with a mix of active vendors, inactive vendors, and customers
                const policy = buildZohoBooksPolicy([
                    {id: 'zb-1', name: 'Active Vendor', isActive: true, vendorType: CONST.ZOHO_BOOKS_VENDOR_TYPE.VENDOR},
                    {id: 'zb-2', name: 'Inactive Vendor', isActive: false, vendorType: CONST.ZOHO_BOOKS_VENDOR_TYPE.VENDOR},
                    {id: 'zb-3', name: 'Active Customer', isActive: true, vendorType: CONST.ZOHO_BOOKS_VENDOR_TYPE.CUSTOMER},
                    {id: 'zb-4', name: 'Active Vendor 2', isActive: true, vendorType: CONST.ZOHO_BOOKS_VENDOR_TYPE.VENDOR},
                ]);

                // When reading the eligible vendor list
                const vendors = getZohoBooksVendors(policy);

                // Then only active vendor-type records are returned
                expect(vendors.map((v) => v.id)).toEqual(['zb-1', 'zb-4']);
            });

            it('excludes vendors with an empty id', () => {
                // Given a Zoho Books workspace with a vendor with no id
                const policy = buildZohoBooksPolicy([
                    {id: '', name: 'No ID Vendor', isActive: true, vendorType: CONST.ZOHO_BOOKS_VENDOR_TYPE.VENDOR},
                    {id: 'zb-1', name: 'Valid Vendor', isActive: true, vendorType: CONST.ZOHO_BOOKS_VENDOR_TYPE.VENDOR},
                ]);

                // When reading the eligible vendor list
                const vendors = getZohoBooksVendors(policy);

                // Then only the vendor with a valid id is returned
                expect(vendors).toEqual([{id: 'zb-1', name: 'Valid Vendor', currency: '', email: ''}]);
            });

            it('returns an empty array when the vendor list is undefined', () => {
                // Given a Zoho Books workspace with no synced vendor data
                const policy = buildZohoBooksPolicy(undefined);

                // When reading the vendor list
                // Then an empty array is returned (not undefined)
                expect(getZohoBooksVendors(policy)).toEqual([]);
            });

            it('preserves the vendor email when present', () => {
                // Given a Zoho Books vendor with an email address
                const policy = buildZohoBooksPolicy([{id: 'zb-1', name: 'Vendor With Email', isActive: true, vendorType: CONST.ZOHO_BOOKS_VENDOR_TYPE.VENDOR, email: 'ap@example.com'}]);

                // When reading the eligible vendor list
                const vendors = getZohoBooksVendors(policy);

                // Then the email is preserved in the normalized shape
                expect(vendors).toEqual([{id: 'zb-1', name: 'Vendor With Email', currency: '', email: 'ap@example.com'}]);
            });

            it('returns an empty array when policy has no Zoho Books connection', () => {
                // Given a policy with no Zoho Books connection
                const policy = createMock<Policy>({...createRandomPolicy(0), connections: {}});

                // When reading the Zoho Books vendor list
                // Then an empty array is returned
                expect(getZohoBooksVendors(policy)).toEqual([]);
            });
        });

        describe('hasVendorFeature', () => {
            it('returns true when beta is enabled and QBO non-reimbursable export is Credit Card', () => {
                expect(hasVendorFeature(buildQBOPolicy(CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD), true)).toBe(true);
            });

            it('returns true when beta is enabled and QBO non-reimbursable export is Debit Card', () => {
                expect(hasVendorFeature(buildQBOPolicy(CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD), true)).toBe(true);
            });

            it('returns true when beta is enabled and Intacct non-reimbursable export is Credit Card Charge (R2)', () => {
                expect(hasVendorFeature(buildIntacctPolicy(CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE), true)).toBe(true);
            });

            it('returns true when beta is enabled and Xero is connected with isConfigured=true (R4) — no export-destination enum on Xero', () => {
                expect(hasVendorFeature(buildXeroPolicy(), true)).toBe(true);
            });

            it('returns true when beta is enabled and Xero is configured but contacts have not synced yet — config-based gate, not data-based', () => {
                // The matcher itself short-circuits when contacts is undefined (see
                // ViolationsUtils' inactiveVendor guardrail); hasVendorFeature stays true so the
                // App still surfaces the UI surfaces (picker, default-supplier row).
                expect(hasVendorFeature(buildXeroPolicy(XERO_CONTACTS_UNSYNCED), true)).toBe(true);
            });

            it('returns false when Xero is connected but isConfigured=false (mid-tenant-switch) — mirrors `Xero::hasVendorFeature` PHP gate', () => {
                // Integration-Server clears `isConfigured` during a Xero tenant switch while the
                // old tenant's `data.contacts` lingers until the next sync. The PHP-side matcher
                // is gated off in this window; the App must mirror so the picker doesn't show
                // stale contacts and the user can't pin a now-invalid externalID.
                expect(hasVendorFeature(buildXeroPolicy(undefined, {isConfigured: false}), true)).toBe(false);
            });

            it('returns true when beta is enabled and Rillet is connected with isConfigured=true', () => {
                expect(hasVendorFeature(buildRilletPolicy(), true)).toBe(true);
            });

            it('returns true when beta is enabled and Rillet is configured but vendors have not synced yet', () => {
                expect(hasVendorFeature(buildRilletPolicy(RILLET_VENDORS_UNSYNCED), true)).toBe(true);
            });

            it('returns false when Rillet is connected but isConfigured=false', () => {
                expect(hasVendorFeature(buildRilletPolicy(undefined, {isConfigured: false}), true)).toBe(false);
            });

            it('returns true when beta is disabled and QBO non-reimbursable export is Credit Card because QBO (R1) is generally available', () => {
                expect(hasVendorFeature(buildQBOPolicy(CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD), false)).toBe(true);
            });

            it('returns true when beta is disabled and QBO non-reimbursable export is Debit Card because QBO (R1) is generally available', () => {
                expect(hasVendorFeature(buildQBOPolicy(CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD), false)).toBe(true);
            });

            it('returns true when beta is disabled and QBO non-reimbursable export is Vendor Bill', () => {
                expect(hasVendorFeature(buildQBOPolicy(CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.VENDOR_BILL), false)).toBe(true);
            });

            it('returns true when beta is disabled and Intacct non-reimbursable export is Credit Card Charge because Intacct (R2) is generally available', () => {
                expect(hasVendorFeature(buildIntacctPolicy(CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE), false)).toBe(true);
            });

            it('returns true when beta is disabled and Intacct non-reimbursable export is Vendor Bill', () => {
                expect(hasVendorFeature(buildIntacctPolicy(CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL), false)).toBe(true);
            });

            it('returns true when beta is disabled and the Intacct non-reimbursable export destination is not set', () => {
                expect(hasVendorFeature(buildIntacctPolicy(undefined), false)).toBe(true);
            });

            it('returns true when beta is disabled and Xero is connected because Xero (R3) is generally available', () => {
                // Given a workspace with a configured Xero connection
                const policy = buildXeroPolicy();

                // When the vendor feature is checked without the vendorMatching beta
                const isVendorFeatureAvailable = hasVendorFeature(policy, false);

                // Then the feature is available because Xero does not depend on the beta
                expect(isVendorFeatureAvailable).toBe(true);
            });

            it('returns false when beta is disabled and Xero is connected but isConfigured=false because GA did not widen the configuration gate', () => {
                // Given a Xero connection in the middle of a tenant switch, which Integration Server marks as not configured
                const policy = buildXeroPolicy(undefined, {isConfigured: false});

                // When the vendor feature is checked without the vendorMatching beta
                const isVendorFeatureAvailable = hasVendorFeature(policy, false);

                // Then the feature stays off so the contacts left over from the previous tenant are not offered
                expect(isVendorFeatureAvailable).toBe(false);
            });

            it('returns true when beta is disabled and Rillet is connected because Rillet is generally available', () => {
                expect(hasVendorFeature(buildRilletPolicy(), false)).toBe(true);
            });

            it.each([
                {name: 'configured connection', connection: {config: {isConfigured: true}}, expected: true},
                {name: 'unconfigured connection', connection: {config: {isConfigured: false}}, expected: false},
                {name: 'missing configuration flag', connection: {config: {}}, expected: false},
                {name: 'missing configuration', connection: {}, expected: false},
                {name: 'missing connection', connection: undefined, expected: false},
            ])('checks Campfire vendor matching for $name independently of the beta', ({connection, expected}) => {
                // Given a Campfire workspace whose connection may not be ready for vendor matching
                const policy = createMock<Policy>({connections: {[CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: connection}});

                // When checking availability with and without beta enrollment
                const isVendorFeatureAvailableWithBeta = hasVendorFeature(policy, true);
                const isVendorFeatureAvailableWithoutBeta = hasVendorFeature(policy, false);

                // Then only a configured connection enables Campfire vendor matching
                expect(isVendorFeatureAvailableWithBeta).toBe(expected);
                expect(isVendorFeatureAvailableWithoutBeta).toBe(expected);
            });

            it.each([
                {name: 'configured connection', connection: {config: {isConfigured: true}}, expected: true},
                {name: 'unconfigured connection', connection: {config: {isConfigured: false}}, expected: false},
                {name: 'missing configuration flag', connection: {config: {}}, expected: false},
                {name: 'missing configuration', connection: {}, expected: false},
                {name: 'missing connection', connection: undefined, expected: false},
            ])('checks Zoho Books vendor matching for $name independently of the beta', ({connection, expected}) => {
                // Given a Zoho Books workspace whose connection may not be ready for vendor matching
                const policy = createMock<Policy>({connections: {[CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS]: connection}});

                // When checking availability with and without beta enrollment
                const isVendorFeatureAvailableWithBeta = hasVendorFeature(policy, true);
                const isVendorFeatureAvailableWithoutBeta = hasVendorFeature(policy, false);

                // Then only a configured connection enables Zoho Books vendor matching, because Zoho Books is GA and needs no beta
                expect(isVendorFeatureAvailableWithBeta).toBe(expected);
                expect(isVendorFeatureAvailableWithoutBeta).toBe(expected);
            });

            it.each([
                {name: 'configured connection', connection: {config: {isConfigured: true}}, expected: true},
                {name: 'unconfigured connection', connection: {config: {isConfigured: false}}, expected: false},
                {name: 'missing configuration flag', connection: {config: {}}, expected: false},
                {name: 'missing configuration', connection: {}, expected: false},
                {name: 'missing connection', connection: undefined, expected: false},
            ])('checks Digits vendor matching for $name independently of the beta', ({connection, expected}) => {
                // Given a Digits workspace whose connection may not be ready for vendor matching
                const policy = createMock<Policy>({connections: {[CONST.POLICY.CONNECTIONS.NAME.DIGITS]: connection}});

                // When checking availability with and without beta enrollment
                const isVendorFeatureAvailableWithBeta = hasVendorFeature(policy, true);
                const isVendorFeatureAvailableWithoutBeta = hasVendorFeature(policy, false);

                // Then only a configured connection enables Digits vendor matching, because Digits vendor matching is GA and needs no beta
                expect(isVendorFeatureAvailableWithBeta).toBe(expected);
                expect(isVendorFeatureAvailableWithoutBeta).toBe(expected);
            });

            it('returns false when beta is disabled and Rillet is connected but isConfigured=false because GA did not widen the configuration gate', () => {
                expect(hasVendorFeature(buildRilletPolicy(undefined, {isConfigured: false}), false)).toBe(false);
            });

            it('returns true when QBO non-reimbursable export is Vendor Bill', () => {
                expect(hasVendorFeature(buildQBOPolicy(CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.VENDOR_BILL), true)).toBe(true);
            });

            it('returns true when Intacct non-reimbursable export is Vendor Bill', () => {
                expect(hasVendorFeature(buildIntacctPolicy(CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL), true)).toBe(true);
            });

            it('returns true when QBO export destination is not set', () => {
                expect(hasVendorFeature(buildQBOPolicy(undefined), true)).toBe(true);
            });

            it('returns false when no supported connection exists on the policy', () => {
                const policy = createMock<Policy>({...createRandomPolicy(0), connections: {}});
                expect(hasVendorFeature(policy, true)).toBe(false);
            });

            it('returns false when policy is undefined', () => {
                expect(hasVendorFeature(undefined, true)).toBe(false);
            });

            it('returns true for QBD Codat + CREDIT_CARD_CHARGE regardless of beta', () => {
                // Given a QBD workspace correctly configured for vendor matching
                const policy = createMock<Policy>({
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.QBD]: {
                            config: createMock({
                                apiProvider: CONST.QUICKBOOKS_DESKTOP_CONFIG.API_PROVIDER.CODAT,
                                export: {nonReimbursable: CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                            }),
                        },
                    },
                });

                // When checking with the beta on and off
                // Then QBD workspace Vendors is available
                expect(hasVendorFeature(policy, true)).toBe(true);
                expect(hasVendorFeature(policy, false)).toBe(true);
            });

            it('returns true for QBD CHECK export', () => {
                // Given a QBD workspace in CHECK export mode
                const policy = createMock<Policy>({
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.QBD]: {
                            config: createMock({
                                apiProvider: CONST.QUICKBOOKS_DESKTOP_CONFIG.API_PROVIDER.CODAT,
                                export: {nonReimbursable: CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CHECK},
                            }),
                        },
                    },
                });

                // When checking workspace Vendors availability
                // Then CHECK mode still exposes workspace Vendors
                expect(hasVendorFeature(policy, true)).toBe(true);
            });
        });

        describe('getMatchingVendors', () => {
            it('returns the QBO vendor list when QBO is connected', () => {
                const vendors = [
                    {id: 'v-1', name: 'Acme', currency: 'USD'},
                    {id: 'v-2', name: 'Other Co', currency: 'USD'},
                ];
                const policy = buildQBOPolicy(CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD, vendors);
                expect(getMatchingVendors(policy)).toEqual(vendors);
            });

            it('returns normalized Odoo vendors when Odoo is connected', () => {
                // Given an Odoo-connected workspace with synced vendors
                const policy = createMock<Policy>({
                    ...createRandomPolicy(0),
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.ODOO]: {
                            config: {},
                            data: {
                                vendors: [
                                    {id: 'odoo-1', name: 'John Doe', displayName: 'Acme, John Doe', email: 'john@acme.com', type: 'contact'},
                                    {id: 'odoo-2', name: 'Fallback Name', displayName: '', type: 'contact'},
                                ],
                            },
                        },
                    }),
                });

                // When reading matching vendors and resolving by ID
                const vendors = getMatchingVendors(policy);

                // Then Odoo vendors are normalized using displayName with fallback to name
                expect(getActiveVendorMatchingIntegration(policy)).toBe(CONST.POLICY.CONNECTIONS.NAME.ODOO);
                expect(vendors).toEqual([
                    {id: 'odoo-1', name: 'Acme, John Doe', currency: '', email: 'john@acme.com'},
                    {id: 'odoo-2', name: 'Fallback Name', currency: '', email: ''},
                ]);
                expect(findVendorByID(policy, 'odoo-1')).toEqual({id: 'odoo-1', name: 'Acme, John Doe', currency: '', email: 'john@acme.com'});
            });

            it('returns the Intacct vendor list normalized to {id, name} using Intacct `value` for the display label (R2)', () => {
                const intacctVendors = [
                    {id: 'iv-1', name: 'V001', value: 'Acme Intacct'},
                    {id: 'iv-2', name: 'V002', value: 'Other Intacct'},
                ];
                const policy = buildIntacctPolicy(CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE, intacctVendors);
                expect(getMatchingVendors(policy)).toEqual([
                    {id: 'iv-1', name: 'Acme Intacct', currency: '', email: ''},
                    {id: 'iv-2', name: 'Other Intacct', currency: '', email: ''},
                ]);
            });

            it('returns Intacct vendors when both QBO and Intacct are connected but only Intacct has a vendor-matching export destination', () => {
                const intacctVendors = [{id: 'iv-1', name: 'V001', value: 'Acme Intacct'}];
                const qboVendors = [{id: 'v-1', name: 'Stale QBO', currency: 'USD'}];
                const policy = createMock<Policy>({
                    ...createRandomPolicy(0),
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            // QBO is connected but not in CC/DC mode, so vendor matching isn't active on the QBO side
                            config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.VENDOR_BILL},
                            data: {vendors: qboVendors},
                        },
                        [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                            config: {export: {nonReimbursable: CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE}},
                            data: {vendors: intacctVendors},
                        },
                    }),
                });
                expect(getMatchingVendors(policy)).toEqual([{id: 'iv-1', name: 'Acme Intacct', currency: '', email: ''}]);
            });

            it('returns QBO vendors when both connections are populated and QBO is the active vendor-matching integration', () => {
                const qboVendors = [{id: 'v-1', name: 'Acme', currency: 'USD'}];
                const intacctVendors = [{id: 'iv-stale', name: 'V001', value: 'Stale Intacct'}];
                const policy = createMock<Policy>({
                    ...createRandomPolicy(0),
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                            data: {vendors: qboVendors},
                        },
                        [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                            config: {export: {nonReimbursable: CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE}},
                            data: {vendors: intacctVendors},
                        },
                    }),
                });
                expect(getMatchingVendors(policy)).toEqual(qboVendors);
            });

            it('returns the Xero supplier list normalized from the keyed Record to the shared Vendor shape (R4)', () => {
                const policy = buildXeroPolicy({
                    xc1: {id: 'xc1', name: 'Acme Xero', email: 'acme@example.com'},
                    xc2: {id: 'xc2', name: 'Other Xero', email: 'other@example.com'},
                });
                expect(getMatchingVendors(policy)).toEqual([
                    {id: 'xc1', name: 'Acme Xero', currency: '', email: 'acme@example.com'},
                    {id: 'xc2', name: 'Other Xero', currency: '', email: 'other@example.com'},
                ]);
            });

            it('returns an empty array when Xero is connected but contacts have not synced yet (data.contacts undefined)', () => {
                // Integration-Server has not yet completed a supplier sync for this workspace.
                // The matcher must treat the contact list as unknown rather than failing — this
                // is the same guardrail that prevents inactiveVendor from firing falsely.
                expect(getMatchingVendors(buildXeroPolicy(XERO_CONTACTS_UNSYNCED))).toEqual([]);
            });

            it('returns the Rillet vendor list normalized to {id, name, currency, email}', () => {
                const rilletVendors = [
                    {id: 'rv-1', name: 'Acme Rillet', email: 'acme@rillet.com'},
                    {id: 'rv-2', name: 'Other Rillet'},
                ];
                const policy = buildRilletPolicy(rilletVendors);
                expect(getMatchingVendors(policy)).toEqual([
                    {id: 'rv-1', name: 'Acme Rillet', currency: '', email: 'acme@rillet.com'},
                    {id: 'rv-2', name: 'Other Rillet', currency: '', email: ''},
                ]);
            });

            it('returns Xero vendors when both Xero and Rillet are connected (Xero precedence over Rillet)', () => {
                const xeroContacts = {xc1: {id: 'xc1', name: 'Acme Xero', email: 'acme@xero.com'}};
                const rilletVendors = [{id: 'rv-1', name: 'Acme Rillet', email: 'acme@rillet.com'}];
                const policy = createMock<Policy>({
                    ...createRandomPolicy(0),
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.XERO]: {
                            config: {isConfigured: true},
                            data: {contacts: xeroContacts},
                        },
                        [CONST.POLICY.CONNECTIONS.NAME.RILLET]: {
                            config: {isConfigured: true},
                            data: {vendors: rilletVendors},
                        },
                    }),
                });
                expect(getMatchingVendors(policy)).toEqual([{id: 'xc1', name: 'Acme Xero', currency: '', email: 'acme@xero.com'}]);
            });

            it('returns an empty array when Rillet is connected but vendors have not synced yet (data.vendors undefined)', () => {
                expect(getMatchingVendors(buildRilletPolicy(RILLET_VENDORS_UNSYNCED))).toEqual([]);
            });

            it('returns an empty array when no supported connection exists', () => {
                const policy = createMock<Policy>({...createRandomPolicy(0), connections: {}});
                expect(getMatchingVendors(policy)).toEqual([]);
            });

            it('returns an empty array when policy is undefined', () => {
                expect(getMatchingVendors(undefined)).toEqual([]);
            });
        });

        describe('getMatchingVendorByID', () => {
            it('returns the matching QBO vendor when the ID exists in the list', () => {
                const policy = buildQBOPolicy(CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD, [
                    {id: 'v-1', name: 'Acme', currency: 'USD'},
                    {id: 'v-2', name: 'Other Co', currency: 'USD'},
                ]);
                expect(getMatchingVendorByID(policy, 'v-2')).toEqual({id: 'v-2', name: 'Other Co', currency: 'USD'});
            });

            it('returns the matching Intacct vendor (normalized) when the ID exists in the list (R2)', () => {
                const policy = buildIntacctPolicy(CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE, [
                    {id: 'iv-1', name: 'V001', value: 'Acme Intacct'},
                    {id: 'iv-2', name: 'V002', value: 'Other Intacct'},
                ]);
                expect(getMatchingVendorByID(policy, 'iv-2')).toEqual({id: 'iv-2', name: 'Other Intacct', currency: '', email: ''});
            });

            it('returns the matching Xero supplier (normalized) when the ID exists in the contacts list (R4)', () => {
                const policy = buildXeroPolicy({
                    xc1: {id: 'xc1', name: 'Acme Xero', email: 'acme@example.com'},
                    xc2: {id: 'xc2', name: 'Other Xero', email: 'other@example.com'},
                });
                expect(getMatchingVendorByID(policy, 'xc2')).toEqual({id: 'xc2', name: 'Other Xero', currency: '', email: 'other@example.com'});
            });

            it('reads a Xero supplier by its ID without listing the contacts', () => {
                // Given a Xero workspace whose contacts count how many times they are listed
                let listedCount = 0;
                const contacts = new Proxy(
                    {
                        xc1: {id: 'xc1', name: 'Acme Xero', email: 'acme@example.com'},
                        xc2: {id: 'xc2', name: 'Other Xero', email: 'other@example.com'},
                    },
                    {
                        ownKeys: (target) => {
                            listedCount++;
                            return Reflect.ownKeys(target);
                        },
                    },
                );
                const policy = buildXeroPolicy(contacts);
                listedCount = 0;

                // When the suppliers of several expenses are looked up
                const names = ['xc1', 'xc2', 'xcMissing', 'xc1'].map((vendorID) => (isMatchingVendorListLoaded(policy) ? getMatchingVendorByID(policy, vendorID)?.name : undefined));

                // Then every lookup is right and the contacts were never listed
                expect(names).toEqual(['Acme Xero', 'Other Xero', undefined, 'Acme Xero']);
                expect(listedCount).toBe(0);

                // And a sync that saves new contacts is read at once
                const syncedPolicy = {...policy, connections: buildXeroPolicy({xc3: {id: 'xc3', name: 'New Xero', email: 'new@example.com'}}).connections};
                expect(getMatchingVendorByID(syncedPolicy, 'xc3')?.name).toBe('New Xero');
                expect(getMatchingVendorByID(syncedPolicy, 'xc1')).toBeUndefined();
            });

            it('finds a Xero contact only under its own ID', () => {
                // Given Xero contacts where one is stored under a key that is not its ID
                const policy = buildXeroPolicy({
                    xc1: {id: 'xc1', name: 'Acme Xero', email: 'acme@example.com'},
                    otherKey: {id: 'xc9', name: 'Stored under another key', email: ''},
                });

                // Then a contact is found by its ID when that ID is its key
                expect(getMatchingVendorByID(policy, 'xc1')?.name).toBe('Acme Xero');
                // And a key never answers for a contact with another ID
                expect(getMatchingVendorByID(policy, 'otherKey')).toBeUndefined();
                // And a name that every object has is not taken for a contact
                expect(['constructor', '__proto__', 'toString', 'hasOwnProperty'].map((inheritedKey) => getMatchingVendorByID(policy, inheritedKey))).toEqual([
                    undefined,
                    undefined,
                    undefined,
                    undefined,
                ]);
                // And the contacts are not searched for an ID under another key, which would mean a scan of all contacts for each expense whose supplier is gone
                expect(getMatchingVendorByID(policy, 'xc9')).toBeUndefined();
            });

            it('keeps the index of the active vendors when the workspace object is a copy with the same connection', () => {
                // Given an active Sage Intacct list that counts how many times its first vendor is read
                let firstVendorReadCount = 0;
                const vendors = new Proxy(
                    [
                        {id: 'iv-1', name: 'V001', value: 'Acme Intacct'},
                        {id: 'iv-2', name: 'V002', value: 'Other Intacct'},
                    ],
                    {
                        get: (target, property, receiver) => {
                            if (property === '0') {
                                firstVendorReadCount++;
                            }
                            // eslint-disable-next-line @typescript-eslint/no-unsafe-return -- Reflect.get returns any, and the proxy must pass the value through
                            return Reflect.get(target, property, receiver);
                        },
                    },
                );
                const policy = buildIntacctPolicy(CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE, vendors);
                firstVendorReadCount = 0;

                // When a vendor is looked up through the workspace object, through a copy of it, and through a copy with another name
                const names = [policy, {...policy}, {...policy, name: 'Renamed workspace'}].map((workspace) =>
                    isMatchingVendorListLoaded(workspace) ? getMatchingVendorByID(workspace, 'iv-2')?.name : undefined,
                );

                // Then every lookup is right and the list was read once
                expect(names).toEqual(['Other Intacct', 'Other Intacct', 'Other Intacct']);
                expect(firstVendorReadCount).toBe(1);

                // And a sync that saves a new connection object is read again
                const syncedPolicy = buildIntacctPolicy(CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE, [{id: 'iv-3', name: 'V003', value: 'New Intacct'}]);
                expect(getMatchingVendorByID(syncedPolicy, 'iv-3')?.name).toBe('New Intacct');
                expect(getMatchingVendorByID(syncedPolicy, 'iv-2')).toBeUndefined();
            });

            it('gets a new connection object from Onyx when the connection is written, and keeps it through another workspace write', async () => {
                // Given a workspace in Onyx with an active Sage Intacct list
                const policyKey = `${ONYXKEYS.COLLECTION.POLICY}vendorIndexTest` as const;
                const intacct = CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT;
                await Onyx.set(policyKey, buildIntacctPolicy(CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE));
                const policy = await getOnyxValue(policyKey);
                expect(getMatchingVendorByID(policy, 'iv-1')?.name).toBe('Acme Intacct');

                // When another part of the workspace is written
                await Onyx.merge(policyKey, {name: 'Renamed workspace'});
                const renamedPolicy = await getOnyxValue(policyKey);

                // Then the workspace object is new, and the connection object is the same one, so its index is still used
                expect(renamedPolicy).not.toBe(policy);
                expect(renamedPolicy?.connections?.[intacct]).toBe(policy?.connections?.[intacct]);
                expect(getMatchingVendorByID(renamedPolicy, 'iv-1')?.name).toBe('Acme Intacct');

                // When a sync writes the vendors of the connection
                await Onyx.merge(policyKey, {connections: {[intacct]: {data: {vendors: [{id: 'iv-1', name: 'V001', value: 'Renamed vendor'}]}}}});
                const syncedPolicy = await getOnyxValue(policyKey);

                // Then the connection object is new, the old one is untouched, and the lookups follow
                expect(syncedPolicy?.connections?.[intacct]).not.toBe(policy?.connections?.[intacct]);
                expect(getMatchingVendorByID(syncedPolicy, 'iv-1')?.name).toBe('Renamed vendor');
                expect(getMatchingVendorByID(policy, 'iv-1')?.name).toBe('Acme Intacct');
            });

            it('returns undefined for a Xero supplier ID that is not in the contacts list (inactive-supplier case)', () => {
                expect(getMatchingVendorByID(buildXeroPolicy(), 'xcMissing')).toBeUndefined();
            });

            it('returns the matching Rillet vendor (normalized) when the ID exists in the list', () => {
                const policy = buildRilletPolicy([
                    {id: 'rv-1', name: 'Acme Rillet', email: 'acme@rillet.com'},
                    {id: 'rv-2', name: 'Other Rillet'},
                ]);
                expect(getMatchingVendorByID(policy, 'rv-1')).toEqual({id: 'rv-1', name: 'Acme Rillet', currency: '', email: 'acme@rillet.com'});
                expect(getMatchingVendorByID(policy, 'rv-2')).toEqual({id: 'rv-2', name: 'Other Rillet', currency: '', email: ''});
            });

            it('returns undefined for a Rillet vendor ID that is not in the list (inactive-vendor case)', () => {
                expect(getMatchingVendorByID(buildRilletPolicy(), 'rv-missing')).toBeUndefined();
            });

            it('returns undefined when the ID is not in the list (the inactive-vendor case)', () => {
                const policy = buildQBOPolicy(CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD);
                expect(getMatchingVendorByID(policy, 'v-missing')).toBeUndefined();
            });

            it('returns undefined when no supported connection exists', () => {
                const policy = createMock<Policy>({...createRandomPolicy(0), connections: {}});
                expect(getMatchingVendorByID(policy, 'v-1')).toBeUndefined();
            });
        });

        describe('hasVendorFeatureOnAnyPolicy and getVendorFeaturePolicyIDs', () => {
            const qboPolicy: Policy = {...buildQBOPolicy(CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD), id: 'qbo'};
            const xeroPolicy: Policy = {...buildXeroPolicy(), id: 'xero'};
            const campfirePolicy = createMock<Policy>({id: 'campfire', connections: {[CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {config: {isConfigured: true}}}});
            const businessCentralPolicy: Policy = {...buildBusinessCentralPolicy(), id: 'businessCentral'};
            const plainPolicy: Policy = {...createRandomPolicy(3), connections: undefined, id: 'plain'};
            const qboKey = `${ONYXKEYS.COLLECTION.POLICY}qbo`;
            const xeroKey = `${ONYXKEYS.COLLECTION.POLICY}xero`;
            const campfireKey = `${ONYXKEYS.COLLECTION.POLICY}campfire`;
            const businessCentralKey = `${ONYXKEYS.COLLECTION.POLICY}businessCentral`;
            const plainKey = `${ONYXKEYS.COLLECTION.POLICY}plain`;

            it('is false when no workspace has the vendor feature', () => {
                expect(hasVendorFeatureOnAnyPolicy({[plainKey]: plainPolicy}, true)).toBe(false);
            });

            it('is true for a QBO workspace exporting card expenses as credit card transactions, without the beta', () => {
                expect(hasVendorFeatureOnAnyPolicy({[qboKey]: qboPolicy, [plainKey]: plainPolicy}, false)).toBe(true);
            });

            it('is true for a Xero workspace without the beta', () => {
                // Given a configured Xero workspace next to one with no accounting connection
                const policies = {[xeroKey]: xeroPolicy, [plainKey]: plainPolicy};

                // When the vendor feature is checked across the workspaces without the vendorMatching beta
                const isVendorFeatureAvailable = hasVendorFeatureOnAnyPolicy(policies, false);

                // Then the feature is available because Xero is generally available
                expect(isVendorFeatureAvailable).toBe(true);
            });

            it('is true for a Campfire workspace without the beta', () => {
                // Given a configured Campfire workspace and a workspace with no accounting connection
                const policies = {[campfireKey]: campfirePolicy, [plainKey]: plainPolicy};

                // When Search checks vendor availability without beta enrollment
                const isVendorFeatureAvailable = hasVendorFeatureOnAnyPolicy(policies, false);

                // Then Campfire makes vendor filtering available
                expect(isVendorFeatureAvailable).toBe(true);
            });

            it.each([true, false])('is true for a Business Central workspace with the beta set to %s', (betaEnabled) => {
                // Given a configured Business Central workspace and one without vendor matching
                const policies = {[businessCentralKey]: businessCentralPolicy, [plainKey]: plainPolicy};

                // When Search checks vendor availability with the beta enabled or disabled
                const isVendorFeatureAvailable = hasVendorFeatureOnAnyPolicy(policies, betaEnabled);

                // Then Business Central makes the feature available regardless of beta enrollment
                expect(isVendorFeatureAvailable).toBe(true);
            });

            it('lists the workspaces that have the vendor feature', () => {
                // Given QBO, Xero and Business Central workspaces next to one with no accounting connection
                const policies = {[qboKey]: qboPolicy, [xeroKey]: xeroPolicy, [businessCentralKey]: businessCentralPolicy, [plainKey]: plainPolicy};

                // When the workspace IDs are listed with and without the vendorMatching beta
                const policyIDsWithBeta = getVendorFeaturePolicyIDs(policies, true);
                const policyIDsWithoutBeta = getVendorFeaturePolicyIDs(policies, false);

                // Then every configured workspace is listed regardless of beta enrollment
                expect(policyIDsWithBeta.toSorted()).toEqual(['businessCentral', 'qbo', 'xero']);
                expect(policyIDsWithoutBeta.toSorted()).toEqual(['businessCentral', 'qbo', 'xero']);
            });
        });

        describe('getVendorDisplayName', () => {
            const qboPolicy = buildQBOPolicy(CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD);

            it('returns an empty string when no vendor is assigned', () => {
                expect(getVendorDisplayName(qboPolicy, undefined)).toBe('');
            });

            it('prefers the synced vendor name over the name stored on the transaction', () => {
                expect(getVendorDisplayName(qboPolicy, {externalID: 'v-1', name: 'Old Acme', wasManuallySet: true})).toBe('Acme Co');
            });

            it('falls back to the stored name when the vendor is no longer in the synced list', () => {
                expect(getVendorDisplayName(qboPolicy, {externalID: 'gone', name: 'Former Vendor', wasManuallySet: true})).toBe('Former Vendor');
            });

            it('returns an empty string for a legacy vendor with neither a synced nor a stored name', () => {
                expect(getVendorDisplayName(undefined, {externalID: 'v-9', wasManuallySet: true})).toBe('');
            });
        });

        describe('findVendorByID', () => {
            it('resolves a QBO vendor even when the current export mode is no longer vendor-matching (Vendor Bill)', () => {
                const policy = buildQBOPolicy(CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.VENDOR_BILL, [{id: 'v-1', name: 'Acme', currency: 'USD'}]);
                expect(findVendorByID(policy, 'v-1')).toEqual({id: 'v-1', name: 'Acme', currency: 'USD'});
            });

            it('finds a vendor when a later entry of its synced list is empty', () => {
                // Given an active QBO list whose second entry is empty
                const policy = createMock<Policy>({
                    ...createRandomPolicy(0),
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                            // @ts-expect-error - Defensively handles malformed Onyx data that violates the vendor type.
                            data: {vendors: [{id: 'v-1', name: 'Acme', currency: CONST.CURRENCY.USD}, null]},
                        },
                    }),
                });

                // When the first vendor is looked up
                // Then the empty entry does not break the lookup, and the list is still reported as loaded
                expect(isMatchingVendorListLoaded(policy)).toBe(true);
                expect(getMatchingVendorByID(policy, 'v-1')?.name).toBe('Acme');
                expect(findVendorByID(policy, 'v-1')?.name).toBe('Acme');
            });

            it('takes the first connection that has the ID, in the order of the search, and the first vendor of a repeated ID', () => {
                // Given connections that no longer match vendors and all hold the same vendor ID
                const connections = {
                    [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                        config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.VENDOR_BILL},
                        data: {
                            vendors: [
                                {id: 'shared', name: 'QBO first', currency: CONST.CURRENCY.USD},
                                {id: 'shared', name: 'QBO second', currency: CONST.CURRENCY.USD},
                            ],
                        },
                    },
                    [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {config: {export: {}}, data: {vendors: [{id: 'shared', name: 'V001', value: 'Intacct'}]}},
                    [CONST.POLICY.CONNECTIONS.NAME.XERO]: {config: {isConfigured: false}, data: {contacts: {shared: {id: 'shared', name: 'Xero', email: ''}}}},
                    [CONST.POLICY.CONNECTIONS.NAME.RILLET]: {config: {isConfigured: false}, data: {vendors: [{id: 'shared', name: 'Rillet'}]}},
                };
                const buildPolicy = (names: Array<keyof typeof connections>) =>
                    createMock<Policy>({...createRandomPolicy(0), connections: createMock<Connections>(Object.fromEntries(names.map((name) => [name, connections[name]])))});

                // Then the search order decides: QBO, Sage Intacct, Xero, Rillet
                const {QBO, SAGE_INTACCT, XERO, RILLET} = CONST.POLICY.CONNECTIONS.NAME;
                expect(findVendorByID(buildPolicy([RILLET, XERO, SAGE_INTACCT, QBO]), 'shared')?.name).toBe('QBO first');
                expect(findVendorByID(buildPolicy([RILLET, XERO, SAGE_INTACCT]), 'shared')?.name).toBe('Intacct');
                expect(findVendorByID(buildPolicy([RILLET, XERO]), 'shared')?.name).toBe('Xero');
                expect(findVendorByID(buildPolicy([RILLET]), 'shared')?.name).toBe('Rillet');
            });

            it('keeps the active vendors of a connection apart from all its vendors', () => {
                // Given an active Business Central list with a vendor that is blocked for every transaction
                const policy = buildBusinessCentralPolicy([
                    businessCentralVendor('bc-1', 'Contoso Supplies'),
                    businessCentralVendor('bc-blocked', 'Blocked Vendor', '', CONST.BUSINESS_CENTRAL_VENDOR_BLOCKED.ALL),
                ]);

                // When the blocked vendor is looked up in the active list, then for display, then in the active list again
                // Then it stays out of the active list, and an expense coded to it earlier still shows its name
                expect(getMatchingVendorByID(policy, 'bc-blocked')).toBeUndefined();
                expect(findVendorByID(policy, 'bc-blocked')?.name).toBe('Blocked Vendor');
                expect(getMatchingVendorByID(policy, 'bc-blocked')).toBeUndefined();
                expect(getMatchingVendorByID(policy, 'bc-1')?.name).toBe('Contoso Supplies');
            });

            it('keeps nothing for an active list that has not loaded', () => {
                // Given an active Business Central connection whose vendors have not synced yet
                const policy = buildBusinessCentralPolicy(BUSINESS_CENTRAL_VENDORS_UNSYNCED);

                // When the list is asked for twice
                // Then it is reported as not loaded both times, so the first answer left no empty index behind
                expect(isMatchingVendorListLoaded(policy)).toBe(false);
                expect(getMatchingVendorByID(policy, 'bc-1')).toBeUndefined();
                expect(isMatchingVendorListLoaded(policy)).toBe(false);
            });

            it('does not read the vendors of a connection that the search does not reach', () => {
                // Given a vendor in a QBO list that no longer matches vendors, and two later connections whose vendor data is broken
                const policy = createMock<Policy>({
                    ...createRandomPolicy(0),
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.VENDOR_BILL},
                            data: {vendors: [{id: 'v-1', name: 'Acme', currency: CONST.CURRENCY.USD}]},
                        },
                        // @ts-expect-error - Defensively handles malformed Onyx data that violates the vendor list type.
                        [CONST.POLICY.CONNECTIONS.NAME.RILLET]: {config: {isConfigured: false}, data: {vendors: {}}},
                        // @ts-expect-error - Defensively handles malformed Onyx data that violates the vendor type.
                        [CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS]: {config: {isConfigured: false}, data: {vendors: [null]}},
                    }),
                });

                // When the QBO vendor is looked up
                // Then it is found, because the search stops at the first connection that has the vendor
                expect(findVendorByID(policy, 'v-1')?.name).toBe('Acme');
            });

            it('resolves an Intacct vendor (normalized) even when the current export mode is no longer Credit Card Charge', () => {
                const policy = buildIntacctPolicy(CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL, [{id: 'iv-1', name: 'V001', value: 'Acme Intacct'}]);
                expect(findVendorByID(policy, 'iv-1')).toEqual({id: 'iv-1', name: 'Acme Intacct', currency: '', email: ''});
            });

            it('reads the vendors of a connection once per connection for expenses whose vendor is not in the active list', () => {
                // Given a workspace that matches vendors on QBO and still holds the Zoho Books vendors of older expenses,
                // which count how many times their first vendor is read
                let firstVendorReadCount = 0;
                const zohoBooksVendors = new Proxy(
                    [
                        {id: 'zb-1', name: 'Old Vendor', isActive: true, vendorType: CONST.ZOHO_BOOKS_VENDOR_TYPE.VENDOR},
                        {id: 'zb-2', name: 'Other Old Vendor', isActive: true, vendorType: CONST.ZOHO_BOOKS_VENDOR_TYPE.VENDOR},
                    ],
                    {
                        get: (target, property, receiver) => {
                            if (property === '0') {
                                firstVendorReadCount++;
                            }
                            // eslint-disable-next-line @typescript-eslint/no-unsafe-return -- Reflect.get returns any, and the proxy must pass the value through
                            return Reflect.get(target, property, receiver);
                        },
                    },
                );
                const qboPolicy = buildQBOPolicy(CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD, [{id: 'v-1', name: 'Acme', currency: CONST.CURRENCY.USD}]);
                const policy = createMock<Policy>({
                    ...qboPolicy,
                    connections: {
                        ...qboPolicy.connections,
                        [CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS]: {config: {isConfigured: true}, data: {vendors: zohoBooksVendors}},
                    },
                });
                firstVendorReadCount = 0;

                // When the vendors of several expenses are looked up
                const names = ['zb-1', 'zb-2', 'zbMissing', 'v-1', 'zb-1'].map((vendorID) => findVendorByID(policy, vendorID)?.name);

                // Then every lookup is right and the Zoho Books vendors were read once
                expect(names).toEqual(['Old Vendor', 'Other Old Vendor', undefined, 'Acme', 'Old Vendor']);
                expect(firstVendorReadCount).toBe(1);

                // And a sync that saves a new connection object is read again
                const syncedPolicy = createMock<Policy>({
                    ...policy,
                    connections: {
                        ...policy.connections,
                        [CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS]: {
                            config: {isConfigured: true},
                            data: {vendors: [{id: 'zb-3', name: 'New Vendor', isActive: true, vendorType: CONST.ZOHO_BOOKS_VENDOR_TYPE.VENDOR}]},
                        },
                    },
                });
                expect(findVendorByID(syncedPolicy, 'zb-3')?.name).toBe('New Vendor');
                expect(findVendorByID(syncedPolicy, 'zb-1')).toBeUndefined();
            });

            it('finds an Odoo vendor when another integration matches the vendors', () => {
                // Given a workspace that matches vendors on QBO and still holds the Odoo vendors of older expenses
                const qboPolicy = buildQBOPolicy(CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD, [{id: 'v-1', name: 'Acme', currency: CONST.CURRENCY.USD}]);
                const policy = createMock<Policy>({
                    ...qboPolicy,
                    connections: {
                        ...qboPolicy.connections,
                        [CONST.POLICY.CONNECTIONS.NAME.ODOO]: {
                            config: {},
                            data: {
                                vendors: [
                                    {id: 'odoo-1', name: 'John Doe', displayName: 'Acme, John Doe', email: 'john@acme.com', type: 'contact'},
                                    {id: 'odoo-2', name: 'Fallback Name', displayName: '', type: 'contact'},
                                ],
                            },
                        },
                    },
                });

                // When vendors of both connections are looked up
                // Then the QBO vendor comes from the active list, and the Odoo vendors are found with their display name, or their name when they have none
                expect(getActiveVendorMatchingIntegration(policy)).toBe(CONST.POLICY.CONNECTIONS.NAME.QBO);
                expect(findVendorByID(policy, 'v-1')?.name).toBe('Acme');
                expect(findVendorByID(policy, 'odoo-1')).toEqual({id: 'odoo-1', name: 'Acme, John Doe', currency: '', email: 'john@acme.com'});
                expect(findVendorByID(policy, 'odoo-2')).toEqual({id: 'odoo-2', name: 'Fallback Name', currency: '', email: ''});
                expect(findVendorByID(policy, 'odooMissing')).toBeUndefined();
                expect(getMatchingVendorByID(policy, 'odoo-1')).toBeUndefined();
            });

            it('resolves a Xero supplier (normalized) from connections.xero.data.contacts (R4)', () => {
                const policy = buildXeroPolicy({xc1: {id: 'xc1', name: 'Acme Xero', email: 'acme@example.com'}});
                expect(findVendorByID(policy, 'xc1')).toEqual({id: 'xc1', name: 'Acme Xero', currency: '', email: 'acme@example.com'});
            });

            it('resolves a Rillet vendor (normalized) from connections.rillet.data.vendors', () => {
                const policy = buildRilletPolicy([{id: 'rv-1', name: 'Acme Rillet', email: 'acme@rillet.com'}]);
                expect(findVendorByID(policy, 'rv-1')).toEqual({id: 'rv-1', name: 'Acme Rillet', currency: '', email: 'acme@rillet.com'});
            });

            it('resolves a Business Central vendor (normalized) from connections.businessCentral.data.vendors', () => {
                const policy = buildBusinessCentralPolicy([businessCentralVendor('bc-1', 'Contoso Supplies', 'ap@contoso.com')]);
                expect(findVendorByID(policy, 'bc-1')).toEqual({id: 'bc-1', name: 'Contoso Supplies', currency: '', email: 'ap@contoso.com'});
            });

            it('prefers the active Xero integration over stale Rillet data when both hold the same vendor ID', () => {
                const xeroPolicy = buildXeroPolicy({shared: {id: 'shared', name: 'Xero Name', email: 'xero@xero.com'}});
                const policy = createMock<Policy>({
                    ...xeroPolicy,
                    connections: {
                        ...xeroPolicy.connections,
                        [CONST.POLICY.CONNECTIONS.NAME.RILLET]: {
                            config: {isConfigured: true},
                            data: {vendors: [{id: 'shared', name: 'Rillet Name', email: 'rillet@rillet.com'}]},
                        },
                    },
                });
                expect(findVendorByID(policy, 'shared')).toEqual({id: 'shared', name: 'Xero Name', currency: '', email: 'xero@xero.com'});
            });

            it('prefers the active Rillet integration over stale QBO data when both hold the same vendor ID', () => {
                const rilletPolicy = buildRilletPolicy([{id: 'shared', name: 'Rillet Name', email: 'rillet@rillet.com'}]);
                const policy = createMock<Policy>({
                    ...rilletPolicy,
                    connections: {
                        ...rilletPolicy.connections,
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.VENDOR_BILL},
                            data: {vendors: [{id: 'shared', name: 'QBO Stale Name', currency: 'USD'}]},
                        },
                    },
                });
                expect(findVendorByID(policy, 'shared')).toEqual({id: 'shared', name: 'Rillet Name', currency: '', email: 'rillet@rillet.com'});
            });

            it('prefers the active Intacct integration over stale QBO data when both hold the same vendor ID', () => {
                // Workspace state: QBO connected but in Vendor Bill mode (not vendor-matching),
                // Intacct connected in Credit Card Charge mode (the active matching integration).
                // Both happen to carry a vendor with the same external ID. The selector wrote the
                // Intacct vendor, so the display lookup must return the Intacct name, not the
                // stale QBO one.
                const intacctPolicy = buildIntacctPolicy(CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE, [{id: 'shared', name: 'V001', value: 'Intacct Name'}]);
                const policy = createMock<Policy>({
                    ...intacctPolicy,
                    connections: {
                        ...intacctPolicy.connections,
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.VENDOR_BILL},
                            data: {vendors: [{id: 'shared', name: 'QBO Stale Name', currency: 'USD'}]},
                        },
                    },
                });
                expect(findVendorByID(policy, 'shared')).toEqual({id: 'shared', name: 'Intacct Name', currency: '', email: ''});
            });

            it('prefers the active QBO integration over stale Intacct data when both hold the same vendor ID', () => {
                // Symmetric to the prior case: QBO is the active matching integration, Intacct has
                // lingering data from a prior config. QBO wins.
                const qboPolicy = buildQBOPolicy(CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD, [{id: 'shared', name: 'QBO Name', currency: 'USD'}]);
                const policy = createMock<Policy>({
                    ...qboPolicy,
                    connections: {
                        ...qboPolicy.connections,
                        [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                            config: {export: {nonReimbursable: CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL}},
                            data: {vendors: [{id: 'shared', name: 'V001', value: 'Intacct Stale Name'}]},
                        },
                    },
                });
                expect(findVendorByID(policy, 'shared')).toEqual({id: 'shared', name: 'QBO Name', currency: 'USD'});
            });

            it('falls back to QBO data first when neither integration is in vendor-matching mode and both hold the same vendor ID (historical lookup)', () => {
                // Workspace state: admin switched both integrations away from vendor-matching mode
                // after a vendor was set on a historical transaction. The display must still
                // resolve to *a* vendor name; pick the QBO entry first to match `getMatchingVendors`'
                // QBO-first tie-break.
                const qboPolicy = buildQBOPolicy(CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.VENDOR_BILL, [{id: 'shared', name: 'QBO Name', currency: 'USD'}]);
                const policy = createMock<Policy>({
                    ...qboPolicy,
                    connections: {
                        ...qboPolicy.connections,
                        [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                            config: {export: {}},
                            data: {vendors: [{id: 'shared', name: 'V001', value: 'Intacct Name'}]},
                        },
                    },
                });
                expect(findVendorByID(policy, 'shared')).toEqual({id: 'shared', name: 'QBO Name', currency: 'USD'});
            });

            it('returns undefined when the ID is not found in any connection vendor list', () => {
                const policy = buildQBOPolicy(CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD);
                expect(findVendorByID(policy, 'v-missing')).toBeUndefined();
            });

            it('returns undefined when the policy is undefined', () => {
                expect(findVendorByID(undefined, 'v-1')).toBeUndefined();
            });

            it('returns undefined when the vendorID is undefined', () => {
                const policy = buildQBOPolicy(CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD);
                expect(findVendorByID(policy, undefined)).toBeUndefined();
            });
        });

        describe('getXeroSuppliers (Xero-scoped, R4)', () => {
            it('returns the Xero supplier list normalized to the shared Vendor shape', () => {
                const policy = buildXeroPolicy({
                    xc1: {id: 'xc1', name: 'Acme Xero', email: 'acme@example.com'},
                    xc2: {id: 'xc2', name: 'Other Xero', email: 'other@example.com'},
                });
                expect(getXeroSuppliers(policy)).toEqual([
                    {id: 'xc1', name: 'Acme Xero', currency: '', email: 'acme@example.com'},
                    {id: 'xc2', name: 'Other Xero', currency: '', email: 'other@example.com'},
                ]);
            });

            it('returns Xero contacts even when QBO is the active matching source (dual-connection state)', () => {
                // This is the scenario the Xero-scoped helper exists for: a workspace has QBO
                // actively matching (Credit Card export) AND a Xero connection with synced
                // contacts. The Xero default-supplier picker must list Xero suppliers, not QBO
                // vendors, even though `getMatchingVendors` would return QBO here.
                const xeroPolicy = buildXeroPolicy({xc1: {id: 'xc1', name: 'Acme Xero', email: 'acme@example.com'}});
                const policy = createMock<Policy>({
                    ...xeroPolicy,
                    connections: {
                        ...xeroPolicy.connections,
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                            data: {vendors: [{id: 'qbo-active', name: 'Acme QBO', currency: 'USD'}]},
                        },
                    },
                });
                expect(getXeroSuppliers(policy)).toEqual([{id: 'xc1', name: 'Acme Xero', currency: '', email: 'acme@example.com'}]);
            });

            it('returns an empty array when Xero contacts have not synced yet (data.contacts undefined)', () => {
                expect(getXeroSuppliers(buildXeroPolicy(XERO_CONTACTS_UNSYNCED))).toEqual([]);
            });

            it('returns an empty array when Xero is not connected', () => {
                const policy = {...createRandomPolicy(0), connections: {}};
                expect(getXeroSuppliers(policy)).toEqual([]);
            });
        });

        describe('getXeroSupplierByID (Xero-scoped, R4)', () => {
            it('returns the matching Xero supplier when the ID exists in the contacts list', () => {
                const policy = buildXeroPolicy({
                    xc1: {id: 'xc1', name: 'Acme Xero', email: 'acme@example.com'},
                    xc2: {id: 'xc2', name: 'Other Xero', email: 'other@example.com'},
                });
                expect(getXeroSupplierByID(policy, 'xc2')).toEqual({id: 'xc2', name: 'Other Xero', currency: '', email: 'other@example.com'});
            });

            it('returns the Xero supplier even when QBO is connected with a same-ID vendor (dual-connection state)', () => {
                // Workspace state: Xero is connected with a supplier id `shared`, and QBO is also
                // connected with a vendor coincidentally named `shared`. The Xero export config
                // display row must show the Xero supplier name, not the QBO vendor's.
                const xeroPolicy = buildXeroPolicy({shared: {id: 'shared', name: 'Xero Supplier', email: 'xero@example.com'}});
                const policy = createMock<Policy>({
                    ...xeroPolicy,
                    connections: {
                        ...xeroPolicy.connections,
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                            data: {vendors: [{id: 'shared', name: 'QBO Vendor', currency: 'USD'}]},
                        },
                    },
                });
                expect(getXeroSupplierByID(policy, 'shared')).toEqual({id: 'shared', name: 'Xero Supplier', currency: '', email: 'xero@example.com'});
            });

            it('returns undefined when the ID is not in the Xero contacts list', () => {
                expect(getXeroSupplierByID(buildXeroPolicy(), 'xcMissing')).toBeUndefined();
            });

            it('returns undefined when supplierID is undefined', () => {
                expect(getXeroSupplierByID(buildXeroPolicy(), undefined)).toBeUndefined();
            });

            it('returns undefined when Xero contacts have not synced yet', () => {
                expect(getXeroSupplierByID(buildXeroPolicy(XERO_CONTACTS_UNSYNCED), 'xc1')).toBeUndefined();
            });
        });

        describe('isXeroVendorMatchingActive (R4)', () => {
            it('returns true when Xero is connected with isConfigured=true', () => {
                expect(isXeroVendorMatchingActive(buildXeroPolicy())).toBe(true);
            });

            it('returns false when Xero is connected but isConfigured=false (mid tenant-switch)', () => {
                // Integration-Server clears isConfigured during a Xero tenant switch while the old
                // tenant's data.contacts still lingers; the Xero-specific UI surfaces (default
                // supplier row + picker) must hide so an admin can't persist a defaultVendor from
                // the prior tenant that flips invalid the moment the new sync completes.
                expect(isXeroVendorMatchingActive(buildXeroPolicy(undefined, {isConfigured: false}))).toBe(false);
            });

            it('returns true on a dual-connected workspace where Xero is configured and QBO is the active matching source', () => {
                // The default supplier picker page should still be
                // reachable when Xero is connected & configured, even if QBO is currently driving
                // vendor matching for the workspace's transactions. The admin needs to manage the
                // Xero default supplier independently of which integration is "active" right now.
                const xeroPolicy = buildXeroPolicy({xc1: {id: 'xc1', name: 'Acme Xero', email: 'acme@example.com'}});
                const policy = createMock<Policy>({
                    ...xeroPolicy,
                    connections: {
                        ...xeroPolicy.connections,
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                            data: {vendors: [{id: 'v-1', name: 'Acme QBO', currency: 'USD'}]},
                        },
                    },
                });
                expect(isXeroVendorMatchingActive(policy)).toBe(true);
            });

            it('returns false on a dual-connected workspace where QBO is active and Xero has isConfigured=false', () => {
                // The exact case Codex flagged: QBO is the active matching source, but the
                // Xero-specific picker would still render because the global hasVendorFeature OR's
                // all integrations. The Xero-scoped gate must return false here so the supplier
                // picker stays hidden and unreachable until the Xero tenant switch completes.
                const xeroPolicy = buildXeroPolicy(undefined, {isConfigured: false});
                const policy = createMock<Policy>({
                    ...xeroPolicy,
                    connections: {
                        ...xeroPolicy.connections,
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                            data: {vendors: [{id: 'v-1', name: 'Acme QBO', currency: 'USD'}]},
                        },
                    },
                });
                expect(isXeroVendorMatchingActive(policy)).toBe(false);
            });

            it('returns false when Xero is not connected', () => {
                const policy = {...createRandomPolicy(0), connections: {}};
                expect(isXeroVendorMatchingActive(policy)).toBe(false);
            });

            it('returns false when policy is undefined', () => {
                expect(isXeroVendorMatchingActive(undefined)).toBe(false);
            });
        });

        describe('isRilletVendorMatchingActive', () => {
            it('returns true when Rillet is connected with isConfigured=true', () => {
                expect(isRilletVendorMatchingActive(buildRilletPolicy())).toBe(true);
            });

            it('returns false when Rillet is connected but isConfigured=false', () => {
                expect(isRilletVendorMatchingActive(buildRilletPolicy(undefined, {isConfigured: false}))).toBe(false);
            });

            it('returns false when Rillet is not connected', () => {
                const policy = {...createRandomPolicy(0), connections: {}};
                expect(isRilletVendorMatchingActive(policy)).toBe(false);
            });

            it('returns false when policy is undefined', () => {
                expect(isRilletVendorMatchingActive(undefined)).toBe(false);
            });
        });

        describe('getActiveVendorMatchingIntegration', () => {
            it('returns QBO when QBO is in vendor matching export mode', () => {
                expect(getActiveVendorMatchingIntegration(buildQBOPolicy(CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD))).toBe(CONST.POLICY.CONNECTIONS.NAME.QBO);
            });

            it('returns Sage Intacct when Intacct is in vendor matching export mode', () => {
                expect(getActiveVendorMatchingIntegration(buildIntacctPolicy(CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE))).toBe(
                    CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT,
                );
            });

            it('returns Xero when Xero is connected and configured', () => {
                expect(getActiveVendorMatchingIntegration(buildXeroPolicy())).toBe(CONST.POLICY.CONNECTIONS.NAME.XERO);
            });

            it('returns Rillet when Rillet is connected and configured', () => {
                expect(getActiveVendorMatchingIntegration(buildRilletPolicy())).toBe(CONST.POLICY.CONNECTIONS.NAME.RILLET);
            });

            it('follows cascade precedence QBO > Sage Intacct > Xero > Rillet', () => {
                const policy = createMock<Policy>({
                    ...createRandomPolicy(0),
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.VENDOR_BILL},
                        },
                        [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                            config: {export: {nonReimbursable: CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE}},
                        },
                        [CONST.POLICY.CONNECTIONS.NAME.XERO]: {
                            config: {isConfigured: true},
                        },
                        [CONST.POLICY.CONNECTIONS.NAME.RILLET]: {
                            config: {isConfigured: true},
                        },
                    },
                });
                expect(getActiveVendorMatchingIntegration(policy)).toBe(CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT);
            });

            it('returns Xero over Rillet when both are configured', () => {
                const policy = createMock<Policy>({
                    ...createRandomPolicy(0),
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.XERO]: {
                            config: {isConfigured: true},
                        },
                        [CONST.POLICY.CONNECTIONS.NAME.RILLET]: {
                            config: {isConfigured: true},
                        },
                    },
                });
                expect(getActiveVendorMatchingIntegration(policy)).toBe(CONST.POLICY.CONNECTIONS.NAME.XERO);
            });

            it('falls back to connected QBO when no export-active integration is configured', () => {
                const policy = createMock<Policy>({
                    ...createRandomPolicy(0),
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.VENDOR_BILL},
                        },
                        [CONST.POLICY.CONNECTIONS.NAME.RILLET]: {
                            config: {isConfigured: false},
                        },
                    },
                });
                expect(getActiveVendorMatchingIntegration(policy)).toBe(CONST.POLICY.CONNECTIONS.NAME.QBO);
            });

            it('returns undefined when policy is undefined', () => {
                expect(getActiveVendorMatchingIntegration(undefined)).toBeUndefined();
            });

            it('returns QBD when QBD Codat + CREDIT_CARD_CHARGE is active', () => {
                // Given a QBD workspace correctly configured for vendor matching
                const policy = createMock<Policy>({
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.QBD]: {
                            config: createMock({
                                apiProvider: CONST.QUICKBOOKS_DESKTOP_CONFIG.API_PROVIDER.CODAT,
                                export: {nonReimbursable: CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                            }),
                        },
                    },
                });

                // When resolving the active integration
                // Then QBD is returned
                expect(getActiveVendorMatchingIntegration(policy)).toBe(CONST.POLICY.CONNECTIONS.NAME.QBD);
            });

            it('returns QBD when QBD is connected outside CREDIT_CARD_CHARGE mode', () => {
                // Given a QBD workspace in CHECK mode
                const policy = createMock<Policy>({
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.QBD]: {
                            config: createMock({
                                apiProvider: CONST.QUICKBOOKS_DESKTOP_CONFIG.API_PROVIDER.CODAT,
                                export: {nonReimbursable: CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CHECK},
                            }),
                        },
                    },
                });

                // When resolving the workspace vendor integration
                // Then QBD is returned
                expect(getActiveVendorMatchingIntegration(policy)).toBe(CONST.POLICY.CONNECTIONS.NAME.QBD);
            });
        });

        describe('getVendorEmptyState', () => {
            const translate = TestHelper.translateLocal;

            it('returns QBO empty state copy when QBO is the active integration', () => {
                const policy = buildQBOPolicy(CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD);
                expect(getVendorEmptyState(policy, translate)).toEqual({
                    title: translate('workspace.qbo.noAccountsFound'),
                    subtitle: translate('workspace.qbo.noAccountsFoundDescription', 'QuickBooks Online'),
                });
            });

            it('returns Sage Intacct empty state copy when Intacct is the active integration', () => {
                const policy = buildIntacctPolicy(CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE);
                expect(getVendorEmptyState(policy, translate)).toEqual({
                    title: translate('workspace.sageIntacct.noAccountsFound'),
                    subtitle: translate('workspace.sageIntacct.noAccountsFoundDescription'),
                });
            });

            it('returns Xero empty state copy when Xero is the active integration', () => {
                const policy = buildXeroPolicy();
                expect(getVendorEmptyState(policy, translate)).toEqual({
                    title: translate('workspace.common.noVendorsFound'),
                    subtitle: translate('workspace.xero.noVendorsFoundDescription'),
                });
            });

            it('returns Rillet empty state copy when Rillet is the active integration', () => {
                const policy = buildRilletPolicy();
                expect(getVendorEmptyState(policy, translate)).toEqual({
                    title: translate('workspace.common.noVendorsFound'),
                    subtitle: translate('workspace.rillet.noVendorsFoundDescription'),
                });
            });

            it('returns QBD empty state copy when QBD is the active integration', () => {
                // Given a QBD workspace with an empty vendor list
                const policy = createMock<Policy>({
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.QBD]: {
                            config: createMock({
                                apiProvider: CONST.QUICKBOOKS_DESKTOP_CONFIG.API_PROVIDER.CODAT,
                                export: {nonReimbursable: CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                            }),
                            data: {vendors: []},
                        },
                    },
                });

                // When retrieving the vendor empty state
                // Then QBD-specific messages are returned, not the accounts copy
                expect(getVendorEmptyState(policy, translate)).toEqual({
                    title: translate('workspace.common.noVendorsFound'),
                    subtitle: translate('workspace.qbd.noVendorsFoundDescription'),
                });
            });

            it('returns Campfire empty state copy when Campfire is the active integration', () => {
                // Given a Campfire workspace with an empty vendor list
                const policy = createMock<Policy>({
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                            config: {isConfigured: true},
                            data: {vendors: []},
                        },
                    },
                });

                // When retrieving the vendor empty state
                // Then Campfire-specific messages are returned
                expect(getVendorEmptyState(policy, translate)).toEqual({
                    title: translate('workspace.common.noVendorsFound'),
                    subtitle: translate('workspace.campfire.noVendorsFoundDescription'),
                });
            });

            it('returns DualEntry empty state copy when DualEntry is the active integration', () => {
                // Given a DualEntry workspace with an empty vendor list
                const policy = createMock<Policy>({
                    connections: {
                        dualEntry: {
                            config: {isConfigured: true, subsidiaryID: '10'},
                            data: {vendors: []},
                        },
                    },
                });

                // When retrieving the vendor empty state
                // Then DualEntry-specific messages are returned
                expect(getVendorEmptyState(policy, translate)).toEqual({
                    title: translate('workspace.common.noVendorsFound'),
                    subtitle: translate('workspace.dualEntry.noVendorsFoundDescription'),
                });
            });

            it('falls back to generic empty state copy when no supported integration is active', () => {
                // Given a policy with no active vendor-matching integration
                const policy = createMock<Policy>({...createRandomPolicy(0), connections: {}});

                // When retrieving the vendor empty state
                // Then the generic default messages are returned
                expect(getVendorEmptyState(policy, translate)).toEqual({
                    title: translate('workspace.common.noVendorsFound'),
                    subtitle: translate('workspace.common.noVendorsFoundDescription'),
                });
            });
        });

        describe('sortVendors', () => {
            const localeCompare = (a: string, b: string) => a.localeCompare(b);

            it('sorts vendors alphabetically by name using localeCompare', () => {
                const vendors = [
                    {id: '1', name: 'Zebra'},
                    {id: '2', name: 'Apple'},
                    {id: '3', name: 'Banana'},
                ];

                const result = sortVendors(vendors, localeCompare);
                expect(result.map((v) => v.name)).toEqual(['Apple', 'Banana', 'Zebra']);
            });

            it('breaks name ties using vendor id', () => {
                const vendors = [
                    {id: 'vendor_b', name: 'Acme'},
                    {id: 'vendor_a', name: 'Acme'},
                ];

                const result = sortVendors(vendors, localeCompare);
                expect(result.map((v) => v.id)).toEqual(['vendor_a', 'vendor_b']);
            });

            it('does not sort the input array in place', () => {
                const vendors = [
                    {id: '2', name: 'Zebra'},
                    {id: '1', name: 'Alpha'},
                ];

                const result = sortVendors(vendors, localeCompare);
                expect(result).not.toBe(vendors);
                expect(vendors.map((v) => v.name)).toEqual(['Zebra', 'Alpha']);
            });

            it('returns empty array for empty input', () => {
                expect(sortVendors([], localeCompare)).toEqual([]);
            });

            it('returns single-element array as-is', () => {
                const vendors = [{id: '1', name: 'Only'}];
                const result = sortVendors(vendors, localeCompare);
                expect(result).toHaveLength(1);
                expect(result.at(0)?.name).toBe('Only');
            });

            it('breaks name ties using externalID when id is absent', () => {
                const vendors = [
                    {externalID: 'vendor_b', name: 'Acme'},
                    {externalID: 'vendor_a', name: 'Acme'},
                ];

                const result = sortVendors(vendors, localeCompare);
                expect(result.map((v) => v.externalID)).toEqual(['vendor_a', 'vendor_b']);
            });
        });

        describe('getDefaultVendorID', () => {
            it('resolves QBO credit card default vendor when destination is credit_card', () => {
                const policy = createMock<Policy>({
                    id: '1',
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            config: {
                                nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD,
                                nonReimbursableCreditCardDefaultVendor: 'qbo_vendor_1',
                            },
                        },
                    }),
                });

                expect(getDefaultVendorID(policy, CONST.POLICY.CONNECTIONS.NAME.QBO)).toBe('qbo_vendor_1');
            });

            it('returns undefined for QBO when destination is not credit_card', () => {
                const policy = createMock<Policy>({
                    id: '1',
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            config: {
                                nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD,
                                nonReimbursableCreditCardDefaultVendor: 'qbo_vendor_1',
                            },
                        },
                    }),
                });

                expect(getDefaultVendorID(policy, CONST.POLICY.CONNECTIONS.NAME.QBO)).toBeUndefined();
            });

            it('resolves Sage Intacct credit card charge default vendor', () => {
                const policy = createMock<Policy>({
                    id: '1',
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                            config: {
                                export: {
                                    nonReimbursable: CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE,
                                    nonReimbursableCreditCardChargeDefaultVendor: 'intacct_vendor_1',
                                },
                            },
                        },
                    }),
                });

                expect(getDefaultVendorID(policy, CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT)).toBe('intacct_vendor_1');
            });

            it('resolves Xero default vendor', () => {
                const policy = createMock<Policy>({
                    id: '1',
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.XERO]: {
                            config: {
                                defaultVendor: 'xero_contact_1',
                            },
                        },
                    }),
                });

                expect(getDefaultVendorID(policy, CONST.POLICY.CONNECTIONS.NAME.XERO)).toBe('xero_contact_1');
            });

            it('resolves Rillet default vendor', () => {
                const policy = createMock<Policy>({
                    id: '1',
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.RILLET]: {
                            config: {
                                export: {
                                    defaultVendorID: 'rillet_vendor_1',
                                },
                            },
                        },
                    }),
                });

                expect(getDefaultVendorID(policy, CONST.POLICY.CONNECTIONS.NAME.RILLET)).toBe('rillet_vendor_1');
            });

            it('resolves DualEntry default vendor', () => {
                const policy = createMock<Policy>({
                    id: '1',
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.DUALENTRY]: {
                            config: {
                                export: {
                                    defaultVendorID: 'dualentry_vendor_1',
                                },
                            },
                        },
                    }),
                });

                expect(getDefaultVendorID(policy, CONST.POLICY.CONNECTIONS.NAME.DUALENTRY)).toBe('dualentry_vendor_1');
            });

            it('resolves Campfire default vendor', () => {
                const policy = createMock<Policy>({
                    id: '1',
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                            config: {
                                export: {
                                    defaultVendorID: 'campfire_vendor_1',
                                },
                            },
                        },
                    }),
                });

                expect(getDefaultVendorID(policy, CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE)).toBe('campfire_vendor_1');
            });

            it('resolves Zoho Books default vendor', () => {
                // Given a Zoho Books workspace with a default company card vendor
                const policy = createMock<Policy>({
                    id: '1',
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS]: {
                            config: {
                                export: {
                                    defaultVendorID: 'zoho_books_vendor_1',
                                },
                            },
                        },
                    }),
                });

                // When resolving the default vendor for Zoho Books
                const defaultVendorID = getDefaultVendorID(policy, CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS);

                // Then it's the Zoho Books export default vendor, which unmatched expenses fall back to
                expect(defaultVendorID).toBe('zoho_books_vendor_1');
            });

            it('resolves Digits default vendor', () => {
                // Given a configured Digits workspace with a default company card vendor
                const policy = createMock<Policy>({
                    id: '1',
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.DIGITS]: {
                            config: {
                                isConfigured: true,
                                export: {
                                    defaultVendorID: '{"issuer":"digits","id":"v-1"}',
                                },
                            },
                        },
                    }),
                });

                // When resolving the default vendor for the active vendor matching integration
                const defaultVendorID = getDefaultVendorID(policy);

                // Then it's the Digits export default vendor, which unmatched expenses fall back to
                expect(defaultVendorID).toBe('{"issuer":"digits","id":"v-1"}');
            });

            it('resolves Business Central default vendor', () => {
                const policy = createMock<Policy>({
                    id: '1',
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]: {
                            config: {
                                export: {
                                    defaultVendorID: 'bc_vendor_1',
                                },
                            },
                        },
                    }),
                });

                expect(getDefaultVendorID(policy, CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL)).toBe('bc_vendor_1');
            });

            it('resolves Certinia default vendor', () => {
                const policy = createMock<Policy>({
                    id: '1',
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.CERTINIA]: {
                            config: {
                                export: {
                                    vendorAccount: 'certinia_acc_1',
                                },
                            },
                        },
                    }),
                });

                expect(getDefaultVendorID(policy, CONST.POLICY.CONNECTIONS.NAME.CERTINIA)).toBe('certinia_acc_1');
            });

            it('returns undefined when policy has no connections', () => {
                expect(getDefaultVendorID(undefined, CONST.POLICY.CONNECTIONS.NAME.QBO)).toBeUndefined();
            });
        });
    });

    describe('connections', () => {
        describe('getUberConnectionErrorDirectlyFromPolicy', () => {
            it('should return true if Uber connection is enabled and has an error', () => {
                const policy: Policy = {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    receiptPartners: {
                        uber: {
                            enabled: true,
                            error: 'Some error',
                            connectFormData: 'Some data',
                        },
                    },
                };

                expect(getUberConnectionErrorDirectlyFromPolicy(policy)).toBe(true);
            });

            it('should return false if Uber connection is enabled but has no error', () => {
                const policy: Policy = {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    receiptPartners: {
                        uber: {
                            enabled: true,
                            error: undefined,
                            connectFormData: 'Some data',
                        },
                    },
                };

                expect(getUberConnectionErrorDirectlyFromPolicy(policy)).toBe(false);
            });

            it('should return false if Uber connection does not exist', () => {
                const policy: Policy = {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                };

                expect(getUberConnectionErrorDirectlyFromPolicy(policy)).toBe(false);
            });

            it('should return false if policy is undefined', () => {
                expect(getUberConnectionErrorDirectlyFromPolicy(undefined)).toBe(false);
            });
        });

        describe('hasAccountingConnections', () => {
            it('returns false when the policy is undefined', () => {
                expect(hasAccountingConnections(undefined)).toBe(false);
            });

            it('returns false when the policy has no connections', () => {
                // Given a workspace without any connection
                const policy = createMock<Policy>({...createRandomPolicy(0), connections: {}});

                // When we check for an accounting connection
                const result = hasAccountingConnections(policy);

                // Then nothing is reported as connected
                expect(result).toBe(false);
            });

            it('returns true when the policy has an accounting integration supported in NewDot', () => {
                // Given a workspace connected to QuickBooks Online
                const policy = createMock<Policy>({...createRandomPolicy(0), connections: {quickbooksOnline: {config: {credentials: {scope: ''}}}}});

                // When we check for an accounting connection
                const result = hasAccountingConnections(policy);

                // Then the QuickBooks Online connection counts as an accounting connection
                expect(result).toBe(true);
            });

            it('ignores non-accounting connections (e.g. HR integrations)', () => {
                // Given a workspace connected only to an HR integration
                const policy = createMock<Policy>({...createRandomPolicy(0), connections: {gusto: {data: {}}}});

                // When we check for an accounting connection
                const result = hasAccountingConnections(policy);

                // Then the HR integration is not treated as an accounting connection
                expect(result).toBe(false);
            });

            it('ignores unsupported integrations', () => {
                // Given a workspace connected only to an integration that NewDot does not support
                const policy: Policy = Object.assign(createRandomPolicy(0), {connections: {[CONST.POLICY.CONNECTIONS.UNSUPPORTED_NAMES.GENERIC_INDIRECT_CONNECTION]: {}}});

                // When we check for an accounting connection
                const result = hasAccountingConnections(policy);

                // Then the unsupported integration is not counted, because only hasAccountingFeatureConnection includes it
                expect(result).toBe(false);
            });
        });

        describe('getIntegrationLastSuccessfulDate', () => {
            // Parses the ISO date strings as-is, so the results do not depend on the machine's timezone
            const getLocalDateFromDatetime = (datetime?: string) => (datetime ? new Date(datetime) : new Date());
            const storedSuccessfulDate = '2026-01-01T10:00:00.000Z';
            const buildSyncProgress = (stageInProgress: PolicyConnectionSyncStage, timestamp: string): PolicyConnectionSyncProgress => ({
                stageInProgress,
                connectionName: CONST.POLICY.CONNECTIONS.NAME.QBO,
                timestamp,
            });
            const qboConnection = createMock<Connections[typeof CONST.POLICY.CONNECTIONS.NAME.QBO]>({lastSync: {successfulDate: storedSuccessfulDate}});

            it('returns undefined when there is no connection', () => {
                expect(getIntegrationLastSuccessfulDate(getLocalDateFromDatetime, undefined)).toBeUndefined();
            });

            it('returns the last successful sync date of the connection', () => {
                // Given a QuickBooks Online connection with a stored successful sync date and no sync in progress
                // When we read the last successful date
                const result = getIntegrationLastSuccessfulDate(getLocalDateFromDatetime, qboConnection);

                // Then the stored successful date is returned
                expect(result).toBe(storedSuccessfulDate);
            });

            it('returns lastSyncDate for a NetSuite connection', () => {
                // Given a NetSuite connection, which stores its sync date in lastSyncDate instead of lastSync
                const netSuiteConnection = createMock<Connections[typeof CONST.POLICY.CONNECTIONS.NAME.NETSUITE]>({lastSyncDate: storedSuccessfulDate});

                // When we read the last successful date
                const result = getIntegrationLastSuccessfulDate(getLocalDateFromDatetime, netSuiteConnection);

                // Then the NetSuite lastSyncDate is returned
                expect(result).toBe(storedSuccessfulDate);
            });

            it('returns the sync progress timestamp when a newer sync has just finished', () => {
                // Given a sync that finished after the stored successful date
                const newerTimestamp = '2026-01-02T10:00:00.000Z';

                // When we read the last successful date
                const result = getIntegrationLastSuccessfulDate(
                    getLocalDateFromDatetime,
                    qboConnection,
                    buildSyncProgress(CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.JOB_DONE, newerTimestamp),
                );

                // Then the finished sync's timestamp is shown, so the user sees the sync that just completed
                expect(result).toBe(newerTimestamp);
            });

            it('keeps the stored date when the finished sync is older', () => {
                // Given a finished sync whose timestamp is older than the stored successful date
                const olderTimestamp = '2025-12-31T10:00:00.000Z';

                // When we read the last successful date
                const result = getIntegrationLastSuccessfulDate(
                    getLocalDateFromDatetime,
                    qboConnection,
                    buildSyncProgress(CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.JOB_DONE, olderTimestamp),
                );

                // Then the stored successful date is kept
                expect(result).toBe(storedSuccessfulDate);
            });

            it('keeps the stored date while a newer sync is still in progress', () => {
                // Given a sync with a newer timestamp that has not finished yet
                const newerTimestamp = '2026-01-02T10:00:00.000Z';

                // When we read the last successful date
                const result = getIntegrationLastSuccessfulDate(
                    getLocalDateFromDatetime,
                    qboConnection,
                    buildSyncProgress(CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.STARTING_IMPORT_QBO, newerTimestamp),
                );

                // Then the stored successful date is kept, because the in-progress sync may still fail
                expect(result).toBe(storedSuccessfulDate);
            });

            it('returns undefined when the connection has never synced successfully', () => {
                // Given a connection without a successful sync date and a finished sync
                const neverSyncedConnection = createMock<Connections[typeof CONST.POLICY.CONNECTIONS.NAME.QBO]>({lastSync: {}});

                // When we read the last successful date
                const result = getIntegrationLastSuccessfulDate(
                    getLocalDateFromDatetime,
                    neverSyncedConnection,
                    buildSyncProgress(CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.JOB_DONE, '2026-01-02T10:00:00.000Z'),
                );

                // Then no date is returned, because the sync timestamp only replaces an existing successful date
                expect(result).toBeUndefined();
            });
        });

        describe('getConnectedIntegration', () => {
            it('returns the connected accounting integration when present on the policy', () => {
                const policy = createMock<Policy>({connections: {quickbooksOnline: {config: {credentials: {scope: ''}}}}});
                expect(getConnectedIntegration(policy)).toBe(CONST.POLICY.CONNECTIONS.NAME.QBO);
            });

            it('returns undefined when there is no connected integration', () => {
                expect(getConnectedIntegration(undefined)).toBeUndefined();
                expect(getConnectedIntegration(createMock<Policy>({connections: {}}))).toBeUndefined();
            });

            it('ignores non-accounting connections (e.g. HR integrations)', () => {
                const policy = createMock<Policy>({connections: {gusto: {data: {}}}});
                expect(getConnectedIntegration(policy)).toBeUndefined();
            });
        });

        describe('getExportReadyIntegration', () => {
            const quickbooksOnline = {config: {realmId: 'qbo-company', autoSync: {enabled: true}}, lastSync: {isConnected: true}};
            const netsuite = {accountID: 'netsuite-company', config: {autoSync: {enabled: true}}, verified: true};
            const count = {config: {autoSync: {enabled: true}}, data: {workspace: {id: 'count-workspace'}}, lastSync: {isConnected: true}};

            it('uses Auth’s first export-ready connection when multiple connections qualify', () => {
                // Given QBO appears before NetSuite in the workspace data, but both can auto-export
                const policy = createMock<Policy>({connections: {quickbooksOnline, netsuite}});

                // When selecting the destination, use Auth’s ordering
                const integration = getExportReadyIntegration(policy);

                // Then the retry goes to NetSuite
                expect(integration).toBe(CONST.POLICY.CONNECTIONS.NAME.NETSUITE);
            });

            it.each([
                {autoSync: {enabled: false}, accountID: netsuite.accountID},
                {autoSync: {enabled: true, syncOnly: true}, accountID: netsuite.accountID},
                {autoSync: {enabled: true, syncOnly: 2}, accountID: netsuite.accountID},
                {autoSync: {enabled: true}, accountID: ''},
            ])('ignores a connection that Auth cannot export to (%o)', ({autoSync, accountID}) => {
                // Given the first connection cannot auto-export and QBO can
                const policy = createMock<Policy>({connections: {netsuite: {...netsuite, accountID, config: {autoSync}}, quickbooksOnline}});

                // When selecting the retry destination
                const integration = getExportReadyIntegration(policy);

                // Then use the same fallback as Auth
                expect(integration).toBe(CONST.POLICY.CONNECTIONS.NAME.QBO);
            });

            it('does not fall through to a different ledger when Auth’s selected connection needs repair', () => {
                // Given the preferred destination is still configured but rejected authentication
                const policy = createMock<Policy>({connections: {netsuite: {...netsuite, lastSync: {isAuthenticationError: true}}, quickbooksOnline}});

                // When selecting the retry destination
                const integration = getExportReadyIntegration(policy);

                // Then hide the retry until the intended ledger is available again
                expect(integration).toBeUndefined();
            });

            it('retries reports against COUNT when Auth selects it', () => {
                // Given a verified COUNT workspace whose connection takes precedence over NetSuite
                const policy = createMock<Policy>({connections: {netsuite, count}});

                // When selecting the retry destination
                const integration = getExportReadyIntegration(policy);

                // Then the retry uses COUNT
                expect(integration).toBe(CONST.POLICY.CONNECTIONS.NAME.COUNT);
            });

            it('keeps retry unavailable when COUNT needs repair', () => {
                // Given Auth selects COUNT but the connection has an authentication error
                const policy = createMock<Policy>({connections: {count: {...count, lastSync: {isConnected: true, isAuthenticationError: true}}, netsuite}});

                // When selecting the retry destination
                const integration = getExportReadyIntegration(policy);

                // Then the retry stays unavailable until COUNT is repaired
                expect(integration).toBeUndefined();
            });

            it('requires the Codat provider for QuickBooks Desktop', () => {
                // Given both QuickBooks connections have company IDs, but Desktop uses a legacy provider
                const quickbooksDesktop = {config: {apiProvider: 'legacy', credentials: {companyID: 'qbd-company'}, autoSync: {enabled: true}}, lastSync: {isConnected: true}};
                const policy = createMock<Policy>({connections: {quickbooksDesktop, quickbooksOnline}});

                // When selecting the retry destination
                const integration = getExportReadyIntegration(policy);

                // Then pick QuickBooks Online because Desktop is ineligible
                expect(integration).toBe(CONST.POLICY.CONNECTIONS.NAME.QBO);
            });

            it('ignores malformed connection config in the local cache', () => {
                // Given NetSuite has malformed cached config and QBO can still export
                const cachedNetSuite = createMock<Connections['netsuite']>({...netsuite});
                Object.assign(cachedNetSuite, {config: 'invalid'});
                const policy = createMock<Policy>({connections: {netsuite: cachedNetSuite, quickbooksOnline}});

                // When selecting the retry destination
                const integration = getExportReadyIntegration(policy);

                // Then the malformed config is skipped
                expect(integration).toBe(CONST.POLICY.CONNECTIONS.NAME.QBO);
            });
        });

        describe('getConnectionExporters', () => {
            it('includes the Business Central preferred exporter', () => {
                // Given a workspace connected to Business Central with a preferred exporter
                const policy = createMock<Policy>({
                    ...createRandomPolicy(0),
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]: {
                            config: {export: {exporter: 'exporter@example.com'}},
                        },
                    },
                });

                // When the workspace's connection exporters are read
                const exporters = getConnectionExporters(policy);

                // Then the Business Central exporter is listed, so that member can export reports to Business Central
                expect(exporters).toContain('exporter@example.com');
            });

            it('includes the Digits preferred exporter', () => {
                // Given a workspace connected to Digits whose preferred exporter isn't an admin
                const policy = createMock<Policy>({
                    ...createRandomPolicy(0),
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.DIGITS]: {
                            config: {export: {exporter: 'digits-exporter@example.com'}},
                        },
                    },
                });

                // When the workspace's connection exporters are read
                const exporters = getConnectionExporters(policy);

                // Then the Digits exporter is listed, so that member gets the Export button and the warnings when they leave the workspace
                expect(exporters).toContain('digits-exporter@example.com');
            });

            it('includes the Odoo preferred exporter', () => {
                // Given a workspace connected to Odoo whose preferred exporter isn't an admin
                const policy = createMock<Policy>({
                    ...createRandomPolicy(0),
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.ODOO]: {
                            config: {export: {exporter: 'odoo-exporter@example.com'}},
                        },
                    },
                });

                // When the workspace's connection exporters are read
                const exporters = getConnectionExporters(policy);

                // Then the Odoo exporter is listed, so that member gets the Export button and the warnings when they leave the workspace
                expect(exporters).toContain('odoo-exporter@example.com');
            });
        });

        describe('getIntegrationAccountingMethod', () => {
            it('reads the Odoo export method, and treats a missing one as accrual', () => {
                // Given one Odoo workspace that exports when reports are paid and one that never set an export method
                const cashPolicy = createMock<Policy>({
                    ...createRandomPolicy(0),
                    connections: {[CONST.POLICY.CONNECTIONS.NAME.ODOO]: {config: {export: {accountingMethod: COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH}}}},
                });
                const unsetPolicy = createMock<Policy>({
                    ...createRandomPolicy(1),
                    connections: {[CONST.POLICY.CONNECTIONS.NAME.ODOO]: {config: {}}},
                });

                // When their accounting methods are read
                // Then the cash workspace reads as cash, so its reports only offer export once paid, and the other falls back to accrual like the backend does
                expect(getIntegrationAccountingMethod(cashPolicy, CONST.POLICY.CONNECTIONS.NAME.ODOO)).toBe(COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH);
                expect(getIntegrationAccountingMethod(unsetPolicy, CONST.POLICY.CONNECTIONS.NAME.ODOO)).toBe(COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL);
            });
        });
    });

    describe('xero', () => {
        describe('hasPolicyWithXeroConnection', () => {
            it('should return false when no admin policies are provided', () => {
                const result = hasPolicyWithXeroConnection(undefined);
                expect(result).toBe(false);
            });

            it('should return false when no admin policies have Xero connection', () => {
                const adminPolicies: Policy[] = [
                    {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                        connections: createMock<Connections>({
                            [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {
                                verified: true,
                                lastSync: {
                                    errorDate: '',
                                    errorMessage: '',
                                    isAuthenticationError: false,
                                    isConnected: true,
                                    isSuccessful: true,
                                    source: 'NEWEXPENSIFY',
                                    successfulDate: '',
                                },
                            },
                        }),
                    },
                    {...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM), pendingAction: undefined},
                ];
                const result = hasPolicyWithXeroConnection(adminPolicies);
                expect(result).toBe(false);
            });

            it('should return true when at least one admin policy has Xero connection', () => {
                const adminPolicies: Policy[] = [
                    {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                        connections: createMock<Connections>({
                            [CONST.POLICY.CONNECTIONS.NAME.XERO]: {
                                lastSync: {
                                    errorDate: '',
                                    errorMessage: '',
                                    isAuthenticationError: false,
                                    isConnected: true,
                                    isSuccessful: true,
                                    source: 'NEWEXPENSIFY',
                                    successfulDate: '',
                                },
                                config: createMock<Connections[typeof CONST.POLICY.CONNECTIONS.NAME.XERO]['config']>({}),
                                data: createMock<Connections[typeof CONST.POLICY.CONNECTIONS.NAME.XERO]['data']>({}),
                            },
                        }),
                    },
                    {...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM), pendingAction: undefined},
                ];
                const result = hasPolicyWithXeroConnection(adminPolicies);
                expect(result).toBe(true);
            });
        });

        describe('getXeroExpenseAccounts', () => {
            const XERO_EXPENSE_ACCOUNTS = [
                {id: 'acc1', name: 'Travel Expenses', currency: 'USD'},
                {id: 'acc2', name: 'Bank Fees', currency: 'USD'},
            ];

            it('maps the expense accounts to selector options', () => {
                expect(getXeroExpenseAccounts(XERO_EXPENSE_ACCOUNTS, undefined)).toEqual([
                    {value: 'acc1', text: 'Travel Expenses', keyForList: 'acc1', isSelected: false},
                    {value: 'acc2', text: 'Bank Fees', keyForList: 'acc2', isSelected: false},
                ]);
            });

            it('marks only the selected account as selected', () => {
                const options = getXeroExpenseAccounts(XERO_EXPENSE_ACCOUNTS, 'acc2');
                expect(options.map(({keyForList, isSelected}) => ({keyForList, isSelected}))).toEqual([
                    {keyForList: 'acc1', isSelected: false},
                    {keyForList: 'acc2', isSelected: true},
                ]);
            });

            it('selects nothing when the stored account is no longer in the synced list', () => {
                expect(getXeroExpenseAccounts(XERO_EXPENSE_ACCOUNTS, 'acc-archived').every(({isSelected}) => !isSelected)).toBe(true);
            });

            it('returns an empty array when Xero expense accounts have not synced yet', () => {
                expect(getXeroExpenseAccounts(undefined, 'acc1')).toEqual([]);
            });
        });
    });

    describe('sageIntacct', () => {
        describe('getSageIntacctVendors', () => {
            const localeCompare = (a: string, b: string) => a.localeCompare(b);

            it('sorts Intacct vendors alphabetically by value using localeCompare', () => {
                const policy = createMock<Policy>({
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                            data: {
                                vendors: [
                                    {id: '1', name: '1', value: 'Zebra'},
                                    {id: '2', name: '2', value: 'Apple'},
                                    {id: '3', name: '3', value: 'Banana'},
                                ],
                            },
                        },
                    }),
                });

                const result = getSageIntacctVendors(policy, undefined, localeCompare);
                expect(result.map((v) => v.text)).toEqual(['Apple', 'Banana', 'Zebra']);
            });

            it('breaks value ties using vendor id', () => {
                const policy = createMock<Policy>({
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                            data: {
                                vendors: [
                                    {id: 'vendor_b', name: 'b', value: 'Acme'},
                                    {id: 'vendor_a', name: 'a', value: 'Acme'},
                                ],
                            },
                        },
                    }),
                });

                const result = getSageIntacctVendors(policy, undefined, localeCompare);
                expect(result.map((v) => v.value)).toEqual(['vendor_a', 'vendor_b']);
            });

            it('returns unsorted vendors when localeCompare is not provided', () => {
                const policy = createMock<Policy>({
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                            data: {
                                vendors: [
                                    {id: '1', name: '1', value: 'Zebra'},
                                    {id: '2', name: '2', value: 'Apple'},
                                ],
                            },
                        },
                    }),
                });

                const result = getSageIntacctVendors(policy, undefined);
                expect(result.map((v) => v.text)).toEqual(['Zebra', 'Apple']);
            });
        });
    });

    describe('domains', () => {
        describe('getPolicyIDFromDomainName', () => {
            it('extracts the policy ID from an Expensify workspace-feed domain name', () => {
                expect(getPolicyIDFromDomainName('expensify-policyA1B2C3.exfy')).toBe('A1B2C3');
            });

            it('converts the extracted policy ID to uppercase', () => {
                expect(getPolicyIDFromDomainName(`expensify-policy${'a1b2c3'}.exfy`)).toBe('A1B2C3');
            });

            it('returns undefined for a domain name that is not a workspace feed', () => {
                expect(getPolicyIDFromDomainName('example.com')).toBeUndefined();
            });

            it('returns undefined for an empty string', () => {
                expect(getPolicyIDFromDomainName('')).toBeUndefined();
            });

            it('returns undefined when the extension is missing', () => {
                expect(getPolicyIDFromDomainName('expensify-policyA1B2C3')).toBeUndefined();
            });
        });

        describe('getPolicyForAssignedCard', () => {
            const policy: Policy = {...createRandomPolicy(0), id: 'A1B2C3', policyAccountID: 88801};
            const policies = {[`${ONYXKEYS.COLLECTION.POLICY}A1B2C3`]: policy};

            // The workspace is what decides whether the cardholder is shown the fix link or told to ask an admin, so a card
            // has to find it whatever the company named their domain.
            it('finds the workspace for a card on a domain that is not a workspace feed', () => {
                const card = {domainName: 'acme-corp.com', fundID: '88801'};

                expect(getPolicyForAssignedCard(card, policies)).toEqual(policy);
            });

            it('finds the workspace for a card on a workspace-feed domain', () => {
                const card = {domainName: 'expensify-policyA1B2C3.exfy', fundID: '88801'};

                expect(getPolicyForAssignedCard(card, policies)).toEqual(policy);
            });

            it('falls back to the domain name for a card that has no fundID', () => {
                const card = {domainName: 'expensify-policyA1B2C3.exfy'};

                expect(getPolicyForAssignedCard(card, policies)).toEqual(policy);
            });

            it('returns undefined when no workspace matches the card', () => {
                const card = {domainName: 'acme-corp.com', fundID: '99999'};

                expect(getPolicyForAssignedCard(card, policies)).toBeUndefined();
            });

            it('returns undefined when there are no policies', () => {
                const card = {domainName: 'acme-corp.com', fundID: '88801'};

                expect(getPolicyForAssignedCard(card, {})).toBeUndefined();
            });
        });
    });

    describe('travel', () => {
        describe('getTravelStep', () => {
            const currentUserLogin = 'admin@acme.com';
            const travelPolicy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE, 'Travel workspace'),
                owner: 'owner@acme.com',
                role: CONST.POLICY.ROLE.ADMIN,
                pendingAction: undefined,
                employeeList: {
                    [currentUserLogin]: {email: currentUserLogin, role: CONST.POLICY.ROLE.ADMIN},
                },
            };
            const travelPolicies: OnyxCollection<Policy> = {[`${ONYXKEYS.COLLECTION.POLICY}${travelPolicy.id}`]: travelPolicy};
            const travelSettings: TravelSettings = {accountIDs: {}, hasAcceptedTerms: false};
            const pendingTravelSettings: TravelSettings = {...travelSettings, lastTravelSignupRequestTime: testDate};

            it('returns the get started step when the workspace admins only use public email domains', () => {
                // Given a paid workspace whose owner and admins are on a public email domain, and a pending signup request
                const policy: Policy = {
                    ...travelPolicy,
                    owner: 'owner@gmail.com',
                    employeeList: {'admin@gmail.com': {email: 'admin@gmail.com', role: CONST.POLICY.ROLE.ADMIN}},
                };

                // When getting the travel step
                // Then the user starts from the beginning, since there is no private domain to provision travel for
                expect(getTravelStep(policy, pendingTravelSettings, false, travelPolicies, currentUserLogin)).toBe(CONST.TRAVEL.STEPS.GET_STARTED_TRAVEL);
            });

            it('returns the get started step when the user has no active paid workspaces', () => {
                // Given a paid workspace with a private admin domain and a pending signup request, but no active workspaces for the user
                // When getting the travel step
                // Then the user starts from the beginning, since travel needs an active paid workspace
                expect(getTravelStep(travelPolicy, pendingTravelSettings, false, {}, currentUserLogin)).toBe(CONST.TRAVEL.STEPS.GET_STARTED_TRAVEL);
            });

            it('returns the get started step when the workspace is not a paid group workspace', () => {
                // Given a personal workspace and a pending signup request, even though the user has another active paid workspace
                const policy: Policy = {...travelPolicy, type: CONST.POLICY.TYPE.PERSONAL};

                // When getting the travel step
                // Then the user starts from the beginning, since travel needs a paid group workspace
                expect(getTravelStep(policy, pendingTravelSettings, false, travelPolicies, currentUserLogin)).toBe(CONST.TRAVEL.STEPS.GET_STARTED_TRAVEL);
            });

            it('returns the book or manage step when the workspace has accepted the travel terms', () => {
                // Given a paid workspace whose admin accepted the travel terms, and a pending signup request
                const policy: Policy = {...travelPolicy, travelSettings: {hasAcceptedTerms: true}};

                // When getting the travel step
                // Then the user can book or manage trips right away, since accepted terms take priority over the request
                expect(getTravelStep(policy, pendingTravelSettings, false, travelPolicies, currentUserLogin)).toBe(CONST.TRAVEL.STEPS.BOOK_OR_MANAGE_YOUR_TRIP);
            });

            it('returns the reviewing request step when a signup request is pending and the verified beta is off', () => {
                // Given a paid workspace without accepted terms and a pending travel signup request
                // When getting the travel step with the travel verified beta disabled
                // Then the user sees that their request is being reviewed
                expect(getTravelStep(travelPolicy, pendingTravelSettings, false, travelPolicies, currentUserLogin)).toBe(CONST.TRAVEL.STEPS.REVIEWING_REQUEST);
            });

            it('returns the get started step for a pending signup request when the verified beta is on', () => {
                // Given a paid workspace without accepted terms and a pending travel signup request
                // When getting the travel step with the travel verified beta enabled
                // Then the user starts from the beginning, since the beta skips the manual review step
                expect(getTravelStep(travelPolicy, pendingTravelSettings, true, travelPolicies, currentUserLogin)).toBe(CONST.TRAVEL.STEPS.GET_STARTED_TRAVEL);
            });

            it('returns the get started step when there is no pending signup request', () => {
                // Given a paid workspace without accepted terms and no signup request
                // When getting the travel step
                // Then the user starts from the beginning
                expect(getTravelStep(travelPolicy, travelSettings, false, travelPolicies, currentUserLogin)).toBe(CONST.TRAVEL.STEPS.GET_STARTED_TRAVEL);
            });
        });
    });
    describe('canChangeMemberTravelAccess', () => {
        const travelPolicy = {
            ...createRandomPolicy(1),
            role: CONST.POLICY.ROLE.ADMIN,
            travelSettings: {spotnanaCompanyID: 'spotnana-company-uuid'},
        } as Policy;
        const member = {email: 'member@example.com', role: CONST.POLICY.ROLE.USER};

        it('lets an admin of a workspace set up for travel change a member who has joined, with the beta on', () => {
            // Given an admin, a workspace set up for travel, a member who has joined, and the beta
            // When checking whether the admin can change that member's travel access
            // Then they can
            expect(canChangeMemberTravelAccess(travelPolicy, member, true)).toBe(true);
        });

        it('blocks the change without the beta, for a non-admin, before travel is set up, or while the member is being added', () => {
            // Given each condition that should hide the control, one at a time
            const nonAdminPolicy = {...travelPolicy, role: CONST.POLICY.ROLE.USER} as Policy;
            const unprovisionedPolicy = {...travelPolicy, travelSettings: undefined} as Policy;
            const invitedMember = {...member, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD};

            // When checking whether the change is allowed
            // Then each is blocked, since the server would reject it or the member has no accountID the server knows yet
            expect(canChangeMemberTravelAccess(travelPolicy, member, false)).toBe(false);
            expect(canChangeMemberTravelAccess(nonAdminPolicy, member, true)).toBe(false);
            expect(canChangeMemberTravelAccess(unprovisionedPolicy, member, true)).toBe(false);
            expect(canChangeMemberTravelAccess(travelPolicy, invitedMember, true)).toBe(false);
            expect(canChangeMemberTravelAccess(travelPolicy, undefined, true)).toBe(false);
        });
    });

    describe('isCustomFieldType', () => {
        it('accepts the member custom fields', () => {
            // Given the last part of a member custom field link
            // When it's checked
            // Then both custom fields count, so their pages open
            expect(isCustomFieldType('customField1')).toBe(true);
            expect(isCustomFieldType('customField2')).toBe(true);
        });

        it('rejects other member subpages and prototype keys', () => {
            // Given a tag visibility link with its orderWeight removed, and a link ending in a key every object inherits
            // When they're checked
            // Then neither counts, so the custom field page shows not found instead of a form for a field that doesn't exist
            expect(isCustomFieldType('tag-visibility')).toBe(false);
            expect(isCustomFieldType('constructor')).toBe(false);
            expect(isCustomFieldType('__proto__')).toBe(false);
        });
    });
});
