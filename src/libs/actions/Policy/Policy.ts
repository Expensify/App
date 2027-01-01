import type {ReportExportType} from '@components/ButtonWithDropdownMenu/types';
import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import type PolicyData from '@hooks/usePolicyData/types';

import * as API from '@libs/API';
import type {
    AddBillingCardAndRequestWorkspaceOwnerChangeParams,
    AddPaymentCardParams,
    ChangePolicyUberBillingAccountPageParams,
    CreateWorkspaceFromIOUPaymentParams,
    QueueBulkArchivePolicyParams,
    ArchivePolicyParams,
    UnarchivePolicyParams,
    CreateWorkspaceParams,
    DeletePolicyRulesDocumentParams,
    DeleteWorkspaceAvatarParams,
    DeleteWorkspaceParams,
    DisablePolicyApprovalsParams,
    DisablePolicyBillableModeParams,
    DowngradeToTeamParams,
    DuplicateWorkspaceParams,
    EnablePolicyAutoApprovalOptionsParams,
    EnablePolicyAutoReimbursementLimitParams,
    EnablePolicyCompanyCardsParams,
    EnableDistanceRequestTaxParams,
    EnablePolicyConnectionsParams,
    EnablePolicyExpensifyCardsParams,
    EnablePolicyHRParams,
    EnablePolicyRecruitingParams,
    EnablePolicyInvoiceFieldsParams,
    EnablePolicyInvoicingParams,
    EnablePolicyMCPParams,
    EnablePolicyReportFieldsParams,
    EnablePolicyTaxesParams,
    EnablePolicyWorkflowsParams,
    InviteWorkspaceEmployeesToUberParams,
    QueueBulkLeavePolicyParams,
    LeavePolicyParams,
    OpenDraftWorkspaceRequestParams,
    OpenDuplicatePolicyPageParams,
    OpenPolicyEditCardLimitTypePageParams,
    OpenPolicyExpensifyCardsPageParams,
    OpenPolicyInitialPageParams,
    OpenPolicyMoreFeaturesPageParams,
    OpenPolicyProfilePageParams,
    OpenPolicyReceiptPartnersPageParams,
    OpenPolicyTaxesPageParams,
    OpenPolicyWorkflowsPageParams,
    OpenWorkspaceInvitePageParams,
    OpenWorkspaceParams,
    RemovePolicyReceiptPartnersConnectionParams,
    RequestExpensifyCardLimitIncreaseParams,
    SetPolicyAutomaticApprovalLimitParams,
    SetPolicyAutomaticApprovalRateParams,
    SetPolicyAutoReimbursementLimitParams,
    SetPolicyBillableModeParams,
    SetPolicyDefaultReportTitleParams,
    SetPolicyPreventMemberCreatedTitleParams,
    SetPolicyPreventSelfApprovalParams,
    SetPolicyProhibitedExpensesParams,
    SetPolicyRulesEnabledParams,
    SetWorkspaceApprovalModeParams,
    SetPolicyExpenseMaxAmountNoItemizedReceipt,
    SetWorkspaceAutoHarvestingParams,
    SetWorkspaceAutoReportingFrequencyParams,
    SetGlobalReimbursementFXPreferenceParams,
    SetWorkspaceAutoReportingMonthlyOffsetParams,
    UpdatePolicyTimezoneParams,
    SetWorkspacePayerParams,
    SetReimbursementCountriesParams,
    SetWorkspaceReimbursementParams,
    ToggleCollectDepositAccountsParams,
    TogglePolicyReceiptPartnersParams,
    TogglePolicyUberAutoInvitePageParams,
    TogglePolicyUberAutoRemovePageParams,
    UpdateInvoiceCompanyNameParams,
    UpdateInvoiceCompanyWebsiteParams,
    UpdatePolicyAddressParams,
    UpdatePolicyRulesDocumentParams,
    UpdateWorkspaceAvatarParams,
    UpdateWorkspaceClientIDParams,
    UpdateWorkspaceDescriptionParams,
    UpdateWorkspaceGeneralSettingsParams,
    UpgradeToCorporateParams,
    SetPolicyAllowAutoSubmitWithViolationsAndCommentsParams,
    SetPolicyPreventPayoutNonReimbursableReportsParams,
} from '@libs/API/parameters';
import type SetPolicyCashExpenseModeParams from '@libs/API/parameters/SetPolicyCashExpenseModeParams';
import type UpdatePolicyMembersCustomFieldsParams from '@libs/API/parameters/UpdatePolicyMembersCustomFieldsParams';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import buildCopyPolicySettingsSource from '@libs/buildCopyPolicySettingsSource';
import {buildDuplicateSettingCollection} from '@libs/buildDuplicateSettingSnapshot';
import type {CustomRNImageManipulatorResult} from '@libs/cropOrRotateImage/types';
import * as CurrencyUtils from '@libs/CurrencyUtils';
import DateUtils from '@libs/DateUtils';
import * as ErrorUtils from '@libs/ErrorUtils';
import {createFile, splitExtensionFromFileName} from '@libs/fileDownload/FileUtils';
import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import getWorkspaceCreatedAnalyticsEvent from '@libs/getWorkspaceCreatedAnalyticsEvent';
import GoogleTagManager from '@libs/GoogleTagManager';
import {getGovernmentRateCountryCode} from '@libs/GovernmentRateUtils';
import Log from '@libs/Log';
import {getIsOffline} from '@libs/NetworkState';
import {buildOptimisticNextStep} from '@libs/NextStepUtils';
import {rand64} from '@libs/NumberUtils';
import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import * as PersonalDetailsUtils from '@libs/PersonalDetailsUtils';
import * as PhoneNumber from '@libs/PhoneNumber';
import {buildOnyxDataForGovernmentRateAutoUpdate, getGovernmentRateCountryForCurrency} from '@libs/PolicyDistanceRatesUtils';
import * as PolicyUtils from '@libs/PolicyUtils';
import {
    getCustomUnitsForDuplication,
    getMemberAccountIDsForWorkspace,
    getOwnerChangePayerSuccessData,
    goBackWhenEnableFeature,
    isControlPolicy,
    // eslint-disable-next-line no-restricted-imports - required categories only apply to Collect and Control, which are the paid group plans
    isPaidGroupPolicy,
    isPaidGroupPolicyByType,
    navigateToExpensifyCardPage,
} from '@libs/PolicyUtils';
import * as ReportUtils from '@libs/ReportUtils';
import {isApprovalWorkflowRule} from '@libs/RuleUtils';
import {getNegatedAmountTransaction} from '@libs/TransactionUtils';
import type {AvatarSource} from '@libs/UserAvatarUtils';
import {pushTransactionViolationsOnyxData} from '@libs/Violations/policyViolationsOnyxData';

import type {Feature} from '@pages/OnboardingInterestedFeatures/types';

import * as PaymentMethods from '@userActions/PaymentMethods';
import * as PersistedRequests from '@userActions/PersistedRequests';
import {buildIOUReportPolicyChangeData, getReportTotalsRollbackValue} from '@userActions/Report/PolicyChange';
import type {MoveIOUReportExpenseData} from '@userActions/Report/PolicyChange';
import {evictBillSearchSnapshots} from '@userActions/SearchSnapshotCache';
import {buildTaskData, getOnboardingTaskCompletionOnSuccessData, withReviewWorkspaceSettingsTaskData} from '@userActions/Task';
import type {OnboardingTaskCompletionOnyxData} from '@userActions/Task';
import {getIntroSelectedCompanySize, getOnboardingMessages} from '@userActions/Welcome/OnboardingFlow';
import type {OnboardingCompanySize, OnboardingPurpose} from '@userActions/Welcome/OnboardingFlow';

import CONST from '@src/CONST';
import type {OnboardingAccounting} from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PolicySelector} from '@src/selectors/Policy';
import type {
    BankAccountList,
    CardFeeds,
    DuplicateWorkspace,
    GovernmentMileageRate,
    IntroSelected,
    InvitedEmailsToAccountIDs,
    LastPaymentMethod,
    LastPaymentMethodType,
    PersonalDetailsList,
    Policy,
    PolicyCategories,
    PolicyTagLists,
    PolicyCategory,
    PolicyEmployee,
    Report,
    ReportAction,
    ReportActions,
    Rule,
    TaxRatesWithDefault,
    Transaction,
    TransactionViolations,
} from '@src/types/onyx';
import type {CompanyCardFeedWithDomainID, FundID} from '@src/types/onyx/CardFeeds';
import type {Participant} from '@src/types/onyx/IOU';
import type {ErrorFields, Errors, PendingAction} from '@src/types/onyx/OnyxCommon';
import type {
    Attributes,
    AutoReportingOffset,
    CompanyAddress,
    CreatableWorkspaceType,
    CustomUnit,
    NetSuiteCustomList,
    NetSuiteCustomSegment,
    PolicyReportField,
    ProhibitedExpenses,
    Rate,
    TaxRate,
    UberReceiptPartner,
} from '@src/types/onyx/Policy';
import type {CustomFieldType} from '@src/types/onyx/PolicyEmployee';
import type {NotificationPreference} from '@src/types/onyx/Report';
import type {OnyxData} from '@src/types/onyx/Request';
import type {FileObject} from '@src/types/utils/Attachment';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {NullishDeep, OnyxCollection, OnyxCollectionInputValue, OnyxEntry, OnyxUpdate} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

/* eslint-disable max-lines */
import {formatInTimeZone} from 'date-fns-tz';
import {addDays} from 'date-fns/addDays';
import {subMinutes} from 'date-fns/subMinutes';
import Onyx from 'react-native-onyx';

import type {Part} from './CopyPolicySettings';
import type {PolicyOwner} from './PolicyDraft';

import {buildCopyPolicySettingsData} from './CopyPolicySettings';
import {buildOptimisticMccGroup, buildOptimisticPolicyCategories, buildOptimisticPolicyWithExistingCategories} from './OptimisticPolicyCategoriesAndMccGroups';
import {
    buildOptimisticDistanceRateCustomUnits,
    createDraftInitialWorkspace,
    generateCustomUnitID,
    generateDefaultWorkspaceName,
    generatePolicyID,
    getDisplayNameForWorkspace,
} from './PolicyDraft';

type ReportCreationData = Record<
    string,
    {
        reportID: string;
        reportActionID?: string;
    }
>;

type WorkspaceMembersChats = {
    onyxSuccessData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_METADATA | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>>;
    onyxOptimisticData: Array<
        OnyxUpdate<
            typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
        >
    >;
    onyxFailureData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS
            | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
            | typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE
        >
    >;
    reportCreationData: ReportCreationData;
};

type CreatePolicyExpenseChatsParams = {
    policyID: string;
    invitedEmailsToAccountIDs: InvitedEmailsToAccountIDs;
    currentUser: CurrentUser;
    reportActionsList: OnyxCollection<ReportActions>;
    hasOutstandingChildRequest?: boolean;
    notificationPreference?: NotificationPreference;
    doesPersonalDetailExistByAccountID: Record<number, boolean>;
};

type WorkspaceFromIOUCreationData = {
    policyID: string;
    workspaceChatReportID: string;
    reportPreviewReportActionID?: string;
    adminsChatReportID: string;
};

type CreateWorkspaceFromIOUPaymentOptions = {
    iouReport: OnyxEntry<Report>;
    reportPreviewAction: ReportAction | undefined;
    currentUserAccountID: number;
    currentUserEmail: string;
    currentUserDisplayName: string | undefined;
    iouReportOwnerEmail: string;
    currentUserLocalCurrency: string;
    lastWorkspaceNumber: number | undefined;
    localeTranslate: LocalizedTranslate;
    reportActionsList: OnyxCollection<ReportActions>;
    doesEmployeePersonalDetailExist: boolean;
    reportTransactions: Transaction[];
    /** Whether the current user already owns a paid workspace. CreatePolicy leaves the #admins room unpinned when they do. */
    hasOwnedPaidPolicy: boolean;
    rules: OnyxCollection<Rule>;
    /** Data for repricing the distance expenses and recalculating violations. `reportActions` holds the IOU report's actions. */
    expenseData: MoveIOUReportExpenseData;
};

type PolicyCashExpenseMode = ValueOf<typeof CONST.POLICY.CASH_EXPENSE_REIMBURSEMENT_CHOICES>;

type CurrentUser = {
    accountID: number;
    // TODO: We'll make these required in a follow-up PR (https://github.com/Expensify/App/issues/66412)
    displayName?: string;
    email?: string;
    avatar?: AvatarSource;
};

type BuildPolicyDataOptions = {
    policyOwner?: PolicyOwner;
    makeMeAdmin?: boolean;
    policyName: string;
    policyID?: string;
    expenseReportId?: string;
    engagementChoice?: OnboardingPurpose;
    currency: string | undefined;
    file?: File;
    shouldAddOnboardingTasks?: boolean;
    companySize?: OnboardingCompanySize;
    userReportedIntegration?: OnboardingAccounting;
    userReportedIntegrationName?: string;
    isAnnualSubscription?: boolean;
    featuresMap?: Array<Pick<Feature, 'id' | 'enabled' | 'enabledByDefault' | 'requiresUpdate'>>;
    // `doesPersonalDetailExist` is threaded from the caller's useOnyx(PERSONAL_DETAILS_LIST) so createPolicyExpenseChats
    // doesn't read the deprecated module-level copy. It's paired with the participant so it's required whenever an admin is added.
    adminParticipant?: {participant: Participant; doesPersonalDetailExist: boolean};
    hasOutstandingChildRequest?: boolean;
    introSelected: OnyxEntry<IntroSelected>;
    activePolicy: OnyxEntry<Policy>;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    conciergeChat: OnyxEntry<Report>;
    onboardingPurposeSelected?: OnboardingPurpose;
    shouldAddGuideWelcomeMessage?: boolean;
    shouldCreateControlPolicy?: boolean;
    type?: CreatableWorkspaceType;
    // TODO: Make it required once we complete refactoring the buildPolicyData function to use isSelfTourViewed. Refactor issue: https://github.com/Expensify/App/issues/66424
    isSelfTourViewed?: boolean;
    /** AccountID of the delegate acting on behalf of the current user */
    delegateAccountID: number | undefined;
    /** Whether the current user already owns a paid workspace. CreatePolicy leaves the #admins room unpinned when they do. */
    hasOwnedPaidPolicy: boolean | undefined;
    personalTrackGoal?: string;
};

// TODO: Remove this type once we complete refactoring the buildPolicyData function to use isSelfTourViewed. Refactor issue: https://github.com/Expensify/App/issues/66424
type CreateWorkspaceDataOptions = Omit<BuildPolicyDataOptions, 'isSelfTourViewed'> & {
    isSelfTourViewed: boolean | undefined;
    /** Only read by createWorkspace (first-workspace GTM event). buildPolicyData no longer consumes it. */
    hasActiveAdminPolicies: boolean | undefined;
};

type DuplicatePolicyDataOptions = {
    currentUserAccountID: number;
    currentUserEmail: string | undefined;
    policyName: string;
    policyID?: string;
    targetPolicyID?: string;
    parts: Part[];
    file?: File;
    policyCategories?: PolicyCategories;
    policyTags?: PolicyTagLists;
    hasAcceptedTravelTerms?: boolean;
    localCurrency: string;
    rules?: OnyxCollection<Rule>;
    personalDetailsByLogins: PersonalDetailsByLogin;
};

type SetWorkspaceReimbursementActionParams = {
    policyID: string;
    reimbursementChoice: ValueOf<typeof CONST.POLICY.REIMBURSEMENT_CHOICES>;
    bankAccountID?: number;
    reimburserEmail: string;
    accountNumber?: string;
    addressName?: string;
    bankName?: string;
    state?: string;
    bankCurrency?: string;
    lastPaymentMethod?: LastPaymentMethodType | string;
    shouldUpdateLastPaymentMethod?: boolean;
    currentReimbursementChoice: Policy['reimbursementChoice'];
    currentAchAccount: Policy['achAccount'];
    currentIsCollectDepositAccountsEnabled?: Policy['isCollectDepositAccountsEnabled'];
    currentReimbursementCountries?: NonNullable<Policy['reimbursement']>['countries'];
    bankAccountList?: BankAccountList;
};

type SetWorkspaceApprovalModeAdditionalData = {
    transactionViolations?: OnyxCollection<TransactionViolations>;
    isASAPSubmitBetaEnabled: boolean | undefined;
    personalDetailsList?: OnyxEntry<PersonalDetailsList>;
    personalDetailsByLogins: PersonalDetailsByLogin | undefined;
};

/**
 * Stores in Onyx the policy ID of the last workspace that was accessed by the user
 */
function updateLastAccessedWorkspace(policyID: OnyxEntry<string>) {
    Onyx.set(ONYXKEYS.LAST_ACCESSED_WORKSPACE_POLICY_ID, policyID ?? null);
}

/**
 * Checks if the currency is supported for direct reimbursement
 * USD currency is the only one supported in NewDot for now
 */
function isCurrencySupportedForDirectReimbursement(currency: string) {
    return currency === CONST.CURRENCY.USD;
}

/**
 * Checks if the currency is supported for global reimbursement
 */
function isCurrencySupportedForGlobalReimbursement(currency: string | undefined) {
    return CONST.DIRECT_REIMBURSEMENT_CURRENCIES.some((supportedCurrency) => supportedCurrency === currency);
}

/** Check if the policy has invoicing company details */
function hasInvoicingDetails(policy: OnyxEntry<Policy>): boolean {
    return !!policy?.invoice?.companyName && !!policy?.invoice?.companyWebsite;
}

/**
 * Returns a primary invoice workspace for the user
 */
function getInvoicePrimaryWorkspace(activePolicy: OnyxEntry<Policy>, activeAdminWorkspaces: readonly Policy[]): Policy | undefined {
    if (PolicyUtils.canSendInvoiceFromWorkspace(activePolicy) && PolicyUtils.isPolicyAdmin(activePolicy)) {
        return activePolicy;
    }
    return activeAdminWorkspaces.find((policy) => PolicyUtils.canSendInvoiceFromWorkspace(policy));
}

/**
 * Check if the user has any active group workspaces.
 */
function hasActiveGroupPolicies(policies: Array<OnyxEntry<PolicySelector>> | OnyxCollection<PolicySelector>, includeOnlyAdminPolicies = false): boolean {
    const groupPolicies = Object.values(policies ?? {}).filter(
        (policy) => PolicyUtils.isGroupPolicyByType(policy?.type) && (!includeOnlyAdminPolicies || policy?.role === CONST.POLICY.ROLE.ADMIN),
    );

    if (groupPolicies.length === 0) {
        return false;
    }

    if (groupPolicies.some((policy) => !policy?.pendingAction)) {
        return true;
    }

    if (groupPolicies.some((policy) => policy?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD)) {
        return true;
    }

    if (groupPolicies.some((policy) => policy?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)) {
        return false;
    }

    // If there are no add or delete pending actions the only option left is an update
    // pendingAction, in which case we should return true.
    return true;
}

/** The blockers the delete flow can detect locally. Any other translation key would skip the delete and show an unrelated error on the workspace. */
type DeleteWorkspaceBlockedErrorKey = Extract<TranslationPaths, 'workspace.common.deleteOpenExpensifyCardsError' | 'workspace.common.deleteTravelBillingError'>;

type DeleteWorkspaceActionParams = {
    policies: OnyxCollection<Policy>;
    policyID: string;
    personalPolicyID: string | undefined;
    activePolicyID: string | undefined;
    policyName: string;
    lastAccessedWorkspacePolicyID: string | undefined;
    policyCardFeeds: CardFeeds | undefined;
    lastSelectedFeed: CompanyCardFeedWithDomainID | undefined;
    lastSelectedExpensifyCardFeed: FundID | undefined;
    reportsToArchive: Report[];
    transactionViolations: OnyxCollection<TransactionViolations> | undefined;
    reimbursementAccountError: Errors | undefined;
    lastUsedPaymentMethods?: LastPaymentMethod;
    localeCompare: LocaleContextProps['localeCompare'];
    /** Translation key of the blocker error to surface when the delete is already known to be rejected while offline */
    deleteWorkspaceBlockedErrorKey?: DeleteWorkspaceBlockedErrorKey;
    currentUserAccountID: number;
    currentUserLogin: string | undefined;
    accountIDToLogin: Record<number, string>;
};

/**
 * Delete the workspace
 */
function deleteWorkspace(params: DeleteWorkspaceActionParams) {
    const {
        policies,
        policyID,
        activePolicyID,
        policyName,
        lastAccessedWorkspacePolicyID,
        policyCardFeeds,
        lastSelectedFeed,
        lastSelectedExpensifyCardFeed,
        reportsToArchive,
        transactionViolations,
        reimbursementAccountError,
        lastUsedPaymentMethods,
        localeCompare,
        personalPolicyID,
        deleteWorkspaceBlockedErrorKey,
        currentUserAccountID,
        currentUserLogin,
        accountIDToLogin,
    } = params;

    // Offline pre-flight guard: we already know locally the workspace has active Expensify Cards or Consolidated Travel Billing, so surface the error instead of queuing a delete that the backend will reject on reconnect.
    if (deleteWorkspaceBlockedErrorKey) {
        Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
            errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey(deleteWorkspaceBlockedErrorKey),
        });
        return;
    }

    const policy = policies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`];
    const filteredPolicies = Object.values(policies ?? {}).filter((p): p is Policy => p?.id !== policyID);
    const workspaceAccountID = policy?.policyAccountID;

    const optimisticData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.POLICY
            | typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER
            | typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS
            | typeof ONYXKEYS.COLLECTION.LAST_SELECTED_FEED
            | typeof ONYXKEYS.COLLECTION.LAST_SELECTED_EXPENSIFY_CARD_FEED
            | typeof ONYXKEYS.REIMBURSEMENT_ACCOUNT
            | typeof ONYXKEYS.NVP_ACTIVE_POLICY_ID
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS_DRAFTS
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
            | typeof ONYXKEYS.NVP_LAST_PAYMENT_METHOD
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                avatarURL: '',
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                errors: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${workspaceAccountID}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${workspaceAccountID}`,
            value: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${policyID}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.LAST_SELECTED_EXPENSIFY_CARD_FEED}${policyID}`,
            value: null,
        },
        ...(!hasActiveGroupPolicies(filteredPolicies, true)
            ? [
                  {
                      onyxMethod: Onyx.METHOD.MERGE,
                      key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                      value: {
                          errors: null,
                      },
                  },
              ]
            : []),
    ];

    // Restore the old report stateNum and statusNum
    const failureData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.REIMBURSEMENT_ACCOUNT
            | typeof ONYXKEYS.COLLECTION.POLICY
            | typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER
            | typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS
            | typeof ONYXKEYS.COLLECTION.LAST_SELECTED_FEED
            | typeof ONYXKEYS.COLLECTION.LAST_SELECTED_EXPENSIFY_CARD_FEED
            | typeof ONYXKEYS.NVP_ACTIVE_POLICY_ID
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.NVP_LAST_PAYMENT_METHOD
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
            value: {
                errors: reimbursementAccountError ?? null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                avatarURL: policy?.avatarURL,
                pendingAction: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${workspaceAccountID}`,
            value: policyCardFeeds ?? null,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${workspaceAccountID}`,
            value: {pendingAction: null},
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${policyID}`,
            value: lastSelectedFeed ?? null,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.LAST_SELECTED_EXPENSIFY_CARD_FEED}${policyID}`,
            value: lastSelectedExpensifyCardFeed ?? null,
        },
    ];

    if (policyID === activePolicyID) {
        // The new default has to pass the same rule every create flow uses to pick a destination, or those flows would ignore it
        const mostRecentlyCreatedEligiblePolicy = Object.values(policies ?? {})
            .filter((p) => p?.id !== activePolicyID && PolicyUtils.canCreateReportOnPolicy(p, currentUserLogin))
            .sort((policyA, policyB) => localeCompare(policyB?.created ?? '', policyA?.created ?? ''))
            .at(0);

        const newActivePolicyID = mostRecentlyCreatedEligiblePolicy?.id ?? personalPolicyID;

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_ACTIVE_POLICY_ID,
            value: newActivePolicyID ?? null,
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_ACTIVE_POLICY_ID,
            value: activePolicyID,
        });
    }

    const finallyData: Array<OnyxUpdate<never>> = [];
    const currentTime = DateUtils.getDBTime();
    const reportIDToOptimisticCloseReportActionID: Record<string, string> = {};
    for (const report of reportsToArchive) {
        const {reportID, ownerAccountID, oldPolicyName} = report ?? {};
        const isInvoiceReceiverReport = report?.invoiceReceiver && 'policyID' in report.invoiceReceiver && report.invoiceReceiver.policyID === policyID;
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                ...(!isInvoiceReceiverReport && {
                    oldPolicyName: policy?.name,
                    policyName: '',
                }),
                isPinned: false,
            },
        });

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`,
            value: {
                private_isArchived: currentTime,
            },
        });

        optimisticData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS_DRAFTS}${reportID}`,
            value: null,
        });

        // Add closed actions to all chat reports linked to this policy
        // Announce & admin chats have FAKE owners, but expense chats w/ users do have owners.
        let emailClosingReport: string = CONST.POLICY.OWNER_EMAIL_FAKE;
        if (!!ownerAccountID && ownerAccountID !== CONST.POLICY.OWNER_ACCOUNT_ID_FAKE) {
            emailClosingReport = accountIDToLogin[ownerAccountID] ?? '';
        }
        const optimisticClosedReportAction = ReportUtils.buildOptimisticClosedReportAction(emailClosingReport, policyName, currentUserAccountID, CONST.REPORT.ARCHIVE_REASON.POLICY_DELETED);
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [optimisticClosedReportAction.reportActionID]: optimisticClosedReportAction,
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                oldPolicyName,
                policyName: report?.policyName,
                isPinned: report?.isPinned,
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`,
            value: {
                private_isArchived: null,
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [optimisticClosedReportAction.reportActionID]: null,
            },
        });

        reportIDToOptimisticCloseReportActionID[reportID] = optimisticClosedReportAction.reportActionID;

        for (const transactionViolationKey of Object.keys(transactionViolations ?? {})) {
            const transactionViolation = transactionViolations?.[transactionViolationKey];
            const transactionID = transactionViolationKey.slice(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS.length);
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
                value: transactionViolation?.filter((violation) => violation.type !== CONST.VIOLATION_TYPES.VIOLATION) ?? null,
            });
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
                value: transactionViolation ?? null,
            });
        }
    }

    for (const paymentMethodKey of Object.keys(lastUsedPaymentMethods ?? {})) {
        const lastUsedPaymentMethod = lastUsedPaymentMethods?.[paymentMethodKey];

        if (typeof lastUsedPaymentMethod === 'string' || !lastUsedPaymentMethod) {
            continue;
        }

        if (lastUsedPaymentMethod?.iou?.name === policyID) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.NVP_LAST_PAYMENT_METHOD,
                value: {
                    [paymentMethodKey]: {
                        iou: {
                            name: policyID !== lastUsedPaymentMethod?.lastUsed?.name ? lastUsedPaymentMethod?.lastUsed?.name : '',
                        },
                        lastUsed: {
                            name: policyID !== lastUsedPaymentMethod?.lastUsed?.name ? lastUsedPaymentMethod?.lastUsed?.name : '',
                        },
                    },
                },
            });

            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.NVP_LAST_PAYMENT_METHOD,
                value: {
                    [paymentMethodKey]: {
                        iou: {
                            name: lastUsedPaymentMethod?.iou?.name,
                        },
                        lastUsed: {
                            name: lastUsedPaymentMethod?.iou?.name,
                        },
                    },
                },
            });
        }
    }
    const apiParams: DeleteWorkspaceParams = {policyID, reportIDToOptimisticCloseReportActionID: JSON.stringify(reportIDToOptimisticCloseReportActionID)};

    API.write(WRITE_COMMANDS.DELETE_WORKSPACE, apiParams, {optimisticData, finallyData, failureData});

    // Reset the lastAccessedWorkspacePolicyID
    if (policyID === lastAccessedWorkspacePolicyID) {
        updateLastAccessedWorkspace(undefined);
    }
}

type ArchivePolicyActionParams = {
    policyID: string;
    policyName?: string;
};

function archivePolicy(params: ArchivePolicyActionParams) {
    const {policyID, policyName} = params;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                archivedDate: DateUtils.getDBTime(),
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                errors: null,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                archivedDate: null,
                pendingAction: null,
                errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                pendingAction: null,
            },
        },
    ];

    const apiParams: ArchivePolicyParams = {policyID};

    API.write(WRITE_COMMANDS.ARCHIVE_POLICY, apiParams, {optimisticData, failureData, successData});

    Log.info(`[ArchivePolicy] Archived policy ${policyName} (${policyID})`);
}

function queueBulkArchivePolicy(policyIDs: string[]) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [];

    for (const policyID of policyIDs) {
        const key = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key,
            value: {
                archivedDate: DateUtils.getDBTime(),
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                errors: null,
            },
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key,
            value: {
                archivedDate: null,
                pendingAction: null,
                errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
            },
        });
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key,
            value: {
                pendingAction: null,
            },
        });
    }

    const apiParams: QueueBulkArchivePolicyParams = {policyIDList: policyIDs.join(',')};

    API.write(WRITE_COMMANDS.QUEUE_BULK_ARCHIVE_POLICY, apiParams, {optimisticData, failureData, successData});
}

type UnarchivePolicyActionParams = {
    policyID: string;
    policyName?: string;

    /** The policy's current archivedDate, restored if the request fails */
    archivedDate: string | undefined;
};

function unarchivePolicy(params: UnarchivePolicyActionParams) {
    const {policyID, policyName, archivedDate} = params;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                archivedDate: null,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                errors: null,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                archivedDate: archivedDate ?? null,
                pendingAction: null,
                errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                pendingAction: null,
            },
        },
    ];

    const apiParams: UnarchivePolicyParams = {policyID};

    API.write(WRITE_COMMANDS.UNARCHIVE_POLICY, apiParams, {optimisticData, failureData, successData});

    Log.info(`[UnarchivePolicy] Unarchived policy ${policyName} (${policyID})`);
}

/* Set the auto harvesting on a workspace. This goes in tandem with auto reporting. so when you enable/disable
 * harvesting, you are enabling/disabling auto reporting too.
 */
function setWorkspaceAutoHarvesting(policy: Policy, enabled: boolean, reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {}) {
    const policyID = policy.id;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                autoReporting: enabled,
                harvesting: {
                    // Auto-harvesting should never be on if auto reporting is set to manual (immediate with harvesting = false)
                    enabled: policy.autoReportingFrequency === CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE ? false : enabled,
                },
                pendingFields: {
                    autoReporting: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
                errorFields: {
                    autoReporting: null,
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                autoReporting: policy?.autoReporting ?? null,
                harvesting: policy?.harvesting ?? null,
                pendingFields: {
                    autoReporting: null,
                },
                errorFields: {
                    autoReporting: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workflowsDelayedSubmissionPage.autoReportingFrequencyErrorMessage'),
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                pendingFields: {
                    autoReporting: null,
                },
            },
        },
    ];

    const params: SetWorkspaceAutoHarvestingParams = {policyID, enabled, completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID};
    API.write(WRITE_COMMANDS.SET_WORKSPACE_AUTO_HARVESTING, params, withReviewWorkspaceSettingsTaskData({optimisticData, failureData, successData}, reviewWorkspaceSettingsTaskData));
}

function setWorkspaceAutoReportingFrequency(
    policyID: string,
    frequency: ValueOf<typeof CONST.POLICY.AUTO_REPORTING_FREQUENCIES>,
    policy: OnyxEntry<Policy>,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const wasPolicyOnManualReporting = PolicyUtils.getCorrectedAutoReportingFrequency(policy) === CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                // Recall that the "daily" and "manual" frequencies don't actually exist in Onyx or the DB (see PolicyUtils.getCorrectedAutoReportingFrequency)
                autoReportingFrequency: frequency === CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL ? CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE : frequency,
                pendingFields: {autoReportingFrequency: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},

                // To set the frequency to "manual", we really must set it to "immediate" with harvesting disabled
                ...(frequency === CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL && {
                    harvesting: {
                        enabled: false,
                    },
                }),

                // If the policy was on manual reporting before, and now will be auto-reported,
                // then we must re-enable harvesting
                ...(wasPolicyOnManualReporting &&
                    frequency !== CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL && {
                        harvesting: {
                            enabled: true,
                        },
                    }),
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                autoReportingFrequency: policy?.autoReportingFrequency ?? null,
                harvesting: policy?.harvesting ?? null,
                pendingFields: {autoReportingFrequency: null},
                errorFields: {autoReportingFrequency: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workflowsDelayedSubmissionPage.autoReportingFrequencyErrorMessage')},
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                pendingFields: {autoReportingFrequency: null},
            },
        },
    ];

    const params: SetWorkspaceAutoReportingFrequencyParams = {policyID, frequency, completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID};
    API.write(
        WRITE_COMMANDS.SET_WORKSPACE_AUTO_REPORTING_FREQUENCY,
        params,
        withReviewWorkspaceSettingsTaskData({optimisticData, failureData, successData}, reviewWorkspaceSettingsTaskData),
    );
}

/**
 * Set who absorbs FX conversion costs on cross-border global reimbursements (true = company, false = employee).
 */
function setWorkspaceCurrencyConversionFeesPreference(policyID: string, shouldPreferCompany: boolean, currentPreference: Policy['globalReimbursementFXPreferCompany']) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                globalReimbursementFXPreferCompany: shouldPreferCompany,
                pendingFields: {globalReimbursementFXPreferCompany: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                globalReimbursementFXPreferCompany: currentPreference ?? null,
                pendingFields: {globalReimbursementFXPreferCompany: null},
                errorFields: {globalReimbursementFXPreferCompany: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workflowsCurrencyConversionFeesPage.errorMessage')},
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                pendingFields: {globalReimbursementFXPreferCompany: null},
            },
        },
    ];

    const params: SetGlobalReimbursementFXPreferenceParams = {policyID, preferCompany: shouldPreferCompany};
    API.write(WRITE_COMMANDS.SET_GLOBAL_REIMBURSEMENT_FX_PREFERENCE, params, {optimisticData, failureData, successData});
}

/**
 * Turn collecting employee deposit account details on or off. Like Classic, this only flips the flag and leaves the
 * workspace's reimbursement countries untouched.
 */
function toggleCollectDepositAccounts(policyID: string, enabled: boolean, currentIsCollectDepositAccountsEnabled: Policy['isCollectDepositAccountsEnabled']) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isCollectDepositAccountsEnabled: enabled,
                pendingFields: {isCollectDepositAccountsEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                errorFields: {isCollectDepositAccountsEnabled: null},
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isCollectDepositAccountsEnabled: currentIsCollectDepositAccountsEnabled ?? null,
                pendingFields: {isCollectDepositAccountsEnabled: null},
                errorFields: {isCollectDepositAccountsEnabled: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                pendingFields: {isCollectDepositAccountsEnabled: null},
            },
        },
    ];

    const params: ToggleCollectDepositAccountsParams = {policyID, enabled};
    API.write(WRITE_COMMANDS.TOGGLE_COLLECT_DEPOSIT_ACCOUNTS, params, {optimisticData, failureData, successData});
}

/**
 * Replace the countries a workspace collects employee deposit accounts for. The server never removes a country the
 * workspace has a withdrawal account in, so callers should keep that country in the list.
 */
function setReimbursementCountries(policyID: string, countryISOs: string[], currentCountries: NonNullable<Policy['reimbursement']>['countries']) {
    // A country waiting to be deleted is already gone for the user, so selecting it again adds it back
    const currentCountryISOs = PolicyUtils.getReimbursementCountryISOs(currentCountries);
    const addedCountryISOs = countryISOs.filter((countryISO) => !currentCountryISOs.includes(countryISO));
    const removedCountryISOs = currentCountryISOs.filter((countryISO) => !countryISOs.includes(countryISO));

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                reimbursement: {
                    countries: {
                        ...Object.fromEntries(addedCountryISOs.map((countryISO) => [countryISO, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}])),
                        ...Object.fromEntries(removedCountryISOs.map((countryISO) => [countryISO, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}])),
                    },
                },
                errorFields: {reimbursementCountries: null},
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                reimbursement: {
                    countries: {
                        ...Object.fromEntries(addedCountryISOs.map((countryISO) => [countryISO, null])),
                        ...Object.fromEntries(removedCountryISOs.map((countryISO) => [countryISO, {pendingAction: null}])),
                    },
                },
                errorFields: {reimbursementCountries: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workflowsPage.businessBankAccountCountriesError')},
            },
        },
    ];

    // Removed countries are deleted rather than having their pendingAction cleared, because this runs after the
    // response deletes them and clearing a field would add the country back as an empty object.
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                reimbursement: {
                    countries: {
                        ...Object.fromEntries(addedCountryISOs.map((countryISO) => [countryISO, {pendingAction: null}])),
                        ...Object.fromEntries(removedCountryISOs.map((countryISO) => [countryISO, null])),
                    },
                },
            },
        },
    ];

    const params: SetReimbursementCountriesParams = {policyID, countryISOList: countryISOs.join(',')};
    API.write(WRITE_COMMANDS.SET_REIMBURSEMENT_COUNTRIES, params, {optimisticData, failureData, successData});
}

function setWorkspaceAutoReportingOffset(
    policyID: string,
    autoReportingOffset: AutoReportingOffset,
    currentAutoReportingOffset: AutoReportingOffset | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
    autoReportingOffsetSecondSemiMonthly?: AutoReportingOffset,
    currentAutoReportingOffsetSecondSemiMonthly?: AutoReportingOffset,
) {
    const hasSecondOffset = autoReportingOffsetSecondSemiMonthly !== undefined;
    const value = JSON.stringify({autoReportingOffset, ...(hasSecondOffset && {autoReportingOffsetSecondSemiMonthly})});

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                autoReportingOffset,
                ...(hasSecondOffset && {autoReportingOffsetSecondSemiMonthly}),
                pendingFields: {
                    autoReportingOffset: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    ...(hasSecondOffset && {autoReportingOffsetSecondSemiMonthly: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}),
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                autoReportingOffset: currentAutoReportingOffset ?? null,
                ...(hasSecondOffset && {autoReportingOffsetSecondSemiMonthly: currentAutoReportingOffsetSecondSemiMonthly ?? null}),
                pendingFields: {autoReportingOffset: null, ...(hasSecondOffset && {autoReportingOffsetSecondSemiMonthly: null})},
                errorFields: {autoReportingOffset: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workflowsDelayedSubmissionPage.autoReportingFrequencyErrorMessage')},
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                pendingFields: {autoReportingOffset: null, ...(hasSecondOffset && {autoReportingOffsetSecondSemiMonthly: null})},
            },
        },
    ];

    const params: SetWorkspaceAutoReportingMonthlyOffsetParams = {policyID, value, completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID};
    API.write(
        WRITE_COMMANDS.SET_WORKSPACE_AUTO_REPORTING_MONTHLY_OFFSET,
        params,
        withReviewWorkspaceSettingsTaskData({optimisticData, failureData, successData}, reviewWorkspaceSettingsTaskData),
    );
}

function setWorkspaceTimezone(policyID: string, timeZone: string, currentTimeZone: Policy['timeZone']) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                timeZone,
                pendingFields: {timeZone: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                errorFields: {timeZone: null},
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                timeZone: currentTimeZone ?? null,
                pendingFields: {timeZone: null},
                errorFields: {timeZone: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.editor.timezoneErrorMessage')},
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                pendingFields: {timeZone: null},
            },
        },
    ];

    const params: UpdatePolicyTimezoneParams = {policyID, policyTimezone: timeZone};

    API.write(WRITE_COMMANDS.UPDATE_POLICY_TIMEZONE, params, {optimisticData, successData, failureData});
}

function setWorkspaceApprovalMode(
    policy: OnyxEntry<Policy>,
    approver: string,
    approvalMode: ValueOf<typeof CONST.POLICY.APPROVAL_MODE>,
    currentUserAccountID: number,
    currentUserEmail: string,
    isTrackIntentUser: boolean | undefined,
    rules: OnyxCollection<Rule>,
    additionalData?: SetWorkspaceApprovalModeAdditionalData,
) {
    if (!policy) {
        return;
    }

    const policyID = policy.id;
    const value = {
        approver,
        approvalMode,
    };
    const updatedPolicy = {
        ...(policy ?? {}),
        ...value,
    } as OnyxEntry<Policy>;

    const optimisticMembersState: OnyxCollectionInputValue<PolicyEmployee> = {};

    if (approvalMode === CONST.POLICY.APPROVAL_MODE.OPTIONAL) {
        for (const employeeEmail of Object.keys(policy?.employeeList ?? {})) {
            const employee = policy?.employeeList?.[employeeEmail];
            const updates: Partial<PolicyEmployee> = {};

            if (employee?.submitsTo) {
                updates.submitsTo = policy?.owner;
            }
            if (employee?.forwardsTo) {
                updates.forwardsTo = '';
            }
            if (employee?.overLimitForwardsTo) {
                updates.overLimitForwardsTo = '';
            }

            if (Object.keys(updates).length > 0) {
                optimisticMembersState[employeeEmail] = updates;
            }
        }
    }

    const reportsOptimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [];
    const reportsFailureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [];
    const reportsSuccessData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [];
    const shouldUpdateNextSteps = additionalData?.transactionViolations != null && additionalData?.isASAPSubmitBetaEnabled !== undefined && additionalData?.personalDetailsList;

    // We want to toggle off preventSelfApproval when the user turns off Approvals and has preventSelfApproval enabled.
    const shouldResetPreventSelfApproval = approvalMode === CONST.POLICY.APPROVAL_MODE.OPTIONAL && !!policy?.preventSelfApproval;
    if (shouldUpdateNextSteps) {
        const {transactionViolations, isASAPSubmitBetaEnabled} = additionalData;
        const resolvedTransactionViolations: OnyxCollection<TransactionViolations> = transactionViolations ?? {};
        const affectedReports = ReportUtils.getAllPolicyReports(policyID).filter(
            (report) => !!report && ReportUtils.isExpenseReport(report) && report?.statusNum === CONST.REPORT.STATUS_NUM.SUBMITTED,
        );

        for (const report of affectedReports) {
            const reportID = report?.reportID;

            if (!reportID) {
                continue;
            }

            const hasViolations = ReportUtils.hasViolations(
                reportID,
                resolvedTransactionViolations,
                currentUserAccountID,
                currentUserEmail,
                undefined,
                undefined,
                report,
                PersonalDetailsUtils.getLoginByAccountID(report.ownerAccountID, additionalData.personalDetailsList),
                updatedPolicy,
            );
            const optimisticNextStep = buildOptimisticNextStep({
                report,
                policy: updatedPolicy,
                currentUserAccountIDParam: currentUserAccountID,
                currentUserEmailParam: currentUserEmail,
                hasViolations,
                isASAPSubmitBetaEnabled,
                predictedNextStatus: report?.statusNum ?? CONST.REPORT.STATUS_NUM.SUBMITTED,
                isTrackIntentUser,
                rules,
                personalDetailsByLogins: additionalData.personalDetailsByLogins,
            });

            reportsOptimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
                value: {
                    nextStep: optimisticNextStep,
                    pendingFields: {
                        nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            });
            reportsSuccessData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
                value: {
                    pendingFields: {
                        nextStep: null,
                    },
                },
            });
            reportsFailureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
                value: {
                    nextStep: report.nextStep ?? null,
                    pendingFields: {
                        nextStep: null,
                    },
                },
            });
        }
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.RULE | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                ...value,
                pendingFields: {
                    approvalMode: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    ...(shouldResetPreventSelfApproval && {preventSelfApproval: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}),
                },
                employeeList: optimisticMembersState,
                ...(shouldResetPreventSelfApproval && {preventSelfApproval: false}),
            },
        },
    ];
    if (reportsOptimisticData.length > 0) {
        optimisticData.push(...reportsOptimisticData);
    }

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.RULE | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                approver: policy?.approver,
                approvalMode: policy?.approvalMode,
                pendingFields: {approvalMode: null, ...(shouldResetPreventSelfApproval && {preventSelfApproval: policy?.pendingFields?.preventSelfApproval ?? null})},
                errorFields: {approvalMode: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workflowsApproverPage.genericErrorMessage')},
                employeeList: policy?.employeeList,
                ...(shouldResetPreventSelfApproval && {preventSelfApproval: policy?.preventSelfApproval}),
            },
        },
    ];
    if (reportsFailureData.length > 0) {
        failureData.push(...reportsFailureData);
    }

    if (approvalMode === CONST.POLICY.APPROVAL_MODE.OPTIONAL && rules) {
        for (const [ruleKey, rule] of Object.entries(rules)) {
            // The rules collection holds every kind of rule, so only the approval workflow ones are removed here.
            // Expense default rules on the same policy have nothing to do with approvals and have to survive.
            if (!rule || rule.scope !== CONST.RULES.SCOPE.POLICY || rule.scopeID !== policyID || !isApprovalWorkflowRule(rule)) {
                continue;
            }
            const ruleID = ruleKey.slice(ONYXKEYS.COLLECTION.RULE.length);
            optimisticData.push({onyxMethod: Onyx.METHOD.SET, key: `${ONYXKEYS.COLLECTION.RULE}${ruleID}`, value: null});
            failureData.push({onyxMethod: Onyx.METHOD.SET, key: `${ONYXKEYS.COLLECTION.RULE}${ruleID}`, value: rule});
        }
    }
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                pendingFields: {
                    approvalMode: null,
                    ...(shouldResetPreventSelfApproval && {preventSelfApproval: null}),
                },
            },
        },
    ];
    if (reportsSuccessData.length > 0) {
        successData.push(...reportsSuccessData);
    }

    if (approvalMode === CONST.POLICY.APPROVAL_MODE.OPTIONAL) {
        const params: DisablePolicyApprovalsParams = {
            policyID,
        };
        API.write(WRITE_COMMANDS.DISABLE_POLICY_APPROVALS, params, {optimisticData, failureData, successData});
    } else {
        const params: SetWorkspaceApprovalModeParams = {
            policyID,
            value: JSON.stringify({
                ...value,
                // This property should now be set to false for all Collect policies
                isAutoApprovalEnabled: false,
            }),
        };
        // eslint-disable-next-line rulesdir/no-multiple-api-calls
        API.write(WRITE_COMMANDS.SET_WORKSPACE_APPROVAL_MODE, params, {optimisticData, failureData, successData});
    }

    // Drop cached bill search snapshots that are not mounted so returning to them fetches results for the new policy approval mode.
    if (!getIsOffline() && policy.approvalMode !== approvalMode) {
        evictBillSearchSnapshots();
    }
}

function setWorkspacePayer(policyID: string, reimburserEmail: string, currentReimburser: string | undefined) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                reimburser: reimburserEmail,
                achAccount: {reimburser: reimburserEmail},
                errorFields: {reimburser: null},
                pendingFields: {reimburser: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                errorFields: {reimburser: null},
                pendingFields: {reimburser: null},
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                reimburser: currentReimburser ?? null,
                achAccount: {reimburser: currentReimburser ?? null},
                errorFields: {reimburser: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workflowsPayerPage.genericErrorMessage')},
                pendingFields: {reimburser: null},
            },
        },
    ];

    const params: SetWorkspacePayerParams = {policyID, reimburserEmail};

    API.write(WRITE_COMMANDS.SET_WORKSPACE_PAYER, params, {optimisticData, failureData, successData});
}

function clearPolicyErrorField(policyID: string | undefined, fieldName: string) {
    if (!policyID) {
        return;
    }
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {errorFields: {[fieldName]: null}});
}

function clearQBOErrorField(policyID: string | undefined, fieldName: string) {
    if (!policyID) {
        return;
    }
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {connections: {quickbooksOnline: {config: {errorFields: {[fieldName]: null}}}}});
}

function clearQBDErrorField(policyID: string | undefined, fieldName: string) {
    if (!policyID) {
        return;
    }
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {connections: {quickbooksDesktop: {config: {errorFields: {[fieldName]: null}}}}});
}

function clearXeroErrorField(policyID: string | undefined, fieldName: string) {
    if (!policyID) {
        return;
    }
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {connections: {xero: {config: {errorFields: {[fieldName]: null}}}}});
}

function clearNetSuiteErrorField(policyID: string | undefined, fieldName: string) {
    if (!policyID) {
        return;
    }
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {connections: {netsuite: {options: {config: {errorFields: {[fieldName]: null}}}}}});
}

function clearNetSuitePendingField(policyID: string, fieldName: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {connections: {netsuite: {options: {config: {pendingFields: {[fieldName]: null}}}}}});
}

function removeNetSuiteCustomFieldByIndex(allRecords: NetSuiteCustomSegment[] | NetSuiteCustomList[], policyID: string, importCustomField: string, valueIndex: number) {
    // We allow multiple custom list records with the same internalID. Hence it is safe to remove by index.
    const filteredRecords = allRecords.filter((_, index) => index !== Number(valueIndex));
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        connections: {
            netsuite: {
                options: {
                    config: {
                        syncOptions: {
                            [importCustomField]: filteredRecords,
                        },
                    },
                },
            },
        },
    });
}

function clearSageIntacctErrorField(policyID: string | undefined, fieldName: string) {
    if (!policyID) {
        return;
    }
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {connections: {intacct: {config: {errorFields: {[fieldName]: null}}}}});
}

function clearNetSuiteAutoSyncErrorField(policyID: string | undefined) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {connections: {netsuite: {config: {errorFields: {autoSync: null}}}}});
}

function clearQuickbooksOnlineAutoSyncErrorField(policyID: string | undefined) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {connections: {quickbooksOnline: {config: {errorFields: {autoSync: null}}}}});
}

function setWorkspaceReimbursement({
    policyID,
    reimbursementChoice,
    bankAccountID,
    reimburserEmail,
    accountNumber,
    addressName,
    bankName,
    state,
    bankCurrency,
    lastPaymentMethod,
    shouldUpdateLastPaymentMethod,
    currentReimbursementChoice,
    currentAchAccount,
    currentIsCollectDepositAccountsEnabled,
    currentReimbursementCountries,
    bankAccountList = {},
}: SetWorkspaceReimbursementActionParams) {
    const lastUsedPaymentMethod = typeof lastPaymentMethod === 'string' ? lastPaymentMethod : lastPaymentMethod?.expense?.name;
    const isForABA = bankAccountID !== undefined && !!bankAccountList?.[bankAccountID]?.accountData?.additionalData?.isForABA;
    const shouldClearBankAccountID = reimbursementChoice === CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO;

    // The caller omits bankCurrency on the Payments toggle and upgrade flows, so reuse the stored currency only when the
    // same account is being saved again. For a different account, merge null to clear the old currency instead of keeping it.
    let optimisticBankCurrency: string | null | undefined = bankCurrency;
    if (optimisticBankCurrency === undefined && currentAchAccount?.bankCurrency) {
        optimisticBankCurrency = currentAchAccount.bankAccountID === bankAccountID ? currentAchAccount.bankCurrency : null;
    }

    // Expensify can't pay from an ABA account, so the server saves it under reimbursement.countries instead of as the achAccount
    const optimisticAchAccount = isForABA
        ? undefined
        : {reimburser: reimburserEmail, bankAccountID, accountNumber, addressName, bankName, state, ...(optimisticBankCurrency !== undefined && {bankCurrency: optimisticBankCurrency})};

    const oldBankAccountID = Object.keys(bankAccountList ?? {}).find((accountID) => {
        const account = bankAccountList?.[accountID];
        return account?.accountData?.policyIDs?.includes(policyID);
    });

    // A bank account can list the workspace in its policyIDs while the workspace itself points at another account,
    // so the selection is only redundant when the workspace's own bank account is the selected one too.
    if (!shouldClearBankAccountID && oldBankAccountID !== undefined && String(bankAccountID) === oldBankAccountID && currentAchAccount?.bankAccountID === bankAccountID) {
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.BANK_ACCOUNT_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                reimbursementChoice,
                isLoadingWorkspaceReimbursement: true,
                reimburser: reimburserEmail,
                achAccount: shouldClearBankAccountID ? null : optimisticAchAccount,
                errorFields: {reimbursementChoice: null},
                pendingFields: {reimbursementChoice: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            },
        },
    ];

    if (!shouldClearBankAccountID && bankAccountID !== undefined && bankAccountList !== undefined) {
        const optimisticBankAccountList: NullishDeep<BankAccountList> = {};
        if (oldBankAccountID) {
            optimisticBankAccountList[oldBankAccountID] = {
                ...optimisticBankAccountList[oldBankAccountID],
                accountData: {
                    policyIDs: bankAccountList?.[oldBankAccountID]?.accountData?.policyIDs?.filter((id) => id !== policyID) ?? [],
                    additionalData: {policyID: null},
                },
            };
        }
        const currentPolicyIDs = bankAccountList?.[bankAccountID]?.accountData?.policyIDs ?? [];
        optimisticBankAccountList[bankAccountID] = {
            ...optimisticBankAccountList[bankAccountID],
            accountData: {
                policyIDs: [...new Set([...currentPolicyIDs, policyID])],
                additionalData: {policyID},
            },
        };

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.BANK_ACCOUNT_LIST,
            value: optimisticBankAccountList,
        });
    }

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.NVP_LAST_PAYMENT_METHOD>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isLoadingWorkspaceReimbursement: false,
                errorFields: {reimbursementChoice: null},
                pendingFields: {reimbursementChoice: null},
            },
        },
    ];

    // We're using setWorkspaceReimbursement in several places, not all of which require updating the last used payment method.
    if (!lastUsedPaymentMethod && shouldUpdateLastPaymentMethod) {
        successData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_LAST_PAYMENT_METHOD,
            value: {
                [policyID]: {
                    expense: {
                        name: CONST.IOU.PAYMENT_TYPE.VBBA,
                        bankAccountID,
                    },
                    lastUsed: {
                        name: CONST.IOU.PAYMENT_TYPE.VBBA,
                        bankAccountID,
                    },
                },
            },
        });
    }

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.BANK_ACCOUNT_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isLoadingWorkspaceReimbursement: false,
                reimbursementChoice: currentReimbursementChoice ?? null,
                achAccount: shouldClearBankAccountID
                    ? (currentAchAccount ?? null)
                    : {
                          reimburser: currentAchAccount?.reimburser ?? null,
                          bankAccountID: currentAchAccount?.bankAccountID ?? null,
                          accountNumber: currentAchAccount?.accountNumber ?? null,
                          addressName: currentAchAccount?.addressName ?? null,
                          bankName: currentAchAccount?.bankName ?? null,
                          state: currentAchAccount?.state ?? null,
                          ...(optimisticBankCurrency !== undefined && {bankCurrency: currentAchAccount?.bankCurrency ?? null}),
                      },
                errorFields: {reimbursementChoice: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                pendingFields: {reimbursementChoice: null},
            },
        },
    ];

    if (!shouldClearBankAccountID && bankAccountID !== undefined && bankAccountList !== undefined) {
        const failureBankAccountList: NullishDeep<BankAccountList> = {};
        if (oldBankAccountID) {
            failureBankAccountList[oldBankAccountID] = {
                ...failureBankAccountList[oldBankAccountID],
                accountData: {
                    policyIDs: bankAccountList?.[oldBankAccountID]?.accountData?.policyIDs ?? [],
                    additionalData: {policyID: bankAccountList?.[oldBankAccountID]?.accountData?.additionalData?.policyID ?? null},
                },
            };
        }
        failureBankAccountList[bankAccountID] = {
            ...failureBankAccountList[bankAccountID],
            accountData: {
                policyIDs: bankAccountList?.[bankAccountID]?.accountData?.policyIDs ?? [],
                additionalData: {policyID: bankAccountList?.[bankAccountID]?.accountData?.additionalData?.policyID ?? null},
            },
        };
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.BANK_ACCOUNT_LIST,
            value: failureBankAccountList,
        });
    }

    // Turning payments off also stops collecting employee bank details and clears the reimbursement countries
    if (shouldClearBankAccountID) {
        const optimisticBankAccountList: NullishDeep<BankAccountList> = {};
        const failureBankAccountList: NullishDeep<BankAccountList> = {};

        // Incomplete setups can link a workspace without an ACH account or a policyIDs entry.
        // Clear both association forms without detaching other workspaces that use the same account.
        for (const [accountID, account] of Object.entries(bankAccountList ?? {})) {
            const policyIDs = account?.accountData?.policyIDs;
            const isLinkedToWorkspace = policyIDs?.includes(policyID);
            const isSetupForWorkspace = account?.accountData?.additionalData?.policyID === policyID;
            if (!isLinkedToWorkspace && !isSetupForWorkspace) {
                continue;
            }

            optimisticBankAccountList[accountID] = {
                accountData: {
                    ...(isLinkedToWorkspace ? {policyIDs: policyIDs?.filter((id) => id !== policyID)} : {}),
                    ...(isSetupForWorkspace ? {additionalData: {policyID: null}} : {}),
                },
            };
            failureBankAccountList[accountID] = {
                accountData: {
                    ...(isLinkedToWorkspace ? {policyIDs} : {}),
                    ...(isSetupForWorkspace ? {additionalData: {policyID}} : {}),
                },
            };
        }

        if (Object.keys(optimisticBankAccountList).length > 0) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.BANK_ACCOUNT_LIST,
                value: optimisticBankAccountList,
            });
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.BANK_ACCOUNT_LIST,
                value: failureBankAccountList,
            });
        }

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {isCollectDepositAccountsEnabled: false, reimbursement: {countries: null}},
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isCollectDepositAccountsEnabled: currentIsCollectDepositAccountsEnabled ?? null,
                reimbursement: {countries: currentReimbursementCountries ?? null},
            },
        });
    }

    const params: SetWorkspaceReimbursementParams = {
        policyID,
        reimbursementChoice,
        bankAccountID: shouldClearBankAccountID ? 0 : bankAccountID,
    };

    API.write(WRITE_COMMANDS.SET_WORKSPACE_REIMBURSEMENT, params, {optimisticData, failureData, successData});
}

function leaveWorkspace(currentUserAccountID: number, currentUserEmail: string, policy: OnyxEntry<Policy>) {
    if (!policy) {
        return;
    }
    const workspaceChats = ReportUtils.getAllWorkspaceReports(policy.id);

    const optimisticData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_METADATA | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS>
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`,
            value: {
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                employeeList: {
                    [currentUserEmail]: {
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.REPORT_METADATA | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`,
            value: null,
        },
    ];
    const failureData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS | typeof ONYXKEYS.COLLECTION.REPORT_METADATA | typeof ONYXKEYS.COLLECTION.REPORT>
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`,
            value: {
                pendingAction: policy?.pendingAction ?? null,
                employeeList: {
                    [currentUserEmail]: {
                        errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.people.error.genericRemove'),
                    },
                },
            },
        },
    ];

    const currentTime = DateUtils.getDBTime();
    const pendingChatMembers = ReportUtils.getPendingChatMembers([currentUserAccountID], [], CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

    for (const report of workspaceChats) {
        if (!report?.reportID) {
            continue;
        }

        const parentReport = ReportUtils.getRootParentReport({report});
        const reportToCheckOwner = isEmptyObject(parentReport) ? report : parentReport;

        if (ReportUtils.isPolicyExpenseChat(report) && !ReportUtils.isReportOwner(reportToCheckOwner)) {
            // Use merge instead of set to avoid deleting the report too quickly, which could cause a brief "not found" page to appear.
            // The remaining parts of the report object will be removed after the API call is successful.
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${report?.reportID}`,
                value: {
                    reportID: null,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
                    participants: {
                        [currentUserAccountID]: {
                            notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN,
                        },
                    },
                },
            });

            // Ensure that any remaining data is removed upon successful completion, even if the server sends a report removal response.
            // This is done to prevent the removal update from lingering in the applyHTTPSOnyxUpdates function.
            successData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${report?.reportID}`,
                value: null,
            });

            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${report?.reportID}`,
                value: report,
            });
        } else {
            optimisticData.push(
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${report?.reportID}`,
                    value: {
                        statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
                        stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                        oldPolicyName: policy?.name ?? '',
                        isPinned: false,
                    },
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${report?.reportID}`,
                    value: {
                        pendingChatMembers,
                    },
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report?.reportID}`,
                    value: {
                        private_isArchived: currentTime,
                    },
                },
            );

            // Restore archived flag on failure
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report?.reportID}`,
                value: {
                    private_isArchived: null,
                },
            });
            successData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${report?.reportID}`,
                value: {
                    pendingChatMembers: null,
                },
            });
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${report?.reportID}`,
                value: {
                    pendingChatMembers: null,
                },
            });
        }
    }

    const params: LeavePolicyParams = {
        policyID: policy.id,
        email: currentUserEmail,
    };
    API.write(WRITE_COMMANDS.LEAVE_POLICY, params, {optimisticData, successData, failureData});
}

function queueBulkLeavePolicy(currentUserEmail: string, policies: Array<Pick<Policy, 'id' | 'pendingAction'>>) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [];

    for (const policy of policies) {
        const key = `${ONYXKEYS.COLLECTION.POLICY}${policy.id}` as const;
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key,
            value: {
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                employeeList: {
                    [currentUserEmail]: {
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    },
                },
            },
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key,
            value: {
                pendingAction: policy.pendingAction ?? null,
                employeeList: {
                    [currentUserEmail]: {
                        errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.people.error.genericRemove'),
                    },
                },
            },
        });
    }

    const params: QueueBulkLeavePolicyParams = {policyIDList: policies.map((policy) => policy.id).join(',')};

    // No successData, because the backend removes the workspaces that were left once the queued job runs.
    API.write(WRITE_COMMANDS.QUEUE_BULK_LEAVE_POLICY, params, {optimisticData, failureData});
}

function addBillingCardAndRequestPolicyOwnerChange(
    policy: OnyxEntry<Policy>,
    currentUserAccountID: number,
    currentUserEmail: string,
    cardData: {
        cardNumber: string;
        cardYear: string;
        cardMonth: string;
        cardCVV: string;
        addressName: string;
        addressZip: string;
        currency: ValueOf<typeof CONST.PAYMENT_CARD_CURRENCY>;
    },
    source?: string,
) {
    const policyID = policy?.id;
    if (!policyID) {
        return;
    }

    const {cardNumber, cardYear, cardMonth, cardCVV, addressName, addressZip, currency} = cardData;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                errorFields: null,
                isLoading: true,
                isChangeOwnerSuccessful: false,
                isChangeOwnerFailed: false,
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isLoading: false,
                isChangeOwnerSuccessful: true,
                isChangeOwnerFailed: false,
                owner: currentUserEmail,
                ownerAccountID: currentUserAccountID,
                ...getOwnerChangePayerSuccessData(policy, currentUserEmail),
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isLoading: false,
                isChangeOwnerSuccessful: false,
                isChangeOwnerFailed: true,
            },
        },
    ];

    if (CONST.SCA_CURRENCIES.has(currency)) {
        const params: AddPaymentCardParams = {
            cardNumber,
            cardYear,
            cardMonth,
            cardCVV,
            addressName,
            addressZip,
            currency,
            isP2PDebitCard: false,
        };
        PaymentMethods.addPaymentCardSCA(params, source);
    } else {
        const params: AddBillingCardAndRequestWorkspaceOwnerChangeParams = {
            policyID,
            cardNumber,
            cardYear,
            cardMonth,
            cardCVV,
            addressName,
            addressZip,
            currency,
        };

        API.write(WRITE_COMMANDS.ADD_BILLING_CARD_AND_REQUEST_WORKSPACE_OWNER_CHANGE, params, {optimisticData, successData, failureData});
    }
}

/**
 * Properly updates the nvp_privateStripeCustomerID onyx data for 3DS payment
 *
 */
function verifySetupIntentAndRequestPolicyOwnerChange(policy: OnyxEntry<Policy>, currentUserAccountID: number, currentUserEmail: string, source?: string) {
    const policyID = policy?.id;
    if (!policyID) {
        return;
    }

    PaymentMethods.prepareCardAuthentication(source);
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                errorFields: null,
                isLoading: true,
                isChangeOwnerSuccessful: false,
                isChangeOwnerFailed: false,
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.VERIFY_3DS_SUBSCRIPTION_SOURCE | typeof ONYXKEYS.VERIFY_3DS_SUBSCRIPTION_IS_RETRY_PAYMENT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isLoading: false,
                isChangeOwnerSuccessful: true,
                isChangeOwnerFailed: false,
                owner: currentUserEmail,
                ownerAccountID: currentUserAccountID,
                ...getOwnerChangePayerSuccessData(policy, currentUserEmail),
            },
        },
        ...PaymentMethods.getVerify3dsSubscriptionSourceData(source),
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isLoading: false,
                isChangeOwnerSuccessful: false,
                isChangeOwnerFailed: true,
            },
        },
    ];
    API.write(WRITE_COMMANDS.VERIFY_SETUP_INTENT_AND_REQUEST_POLICY_OWNER_CHANGE, {accountID: currentUserAccountID, policyID}, {optimisticData, successData, failureData});
}

/**
 * Optimistically create a chat for each member of the workspace, creates both optimistic and success data for onyx.
 *
 * @returns - object with onyxSuccessData, onyxOptimisticData, and optimisticReportIDs (map login to reportID)
 */
function createPolicyExpenseChats({
    policyID,
    invitedEmailsToAccountIDs,
    currentUser,
    reportActionsList,
    hasOutstandingChildRequest = false,
    notificationPreference = CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN,
    doesPersonalDetailExistByAccountID,
}: CreatePolicyExpenseChatsParams): WorkspaceMembersChats {
    const {accountID: currentUserAccountID, displayName: currentUserDisplayName, email: currentUserEmail, avatar: currentUserAvatar} = currentUser;
    const workspaceMembersChats: WorkspaceMembersChats = {
        onyxSuccessData: [],
        onyxOptimisticData: [],
        onyxFailureData: [],
        reportCreationData: {},
    };

    // Built once so inviting many members doesn't scan every report for each invitee
    const policyExpenseChatsByOwnerAccountID = ReportUtils.getPolicyExpenseChatsByOwnerAccountID(policyID);

    for (const email of Object.keys(invitedEmailsToAccountIDs)) {
        const accountID = invitedEmailsToAccountIDs[email];
        const cleanAccountID = Number(accountID);
        const login = PhoneNumber.addSMSDomainIfPhoneNumber(email);

        const oldChat = policyExpenseChatsByOwnerAccountID.get(cleanAccountID);

        // If the chat already exists, we don't want to create a new one - just make sure it's not archived
        if (oldChat) {
            workspaceMembersChats.reportCreationData[login] = {
                reportID: oldChat.reportID,
            };
            workspaceMembersChats.onyxOptimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${oldChat.reportID}`,
                value: {
                    stateNum: CONST.REPORT.STATE_NUM.OPEN,
                    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                },
            });
            workspaceMembersChats.onyxOptimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${oldChat.reportID}`,
                value: {
                    private_isArchived: null,
                },
            });
            const currentTime = DateUtils.getDBTime();
            const reportActions = reportActionsList?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${oldChat.reportID}`] ?? {};
            for (const action of Object.values(reportActions)) {
                if (action.actionName !== CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                    continue;
                }
                workspaceMembersChats.onyxOptimisticData.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${action.childReportID}`,
                    value: {
                        private_isArchived: null,
                    },
                });
                workspaceMembersChats.onyxFailureData.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${action.childReportID}`,
                    value: {
                        private_isArchived: currentTime,
                    },
                });
            }
            continue;
        }
        const optimisticReport = ReportUtils.buildOptimisticChatReport({
            participantList: [currentUserAccountID, cleanAccountID],
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            policyID,
            ownerAccountID: cleanAccountID,
            notificationPreference,
            currentUserAccountID,
        });

        // Set correct notification preferences: visible for the submitter, hidden for others until there's activity
        if (optimisticReport.participants) {
            optimisticReport.participants[cleanAccountID] = {
                ...optimisticReport.participants[cleanAccountID],
                notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
            };
        }
        const optimisticCreatedAction = ReportUtils.buildOptimisticCreatedReportAction({
            emailCreatingAction: login,
            currentUserDisplayName,
            currentUserEmail,
            currentUserAvatar,
            currentUserAccountID,
        });

        workspaceMembersChats.reportCreationData[login] = {
            reportID: optimisticReport.reportID,
            reportActionID: optimisticCreatedAction.reportActionID,
        };

        workspaceMembersChats.onyxOptimisticData.push(
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticReport.reportID}`,
                value: {
                    ...optimisticReport,
                    pendingFields: {
                        createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    },
                    hasOutstandingChildRequest,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${optimisticReport.reportID}`,
                value: {
                    isOptimisticReport: true,
                    pendingChatMembers: [
                        {
                            accountID: accountID.toString(),
                            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                        },
                    ],
                },
            },
        );
        workspaceMembersChats.onyxOptimisticData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticReport.reportID}`,
            value: {[optimisticCreatedAction.reportActionID]: optimisticCreatedAction},
        });

        workspaceMembersChats.onyxSuccessData.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticReport.reportID}`,
                value: {
                    pendingFields: {
                        createChat: null,
                    },
                    errorFields: {
                        createChat: null,
                    },
                    participants: {
                        [accountID]: doesPersonalDetailExistByAccountID[accountID] ? {} : null,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${optimisticReport.reportID}`,
                value: {
                    isOptimisticReport: false,
                    pendingChatMembers: null,
                },
            },
        );
        workspaceMembersChats.onyxSuccessData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticReport.reportID}`,
            value: {[optimisticCreatedAction.reportActionID]: {pendingAction: null}},
        });

        workspaceMembersChats.onyxFailureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${optimisticReport.reportID}`,
            value: {
                isLoadingInitialReportActions: false,
            },
        });

        workspaceMembersChats.onyxFailureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticReport.reportID}`,
            value: {
                errorFields: {
                    createChat: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('report.genericCreateReportFailureMessage'),
                },
            },
        });
    }
    return workspaceMembersChats;
}

/**
 * Updates a workspace avatar image
 */
function updateWorkspaceAvatar(policyID: string, currentAvatarURL: string | undefined, file: File | CustomRNImageManipulatorResult) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                avatarURL: file.uri,
                originalFileName: file.name,
                errorFields: {
                    avatarURL: null,
                },
                pendingFields: {
                    avatarURL: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        },
    ];
    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                pendingFields: {
                    avatarURL: null,
                },
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                avatarURL: currentAvatarURL,
            },
        },
    ];

    const params: UpdateWorkspaceAvatarParams = {
        policyID,
        file,
    };

    API.write(WRITE_COMMANDS.UPDATE_WORKSPACE_AVATAR, params, {optimisticData, finallyData, failureData});
}

/**
 * Deletes the avatar image for the workspace
 */
function deleteWorkspaceAvatar(policyID: string, currentAvatarURL: string, currentOriginalFileName: string | undefined) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                pendingFields: {
                    avatarURL: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
                errorFields: {
                    avatarURL: null,
                },
                avatarURL: '',
                originalFileName: null,
            },
        },
    ];
    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                pendingFields: {
                    avatarURL: null,
                },
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                avatarURL: currentAvatarURL,
                originalFileName: currentOriginalFileName,
                errorFields: {
                    avatarURL: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('avatarWithImagePicker.deleteWorkspaceError'),
                },
            },
        },
    ];

    const params: DeleteWorkspaceAvatarParams = {policyID};

    API.write(WRITE_COMMANDS.DELETE_WORKSPACE_AVATAR, params, {optimisticData, finallyData, failureData});
}

function updatePolicyRulesDocument(policyID: string, file: FileObject, currentDocumentURL: string | undefined) {
    const isPDF = file.type === 'application/pdf' || splitExtensionFromFileName(file.name ?? '').fileExtension.toLowerCase() === 'pdf';
    if (!isPDF) {
        Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
            errorFields: {rulesDocumentURL: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('attachmentPicker.notAllowedExtension')},
        });
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                rulesDocumentURL: file.uri,
                errorFields: {
                    rulesDocumentURL: null,
                },
                pendingFields: {
                    rulesDocumentURL: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        },
    ];
    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                pendingFields: {
                    rulesDocumentURL: null,
                },
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                rulesDocumentURL: currentDocumentURL ?? '',
                errorFields: {rulesDocumentURL: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
            },
        },
    ];

    const params: UpdatePolicyRulesDocumentParams = {
        policyID,
        file,
    };

    API.write(WRITE_COMMANDS.UPDATE_POLICY_RULES_DOCUMENT, params, {optimisticData, finallyData, failureData});
}

function deletePolicyRulesDocument(policyID: string, currentDocumentURL: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                rulesDocumentURL: '',
                errorFields: {
                    rulesDocumentURL: null,
                },
                pendingFields: {
                    rulesDocumentURL: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        },
    ];
    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                pendingFields: {
                    rulesDocumentURL: null,
                },
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                rulesDocumentURL: currentDocumentURL,
                errorFields: {rulesDocumentURL: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
            },
        },
    ];

    const params: DeletePolicyRulesDocumentParams = {policyID};

    API.write(WRITE_COMMANDS.DELETE_POLICY_RULES_DOCUMENT, params, {optimisticData, finallyData, failureData});
}

/**
 * Clear error and pending fields for the workspace avatar
 */
function clearAvatarErrors(policyID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        errorFields: {
            avatarURL: null,
        },
        pendingFields: {
            avatarURL: null,
        },
    });
}

type UpdateGeneralSettingsGovernmentRateOptions = {
    /** Country whose government mileage rates to enable for a shared (EUR) currency, set in the same request */
    governmentRateCountry?: string;
    /** Reference rates used to copy the country's rates optimistically while the request is in flight */
    governmentMileageRates?: GovernmentMileageRate[];
};

/**
 * Optimistically update the general settings. Set the general settings as pending until the response succeeds.
 * If the response fails set a general error message. Clear the error message when updating.
 */
function updateGeneralSettings(
    policy: OnyxEntry<Policy>,
    name: string,
    currencyValue?: string,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
    {governmentRateCountry, governmentMileageRates = []}: UpdateGeneralSettingsGovernmentRateOptions = {},
) {
    if (!policy?.id) {
        return;
    }

    const distanceUnit = PolicyUtils.getDistanceRateCustomUnit(policy);
    const customUnitID = distanceUnit?.customUnitID;
    const currency = currencyValue ?? policy?.outputCurrency ?? CONST.CURRENCY.USD;

    const currencyPendingAction = currency !== policy?.outputCurrency ? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE : undefined;
    const namePendingAction = name !== policy?.name ? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE : undefined;

    const currentRates = distanceUnit?.rates ?? {};
    const optimisticRates: Record<string, Rate> = {};
    const finallyRates: Record<string, Partial<Rate>> = {};
    const failureRates: Record<string, Partial<Rate>> = {};

    if (customUnitID) {
        for (const rateID of Object.keys(currentRates)) {
            optimisticRates[rateID] = {
                ...currentRates[rateID],
                pendingFields: {currency: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                currency,
            };
            finallyRates[rateID] = {
                pendingFields: {currency: null},
            };
            failureRates[rateID] = {
                currency: currentRates[rateID].currency,
                errorFields: {currency: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
            };
        }
    }

    // Enabling government rate auto-update and copying the new country's reference rates rides on this request, so the
    // whole currency change stays a single API call. The server applies the same copy when it saves the currency. EUR needs
    // the chosen country, and every other supported currency maps to one country, so the rates are filtered by currency.
    const shouldCopyGovernmentRates =
        !!governmentRateCountry || (!!policy.shouldAutoUpdateGovernmentDistanceRates && currencyPendingAction !== undefined && !!getGovernmentRateCountryForCurrency(currency));
    const governmentRateAutoUpdateData = shouldCopyGovernmentRates
        ? buildOnyxDataForGovernmentRateAutoUpdate(policy, true, governmentMileageRates, currency, governmentRateCountry)
        : undefined;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            // We use SET because it's faster than merge and avoids a race condition when setting the currency and navigating the user to the Bank account page in confirmCurrencyChangeAndHideModal
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`,
            value: {
                ...policy,

                pendingFields: {
                    ...policy.pendingFields,
                    ...(namePendingAction !== undefined && {name: namePendingAction}),
                    ...(currencyPendingAction !== undefined && {outputCurrency: currencyPendingAction}),
                },

                // Clear errorFields in case the user didn't dismiss the general settings error
                errorFields: {
                    name: null,
                    outputCurrency: null,
                },
                name,
                outputCurrency: currency,
                // The server clears the stored government rate country whenever the currency changes, so mirror that here
                ...(currencyPendingAction !== undefined && {autoUpdateGovernmentRateCountry: governmentRateCountry ?? null}),
                ...(customUnitID && {
                    customUnits: {
                        ...policy.customUnits,
                        [customUnitID]: {
                            ...distanceUnit,
                            rates: optimisticRates,
                        },
                    },
                }),
            },
        },
        ...(governmentRateAutoUpdateData?.onyxData.optimisticData ?? []),
    ];
    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`,
            value: {
                pendingFields: {
                    name: null,
                    outputCurrency: null,
                },
                ...(customUnitID && {
                    customUnits: {
                        [customUnitID]: {
                            rates: finallyRates,
                        },
                    },
                }),
            },
        },
    ];
    // The builder's successData only applies to a successful response. finallyData also runs after a failure, so putting
    // it there would merge pendingAction clears back under the rate IDs the failure data just deleted.
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [...(governmentRateAutoUpdateData?.onyxData.successData ?? [])];

    const errorFields: Policy['errorFields'] = {
        name: namePendingAction && ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.editor.genericFailureMessage'),
    };

    if (!errorFields.name && currencyPendingAction) {
        errorFields.outputCurrency = ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.editor.genericFailureMessage');
    }

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`,
            value: {
                errorFields,
                name: policy.name,
                outputCurrency: policy.outputCurrency,
                // Restore the government rate country that the optimistic currency change cleared
                ...(currencyPendingAction !== undefined && {autoUpdateGovernmentRateCountry: policy.autoUpdateGovernmentRateCountry ?? null}),
                ...(customUnitID && {
                    customUnits: {
                        [customUnitID]: {
                            ...distanceUnit,
                            rates: failureRates,
                        },
                    },
                }),
            },
        },
        ...(governmentRateAutoUpdateData?.onyxData.failureData ?? []),
    ];

    const params: UpdateWorkspaceGeneralSettingsParams = {
        policyID: policy.id,
        workspaceName: name,
        currency,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
        // The server mirrors this copy through its own SetWorkspaceDistanceAutoUpdate call, so send the client-side
        // optimistic rate IDs to keep the persisted rates consistent with the optimistic Onyx state.
        ...(governmentRateCountry && {governmentRateCountry}),
        ...(Object.keys(governmentRateAutoUpdateData?.optimisticRateIDs ?? {}).length > 0 && {
            optimisticRateIDs: JSON.stringify(governmentRateAutoUpdateData?.optimisticRateIDs),
        }),
    };

    const persistedRequests = PersistedRequests.getAll();
    const createWorkspaceRequestChangedIndex = persistedRequests.findIndex(
        (request) => request.data?.policyID === policy.id && request.command === WRITE_COMMANDS.CREATE_WORKSPACE && request.data?.policyName !== name,
    );

    const createWorkspaceRequest = persistedRequests.at(createWorkspaceRequestChangedIndex);
    if (createWorkspaceRequest && createWorkspaceRequestChangedIndex !== -1) {
        const workspaceRequest = {
            ...createWorkspaceRequest,
            data: {
                ...createWorkspaceRequest.data,
                policyName: name,
            },
        };
        Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
            name,
        });

        PersistedRequests.update(createWorkspaceRequestChangedIndex, workspaceRequest);
        return;
    }

    API.write(
        WRITE_COMMANDS.UPDATE_WORKSPACE_GENERAL_SETTINGS,
        params,
        withReviewWorkspaceSettingsTaskData({optimisticData, successData, finallyData, failureData}, reviewWorkspaceSettingsTaskData),
    );
}

function updateWorkspaceDescription(policyID: string, description: string, currentDescription: string | undefined, reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {}) {
    if (description === currentDescription) {
        return;
    }
    const parsedDescription = ReportUtils.getParsedComment(description, {policyID});

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                description: parsedDescription,
                pendingFields: {
                    description: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
                errorFields: {
                    description: null,
                },
            },
        },
    ];
    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                pendingFields: {
                    description: null,
                },
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                errorFields: {
                    description: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.editor.genericFailureMessage'),
                },
            },
        },
    ];

    const params: UpdateWorkspaceDescriptionParams = {
        policyID,
        description: parsedDescription,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.UPDATE_WORKSPACE_DESCRIPTION, params, withReviewWorkspaceSettingsTaskData({optimisticData, finallyData, failureData}, reviewWorkspaceSettingsTaskData));
}

function updateWorkspaceClientID(policyID: string, clientID: string, currentClientID: string | undefined) {
    if (clientID === currentClientID) {
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                clientID,
                pendingFields: {
                    clientID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
                errorFields: {
                    clientID: null,
                },
            },
        },
    ];
    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                pendingFields: {
                    clientID: null,
                },
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                clientID: currentClientID,
                errorFields: {
                    clientID: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.editor.genericFailureMessage'),
                },
            },
        },
    ];

    const params: UpdateWorkspaceClientIDParams = {
        policyID,
        clientID,
    };

    API.write(WRITE_COMMANDS.UPDATE_WORKSPACE_CLIENT_ID, params, {
        optimisticData,
        finallyData,
        failureData,
    });
}

function updateAddress(policyID: string, newAddress: CompanyAddress) {
    const parameters: UpdatePolicyAddressParams = {
        policyID,
        addressStreet: newAddress.addressStreet,
        addressStreet2: newAddress.addressStreet2 ?? '',
        city: newAddress.city,
        country: newAddress.country,
        state: newAddress.state,
        zipCode: newAddress.zipCode,
    };

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                address: newAddress,
                pendingFields: {
                    address: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        },
    ];

    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                address: newAddress,
                pendingFields: {
                    address: null,
                },
            },
        },
    ];

    API.write(WRITE_COMMANDS.UPDATE_POLICY_ADDRESS, parameters, {
        optimisticData,
        finallyData,
    });
}

/**
 * Removes an error after trying to delete a workspace
 */
function clearDeleteWorkspaceError(policyID: string | undefined) {
    if (!policyID) {
        return;
    }

    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        pendingAction: null,
        errors: null,
    });
}

/**
 * Removes the workspace after failure to create.
 */
function removeWorkspace(policyID: string) {
    Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, null);
}

/**
 * Dismisses the errors on a workspace based on its pending action
 */
function dismissWorkspaceError(policyID: string, pendingAction: PendingAction | undefined) {
    if (pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
        clearDeleteWorkspaceError(policyID);
        return;
    }

    if (pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD) {
        removeWorkspace(policyID);
        return;
    }

    clearErrors(policyID);
}

function setDuplicateWorkspaceData(data: Partial<DuplicateWorkspace>) {
    Onyx.merge(ONYXKEYS.DUPLICATE_WORKSPACE, {...data});
}

function clearDuplicateWorkspace() {
    Onyx.set(ONYXKEYS.DUPLICATE_WORKSPACE, {});
}

type BuildPolicyDataKeys =
    | typeof ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY
    | typeof ONYXKEYS.COLLECTION.POLICY
    | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
    | typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE
    | typeof ONYXKEYS.COLLECTION.REPORT
    | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
    | typeof ONYXKEYS.COLLECTION.POLICY_DRAFTS
    | typeof ONYXKEYS.NVP_ACTIVE_POLICY_ID
    | typeof ONYXKEYS.NVP_INTRO_SELECTED
    | typeof ONYXKEYS.NVP_ONBOARDING
    | typeof ONYXKEYS.COLLECTION.REPORT_DRAFT
    | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES
    | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES_DRAFT
    | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS
    | typeof ONYXKEYS.PERSONAL_DETAILS_LIST;

function getRoleForNewWorkspaceMember(isSubmitWorkspace: boolean, makeMeAdmin: boolean): ValueOf<typeof CONST.POLICY.ROLE> {
    if (isSubmitWorkspace) {
        return CONST.POLICY.ROLE.EDITOR;
    }
    return makeMeAdmin ? CONST.POLICY.ROLE.ADMIN : CONST.POLICY.ROLE.USER;
}

function getRoleForCallerOnNewPolicy(isSubmitWorkspace: boolean, makeMeAdmin: boolean, policyOwnerEmail: string, currentUserEmail: string): ValueOf<typeof CONST.POLICY.ROLE> | undefined {
    if (isSubmitWorkspace) {
        return CONST.POLICY.ROLE.EDITOR;
    }
    // Caller is not on the workspace when creating it for a different owner without keeping admin.
    if (policyOwnerEmail && policyOwnerEmail !== currentUserEmail && !makeMeAdmin) {
        return undefined;
    }
    return CONST.POLICY.ROLE.ADMIN;
}

function getApprovalModeForNewWorkspace(
    isSubmitWorkspace: boolean,
    shouldEnableWorkflowsByDefault: boolean,
    engagementChoice?: OnboardingPurpose,
): ValueOf<typeof CONST.POLICY.APPROVAL_MODE> {
    if (isSubmitWorkspace) {
        return CONST.POLICY.APPROVAL_MODE.ADVANCED;
    }
    if (shouldEnableWorkflowsByDefault && engagementChoice !== CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE) {
        return CONST.POLICY.APPROVAL_MODE.BASIC;
    }
    return CONST.POLICY.APPROVAL_MODE.OPTIONAL;
}

type NewWorkspaceWorkflowsOptions = {
    /** If the workspace type is submit */
    isSubmitWorkspace: boolean;

    /** The workspace type being created */
    workspaceType?: ValueOf<typeof CONST.POLICY.TYPE>;

    /** Explicit pick from the workspace creation feature map, when the flow offers one */
    workflowsFeatureEnabled?: boolean;

    /** The account level onboarding choice */
    introSelectedChoice?: OnboardingPurpose;

    /** The choice passed for this creation */
    engagementChoice?: OnboardingPurpose;
};

/**
 * Determines whether workflows feature is enabled by default on a workspace
 */
function shouldEnableWorkflowsByDefaultForNewWorkspace({
    isSubmitWorkspace,
    workspaceType,
    workflowsFeatureEnabled,
    introSelectedChoice,
    engagementChoice,
}: NewWorkspaceWorkflowsOptions): boolean {
    if (workflowsFeatureEnabled !== undefined) {
        return workflowsFeatureEnabled;
    }
    if (isSubmitWorkspace) {
        return true;
    }
    if (workspaceType === CONST.POLICY.TYPE.CORPORATE && engagementChoice === CONST.ONBOARDING_CHOICES.MANAGE_TEAM && introSelectedChoice === CONST.ONBOARDING_CHOICES.ADMIN) {
        return false;
    }
    if (engagementChoice === CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE || engagementChoice === CONST.ONBOARDING_CHOICES.TRACK_PERSONAL) {
        return false;
    }
    return (
        !engagementChoice ||
        engagementChoice === CONST.ONBOARDING_CHOICES.MANAGE_TEAM ||
        engagementChoice === CONST.ONBOARDING_CHOICES.LOOKING_AROUND ||
        isTrackOnboardingChoice(engagementChoice)
    );
}

/**
 * Builds the default title report field (`fieldList`) used when seeding a new policy.
 */
function buildDefaultTitleFieldList(pendingFields?: Record<string, PendingAction>): Policy['fieldList'] {
    return {
        [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: {
            defaultValue: CONST.POLICY.DEFAULT_REPORT_NAME_PATTERN,
            type: CONST.POLICY.DEFAULT_FIELD_LIST_TYPE,
            target: CONST.POLICY.DEFAULT_FIELD_LIST_TARGET,
            name: CONST.POLICY.DEFAULT_FIELD_LIST_NAME,
            fieldID: CONST.POLICY.FIELDS.FIELD_LIST_TITLE,
            deletable: true,
            orderWeight: 0,
            values: [],
            keys: [],
            externalIDs: [],
            disabledOptions: [],
            isTax: false,
            ...(pendingFields ? {pendingFields} : {}),
        },
    };
}

/** Shared creation defaults; selected copy settings override these for duplicates. */
function buildDefaultPolicySettings() {
    return {
        autoReporting: true,
        created: DateUtils.getDBTime(),
        areCategoriesEnabled: true,
        areReportFieldsEnabled: false,
        areConnectionsEnabled: false,
        areExpensifyCardsEnabled: false,
        areInvoicesEnabled: false,
        areRulesEnabled: false,
        arePerDiemRatesEnabled: false,
        defaultBillable: false,
        defaultReimbursable: true,
        disabledFields: {defaultBillable: true, reimbursable: false},
        requiresCategory: true,
        fieldList: buildDefaultTitleFieldList(),
        ...buildOptimisticMccGroup().optimisticData,
    };
}

/**
 * Generates onyx data for creating a new workspace
 *
 * @param [policyOwner] the account to make the owner of the policy, when it isn't the current user
 * @param [makeMeAdmin] leave the calling account as an admin on the policy
 * @param [policyName] custom policy name we will use for created workspace
 * @param [policyID] custom policy id we will use for created workspace
 * @param [expenseReportId] Optional, Purpose of using application selected by user in guided setup flow
 * @param [engagementChoice] Purpose of using application selected by user in guided setup flow
 * @param [currency] Optional, selected currency for the workspace
 * @param [file] Optional, avatar file for workspace
 * @param [shouldAddOnboardingTasks] whether to add onboarding tasks to the workspace
 */
function buildPolicyData(options: BuildPolicyDataOptions): OnyxData<BuildPolicyDataKeys> & {params: CreateWorkspaceParams} {
    const {
        policyOwner,
        makeMeAdmin = false,
        policyName,
        policyID = generatePolicyID(),
        expenseReportId,
        engagementChoice,
        currency,
        file,
        shouldAddOnboardingTasks = true,
        conciergeChat,
        companySize,
        userReportedIntegration,
        userReportedIntegrationName,
        isAnnualSubscription = false,
        featuresMap,
        adminParticipant,
        hasOutstandingChildRequest = true,
        introSelected,
        activePolicy,
        currentUserAccountIDParam,
        currentUserEmailParam,
        shouldAddGuideWelcomeMessage = true,
        onboardingPurposeSelected,
        shouldCreateControlPolicy = false,
        type,
        isSelfTourViewed,
        delegateAccountID,
        hasOwnedPaidPolicy,
        personalTrackGoal,
    } = options;

    const {customUnits, customUnitID, customUnitRateID, outputCurrency} = buildOptimisticDistanceRateCustomUnits(currency);

    const policyOwnerEmail = policyOwner?.email ?? '';
    const ownerAccountID = policyOwner?.accountID ?? currentUserAccountIDParam;

    const {
        adminsChatReportID,
        adminsChatData,
        adminsReportActionData,
        adminsCreatedReportActionID,
        expenseChatReportID,
        expenseChatData,
        expenseReportActionData,
        expenseCreatedReportActionID,
        pendingChatMembers,
    } = ReportUtils.buildOptimisticWorkspaceChats(policyID, policyName, currentUserAccountIDParam, currentUserEmailParam, expenseReportId, hasOwnedPaidPolicy, engagementChoice, type);

    // When creating a workspace for a different owner without keeping admin, the caller is not added to the workspace.
    // Skip writing the admins/expense chat reports into the caller's Onyx so they don't appear in the LHN.
    const shouldOptimisticallyAddChatsForCaller = !(policyOwnerEmail && policyOwnerEmail !== currentUserEmailParam && !makeMeAdmin);

    const optimisticCategoriesData = buildOptimisticPolicyCategories(policyID, Object.values(CONST.POLICY.DEFAULT_CATEGORIES));
    const optimisticMccGroupData = buildOptimisticMccGroup();

    const isSubmitWorkspace = type === CONST.POLICY.TYPE.SUBMIT;
    const shouldEnableWorkflowsByDefault =
        isSubmitWorkspace ||
        !engagementChoice ||
        engagementChoice === CONST.ONBOARDING_CHOICES.MANAGE_TEAM ||
        engagementChoice === CONST.ONBOARDING_CHOICES.LOOKING_AROUND ||
        isTrackOnboardingChoice(engagementChoice);
    const shouldSetCreatedPolicyAsActive = !activePolicy?.id || activePolicy?.type === CONST.POLICY.TYPE.PERSONAL;

    // Determine workspace type based on selected features or user reported integration
    const isCorporateFeature = featuresMap?.some((feature) => !feature.enabledByDefault && feature.enabled && feature.requiresUpdate) ?? false;
    const isCorporateIntegration = userReportedIntegration && (CONST.POLICY.CONNECTIONS.CORPORATE as readonly string[]).includes(userReportedIntegration);

    const workspaceType = type ?? (isCorporateFeature || isCorporateIntegration || shouldCreateControlPolicy || isAnnualSubscription ? CONST.POLICY.TYPE.CORPORATE : CONST.POLICY.TYPE.TEAM);

    const isWorkflowFeatureEnabled = shouldEnableWorkflowsByDefaultForNewWorkspace({
        isSubmitWorkspace,
        workspaceType,
        workflowsFeatureEnabled: featuresMap?.find((feature) => feature.id === CONST.POLICY.MORE_FEATURES.ARE_WORKFLOWS_ENABLED)?.enabled,
        introSelectedChoice: introSelected?.choice,
        engagementChoice,
    });

    const areDistanceRatesEnabled = isSubmitWorkspace || !!featuresMap?.find((feature) => feature.id === CONST.POLICY.MORE_FEATURES.ARE_DISTANCE_RATES_ENABLED && feature.enabled);

    // WARNING: The data below should be kept in sync with the API so we create the policy with the correct configuration.
    const optimisticData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.POLICY
            | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.POLICY_DRAFTS
            | typeof ONYXKEYS.NVP_ACTIVE_POLICY_ID
            | typeof ONYXKEYS.NVP_INTRO_SELECTED
            | typeof ONYXKEYS.NVP_ONBOARDING
            | typeof ONYXKEYS.COLLECTION.REPORT_DRAFT
            | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES
            | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES_DRAFT
            | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                ...buildDefaultPolicySettings(),
                id: policyID,
                type: workspaceType,
                name: policyName,
                role: getRoleForCallerOnNewPolicy(isSubmitWorkspace, makeMeAdmin, policyOwnerEmail, currentUserEmailParam),
                owner: policyOwnerEmail || currentUserEmailParam,
                ownerAccountID,
                outputCurrency,
                // Match the backend's persisted default for USD Control workspaces so offline creation uses the same eReceipt setting.
                ...(workspaceType === CONST.POLICY.TYPE.CORPORATE && outputCurrency === CONST.CURRENCY.USD ? {eReceipts: true} : {}),
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                approver: currentUserEmailParam,
                autoReportingFrequency: shouldEnableWorkflowsByDefault ? CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE : CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
                approvalMode: getApprovalModeForNewWorkspace(isSubmitWorkspace, shouldEnableWorkflowsByDefault, engagementChoice),
                harvesting: {
                    enabled: !shouldEnableWorkflowsByDefault,
                },
                reimbursementChoice:
                    isTrackOnboardingChoice(engagementChoice) || type === CONST.POLICY.TYPE.SUBMIT
                        ? CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO
                        : CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                customUnits,
                areCompanyCardsEnabled: !isSubmitWorkspace,
                areTagsEnabled: isSubmitWorkspace,
                areDistanceRatesEnabled,
                areWorkflowsEnabled: isWorkflowFeatureEnabled,
                areRulesEnabled: isPaidGroupPolicyByType(workspaceType),
                employeeList: {
                    ...(policyOwnerEmail && policyOwnerEmail !== currentUserEmailParam
                        ? {
                              [policyOwnerEmail]: {
                                  submitsTo: policyOwnerEmail,
                                  email: policyOwnerEmail,
                                  role: isSubmitWorkspace ? CONST.POLICY.ROLE.EDITOR : CONST.POLICY.ROLE.ADMIN,
                                  errors: {},
                              },
                          }
                        : {}),
                    ...(!policyOwnerEmail || policyOwnerEmail === currentUserEmailParam
                        ? {
                              [currentUserEmailParam]: {
                                  submitsTo: currentUserEmailParam,
                                  email: currentUserEmailParam,
                                  role: isSubmitWorkspace ? CONST.POLICY.ROLE.EDITOR : CONST.POLICY.ROLE.ADMIN,
                                  errors: {},
                              },
                          }
                        : {}),
                    ...(policyOwnerEmail && policyOwnerEmail !== currentUserEmailParam && makeMeAdmin
                        ? {
                              [currentUserEmailParam]: {
                                  submitsTo: policyOwnerEmail,
                                  email: currentUserEmailParam,
                                  role: getRoleForNewWorkspaceMember(isSubmitWorkspace, makeMeAdmin),
                                  errors: {},
                              },
                          }
                        : {}),
                    ...(adminParticipant?.participant.login
                        ? {
                              [adminParticipant.participant.login]: {
                                  submitsTo: policyOwnerEmail || currentUserEmailParam,
                                  email: adminParticipant.participant.login,
                                  role: CONST.POLICY.ROLE.ADMIN,
                                  errors: {},
                              },
                          }
                        : {}),
                },
                chatReportIDAdmins: makeMeAdmin ? adminsChatReportID.toString() : undefined,
                pendingFields: {
                    autoReporting: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    approvalMode: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    reimbursementChoice: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    name: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    outputCurrency: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    timeZone: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    address: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    description: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    type: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    areReportFieldsEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    customRules: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
                avatarURL: file?.uri,
                originalFileName: file?.name,
                fieldList: buildDefaultTitleFieldList({defaultValue: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, deletable: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}),
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${expenseChatReportID}`,
            value: {
                isOptimisticReport: true,
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_DRAFT}${expenseChatReportID}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_DRAFT}${adminsChatReportID}`,
            value: null,
        },
    ];

    if (shouldOptimisticallyAddChatsForCaller) {
        optimisticData.push(
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT}${adminsChatReportID}`,
                value: {
                    pendingFields: {
                        addWorkspaceRoom: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    },
                    ...adminsChatData,
                },
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${adminsChatReportID}`,
                value: {
                    pendingChatMembers,
                },
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${adminsChatReportID}`,
                value: adminsReportActionData,
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT}${expenseChatReportID}`,
                value: {
                    pendingFields: {
                        addWorkspaceRoom: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    },
                    ...expenseChatData,
                },
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseChatReportID}`,
                value: expenseReportActionData,
            },
        );
    }

    if (shouldSetCreatedPolicyAsActive) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.NVP_ACTIVE_POLICY_ID,
            value: policyID,
        });
    }

    const successData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.POLICY
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.NVP_ONBOARDING
            | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES
            | typeof ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY
            | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES_DRAFT
            | typeof ONYXKEYS.PERSONAL_DETAILS_LIST
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                pendingAction: null,
                pendingFields: {
                    autoReporting: null,
                    approvalMode: null,
                    reimbursementChoice: null,
                    name: null,
                    outputCurrency: null,
                    timeZone: null,
                    address: null,
                    description: null,
                    type: null,
                    areReportFieldsEnabled: null,
                    customRules: null,
                },
                ...optimisticMccGroupData.successData,
                fieldList: {
                    [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: {
                        pendingFields: {
                            defaultValue: null,
                            deletable: null,
                        },
                    },
                },
            },
        },
    ];

    if (shouldOptimisticallyAddChatsForCaller) {
        successData.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${adminsChatReportID}`,
                value: {
                    pendingFields: {
                        addWorkspaceRoom: null,
                    },
                    pendingAction: null,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${adminsChatReportID}`,
                value: {
                    isOptimisticReport: false,
                    pendingChatMembers: [],
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${adminsChatReportID}`,
                value: {
                    [adminsCreatedReportActionID]: {
                        pendingAction: null,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${expenseChatReportID}`,
                value: {
                    pendingFields: {
                        addWorkspaceRoom: null,
                    },
                    pendingAction: null,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${expenseChatReportID}`,
                value: {
                    isOptimisticReport: false,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseChatReportID}`,
                value: {
                    [expenseCreatedReportActionID]: {
                        pendingAction: null,
                    },
                },
            },
        );
    }

    const failureData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.POLICY
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.NVP_ACTIVE_POLICY_ID
            | typeof ONYXKEYS.NVP_INTRO_SELECTED
            | typeof ONYXKEYS.NVP_ONBOARDING
            | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES
            | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES_DRAFT
            | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS
            | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
            | typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE
            | typeof ONYXKEYS.PERSONAL_DETAILS_LIST
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                employeeList: null,
                owner: policyOwnerEmail || currentUserEmailParam,
                ownerAccountID,
                ...optimisticMccGroupData.failureData,
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT}${adminsChatReportID}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${adminsChatReportID}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseChatReportID}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseChatReportID}`,
            value: null,
        },
    ];

    if (shouldSetCreatedPolicyAsActive) {
        failureData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.NVP_ACTIVE_POLICY_ID,
            value: activePolicy?.id ?? null,
        });
    }

    if (optimisticCategoriesData.optimisticData) {
        optimisticData.push(...optimisticCategoriesData.optimisticData);
    }

    if (optimisticCategoriesData.failureData) {
        failureData.push(...optimisticCategoriesData.failureData);
    }

    if (optimisticCategoriesData.successData) {
        successData.push(...optimisticCategoriesData.successData);
    }

    // We need to clone the file to prevent non-indexable errors.
    const clonedFile = file ? createFile(file) : undefined;

    const features = featuresMap?.reduce<Record<string, boolean>>((acc, feature) => {
        acc[feature.id] = !!feature.enabled;
        return acc;
    }, {});

    const params: CreateWorkspaceParams = {
        policyID,
        adminsChatReportID,
        expenseChatReportID,
        ownerEmail: policyOwnerEmail,
        makeMeAdmin,
        policyName,
        type: workspaceType,
        adminsCreatedReportActionID,
        expenseCreatedReportActionID,
        customUnitID,
        customUnitRateID,
        engagementChoice,
        currency: outputCurrency,
        file: clonedFile,
        companySize,
        userReportedIntegration: userReportedIntegration ?? undefined,
        userReportedIntegrationName,
        features: features ? JSON.stringify(features) : undefined,
        shouldAddGuideWelcomeMessage,
        areDistanceRatesEnabled,
        personalTrackGoal,
    };

    if (introSelected !== undefined && (introSelected.choice === CONST.ONBOARDING_CHOICES.TEST_DRIVE_RECEIVER || !introSelected?.choice) && engagementChoice && shouldAddOnboardingTasks) {
        const {onboardingMessages} = getOnboardingMessages();
        const onboardingData = ReportUtils.prepareOnboardingOnyxData({
            introSelected,
            engagementChoice,
            onboardingMessage: onboardingMessages[engagementChoice],
            adminsChatReportID,
            onboardingPolicyID: policyID,
            onboardingPurposeSelected,
            companySize: companySize ?? getIntroSelectedCompanySize(introSelected),
            isSelfTourViewed,
            conciergeChat,
            delegateAccountID,
        });
        if (!onboardingData) {
            return {successData, optimisticData, failureData, params};
        }
        const {guidedSetupData, optimisticData: taskOptimisticData, successData: taskSuccessData, failureData: taskFailureData, optimisticConciergeReportActionID} = onboardingData;

        params.guidedSetupData = JSON.stringify(guidedSetupData);
        params.engagementChoice = engagementChoice;
        params.optimisticConciergeReportActionID = optimisticConciergeReportActionID;

        optimisticData.push(...taskOptimisticData);
        successData.push(...taskSuccessData);
        failureData.push(...taskFailureData);
    }

    // For test drive receivers, we want to complete the createWorkspace task in concierge, instead of #admin room
    if (introSelected?.choice === CONST.ONBOARDING_CHOICES.TEST_DRIVE_RECEIVER && introSelected.createWorkspace) {
        const createWorkspaceTaskReport = {reportID: introSelected.createWorkspace};
        const {
            optimisticData: optimisticCreateWorkspaceTaskData,
            successData: successCreateWorkspaceTaskData,
            failureData: failureCreateWorkspaceTaskData,
            // parentReportAction: not applicable here; delegateEmail: will be threaded in PR 15; buildOptimisticTaskReportAction falls back to module-level Onyx.connect value (https://github.com/Expensify/App/issues/66425)
        } = buildTaskData(createWorkspaceTaskReport, introSelected.createWorkspace, false, false, undefined, undefined);
        optimisticData.push(...optimisticCreateWorkspaceTaskData);
        successData.push(...successCreateWorkspaceTaskData);
        failureData.push(...failureCreateWorkspaceTaskData);
    }

    if (adminParticipant?.participant.login) {
        const employeeWorkspaceChat = createPolicyExpenseChats({
            policyID,
            invitedEmailsToAccountIDs: {[adminParticipant.participant.login]: adminParticipant.participant.accountID ?? CONST.DEFAULT_NUMBER_ID},
            currentUser: {accountID: currentUserAccountIDParam},
            // reportActionsList is intentionally omitted. See https://github.com/Expensify/App/pull/88312#issuecomment-4286942084
            reportActionsList: undefined,
            hasOutstandingChildRequest,
            doesPersonalDetailExistByAccountID: {[adminParticipant.participant.accountID ?? CONST.DEFAULT_NUMBER_ID]: adminParticipant.doesPersonalDetailExist},
        });
        params.memberData = JSON.stringify({
            accountID: Number(adminParticipant.participant.accountID),
            email: adminParticipant.participant.login,
            workspaceChatReportID: employeeWorkspaceChat.reportCreationData[adminParticipant.participant.login].reportID,
            workspaceChatCreatedReportActionID: employeeWorkspaceChat.reportCreationData[adminParticipant.participant.login].reportActionID,
            role: CONST.POLICY.ROLE.ADMIN,
        });
        optimisticData.push(...employeeWorkspaceChat.onyxOptimisticData);
        successData.push(...employeeWorkspaceChat.onyxSuccessData);
        failureData.push(...employeeWorkspaceChat.onyxFailureData);
    }

    return {successData, optimisticData, failureData, params};
}

function createWorkspace(options: CreateWorkspaceDataOptions): CreateWorkspaceParams {
    // Set default engagement choice if not provided
    const optionsWithDefaults = {
        engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
        ...options,
    };

    const {optimisticData, failureData, successData, params} = buildPolicyData(optionsWithDefaults);

    API.write(WRITE_COMMANDS.CREATE_WORKSPACE, params, {optimisticData, successData, failureData});

    // Publish a workspace created event if this is their first policy
    if (!options.hasActiveAdminPolicies) {
        const workspaceCreatedEvent = getWorkspaceCreatedAnalyticsEvent(optionsWithDefaults.engagementChoice, optionsWithDefaults.companySize, options.currentUserEmailParam);
        GoogleTagManager.publishEvent(workspaceCreatedEvent, options.currentUserAccountIDParam ?? CONST.DEFAULT_NUMBER_ID, options.currentUserEmailParam);
    }

    return params;
}

/**
 * Creates a draft workspace for various money request flows
 */
type CreateDraftWorkspaceParams = {
    introSelected: OnyxEntry<IntroSelected>;
    workspaceName: string;
    currentUserAccountID: number;
    currentUserEmail: string;
    currency: string | undefined;
    policyOwnerEmail?: string;
    makeMeAdmin?: boolean;
    policyID?: string;
    file?: File;
};

function createDraftWorkspace({
    introSelected,
    workspaceName,
    currentUserAccountID,
    currentUserEmail,
    currency,
    policyOwnerEmail = '',
    makeMeAdmin = false,
    policyID = generatePolicyID(),
    file,
}: CreateDraftWorkspaceParams): CreateWorkspaceParams {
    const {customUnits, customUnitID, customUnitRateID, outputCurrency} = buildOptimisticDistanceRateCustomUnits(currency);

    const {expenseChatData, adminsChatReportID, adminsCreatedReportActionID, expenseChatReportID, expenseCreatedReportActionID} = ReportUtils.buildOptimisticWorkspaceChats(
        policyID,
        workspaceName,
        currentUserAccountID,
        currentUserEmail,
    );

    const shouldEnableWorkflowsByDefault =
        !introSelected?.choice || introSelected.choice === CONST.ONBOARDING_CHOICES.MANAGE_TEAM || introSelected.choice === CONST.ONBOARDING_CHOICES.LOOKING_AROUND;

    const draftApprovalMode = shouldEnableWorkflowsByDefault ? CONST.POLICY.APPROVAL_MODE.BASIC : CONST.POLICY.APPROVAL_MODE.OPTIONAL;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY_DRAFTS | typeof ONYXKEYS.COLLECTION.REPORT_DRAFT | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES_DRAFT>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`,
            value: {
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
                name: workspaceName,
                role: CONST.POLICY.ROLE.ADMIN,
                owner: currentUserEmail,
                ownerAccountID: currentUserAccountID,
                outputCurrency,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                autoReporting: true,
                approver: currentUserEmail,
                autoReportingFrequency: shouldEnableWorkflowsByDefault ? CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE : CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
                harvesting: {
                    enabled: !shouldEnableWorkflowsByDefault,
                },
                approvalMode: draftApprovalMode,
                customUnits,
                areCategoriesEnabled: true,
                areWorkflowsEnabled: shouldEnableWorkflowsByDefault,
                areCompanyCardsEnabled: true,
                areTagsEnabled: false,
                areDistanceRatesEnabled: false,
                areReportFieldsEnabled: false,
                areConnectionsEnabled: false,
                areExpensifyCardsEnabled: false,
                employeeList: {
                    [currentUserEmail]: {
                        submitsTo: currentUserEmail,
                        email: currentUserEmail,
                        role: CONST.POLICY.ROLE.ADMIN,
                        errors: {},
                    },
                },
                chatReportIDAdmins: makeMeAdmin ? adminsChatReportID.toString() : undefined,
                pendingFields: {
                    autoReporting: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    approvalMode: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    reimbursementChoice: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
                defaultBillable: false,
                disabledFields: {defaultBillable: true, reimbursable: false},
                requiresCategory: true,
                defaultReimbursable: true,
                fieldList: buildDefaultTitleFieldList({defaultValue: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, deletable: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}),
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_DRAFT}${expenseChatReportID}`,
            value: expenseChatData,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES_DRAFT}${policyID}`,
            value: Object.values(CONST.POLICY.DEFAULT_CATEGORIES).reduce<Record<string, PolicyCategory>>((acc, category) => {
                acc[category] = {
                    name: category,
                    enabled: true,
                    errors: null,
                };
                return acc;
            }, {}),
        },
    ];

    // We need to clone the file to prevent non-indexable errors.
    const clonedFile = file ? createFile(file) : undefined;

    const params: CreateWorkspaceParams = {
        policyID,
        adminsChatReportID,
        expenseChatReportID,
        ownerEmail: policyOwnerEmail,
        makeMeAdmin,
        policyName: workspaceName,
        type: CONST.POLICY.TYPE.TEAM,
        adminsCreatedReportActionID,
        expenseCreatedReportActionID,
        customUnitID,
        customUnitRateID,
        currency: outputCurrency,
        file: clonedFile,
    };

    Onyx.update(optimisticData);

    return params;
}

function buildOptimisticDuplicatePolicy(
    sourcePolicy: Policy,
    policyOptions: DuplicatePolicyDataOptions & {distanceCustomUnitID: string; perDiemCustomUnitID: string; optimisticRateIDs: Record<string, string>},
): Policy {
    const {
        policyName,
        targetPolicyID = '',
        currentUserEmail = '',
        currentUserAccountID,
        localCurrency,
        parts,
        file,
        distanceCustomUnitID,
        perDiemCustomUnitID,
        optimisticRateIDs,
    } = policyOptions;

    // Start with defaults so unselected settings and source identities are not copied.
    return {
        ...buildDefaultPolicySettings(),
        id: targetPolicyID,
        name: policyName,
        type: sourcePolicy.type,
        role: CONST.POLICY.ROLE.ADMIN,
        owner: currentUserEmail,
        ownerAccountID: currentUserAccountID,
        outputCurrency: localCurrency,
        approver: currentUserEmail,
        approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
        harvesting: {enabled: true},
        autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
        reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
        // These amounts match Policy_Generator defaults.
        invoice: {markUp: 0},
        units: {time: {enabled: false, rate: 50}},
        // Auth preserves the source card toggles whenever settings are copied; an empty selection skips Auth.
        areExpensifyCardsEnabled: parts.length > 0 && !!sourcePolicy.areExpensifyCardsEnabled,
        areCompanyCardsEnabled: parts.length > 0 ? !!sourcePolicy.areCompanyCardsEnabled : sourcePolicy.type !== CONST.POLICY.TYPE.SUBMIT,
        areTagsEnabled: sourcePolicy.type === CONST.POLICY.TYPE.SUBMIT,
        // Required categories are a rule, so a paid source keeps Rules on unless categories are copied from a source that doesn't require them
        areRulesEnabled: parts.includes('rules') || (isPaidGroupPolicy(sourcePolicy) && (parts.includes('categories') ? !!sourcePolicy.requiresCategory : true)),
        areDistanceRatesEnabled: false,
        areWorkflowsEnabled: false,
        isCollectDepositAccountsEnabled: false,
        areInvoiceFieldsEnabled: false,
        employeeList: {[currentUserEmail]: {email: currentUserEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: currentUserEmail}},
        customUnits: getCustomUnitsForDuplication(sourcePolicy, parts.includes('distanceRates'), parts.includes('perDiem'), {
            distanceCustomUnitID,
            perDiemCustomUnitID,
            rateIDsBySourceRateID: optimisticRateIDs,
        }),
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        pendingFields: {
            autoReporting: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            approvalMode: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            reimbursementChoice: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            name: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            outputCurrency: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            timeZone: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            address: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            description: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            type: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            areReportFieldsEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            areInvoiceFieldsEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            ...(parts.includes('overview') && sourcePolicy.rulesDocumentURL ? {rulesDocumentURL: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD} : {}),
        },
        avatarURL: file?.uri,
        originalFileName: file?.name,
    };
}

function buildDuplicatePolicyData(sourcePolicy: Policy, options: DuplicatePolicyDataOptions) {
    const {
        policyName = '',
        policyID = generatePolicyID(),
        file,
        parts,
        targetPolicyID = generatePolicyID(),
        policyCategories: sourceCategories,
        policyTags: sourceTags,
        currentUserAccountID,
        currentUserEmail,
        rules,
        personalDetailsByLogins,
    } = options;

    // Queued deletions belong to the source and must not appear in the duplicate.
    const cleanSourcePolicy = buildCopyPolicySettingsSource(sourcePolicy);
    const policy = {
        ...cleanSourcePolicy,
        employeeList: Object.fromEntries(
            Object.entries(cleanSourcePolicy.employeeList ?? {}).filter(([email]) => {
                if (!sourcePolicy.ruleBotAccountID) {
                    return true;
                }
                // Missing personal details must not remove human members or their approval rules while offline.
                const accountID = personalDetailsByLogins[email]?.accountID;
                return accountID !== sourcePolicy.ruleBotAccountID;
            }),
        ),
    };
    const policyCategories = buildDuplicateSettingCollection(sourceCategories);

    const isMemberOptionSelected = parts.includes('members');
    const {
        adminsChatReportID,
        adminsChatData,
        adminsReportActionData,
        adminsCreatedReportActionID,
        expenseChatReportID,
        expenseChatData,
        expenseReportActionData,
        expenseCreatedReportActionID,
        pendingChatMembers,
    } = ReportUtils.buildOptimisticWorkspaceChats(
        targetPolicyID,
        policyName,
        currentUserAccountID,
        currentUserEmail,
        undefined,
        undefined,
        undefined,
        // Without copied members the duplicate has a single admin, so a Submit duplicate starts with #admins hidden and unpinned, as Auth does.
        isMemberOptionSelected ? undefined : sourcePolicy.type,
    );

    const policyMemberAccountIDs = isMemberOptionSelected ? Object.values(getMemberAccountIDsForWorkspace(policy?.employeeList, personalDetailsByLogins, false, false)) : [];
    const distanceCustomUnitID = generateCustomUnitID();
    const perDiemCustomUnitID = generateCustomUnitID();

    // Use fresh rate IDs to keep the duplicate separate from its source.
    const optimisticRateIDs: Record<string, string> = {};
    const copiedUnits = [
        parts.includes('distanceRates') ? PolicyUtils.getDistanceRateCustomUnit(policy) : undefined,
        parts.includes('perDiem') ? PolicyUtils.getPerDiemCustomUnit(policy) : undefined,
    ];
    for (const rate of copiedUnits.flatMap((unit) => Object.values(unit?.rates ?? {}))) {
        if (!rate || rate.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            continue;
        }
        optimisticRateIDs[rate.customUnitRateID] = generateCustomUnitID();
    }

    const optimisticAnnounceChat = ReportUtils.buildOptimisticAnnounceChat(targetPolicyID, [...policyMemberAccountIDs], currentUserAccountID);
    const announceRoomChat = optimisticAnnounceChat.announceChatData;

    const defaultOptimisticCategoriesData = buildOptimisticPolicyCategories(targetPolicyID, Object.values(CONST.POLICY.DEFAULT_CATEGORIES));

    const newPolicy = {
        ...buildOptimisticDuplicatePolicy(policy, {...options, targetPolicyID, distanceCustomUnitID, perDiemCustomUnitID, optimisticRateIDs}),
        chatReportIDAdmins: adminsChatReportID,
    };
    const creatorEmail = currentUserEmail ?? '';
    const sourceForCopy = {
        ...policy,
        employeeList: {
            ...policy.employeeList,
            // Auth preserves the new owner's approval chain while keeping them an admin.
            [creatorEmail]: {...newPolicy.employeeList?.[creatorEmail], ...policy.employeeList?.[creatorEmail], role: CONST.POLICY.ROLE.ADMIN},
        },
    };
    const copyData = buildCopyPolicySettingsData(
        sourceForCopy,
        [newPolicy],
        parts,
        {
            [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policy.id}`]: policyCategories,
            ...(!parts.includes('categories') ? {[`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${targetPolicyID}`]: defaultOptimisticCategoriesData.categories} : {}),
        },
        {[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy.id}`]: sourceTags},
        rules,
        false,
        true,
    );

    // WARNING: The data below should be kept in sync with the API so we create the policy with the correct configuration.

    const optimisticData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.POLICY
            | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.POLICY_DRAFTS
            | typeof ONYXKEYS.COLLECTION.REPORT_DRAFT
            | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES
            | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES_DRAFT
            | typeof ONYXKEYS.COLLECTION.POLICY_TAGS
            | typeof ONYXKEYS.COPY_POLICY_SETTINGS
            | typeof ONYXKEYS.NVP_BULK_POLICY_COPY_SETTINGS
            | typeof ONYXKEYS.COLLECTION.RULE
        >
    > = [
        {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${expenseChatReportID}`, value: {isOptimisticReport: true}},
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT}${adminsChatReportID}`,
            value: {
                pendingFields: {
                    addWorkspaceRoom: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
                ...adminsChatData,
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${adminsChatReportID}`,
            value: {
                pendingChatMembers,
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${adminsChatReportID}`,
            value: adminsReportActionData,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseChatReportID}`,
            value: {
                pendingFields: {
                    addWorkspaceRoom: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
                ...expenseChatData,
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseChatReportID}`,
            value: expenseReportActionData,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${targetPolicyID}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_DRAFT}${expenseChatReportID}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_DRAFT}${adminsChatReportID}`,
            value: null,
        },
        ...announceRoomChat.onyxOptimisticData,
    ];

    const successData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.POLICY
            | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES
            | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES_DRAFT
            | typeof ONYXKEYS.COLLECTION.POLICY_TAGS
            | typeof ONYXKEYS.COPY_POLICY_SETTINGS
            | typeof ONYXKEYS.NVP_BULK_POLICY_COPY_SETTINGS
            | typeof ONYXKEYS.COLLECTION.RULE
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${targetPolicyID}`,
            value: {
                pendingAction: null,
                pendingFields: {
                    autoReporting: null,
                    approvalMode: null,
                    reimbursementChoice: null,
                    name: null,
                    outputCurrency: null,
                    timeZone: null,
                    address: null,
                    description: null,
                    type: null,
                    areReportFieldsEnabled: null,
                    areInvoiceFieldsEnabled: null,
                    rulesDocumentURL: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${adminsChatReportID}`,
            value: {
                pendingFields: {
                    addWorkspaceRoom: null,
                },
                pendingAction: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${adminsChatReportID}`,
            value: {
                isOptimisticReport: false,
                pendingChatMembers: [],
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${adminsChatReportID}`,
            value: {
                [adminsCreatedReportActionID]: {
                    pendingAction: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseChatReportID}`,
            value: {
                pendingFields: {
                    addWorkspaceRoom: null,
                },
                pendingAction: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${expenseChatReportID}`,
            value: {
                isOptimisticReport: false,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseChatReportID}`,
            value: {
                [expenseCreatedReportActionID]: {
                    pendingAction: null,
                },
            },
        },
        ...announceRoomChat.onyxSuccessData,
    ];

    const failureData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.POLICY
            | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES
            | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES_DRAFT
            | typeof ONYXKEYS.COLLECTION.POLICY_TAGS
            | typeof ONYXKEYS.COPY_POLICY_SETTINGS
            | typeof ONYXKEYS.NVP_BULK_POLICY_COPY_SETTINGS
            | typeof ONYXKEYS.COLLECTION.RULE
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${targetPolicyID}`,
            value: {employeeList: null, errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.duplicateWorkspace.error')},
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT}${adminsChatReportID}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${adminsChatReportID}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseChatReportID}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseChatReportID}`,
            value: null,
        },
        ...announceRoomChat.onyxFailureData,
    ];

    // Default-category feedback must not recreate categories replaced by the source.
    if (!parts.includes('categories')) {
        optimisticData.push(...(defaultOptimisticCategoriesData.optimisticData ?? []));
        successData.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.POLICY}${targetPolicyID}`, value: buildOptimisticMccGroup().successData});
        successData.push(...(defaultOptimisticCategoriesData.successData ?? []));
        failureData.push(...(defaultOptimisticCategoriesData.failureData ?? []));
    }
    optimisticData.push(...copyData.optimisticData);
    successData.push(...copyData.successData);
    failureData.push(...copyData.failureData);
    if (parts.includes('codingRules')) {
        optimisticData.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.POLICY}${targetPolicyID}`, value: {areRulesEnabled: newPolicy.areRulesEnabled}});
    }
    if (parts.includes('categories')) {
        // The duplicate owns category creation feedback; failed edits on the source must not follow it.
        const copiedCategoriesData = buildOptimisticPolicyWithExistingCategories(targetPolicyID, policyCategories);
        optimisticData.push(...(copiedCategoriesData.optimisticData ?? []));
        successData.push(...(copiedCategoriesData.successData ?? []));
    }

    // We need to clone the file to prevent non-indexable errors.
    const clonedFile = file ? createFile(file) : undefined;

    const defaultDistanceRate = Object.values(PolicyUtils.getDistanceRateCustomUnit(newPolicy)?.rates ?? {})
        .filter((rate) => rate.enabled !== false)
        .sort((a, b) => (a.index ?? CONST.DEFAULT_NUMBER_ID) - (b.index ?? CONST.DEFAULT_NUMBER_ID))
        .at(0);

    const params: DuplicateWorkspaceParams = {
        policyID,
        targetPolicyID,
        adminsChatReportID,
        expenseChatReportID,
        policyName,
        adminsCreatedReportActionID,
        expenseCreatedReportActionID,
        announceChatReportID: optimisticAnnounceChat.announceChatReportID,
        announceCreatedReportActionID: optimisticAnnounceChat.announceChatReportActionID,
        perDiemCustomUnitID,
        distanceCustomUnitID,
        customUnitRateID: defaultDistanceRate?.customUnitRateID ?? generateCustomUnitID(),
        parts: JSON.stringify(parts),
        optimisticRateIDs: Object.keys(optimisticRateIDs).length ? JSON.stringify(optimisticRateIDs) : undefined,
        currency: options.localCurrency,
        hasAcceptedTravelTerms: options.hasAcceptedTravelTerms ?? false,
        file: clonedFile,
    };

    return {successData, optimisticData, failureData, params};
}

function duplicateWorkspace(policy: Policy, options: DuplicatePolicyDataOptions): DuplicateWorkspaceParams {
    const {optimisticData, failureData, successData, params} = buildDuplicatePolicyData(policy, options);

    API.write(WRITE_COMMANDS.DUPLICATE_POLICY_WITH_SETTINGS, params, {optimisticData, successData, failureData});

    return params;
}

function openPolicyWorkflowsPage(policyID: string, includeAllBankAccounts?: boolean) {
    if (!policyID) {
        Log.warn('openPolicyWorkflowsPage invalid params', {policyID});
        return;
    }

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_MEMBERS_LOADING_STATE> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    isLoading: true,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    isLoading: false,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_MEMBERS_LOADING_STATE}${policyID}`,
                value: {hasOnceLoaded: true},
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    isLoading: false,
                },
            },
        ],
    };

    const params: OpenPolicyWorkflowsPageParams = {policyID, includeAllBankAccounts};

    API.read(READ_COMMANDS.OPEN_POLICY_WORKFLOWS_PAGE, params, onyxData);
}

function openPolicyReceiptPartnersPage(policyID?: string) {
    if (!policyID) {
        Log.warn('openPolicyReceiptPartnersPage invalid params', {policyID});
        return;
    }

    const params: OpenPolicyReceiptPartnersPageParams = {policyID};
    const loadingKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_IS_LOADING_RECEIPT_PARTNERS}${policyID}` as const;
    // An offline read applies none of its Onyx data, so nothing would clear the flag.
    const isOffline = getIsOffline();
    API.read(
        READ_COMMANDS.OPEN_POLICY_RECEIPT_PARTNERS_PAGE,
        params,
        isOffline
            ? {}
            : {
                  optimisticData: [{onyxMethod: Onyx.METHOD.SET, key: loadingKey, value: true}],
                  finallyData: [{onyxMethod: Onyx.METHOD.SET, key: loadingKey, value: false}],
              },
    );
}

function removePolicyReceiptPartnersConnection(policyID: string, partnerName: string, receiptPartnerData?: UberReceiptPartner) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                receiptPartners: {
                    [partnerName]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, enabled: false},
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                receiptPartners: {
                    [partnerName]: null,
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                receiptPartners: {
                    [partnerName]: {...receiptPartnerData, errorFields: {name: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')}, pendingAction: null},
                },
            },
        },
    ];

    const parameters: RemovePolicyReceiptPartnersConnectionParams = {
        policyID,
        partnerName,
    };
    API.write(WRITE_COMMANDS.DISCONNECT_WORKSPACE_RECEIPT_PARTNER, parameters, {optimisticData, failureData, successData});
}

function togglePolicyUberAutoInvite(policyID: string | undefined, enabled: boolean) {
    if (!policyID) {
        Log.warn('togglePolicyUberAutoInvite invalid params', {policyID});
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            onyxMethod: Onyx.METHOD.MERGE,
            value: {
                receiptPartners: {uber: {autoInvite: enabled, pendingFields: {autoInvite: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}},
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            onyxMethod: Onyx.METHOD.MERGE,
            value: {receiptPartners: {uber: {pendingFields: {autoInvite: null}}}},
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            onyxMethod: Onyx.METHOD.MERGE,
            value: {receiptPartners: {uber: {autoInvite: !enabled, pendingFields: null}}},
        },
    ];

    const params: TogglePolicyUberAutoInvitePageParams = {policyID, enabled};

    API.write(WRITE_COMMANDS.TOGGLE_WORKSPACE_UBER_AUTO_INVITE, params, {optimisticData, successData, failureData});
}

function changePolicyUberBillingAccount(policyID: string | undefined, email: string, oldEmail: string) {
    if (!policyID) {
        Log.warn('changePolicyUberBillingAccount invalid params', {policyID});
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            onyxMethod: Onyx.METHOD.MERGE,
            value: {
                receiptPartners: {uber: {centralBillingAccountEmail: email, pendingFields: {centralBillingAccountEmail: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}},
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            onyxMethod: Onyx.METHOD.MERGE,
            value: {receiptPartners: {uber: {pendingFields: {centralBillingAccountEmail: null}}}},
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            onyxMethod: Onyx.METHOD.MERGE,
            value: {receiptPartners: {uber: {centralBillingAccountEmail: oldEmail, pendingFields: null}}},
        },
    ];

    const params: ChangePolicyUberBillingAccountPageParams = {policyID, email};

    API.write(WRITE_COMMANDS.SET_WORKSPACE_UBER_CENTRAL_BILL, params, {optimisticData, successData, failureData});
}

function togglePolicyUberAutoRemove(policyID: string | undefined, enabled: boolean) {
    if (!policyID) {
        Log.warn('togglePolicyUberAutoRemove invalid params', {policyID});
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            onyxMethod: Onyx.METHOD.MERGE,
            value: {
                receiptPartners: {uber: {autoRemove: enabled, pendingFields: {autoRemove: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}},
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            onyxMethod: Onyx.METHOD.MERGE,
            value: {receiptPartners: {uber: {pendingFields: {autoRemove: null}}}},
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            onyxMethod: Onyx.METHOD.MERGE,
            value: {receiptPartners: {uber: {autoRemove: !enabled, pendingFields: null}}},
        },
    ];

    const params: TogglePolicyUberAutoRemovePageParams = {policyID, enabled};

    API.write(WRITE_COMMANDS.TOGGLE_WORKSPACE_UBER_AUTO_REMOVE, params, {optimisticData, successData, failureData});
}

/**
 * Invites workspace employees to Uber for Business
 */
function inviteWorkspaceEmployeesToUber(policyID: string, emails: string[]) {
    if (!policyID || emails.length === 0) {
        Log.warn('inviteWorkspaceEmployeesToUber invalid params', {policyID, emails});
        return;
    }

    const params: InviteWorkspaceEmployeesToUberParams = {
        policyID,
        emailList: emails.join(','),
    };

    // Build optimistic employees mapping: mark invited emails as invited with pending action
    const invitedEmployees = emails.reduce<Record<string, {status: string; pendingAction: PendingAction}>>((acc, email) => {
        acc[email] = {
            status: CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.INVITED,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
        };
        return acc;
    }, {});

    // Build map for clearing pending actions on success
    const successEmployees = emails.reduce<Record<string, {pendingAction: PendingAction}>>((acc, email) => {
        acc[email] = {
            pendingAction: null,
        };
        return acc;
    }, {});

    // Build map for resetting employees on failure with individual errors
    const resetEmployeesOnFailure = emails.reduce<Record<string, {status?: string; errors: Errors}>>((acc, email) => {
        acc[email] = {
            errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.receiptPartners.uber.invitationFailure'),
        };
        return acc;
    }, {});

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                receiptPartners: {
                    uber: {
                        employees: invitedEmployees,
                    },
                },
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                receiptPartners: {
                    uber: {
                        employees: successEmployees,
                    },
                },
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                receiptPartners: {
                    uber: {
                        employees: resetEmployeesOnFailure,
                    },
                },
            },
        },
    ];

    API.write(WRITE_COMMANDS.INVITE_WORKSPACE_EMPLOYEES_TO_UBER, params, {optimisticData, successData, failureData});
}

/**
 * Clears an error for a specific Uber employee
 */
function clearUberEmployeeError(policyID: string, email: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        receiptPartners: {
            uber: {
                employees: {
                    [email]: {errors: null, pendingAction: null},
                },
            },
        },
    });
}

/**
 * Returns the accountIDs of the members of the policy whose data is passed in the parameters
 */
function openWorkspace(policyID: string, clientMemberAccountIDs: number[]) {
    if (!policyID || !clientMemberAccountIDs) {
        Log.warn('openWorkspace invalid params', {policyID, clientMemberAccountIDs});
        return;
    }

    const params: OpenWorkspaceParams = {
        policyID,
        clientMemberAccountIDs: JSON.stringify(clientMemberAccountIDs),
    };

    API.read(READ_COMMANDS.OPEN_WORKSPACE, params, {
        successData: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_MEMBERS_LOADING_STATE}${policyID}`, value: {hasOnceLoaded: true}}],
    });
}

function openPolicyTaxesPage(policyID: string) {
    if (!policyID) {
        Log.warn('openPolicyTaxesPage invalid params', {policyID});
        return;
    }

    const params: OpenPolicyTaxesPageParams = {
        policyID,
    };

    API.read(READ_COMMANDS.OPEN_POLICY_TAXES_PAGE, params);
}

function openPolicyExpensifyCardsPage(policyID: string, workspaceAccountID: number) {
    type CardsPageLoadingKey = typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS | typeof ONYXKEYS.COLLECTION.RAM_ONLY_EXPENSIFY_CARD_LOADING_STATE;

    // The page's loading flags are keyed by policyID, not by fund. The fund the page resolves can change
    // while this request is in flight, and the response may carry no settings for the fund we asked about,
    // so flags written to the fund key can end up somewhere the page never reads.
    const optimisticData: Array<OnyxUpdate<CardsPageLoadingKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_EXPENSIFY_CARD_LOADING_STATE}${policyID}`,
            value: {
                hasLoadingError: false,
            },
        },
    ];

    const successData: Array<OnyxUpdate<CardsPageLoadingKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_EXPENSIFY_CARD_LOADING_STATE}${policyID}`,
            value: {
                hasOnceLoadedPage: true,
                hasLoadingError: false,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<CardsPageLoadingKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_EXPENSIFY_CARD_LOADING_STATE}${policyID}`,
            value: {
                hasLoadingError: true,
            },
        },
    ];

    // A fund ID of CONST.DEFAULT_NUMBER_ID means the fund is not resolved yet. The request itself is still
    // valid because the backend treats a missing domainAccountID as "load this policy's own feed", but writing
    // settings under that placeholder would create an Onyx entry no consumer can ever match to a real fund.
    if (workspaceAccountID !== CONST.DEFAULT_NUMBER_ID) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${workspaceAccountID}`,
            value: {
                isLoading: true,
            },
        });
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${workspaceAccountID}`,
            value: {
                isLoading: false,
                hasOnceLoaded: true,
            },
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${workspaceAccountID}`,
            value: {
                isLoading: false,
            },
        });
    }

    const params: OpenPolicyExpensifyCardsPageParams = {
        policyID,
        domainAccountID: workspaceAccountID,
    };

    API.read(READ_COMMANDS.OPEN_POLICY_EXPENSIFY_CARDS_PAGE, params, {optimisticData, successData, failureData});
}

function openPolicyEditCardLimitTypePage(policyID: string, cardID: number) {
    const params: OpenPolicyEditCardLimitTypePageParams = {
        policyID,
        cardID,
    };

    API.read(READ_COMMANDS.OPEN_POLICY_EDIT_CARD_LIMIT_TYPE_PAGE, params);
}

function openWorkspaceInvitePage(policyID: string, clientMemberEmails: string[]) {
    if (!policyID || !clientMemberEmails) {
        Log.warn('openWorkspaceInvitePage invalid params', {policyID, clientMemberEmails});
        return;
    }

    const params: OpenWorkspaceInvitePageParams = {
        policyID,
        clientMemberEmails: JSON.stringify(clientMemberEmails),
    };

    API.read(READ_COMMANDS.OPEN_WORKSPACE_INVITE_PAGE, params, {
        successData: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_MEMBERS_LOADING_STATE}${policyID}`, value: {hasOnceLoaded: true}}],
    });
}

function openDraftWorkspaceRequest(policyID: string) {
    if (!policyID || policyID === '-1' || policyID === CONST.POLICY.ID_FAKE) {
        Log.warn('openDraftWorkspaceRequest invalid params', {policyID});
        return;
    }

    const params: OpenDraftWorkspaceRequestParams = {policyID};

    API.read(READ_COMMANDS.OPEN_DRAFT_WORKSPACE_REQUEST, params);
}

/**
 * Ask Concierge to raise the Expensify Card limit of a card feed.
 *
 * The settlement account belongs to one user, usually the workspace owner. The backend needs the fundID to let
 * another admin of the same feed make this request, because that admin cannot read the account on their own.
 */
function requestExpensifyCardLimitIncrease(settlementBankAccountID?: number, fundID?: number) {
    if (!settlementBankAccountID) {
        return;
    }

    const params: RequestExpensifyCardLimitIncreaseParams = {
        settlementBankAccountID,
        fundID,
    };

    API.write(WRITE_COMMANDS.REQUEST_EXPENSIFY_CARD_LIMIT_INCREASE, params);
}

function updateMemberCustomField(policyID: string, login: string, customFieldType: CustomFieldType, value: string, currentValue: string | undefined) {
    const customFieldKey = CONST.CUSTOM_FIELD_KEYS[customFieldType];

    if (!login || value === (currentValue ?? '')) {
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            onyxMethod: Onyx.METHOD.MERGE,
            value: {
                employeeList: {[login]: {[customFieldKey]: value, pendingFields: {[customFieldKey]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}},
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            onyxMethod: Onyx.METHOD.MERGE,
            value: {
                employeeList: {[login]: {pendingFields: {[customFieldKey]: null}}},
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            onyxMethod: Onyx.METHOD.MERGE,
            value: {
                employeeList: {[login]: {[customFieldKey]: currentValue, pendingFields: {[customFieldKey]: null}}},
            },
        },
    ];

    const params: UpdatePolicyMembersCustomFieldsParams = {policyID, employees: JSON.stringify([{email: login, [customFieldType]: value}])};

    API.write(WRITE_COMMANDS.UPDATE_POLICY_MEMBERS_CUSTOM_FIELDS, params, {optimisticData, successData, failureData});
}

function setWorkspaceInviteMessageDraft(policyID: string, message: string | null) {
    Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MESSAGE_DRAFT}${policyID}`, message);
}

function clearErrors(policyID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {errors: null});
}

/**
 * Dismiss the informative messages about which policy members were added with primary logins when invited with their secondary login.
 */
function dismissAddedWithPrimaryLoginMessages(policyID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {primaryLoginsInvited: null});
}

/**
 * This flow is used for bottom up flow converting IOU report to an expense report. When user takes this action,
 * we create a Collect type workspace when the person taking the action becomes an owner and an admin, while we
 * add a new member to the workspace as an employee and convert the IOU report passed as a param into an expense report.
 *
 * @returns policyID of the workspace we have created
 */

function createWorkspaceFromIOUPayment({
    iouReport,
    reportPreviewAction,
    currentUserAccountID,
    currentUserEmail,
    currentUserDisplayName,
    iouReportOwnerEmail,
    currentUserLocalCurrency,
    lastWorkspaceNumber,
    localeTranslate,
    reportActionsList,
    doesEmployeePersonalDetailExist,
    reportTransactions,
    hasOwnedPaidPolicy,
    rules,
    expenseData,
}: CreateWorkspaceFromIOUPaymentOptions): WorkspaceFromIOUCreationData | undefined {
    // This flow only works for IOU reports
    if (!iouReport || !ReportUtils.isIOUReportUsingReport(iouReport)) {
        return;
    }

    // Generate new variables for the policy
    const policyID = generatePolicyID();
    const workspaceName = generateDefaultWorkspaceName(currentUserEmail, currentUserDisplayName, lastWorkspaceNumber, localeTranslate);
    const employeeAccountID = iouReport?.ownerAccountID;
    // `iouReport?.currency` can be an empty string
    const {customUnits, customUnitID, customUnitRateID} = buildOptimisticDistanceRateCustomUnits(iouReport?.currency || currentUserLocalCurrency);
    const oldPersonalPolicyID = iouReport?.policyID;
    const iouReportID = iouReport?.reportID;

    const {
        adminsChatReportID,
        adminsChatData,
        adminsReportActionData,
        adminsCreatedReportActionID,
        expenseChatReportID: workspaceChatReportID,
        expenseChatData: workspaceChatData,
        expenseReportActionData: workspaceChatReportActionData,
        expenseCreatedReportActionID: workspaceChatCreatedReportActionID,
        pendingChatMembers,
    } = ReportUtils.buildOptimisticWorkspaceChats(policyID, workspaceName, currentUserAccountID, currentUserEmail, undefined, hasOwnedPaidPolicy);

    if (!employeeAccountID || !oldPersonalPolicyID) {
        return;
    }

    // Create the expense chat for the employee whose IOU is being paid
    const employeeWorkspaceChat = createPolicyExpenseChats({
        policyID,
        invitedEmailsToAccountIDs: {[iouReportOwnerEmail]: employeeAccountID},
        currentUser: {accountID: currentUserAccountID},
        reportActionsList,
        hasOutstandingChildRequest: true,
        doesPersonalDetailExistByAccountID: {[employeeAccountID]: doesEmployeePersonalDetailExist},
    });
    const newWorkspace = {
        id: policyID,

        // We are creating a collect policy in this case
        type: CONST.POLICY.TYPE.TEAM,
        name: workspaceName,
        role: CONST.POLICY.ROLE.ADMIN,
        owner: currentUserEmail,
        ownerAccountID: currentUserAccountID,

        // Setting the new workspace currency to the currency of the iouReport
        outputCurrency: iouReport?.currency ?? CONST.CURRENCY.USD,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        autoReporting: true,
        autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
        approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
        approver: currentUserEmail,
        harvesting: {
            enabled: false,
        },
        customUnits,
        areCategoriesEnabled: true,
        areCompanyCardsEnabled: true,
        areTagsEnabled: false,
        areDistanceRatesEnabled: false,
        areWorkflowsEnabled: true,
        areReportFieldsEnabled: false,
        areConnectionsEnabled: false,
        areExpensifyCardsEnabled: false,
        employeeList: {
            [currentUserEmail]: {
                email: currentUserEmail,
                submitsTo: currentUserEmail,
                role: CONST.POLICY.ROLE.ADMIN,
                errors: {},
            },
            ...(iouReportOwnerEmail
                ? {
                      [iouReportOwnerEmail]: {
                          email: iouReportOwnerEmail,
                          submitsTo: currentUserEmail,
                          role: CONST.POLICY.ROLE.USER,
                          errors: {},
                      },
                  }
                : {}),
        },
        pendingFields: {
            autoReporting: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            approvalMode: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            reimbursementChoice: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        },
        defaultBillable: false,
        disabledFields: {defaultBillable: true, reimbursable: false},
        requiresCategory: true,
        defaultReimbursable: true,
        // Seed the title report field so computeOptimisticReportName can produce a meaningful name
        // (e.g. "Expense {date}") instead of falling back to "New report" when this policy has no fieldList yet.
        fieldList: buildDefaultTitleFieldList(),
    };

    const optimisticData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.POLICY
            | typeof ONYXKEYS.COLLECTION.POLICY_DRAFTS
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
            | typeof ONYXKEYS.REIMBURSEMENT_ACCOUNT
            | WorkspaceMembersChats['onyxOptimisticData'][number]['key']
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: newWorkspace,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT}${adminsChatReportID}`,
            value: {
                pendingFields: {
                    addWorkspaceRoom: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
                ...adminsChatData,
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${adminsChatReportID}`,
            value: {
                pendingChatMembers,
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${adminsChatReportID}`,
            value: adminsReportActionData,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT}${workspaceChatReportID}`,
            value: {
                pendingFields: {
                    addWorkspaceRoom: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
                ...workspaceChatData,
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${workspaceChatReportID}`,
            value: workspaceChatReportActionData,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`,
            value: {
                pendingFields: {
                    addWorkspaceRoom: null,
                },
                pendingAction: null,
            },
        },
    ];
    optimisticData.push(...employeeWorkspaceChat.onyxOptimisticData);

    const successData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.POLICY
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | WorkspaceMembersChats['onyxSuccessData'][number]['key']
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                pendingAction: null,
                pendingFields: {
                    autoReporting: null,
                    approvalMode: null,
                    reimbursementChoice: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${adminsChatReportID}`,
            value: {
                pendingFields: {
                    addWorkspaceRoom: null,
                },
                pendingAction: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${adminsChatReportID}`,
            value: {
                isOptimisticReport: false,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${adminsChatReportID}`,
            value: {
                [Object.keys(adminsChatData).at(0) ?? '']: {
                    pendingAction: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${workspaceChatReportID}`,
            value: {
                pendingFields: {
                    addWorkspaceRoom: null,
                },
                pendingAction: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${workspaceChatReportID}`,
            value: {
                isOptimisticReport: false,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${workspaceChatReportID}`,
            value: {
                [Object.keys(workspaceChatData).at(0) ?? '']: {
                    pendingAction: null,
                },
            },
        },
    ];
    successData.push(...employeeWorkspaceChat.onyxSuccessData);

    const failureData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
            | typeof ONYXKEYS.REIMBURSEMENT_ACCOUNT
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${adminsChatReportID}`,
            value: {
                pendingFields: {
                    addWorkspaceRoom: null,
                },
                pendingAction: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${adminsChatReportID}`,
            value: {
                pendingAction: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${workspaceChatReportID}`,
            value: {
                pendingFields: {
                    addWorkspaceRoom: null,
                },
                pendingAction: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${workspaceChatReportID}`,
            value: {
                pendingAction: null,
            },
        },
    ];

    // Compose the memberData object which is used to add the employee to the workspace and
    // optimistically create the expense chat for them.
    const memberData = {
        accountID: Number(employeeAccountID),
        email: iouReportOwnerEmail,
        workspaceChatReportID: employeeWorkspaceChat.reportCreationData[iouReportOwnerEmail].reportID,
        workspaceChatCreatedReportActionID: employeeWorkspaceChat.reportCreationData[iouReportOwnerEmail].reportActionID,
    };

    const oldChatReportID = iouReport?.chatReportID;

    // Next we need to convert the IOU report to Expense report.
    // We need to change:
    // - report type
    // - change the sign of every total column (`total` plus the reimbursable/non-reimbursable and unheld siblings),
    //   because the Total on screen is read from `reimbursableTotal` in preference to `total`
    // - update its policyID and policyName
    // - update the chatReportID to point to the new expense chat
    // - recompute reportName so the header and the policy expense chat preview don't show the stale "IOU" name
    const expenseReport: Report = {
        ...iouReport,
        chatReportID: memberData.workspaceChatReportID,
        parentReportID: memberData.workspaceChatReportID,
        policyID,
        policyName: workspaceName,
        type: CONST.REPORT.TYPE.EXPENSE,
        ...ReportUtils.getNegatedReportTotals(iouReport),
        fieldList: newWorkspace.fieldList,
    };

    // Create the MOVED report action and add it to the DM chat which indicates to the user where the report has been moved
    const movedReportAction = ReportUtils.buildOptimisticMovedReportAction(oldPersonalPolicyID, policyID, memberData.workspaceChatReportID, iouReportID, workspaceName, true);

    const movedIouReportAction = ReportUtils.buildOptimisticMovedReportAction(oldPersonalPolicyID, policyID, memberData.workspaceChatReportID, iouReportID, workspaceName);

    const {
        optimisticData: distanceRateOptimisticData,
        successData: distanceRateSuccessData,
        failureData: distanceRateFailureData,
        reportTotalsValue,
        distanceRateUpdatedReportActionID,
        transactionIDToReportActionAndThreadData,
    } = buildIOUReportPolicyChangeData({
        iouReport,
        expenseReport,
        policy: newWorkspace,
        reportTransactions,
        movedReportActionCreated: movedIouReportAction.created,
        currentUserAccountID,
        ownerLogin: iouReportOwnerEmail,
        rules,
        expenseData,
    });
    // The report name and preview message use the totals, so they are computed after repricing.
    Object.assign(expenseReport, reportTotalsValue);

    const transactionsRecord: Record<string, Transaction> = {};
    for (const transaction of reportTransactions) {
        if (transaction?.transactionID) {
            transactionsRecord[transaction.transactionID] = transaction;
        }
    }
    const computedExpenseReportName = ReportUtils.computeOptimisticReportName(expenseReport, newWorkspace as Policy, policyID, transactionsRecord, expenseData.getCurrencyDecimals);
    if (computedExpenseReportName !== null) {
        expenseReport.reportName = computedExpenseReportName;
    }

    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`,
        value: expenseReport,
    });
    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`,
        value: {...iouReport, ...getReportTotalsRollbackValue(iouReport)},
    });

    // For performance reasons, we are going to compose a merge collection data for transactions
    const transactionsOptimisticData: Record<string, Transaction> = {};
    const transactionFailureData: Record<string, Transaction> = {};
    for (const transaction of reportTransactions) {
        transactionsOptimisticData[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`] = getNegatedAmountTransaction(transaction);

        transactionFailureData[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`] = transaction;
    }

    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}`,
        value: transactionsOptimisticData,
    });
    // The repriced values apply on top of the negated amounts.
    optimisticData.push(...distanceRateOptimisticData);
    successData.push(...distanceRateSuccessData);
    // The rollback restores the original IOU transactions last, because the repricing rollback holds negated amounts.
    failureData.push(...distanceRateFailureData);
    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}`,
        value: transactionFailureData,
    });

    if (reportPreviewAction?.reportActionID) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${oldChatReportID}`,
            value: {[reportPreviewAction.reportActionID]: null},
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${oldChatReportID}`,
            value: {[reportPreviewAction.reportActionID]: reportPreviewAction},
        });
    }

    // To optimistically remove the GBR from the DM we need to update the hasOutstandingChildRequest param to false.
    // We also clear iouReportID so the moved IOU report is no longer resolved from this DM when a new expense is
    // created there (otherwise the moved report would be reused and "reappear" in the DM preview).
    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT}${oldChatReportID}`,
        value: {
            hasOutstandingChildRequest: false,
            iouReportID: null,
        },
    });
    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT}${oldChatReportID}`,
        value: {
            hasOutstandingChildRequest: true,
            iouReportID,
        },
    });

    if (reportPreviewAction?.reportActionID) {
        // Update the created timestamp of the report preview action to be after the expense chat created timestamp.
        // Also set childReportName so the preview line falls back to the recomputed expense report name if needed.
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${memberData.workspaceChatReportID}`,
            value: {
                [reportPreviewAction.reportActionID]: {
                    ...reportPreviewAction,
                    childReportName: expenseReport.reportName,
                    message: [
                        {
                            type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                            text: ReportUtils.getReportPreviewReportActionMessage({reportOrID: expenseReport, policy: newWorkspace}, expenseData.getCurrencyDecimals),
                        },
                    ],
                    created: DateUtils.getDBTime(),
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
            },
        });
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${memberData.workspaceChatReportID}`,
            value: {
                [reportPreviewAction.reportActionID]: {
                    pendingAction: null,
                },
            },
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${memberData.workspaceChatReportID}`,
            value: {[reportPreviewAction.reportActionID]: null},
        });
    }

    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`,
        value: {[movedIouReportAction.reportActionID]: movedIouReportAction},
    });

    successData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`,
        value: {
            [movedIouReportAction.reportActionID]: {
                ...movedIouReportAction,
                pendingAction: null,
            },
        },
    });

    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`,
        value: {[movedIouReportAction.reportActionID]: null},
    });

    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${oldChatReportID}`,
        value: {[movedReportAction.reportActionID]: movedReportAction},
    });
    successData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${oldChatReportID}`,
        value: {
            [movedReportAction.reportActionID]: {
                ...movedReportAction,
                pendingAction: null,
            },
        },
    });
    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${oldChatReportID}`,
        value: {[movedReportAction.reportActionID]: null},
    });

    // We know that this new workspace has no BankAccount yet, so we can set
    // the reimbursement account to be immediately in the setup state for a new bank account:
    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.REIMBURSEMENT_ACCOUNT}`,
        value: {
            isLoading: false,
            achData: {
                currentStep: CONST.BANK_ACCOUNT.STEP.BANK_ACCOUNT,
                policyID,
                subStep: '',
            },
        },
    });
    failureData.push({
        onyxMethod: Onyx.METHOD.SET,
        key: `${ONYXKEYS.REIMBURSEMENT_ACCOUNT}`,
        value: CONST.REIMBURSEMENT_ACCOUNT.DEFAULT_DATA,
    });

    const params: CreateWorkspaceFromIOUPaymentParams = {
        policyID,
        adminsChatReportID,
        expenseChatReportID: workspaceChatReportID,
        ownerEmail: '',
        makeMeAdmin: false,
        policyName: workspaceName,
        type: CONST.POLICY.TYPE.TEAM,
        adminsCreatedReportActionID,
        expenseCreatedReportActionID: workspaceChatCreatedReportActionID,
        customUnitID,
        customUnitRateID,
        iouReportID,
        memberData: JSON.stringify(memberData),
        reportActionID: movedReportAction.reportActionID,
        expenseMovedReportActionID: movedIouReportAction.reportActionID,
        currency: iouReport?.currency ?? CONST.CURRENCY.USD,
        distanceRateUpdatedReportActionID,
        transactionIDToReportActionAndThreadData: JSON.stringify(transactionIDToReportActionAndThreadData),
    };

    API.write(WRITE_COMMANDS.CREATE_WORKSPACE_FROM_IOU_PAYMENT, params, {optimisticData, successData, failureData});

    return {policyID, workspaceChatReportID: memberData.workspaceChatReportID, reportPreviewReportActionID: reportPreviewAction?.reportActionID, adminsChatReportID};
}

function enablePolicyConnections(policyID: string, enabled: boolean) {
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    areConnectionsEnabled: enabled,
                    pendingFields: {
                        areConnectionsEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        areConnectionsEnabled: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    areConnectionsEnabled: !enabled,
                    pendingFields: {
                        areConnectionsEnabled: null,
                    },
                },
            },
        ],
    };

    const parameters: EnablePolicyConnectionsParams = {policyID, enabled};

    API.writeWithNoDuplicatesEnableFeatureConflicts(WRITE_COMMANDS.ENABLE_POLICY_CONNECTIONS, parameters, onyxData);
}

function enablePolicyHR(policyID: string, enabled: boolean) {
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    isHREnabled: enabled,
                    pendingFields: {
                        isHREnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        isHREnabled: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    isHREnabled: !enabled,
                    pendingFields: {
                        isHREnabled: null,
                    },
                },
            },
        ],
    };

    const parameters: EnablePolicyHRParams = {policyID, enabled};

    API.writeWithNoDuplicatesEnableFeatureConflicts(WRITE_COMMANDS.ENABLE_POLICY_HR, parameters, onyxData);
}

function enablePolicyRecruiting(policyID: string, enabled: boolean) {
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    isRecruitingEnabled: enabled,
                    pendingFields: {
                        isRecruitingEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        isRecruitingEnabled: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    isRecruitingEnabled: !enabled,
                    pendingFields: {
                        isRecruitingEnabled: null,
                    },
                },
            },
        ],
    };

    const parameters: EnablePolicyRecruitingParams = {policyID, enabled};

    API.writeWithNoDuplicatesEnableFeatureConflicts(WRITE_COMMANDS.ENABLE_POLICY_RECRUITING, parameters, onyxData);
}

function enablePolicyMCP(policyID: string, enabled: boolean) {
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    isMCPEnabled: enabled,
                    pendingFields: {
                        isMCPEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        isMCPEnabled: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    isMCPEnabled: !enabled,
                    pendingFields: {
                        isMCPEnabled: null,
                    },
                },
            },
        ],
    };

    const parameters: EnablePolicyMCPParams = {policyID, enabled};

    API.writeWithNoDuplicatesEnableFeatureConflicts(WRITE_COMMANDS.ENABLE_POLICY_MCP, parameters, onyxData);
}

function enablePolicyReceiptPartners(policyID: string, enabled: boolean) {
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    receiptPartners: {enabled},
                    pendingFields: {
                        receiptPartners: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        receiptPartners: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    receiptPartners: {enabled: !enabled},
                    pendingFields: {
                        receiptPartners: null,
                    },
                },
            },
        ],
    };

    const parameters: TogglePolicyReceiptPartnersParams = {policyID, enabled};

    API.write(WRITE_COMMANDS.TOGGLE_RECEIPT_PARTNERS, parameters, onyxData);
}

type ConnectionFeatureName =
    | typeof CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED
    | typeof CONST.POLICY.MORE_FEATURES.IS_HR_ENABLED
    | typeof CONST.POLICY.MORE_FEATURES.IS_RECRUITING_ENABLED
    | typeof CONST.POLICY.MORE_FEATURES.ARE_RECEIPT_PARTNERS_ENABLED
    | typeof CONST.POLICY.MORE_FEATURES.IS_MCP_ENABLED;

const ENABLE_CONNECTION_FEATURE = {
    [CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED]: enablePolicyConnections,
    [CONST.POLICY.MORE_FEATURES.IS_HR_ENABLED]: enablePolicyHR,
    [CONST.POLICY.MORE_FEATURES.IS_RECRUITING_ENABLED]: enablePolicyRecruiting,
    [CONST.POLICY.MORE_FEATURES.ARE_RECEIPT_PARTNERS_ENABLED]: enablePolicyReceiptPartners,
    [CONST.POLICY.MORE_FEATURES.IS_MCP_ENABLED]: enablePolicyMCP,
} as const;

/**
 * The Connections page has no feature toggles, so connecting an integration from it turns the integration's feature on.
 * The user stays on the page they connected from.
 */
function enablePolicyFeatureForConnection(policy: OnyxEntry<Policy>, featureName: ConnectionFeatureName) {
    if (!policy?.id || PolicyUtils.isPolicyFeatureEnabled(policy, featureName)) {
        return;
    }
    // A workspace that is still being created has no connections to fetch. Without this, the open Connections page
    // would be replaced by a loader while the fetch waits behind the create request. It's set first so the page never
    // sees the feature on without it.
    if (featureName === CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED && policy.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD) {
        Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_HAS_CONNECTIONS_DATA_BEEN_FETCHED}${policy.id}`, true);
    }
    ENABLE_CONNECTION_FEATURE[featureName](policy.id, true);
}

/** Save the preferred export method for a policy */
function savePreferredExportMethod(policyID: string, exportMethod: ReportExportType) {
    Onyx.merge(`${ONYXKEYS.LAST_EXPORT_METHOD}`, {[policyID]: exportMethod});
}

function enableExpensifyCard(policyID: string, enabled: boolean, shouldNavigateToExpensifyCardPage = false) {
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    areExpensifyCardsEnabled: enabled,
                    pendingFields: {
                        areExpensifyCardsEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        areExpensifyCardsEnabled: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    areExpensifyCardsEnabled: !enabled,
                    pendingFields: {
                        areExpensifyCardsEnabled: null,
                    },
                },
            },
        ],
    };

    const parameters: EnablePolicyExpensifyCardsParams = {policyID, enabled};

    API.writeWithNoDuplicatesEnableFeatureConflicts(WRITE_COMMANDS.ENABLE_POLICY_EXPENSIFY_CARDS, parameters, onyxData);

    if (enabled && shouldNavigateToExpensifyCardPage) {
        navigateToExpensifyCardPage(policyID);
        return;
    }

    if (enabled && getIsNarrowLayout()) {
        goBackWhenEnableFeature();
    }
}

function enableCompanyCards(policyID: string, enabled: boolean, shouldGoBack = true) {
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    areCompanyCardsEnabled: enabled,
                    pendingFields: {
                        areCompanyCardsEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        areCompanyCardsEnabled: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    areCompanyCardsEnabled: !enabled,
                    pendingFields: {
                        areCompanyCardsEnabled: null,
                    },
                },
            },
        ],
    };

    const parameters: EnablePolicyCompanyCardsParams = {policyID, enabled};

    API.writeWithNoDuplicatesEnableFeatureConflicts(WRITE_COMMANDS.ENABLE_POLICY_COMPANY_CARDS, parameters, onyxData);

    if (enabled && getIsNarrowLayout() && shouldGoBack) {
        goBackWhenEnableFeature();
    }
}

function enablePolicyFields(policyID: string, enabled: boolean, command: typeof WRITE_COMMANDS.ENABLE_POLICY_REPORT_FIELDS | typeof WRITE_COMMANDS.ENABLE_POLICY_INVOICE_FIELDS) {
    const enableFieldKey =
        command === WRITE_COMMANDS.ENABLE_POLICY_INVOICE_FIELDS ? CONST.POLICY.MORE_FEATURES.ARE_INVOICE_FIELDS_ENABLED : CONST.POLICY.MORE_FEATURES.ARE_REPORT_FIELDS_ENABLED;

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    [enableFieldKey]: enabled,
                    pendingFields: {
                        [enableFieldKey]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        [enableFieldKey]: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    [enableFieldKey]: !enabled,
                    pendingFields: {
                        [enableFieldKey]: null,
                    },
                },
            },
        ],
    };

    const parameters: EnablePolicyReportFieldsParams | EnablePolicyInvoiceFieldsParams = {policyID, enabled};

    API.writeWithNoDuplicatesEnableFeatureConflicts(command, parameters, onyxData);
}

function enablePolicyReportFields(policyID: string, enabled: boolean) {
    enablePolicyFields(policyID, enabled, WRITE_COMMANDS.ENABLE_POLICY_REPORT_FIELDS);
}

function enablePolicyInvoiceFields(policyID: string, enabled: boolean) {
    enablePolicyFields(policyID, enabled, WRITE_COMMANDS.ENABLE_POLICY_INVOICE_FIELDS);
}

/** Copy newly eligible UK rates only when cached references can match the server's optimistic IDs. */
function buildGovernmentRatesOnTaxEnable(policy: OnyxEntry<Policy>, updatedPolicy: OnyxEntry<Policy>, governmentMileageRates: GovernmentMileageRate[] | undefined) {
    if (
        !policy?.shouldAutoUpdateGovernmentDistanceRates ||
        policy.outputCurrency !== CONST.CURRENCY.GBP ||
        !updatedPolicy ||
        PolicyUtils.isTaxTrackingEnabled(true, policy, true) ||
        !PolicyUtils.isTaxTrackingEnabled(true, updatedPolicy, true)
    ) {
        return;
    }

    // A prerequisite can fail before this queued tax request succeeds, leaving rates the server never created.
    if (
        policy.pendingFields?.shouldAutoUpdateGovernmentDistanceRates ||
        policy.pendingFields?.outputCurrency ||
        policy.pendingFields?.tax ||
        PolicyUtils.getDistanceRateCustomUnit(policy)?.pendingFields?.taxEnabled
    ) {
        return;
    }

    // This key is shared by workspaces, so cached rates can belong to a different country or currency.
    const referenceRates = governmentMileageRates?.filter(
        (rate) => rate.currency === CONST.CURRENCY.GBP && getGovernmentRateCountryCode(rate.sourceRateID) === CONST.CUSTOM_UNITS.GOVERNMENT_RATE_FUEL_BAND_COUNTRY,
    );
    if (!referenceRates?.length) {
        return;
    }

    return buildOnyxDataForGovernmentRateAutoUpdate(updatedPolicy, true, referenceRates, policy.outputCurrency, undefined, {shouldUpdateSettings: false});
}

type EnablePolicyTaxesOptions = {
    policy?: OnyxEntry<Policy>;
    governmentMileageRates?: GovernmentMileageRate[];
    policyData?: PolicyData;
};

function enablePolicyTaxes(
    policyID: string,
    enabled: boolean,
    isVendorMatchingBetaEnabled: boolean | undefined,
    {policy, governmentMileageRates, policyData}: EnablePolicyTaxesOptions,
    shouldGoBack = true,
) {
    const currentTaxRates = policy?.taxRates;
    const governmentRateData = buildGovernmentRatesOnTaxEnable(policy, policy ? {...policy, tax: {...policy.tax, trackingEnabled: enabled}} : undefined, governmentMileageRates);
    const defaultTaxRates: TaxRatesWithDefault = CONST.DEFAULT_TAX;
    const shouldAddDefaultTaxRatesData = enabled && (!currentTaxRates || isEmptyObject(currentTaxRates));

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                tax: {
                    trackingEnabled: enabled,
                },
                pendingFields: {
                    tax: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                pendingFields: {
                    tax: null,
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                tax: {
                    trackingEnabled: !enabled,
                },
                pendingFields: {
                    tax: null,
                },
            },
        },
    ];

    if (shouldAddDefaultTaxRatesData) {
        const optimisticTaxes: Record<string, TaxRate & {pendingAction: typeof CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}> = {};
        const successTaxes: Record<string, {pendingAction: null}> = {};
        for (const [taxKey, taxRate] of Object.entries(defaultTaxRates.taxes)) {
            optimisticTaxes[taxKey] = {
                ...taxRate,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            };
            successTaxes[taxKey] = {pendingAction: null};
        }

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                taxRates: {
                    ...defaultTaxRates,
                    taxes: optimisticTaxes,
                },
            },
        });
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                taxRates: {
                    taxes: successTaxes,
                },
            },
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                taxRates: null,
            },
        });
    }

    optimisticData.push(...(governmentRateData?.onyxData.optimisticData ?? []));
    successData.push(...(governmentRateData?.onyxData.successData ?? []));
    failureData.push(...(governmentRateData?.onyxData.failureData ?? []));

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData,
        successData,
        failureData,
    };

    // Recompute transaction violations so toggling tax tracking immediately clears/adds the tax violation,
    // instead of leaving a stale one until the report reloads. Include the optimistic default tax rates when
    // they're being added, so the recompute matches the policy we just wrote and doesn't flag a transaction
    // whose tax code is one of those new rates as out of policy.
    if (policyData) {
        const taxPolicyUpdate: Partial<Policy> = {tax: {trackingEnabled: enabled}};
        if (shouldAddDefaultTaxRatesData) {
            taxPolicyUpdate.taxRates = defaultTaxRates;
        }
        pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, taxPolicyUpdate);
    }

    const parameters: EnablePolicyTaxesParams = {policyID, enabled};
    if (shouldAddDefaultTaxRatesData) {
        parameters.taxFields = JSON.stringify(defaultTaxRates);
    }
    if (governmentRateData && Object.keys(governmentRateData.optimisticRateIDs).length > 0) {
        parameters.optimisticRateIDs = JSON.stringify(governmentRateData.optimisticRateIDs);
    }
    // Opposite toggles must keep their completion data because enabling taxes can also add tax and distance rates.
    API.write(WRITE_COMMANDS.ENABLE_POLICY_TAXES, parameters, onyxData);

    if (enabled && getIsNarrowLayout() && shouldGoBack) {
        goBackWhenEnableFeature();
    }
}

function enablePolicyWorkflows(
    policyID: string,
    enabled: boolean,
    currentApprovalMode: Policy['approvalMode'],
    currentAutoReporting: Policy['autoReporting'],
    currentHarvesting: Policy['harvesting'],
    currentReimbursementChoice: Policy['reimbursementChoice'],
) {
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    areWorkflowsEnabled: enabled,
                    ...(!enabled
                        ? {
                              approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                              autoReporting: false,
                              harvesting: {
                                  enabled: false,
                              },
                              reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
                          }
                        : {}),
                    pendingFields: {
                        areWorkflowsEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                        ...(!enabled
                            ? {
                                  approvalMode: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                                  autoReporting: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                                  harvesting: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                                  reimbursementChoice: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                              }
                            : {}),
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        areWorkflowsEnabled: null,
                        ...(!enabled
                            ? {
                                  approvalMode: null,
                                  autoReporting: null,
                                  harvesting: null,
                                  reimbursementChoice: null,
                              }
                            : {}),
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    areWorkflowsEnabled: !enabled,
                    ...(!enabled
                        ? {
                              approvalMode: currentApprovalMode,
                              autoReporting: currentAutoReporting,
                              harvesting: currentHarvesting,
                              reimbursementChoice: currentReimbursementChoice,
                          }
                        : {}),
                    pendingFields: {
                        areWorkflowsEnabled: null,
                        ...(!enabled
                            ? {
                                  approvalMode: null,
                                  autoReporting: null,
                                  harvesting: null,
                                  reimbursementChoice: null,
                              }
                            : {}),
                    },
                },
            },
        ],
    };

    const parameters: EnablePolicyWorkflowsParams = {policyID, enabled};

    // We can't use writeWithNoDuplicatesEnableFeatureConflicts because the workflows data is also changed when disabling/enabling this feature
    API.write(WRITE_COMMANDS.ENABLE_POLICY_WORKFLOWS, parameters, onyxData);

    // Disabling workflows resets policy approvalMode to optional, which changes bill search membership.
    if (!getIsOffline() && !enabled && currentApprovalMode !== CONST.POLICY.APPROVAL_MODE.OPTIONAL) {
        evictBillSearchSnapshots();
    }

    if (enabled && getIsNarrowLayout()) {
        goBackWhenEnableFeature();
    }
}

const DISABLED_MAX_EXPENSE_VALUES: Pick<Policy, 'maxExpenseAmountNoReceipt' | 'maxExpenseAmountNoItemizedReceipt' | 'maxExpenseAmount' | 'maxExpenseAge'> = {
    maxExpenseAmountNoReceipt: CONST.DISABLED_MAX_EXPENSE_VALUE,
    maxExpenseAmountNoItemizedReceipt: CONST.DISABLED_MAX_EXPENSE_VALUE,
    maxExpenseAmount: CONST.DISABLED_MAX_EXPENSE_VALUE,
    maxExpenseAge: CONST.DISABLED_MAX_EXPENSE_VALUE,
};

function enablePolicyRules(policy: OnyxEntry<Policy>, enabled: boolean, isVendorMatchingBetaEnabled: boolean | undefined, shouldGoBack = true, policyData?: PolicyData) {
    if (!policy) {
        return;
    }

    const policyID = policy.id;

    // Required categories are a rule, so the backend stops requiring them when Rules is turned off
    const shouldDisableRequiredCategory = !enabled && !!policy.requiresCategory;

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    areRulesEnabled: enabled,
                    ...(!enabled ? DISABLED_MAX_EXPENSE_VALUES : {}),
                    ...(shouldDisableRequiredCategory ? {requiresCategory: false} : {}),
                    pendingFields: {
                        areRulesEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        areRulesEnabled: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    areRulesEnabled: !enabled,
                    ...(!enabled
                        ? {
                              maxExpenseAmountNoReceipt: policy?.maxExpenseAmountNoReceipt,
                              maxExpenseAmountNoItemizedReceipt: policy?.maxExpenseAmountNoItemizedReceipt,
                              maxExpenseAmount: policy?.maxExpenseAmount,
                              maxExpenseAge: policy?.maxExpenseAge,
                          }
                        : {}),
                    ...(shouldDisableRequiredCategory ? {requiresCategory: true} : {}),
                    pendingFields: {
                        areRulesEnabled: null,
                    },
                },
            },
        ],
    };
    if (policyData) {
        // Recomputing with requiresCategory off clears "Missing category" violations on expenses already loaded
        pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, {
            areRulesEnabled: enabled,
            preventSelfApproval: false,
            ...(!enabled ? DISABLED_MAX_EXPENSE_VALUES : {}),
            ...(shouldDisableRequiredCategory ? {requiresCategory: false} : {}),
            pendingFields: {
                areRulesEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            },
        });
    }

    if (enabled && isControlPolicy(policy) && policy?.outputCurrency === CONST.CURRENCY.USD) {
        const eReceiptsOnyxData = getWorkspaceEReceiptsEnabledOnyxData(policyID, enabled, policy?.eReceipts);
        onyxData.optimisticData?.push(...(eReceiptsOnyxData.optimisticData ?? []));
        onyxData.successData?.push(...(eReceiptsOnyxData.successData ?? []));
        onyxData.failureData?.push(...(eReceiptsOnyxData.failureData ?? []));
    }

    const parameters: SetPolicyRulesEnabledParams = {
        policyID,
        enabled,
    };

    // We can't use writeWithNoDuplicatesEnableFeatureConflicts because the expense rule values are also changed when disabling/enabling this feature
    API.write(WRITE_COMMANDS.SET_POLICY_RULES_ENABLED, parameters, onyxData);

    // Disabling rules turns off preventSelfApproval on the policy, which changes which bills appear in Needs approval.
    if (!getIsOffline() && !enabled && policy.preventSelfApproval) {
        evictBillSearchSnapshots();
    }

    if (enabled && getIsNarrowLayout() && shouldGoBack) {
        goBackWhenEnableFeature();
    }
}

/** Clears a failed dismissal first; otherwise dismisses the warning without changing any rate's tax mapping. */
function dismissUKFuelRateTaxError(policyID: string, customUnit: CustomUnit) {
    const field = 'isUKFuelRateTaxErrorDismissed';
    const customUnitID = customUnit.customUnitID;
    // The warning and request failure share an X. Let admins clear the failure without resubmitting it.
    if (Object.keys(customUnit.errorFields?.[field] ?? {}).length > 0) {
        Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
            customUnits: {[customUnitID]: {errorFields: {[field]: null}}},
        });
        return;
    }
    const attributes = {...customUnit.attributes, isUKFuelRateTaxErrorDismissed: true};
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    customUnits: {
                        [customUnitID]: {
                            attributes: {isUKFuelRateTaxErrorDismissed: true},
                            pendingFields: {[field]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                            errorFields: {[field]: null},
                        },
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {customUnits: {[customUnitID]: {pendingFields: {[field]: null}}}},
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    customUnits: {
                        [customUnitID]: {
                            attributes: {isUKFuelRateTaxErrorDismissed: customUnit.attributes?.isUKFuelRateTaxErrorDismissed ?? null},
                            pendingFields: {[field]: null},
                            errorFields: {[field]: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                        },
                    },
                },
            },
        ],
    };
    API.write(
        WRITE_COMMANDS.DISMISS_UK_FUEL_RATE_TAX_ERROR,
        {
            policyID,
            customUnit: JSON.stringify({customUnitName: customUnit.name, customUnitID, attributes}),
        },
        onyxData,
    );
}

function enableDistanceRequestTax(
    policy: Policy,
    customUnitName: string,
    customUnitID: string,
    attributes: Attributes,
    currentAttributes: Attributes | undefined,
    governmentMileageRates: GovernmentMileageRate[] | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const policyID = policy.id;
    const customUnit = policy.customUnits?.[customUnitID];
    const governmentRateData = customUnit
        ? buildGovernmentRatesOnTaxEnable(
              policy,
              {
                  ...policy,
                  customUnits: {
                      ...policy.customUnits,
                      [customUnitID]: {
                          ...customUnit,
                          attributes: {...currentAttributes, ...attributes},
                      },
                  },
              },
              governmentMileageRates,
          )
        : undefined;
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    customUnits: {
                        [customUnitID]: {
                            attributes,
                            pendingFields: {
                                taxEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                            },
                        },
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    customUnits: {
                        [customUnitID]: {
                            pendingFields: {
                                taxEnabled: null,
                            },
                        },
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    customUnits: {
                        [customUnitID]: {
                            attributes: currentAttributes ?? null,
                            errorFields: {
                                taxEnabled: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                            },
                        },
                    },
                },
            },
        ],
    };

    onyxData.optimisticData?.push(...(governmentRateData?.onyxData.optimisticData ?? []));
    onyxData.successData?.push(...(governmentRateData?.onyxData.successData ?? []));
    onyxData.failureData?.push(...(governmentRateData?.onyxData.failureData ?? []));

    const params: EnableDistanceRequestTaxParams = {
        policyID,
        customUnit: JSON.stringify({
            customUnitName,
            customUnitID,
            attributes,
        }),
        ...(governmentRateData && Object.keys(governmentRateData.optimisticRateIDs).length > 0 ? {optimisticRateIDs: JSON.stringify(governmentRateData.optimisticRateIDs)} : {}),
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };
    API.write(WRITE_COMMANDS.ENABLE_DISTANCE_REQUEST_TAX, params, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

function enablePolicyInvoicing(policyID: string, enabled: boolean) {
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    areInvoicesEnabled: enabled,
                    pendingFields: {
                        areInvoicesEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        areInvoicesEnabled: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    areInvoicesEnabled: !enabled,
                    pendingFields: {
                        areInvoicesEnabled: null,
                    },
                },
            },
        ],
    };

    const parameters: EnablePolicyInvoicingParams = {policyID, enabled};

    API.writeWithNoDuplicatesEnableFeatureConflicts(WRITE_COMMANDS.ENABLE_POLICY_INVOICING, parameters, onyxData);

    if (enabled && getIsNarrowLayout()) {
        goBackWhenEnableFeature();
    }
}

/**
 * Enable/disable the Time Tracking feature for the policy.
 */
function enablePolicyTimeTracking(policyID: string, enabled: boolean) {
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    units: {
                        time: {
                            enabled,
                        },
                    },
                    pendingFields: {
                        isTimeTrackingEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        isTimeTrackingEnabled: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    units: {
                        time: {
                            enabled: !enabled,
                        },
                    },
                    pendingFields: {
                        isTimeTrackingEnabled: null,
                    },
                },
            },
        ],
    };

    API.writeWithNoDuplicatesEnableFeatureConflicts(WRITE_COMMANDS.ENABLE_POLICY_TIME_TRACKING, {policyID, enabled}, onyxData);

    if (enabled && getIsNarrowLayout()) {
        goBackWhenEnableFeature();
    }
}

/**
 * Update policy's time tracking default hourly rate.
 * The rate should be passed in currency units, not subunits.
 */
function setPolicyTimeTrackingDefaultRate(policyID: string, rate: number) {
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    units: {
                        time: {
                            rate,
                        },
                    },
                    pendingFields: {
                        timeTrackingDefaultRate: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        finallyData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        timeTrackingDefaultRate: null,
                    },
                },
            },
        ],
    };

    API.write(WRITE_COMMANDS.SET_POLICY_TIME_TRACKING_DEFAULT_RATE, {policyID, defaultRate: rate}, onyxData);
}

function openPolicyMoreFeaturesPage(policyID: string) {
    const params: OpenPolicyMoreFeaturesPageParams = {policyID};

    API.read(READ_COMMANDS.OPEN_POLICY_MORE_FEATURES_PAGE, params);
}

function openPolicyProfilePage(policyID: string) {
    const params: OpenPolicyProfilePageParams = {policyID, includeAllBankAccounts: true};

    API.read(READ_COMMANDS.OPEN_POLICY_PROFILE_PAGE, params);
}

function openDuplicatePolicyPage(policyID: string) {
    const params: OpenDuplicatePolicyPageParams = {policyID};

    API.read(READ_COMMANDS.OPEN_DUPLICATE_POLICY_PAGE, params);
}

function openPolicyInitialPage(policyID: string) {
    const params: OpenPolicyInitialPageParams = {policyID};

    API.read(READ_COMMANDS.OPEN_POLICY_INITIAL_PAGE, params, {
        successData: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_MEMBERS_LOADING_STATE}${policyID}`, value: {hasOnceLoaded: true}}],
    });
}

function setPolicyCustomTaxName(policyID: string, customTaxName: string, currentCustomTaxName: string | undefined) {
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    taxRates: {
                        name: customTaxName,
                        pendingFields: {name: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                        errorFields: null,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    taxRates: {
                        pendingFields: {name: null},
                        errorFields: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    taxRates: {
                        name: currentCustomTaxName,
                        pendingFields: {name: null},
                        errorFields: {name: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                    },
                },
            },
        ],
    };

    const parameters = {
        policyID,
        customTaxName,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_CUSTOM_TAX_NAME, parameters, onyxData);
}

function setWorkspaceCurrencyDefault(policyID: string, taxCode: string, currentTaxCode: string | undefined) {
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    taxRates: {
                        defaultExternalID: taxCode,
                        pendingFields: {defaultExternalID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                        errorFields: null,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    taxRates: {
                        pendingFields: {defaultExternalID: null},
                        errorFields: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    taxRates: {
                        defaultExternalID: currentTaxCode,
                        pendingFields: {defaultExternalID: null},
                        errorFields: {defaultExternalID: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                    },
                },
            },
        ],
    };

    const parameters = {
        policyID,
        taxCode,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_TAXES_CURRENCY_DEFAULT, parameters, onyxData);
}

function setForeignCurrencyDefault(policyID: string, taxCode: string, currentTaxCode: string | undefined) {
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    taxRates: {
                        foreignTaxDefault: taxCode,
                        pendingFields: {foreignTaxDefault: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                        errorFields: null,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    taxRates: {
                        pendingFields: {foreignTaxDefault: null},
                        errorFields: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    taxRates: {
                        foreignTaxDefault: currentTaxCode,
                        pendingFields: {foreignTaxDefault: null},
                        errorFields: {foreignTaxDefault: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                    },
                },
            },
        ],
    };

    const parameters = {
        policyID,
        taxCode,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_TAXES_FOREIGN_CURRENCY_DEFAULT, parameters, onyxData);
}

/**
 * Corporate (Control) upgrade fields shared between `upgradeToCorporate` and `upgradeSubmit`.
 * Keep in sync with `UpgradeToCorporate` API semantics.
 *
 * maxExpenseAge / maxExpenseAmount stay unset — the API leaves those DISABLED (empty in Rules UI).
 * Optimistically setting DEFAULT_MAX_* for those caused a brief "90 days" / "$2,000" flash (#74401).
 *
 * Receipt thresholds: UpgradeToCorporate responds with DISABLED and wipes existing values, then they
 * come back shortly after (enable Rules / sync). Re-apply prior values in successData so the Rules
 * row does not flash "Don't require receipts" between those updates. Never fall back to Control
 * defaults: the API does not persist them, so they would vanish on the next policy fetch (#101524).
 */
function getCorporateUpgradeReceiptThresholds(policy: OnyxEntry<Policy>) {
    const receiptAmount = policy?.maxExpenseAmountNoReceipt;
    const itemizedAmount = policy?.maxExpenseAmountNoItemizedReceipt;
    // Deliberately local, and deliberately NOT PolicyUtils.isMaxExpenseAmountSet, which treats a saved 0 as configured.
    // This only decides what to display optimistically while the upgrade is in flight; the upgrade itself is the API's
    // call. Carrying a Collect-era 0 through would change upgrade behavior, which is out of scope here.
    const isReceiptThresholdEnabled = (amount: number | undefined): amount is number => amount !== undefined && amount !== CONST.DISABLED_MAX_EXPENSE_VALUE && amount !== 0;

    return {
        ...(isReceiptThresholdEnabled(receiptAmount) ? {maxExpenseAmountNoReceipt: receiptAmount} : {}),
        ...(isReceiptThresholdEnabled(itemizedAmount) ? {maxExpenseAmountNoItemizedReceipt: itemizedAmount} : {}),
    };
}

function getCorporateUpgradeOnyxFields(policy: OnyxEntry<Policy>) {
    const receiptThresholds = getCorporateUpgradeReceiptThresholds(policy);

    // Required categories are a rule, so the backend turns Rules on when a policy that requires them is upgraded to Control
    const shouldEnableRules = !!policy?.requiresCategory;

    return {
        optimistic: {
            ...receiptThresholds,
            glCodes: true,
            eReceipts: policy?.outputCurrency === CONST.CURRENCY.USD ? true : policy?.eReceipts,
            harvesting: {
                enabled: false,
            },
            isAttendeeTrackingEnabled: false,
            ...(shouldEnableRules ? {areRulesEnabled: true} : {}),
        },
        // successData must re-apply these because SaveResponseInOnyx applies successData last, and the
        // UpgradeToCorporate response otherwise leaves receipt thresholds DISABLED.
        success: {
            ...receiptThresholds,
        },
        failure: {
            maxExpenseAmountNoReceipt: policy?.maxExpenseAmountNoReceipt ?? null,
            maxExpenseAmountNoItemizedReceipt: policy?.maxExpenseAmountNoItemizedReceipt ?? null,
            glCodes: policy?.glCodes ?? null,
            harvesting: policy?.harvesting ?? null,
            isAttendeeTrackingEnabled: null,
            eReceipts: policy?.eReceipts,
            ...(shouldEnableRules ? {areRulesEnabled: policy?.areRulesEnabled ?? null} : {}),
        },
    };
}

function upgradeToCorporate(policy: OnyxEntry<Policy>, featureName?: string) {
    if (!policy) {
        return;
    }

    const policyID = policy.id;
    const {optimistic: corporateUpgradeOptimistic, success: corporateUpgradeSuccess, failure: corporateUpgradeFailureRevert} = getCorporateUpgradeOnyxFields(policy);

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isPendingUpgrade: true,
                type: CONST.POLICY.TYPE.CORPORATE,
                ...corporateUpgradeOptimistic,
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isPendingUpgrade: false,
                ...corporateUpgradeSuccess,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isPendingUpgrade: false,
                type: policy?.type,
                ...corporateUpgradeFailureRevert,
            },
        },
    ];

    const parameters: UpgradeToCorporateParams = {policyID, ...(featureName ? {featureName} : {})};

    API.write(WRITE_COMMANDS.UPGRADE_TO_CORPORATE, parameters, {optimisticData, successData, failureData});
}

/**
 * Upgrades several workspaces to Corporate (Control) in a single `UpgradeToCorporate` call by passing
 * `policyIDList` instead of `policyID`. Used by the copy-settings flow when Control-only settings are
 * being copied onto Collect (Team) targets.
 */
function bulkUpgradeToCorporate(policies: Policy[]) {
    const policiesToUpgrade = policies.filter((policy): policy is Policy => !!policy);
    if (policiesToUpgrade.length === 0) {
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [];

    for (const policy of policiesToUpgrade) {
        const policyID = policy.id;
        const {optimistic: corporateUpgradeOptimistic, success: corporateUpgradeSuccess, failure: corporateUpgradeFailureRevert} = getCorporateUpgradeOnyxFields(policy);

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isPendingUpgrade: true,
                type: CONST.POLICY.TYPE.CORPORATE,
                ...corporateUpgradeOptimistic,
            },
        });

        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isPendingUpgrade: false,
                ...corporateUpgradeSuccess,
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isPendingUpgrade: false,
                type: policy.type,
                ...corporateUpgradeFailureRevert,
            },
        });
    }

    const parameters: UpgradeToCorporateParams = {policyIDList: policiesToUpgrade.map((policy) => policy.id).join(',')};

    API.write(WRITE_COMMANDS.UPGRADE_TO_CORPORATE, parameters, {optimisticData, successData, failureData});
}

/**
 * Handle the upgrade from submit to corporate or control based on the target type
 * @param policy - Workspace policy being upgraded
 * @param targetType - the type to upgrade to, either team or corporate
 * @param currentUserEmail - Signed-in user's email (login)
 * @param currentUserAccountID - Signed-in user's account ID
 * @param priorFirstDayFreeTrial - Prior `ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL` (for rollback); pass `undefined` if unset.
 * @param priorLastDayFreeTrial - Prior `ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL` (for rollback); pass `undefined` if unset.
 * @param reportID - Optional report ID related to this upgrade flow
 */
function upgradeSubmit(
    policy: OnyxEntry<Policy>,
    targetType: Policy['type'],
    currentUserEmail: string,
    currentUserAccountID: number | undefined,
    priorFirstDayFreeTrial: string | undefined,
    priorLastDayFreeTrial: string | undefined,
    reportID?: string | undefined,
) {
    if (!policy) {
        return;
    }

    type UpgradeSubmitOnyxKey = typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL | typeof ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL;

    const now = new Date();
    // Match the backend's UTC DB timestamp format for optimistic trial dates.
    const optimisticFirstDayFreeTrial = formatInTimeZone(subMinutes(now, 1), 'UTC', CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
    const optimisticLastDayFreeTrial = formatInTimeZone(addDays(now, 30), 'UTC', CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);

    const policyID = policy?.id ?? CONST.POLICY.ID_FAKE;
    const currentUserLogin = currentUserEmail ?? '';
    const priorOwner = policy?.owner;
    const priorOwnerAccountID = policy?.ownerAccountID;

    const employeeList = policy?.employeeList ?? {};
    const memberEmails = Object.keys(employeeList);
    if (priorOwner && !(priorOwner in employeeList)) {
        memberEmails.push(priorOwner);
    }
    if (currentUserLogin && !(currentUserLogin in employeeList)) {
        memberEmails.push(currentUserLogin);
    }

    const optimisticEmployeeList: Record<string, PolicyEmployee> = {};

    for (const email of memberEmails) {
        const existing = employeeList[email] ?? {};
        const isCurrentUser = email === currentUserLogin;
        const nextRole = isCurrentUser ? CONST.POLICY.ROLE.ADMIN : CONST.POLICY.ROLE.USER;
        optimisticEmployeeList[email] = {
            ...existing,
            ...(existing.email ? {} : {email}),
            ...(existing.submitsTo === undefined && isCurrentUser ? {submitsTo: email} : {}),
            role: nextRole,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
        };
    }

    const successEmployeeList = memberEmails.reduce<Record<string, Pick<PolicyEmployee, 'pendingAction'>>>((member, email) => {
        // eslint-disable-next-line no-param-reassign
        member[email] = {pendingAction: null};
        return member;
    }, {});

    const optimisticOwnerAccountID = currentUserAccountID !== undefined && currentUserLogin ? Number(currentUserAccountID) : priorOwnerAccountID;

    const isCorporateControlUpgrade = targetType === CONST.POLICY.TYPE.CORPORATE;
    const corporateUpgradeOnyxFields = isCorporateControlUpgrade ? getCorporateUpgradeOnyxFields(policy) : null;

    let newReimbursementChoice;
    if (!!policy?.achAccount && !isCurrencySupportedForDirectReimbursement(policy?.outputCurrency ?? '')) {
        newReimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL;
    } else {
        newReimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES;
    }
    const optimisticData: Array<OnyxUpdate<UpgradeSubmitOnyxKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL,
            value: optimisticFirstDayFreeTrial,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL,
            value: optimisticLastDayFreeTrial,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isPendingUpgrade: true,
                type: targetType,
                canDowngrade: false,
                areCompanyCardsEnabled: true,
                reimbursementChoice: newReimbursementChoice,
                owner: currentUserLogin,
                ...(optimisticOwnerAccountID !== undefined ? {ownerAccountID: optimisticOwnerAccountID} : {}),
                role: CONST.POLICY.ROLE.ADMIN,
                employeeList: optimisticEmployeeList,
                ...(corporateUpgradeOnyxFields?.optimistic ?? {}),
                pendingFields: {
                    type: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        },
    ];
    const successData: Array<OnyxUpdate<UpgradeSubmitOnyxKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isPendingUpgrade: false,
                pendingFields: {type: null},
                errorFields: null,
                owner: currentUserLogin || priorOwner,
                ...(optimisticOwnerAccountID !== undefined ? {ownerAccountID: optimisticOwnerAccountID} : {}),
                role: CONST.POLICY.ROLE.ADMIN,
                employeeList: successEmployeeList,
                ...(corporateUpgradeOnyxFields?.success ?? {}),
            },
        },
    ];
    const failureData: Array<OnyxUpdate<UpgradeSubmitOnyxKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL,
            value: priorFirstDayFreeTrial ?? null,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL,
            value: priorLastDayFreeTrial ?? null,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isPendingUpgrade: false,
                type: policy?.type,
                canDowngrade: policy?.canDowngrade ?? null,
                areCompanyCardsEnabled: policy?.areCompanyCardsEnabled,
                pendingFields: {type: null},
                reimbursementChoice: policy?.reimbursementChoice,
                owner: priorOwner,
                ...(priorOwnerAccountID !== undefined ? {ownerAccountID: priorOwnerAccountID} : {}),
                ...(policy?.role !== undefined ? {role: policy.role} : {}),
                ...(policy?.employeeList ? {employeeList: policy.employeeList} : {}),
                ...(corporateUpgradeOnyxFields?.failure ?? {}),
                errorFields: {type: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
            },
        },
    ];

    API.write(WRITE_COMMANDS.UPGRADE_SUBMIT, {policyID, targetType, reportID}, {optimisticData, successData, failureData});
}

function downgradeToTeam(policyID: string, currentType: Policy['type'], currentIsAttendeeTrackingEnabled: Policy['isAttendeeTrackingEnabled'], shouldKeepRulesEnabled = false) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isPendingDowngrade: true,
                type: CONST.POLICY.TYPE.TEAM,
                isAttendeeTrackingEnabled: null,
                // Keep Rules on for Collect + Rules Revamp when the feature was effectively enabled pre-downgrade.
                ...(shouldKeepRulesEnabled ? {areRulesEnabled: true} : {}),
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isPendingDowngrade: false,
                ...(shouldKeepRulesEnabled ? {areRulesEnabled: true} : {}),
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isPendingDowngrade: false,
                type: currentType,
                isAttendeeTrackingEnabled: currentIsAttendeeTrackingEnabled,
            },
        },
    ];

    const parameters: DowngradeToTeamParams = {policyID};

    API.write(WRITE_COMMANDS.DOWNGRADE_TO_TEAM, parameters, {optimisticData, successData, failureData});
}

function setWorkspaceDefaultSpendCategory(policyID: string, groupID: string, category: string, mccGroup: Policy['mccGroup']) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = mccGroup
        ? [
              {
                  onyxMethod: Onyx.METHOD.MERGE,
                  key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                  value: {
                      mccGroup: {
                          ...mccGroup,
                          [groupID]: {
                              category,
                              groupID,
                              pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                          },
                      },
                  },
              },
          ]
        : [];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = mccGroup
        ? [
              {
                  onyxMethod: Onyx.METHOD.MERGE,
                  key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                  value: {
                      mccGroup: {
                          ...mccGroup,
                          [groupID]: {
                              ...mccGroup[groupID],
                              pendingAction: null,
                          },
                      },
                  },
              },
          ]
        : [];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = mccGroup
        ? [
              {
                  onyxMethod: Onyx.METHOD.MERGE,
                  key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                  value: {
                      mccGroup: {
                          [groupID]: {
                              pendingAction: null,
                          },
                      },
                  },
              },
          ]
        : [];

    API.write(WRITE_COMMANDS.SET_WORKSPACE_DEFAULT_SPEND_CATEGORY, {policyID, groupID, category}, {optimisticData, successData, failureData});
}

/**
 * Call the API to set the receipt required amount for the given policy
 * @param policyID - id of the policy to set the receipt required amount
 * @param maxExpenseAmountNoReceipt - new value of the receipt required amount
 */
function setPolicyMaxExpenseAmountNoReceipt(
    policyID: string,
    maxExpenseAmountNoReceipt: string,
    currentMaxExpenseAmountNoReceipt: number | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const parsedMaxExpenseAmountNoReceipt = maxExpenseAmountNoReceipt === '' ? CONST.DISABLED_MAX_EXPENSE_VALUE : CurrencyUtils.convertToBackendAmount(parseFloat(maxExpenseAmountNoReceipt));

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    maxExpenseAmountNoReceipt: parsedMaxExpenseAmountNoReceipt,
                    pendingFields: {
                        maxExpenseAmountNoReceipt: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {maxExpenseAmountNoReceipt: null},
                    errorFields: null,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    maxExpenseAmountNoReceipt: currentMaxExpenseAmountNoReceipt,
                    pendingFields: {maxExpenseAmountNoReceipt: null},
                    errorFields: {maxExpenseAmountNoReceipt: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                },
            },
        ],
    };

    const parameters = {
        policyID,
        maxExpenseAmountNoReceipt: parsedMaxExpenseAmountNoReceipt,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_EXPENSE_MAX_AMOUNT_NO_RECEIPT, parameters, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

/**
 * Call the API to set the itemized receipt required amount for the given policy
 * @param policyID - id of the policy to set the itemized receipt required amount
 * @param maxExpenseAmountNoItemizedReceipt - new value of the itemized receipt required amount
 */
function setPolicyMaxExpenseAmountNoItemizedReceipt(
    policyID: string,
    maxExpenseAmountNoItemizedReceipt: string,
    currentMaxExpenseAmountNoItemizedReceipt: number | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const parsedMaxExpenseAmountNoItemizedReceipt =
        maxExpenseAmountNoItemizedReceipt === '' ? CONST.DISABLED_MAX_EXPENSE_VALUE : CurrencyUtils.convertToBackendAmount(parseFloat(maxExpenseAmountNoItemizedReceipt));

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    maxExpenseAmountNoItemizedReceipt: parsedMaxExpenseAmountNoItemizedReceipt,
                    pendingFields: {
                        maxExpenseAmountNoItemizedReceipt: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {maxExpenseAmountNoItemizedReceipt: null},
                    errorFields: null,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    maxExpenseAmountNoItemizedReceipt: currentMaxExpenseAmountNoItemizedReceipt,
                    pendingFields: {maxExpenseAmountNoItemizedReceipt: null},
                    errorFields: {maxExpenseAmountNoItemizedReceipt: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                },
            },
        ],
    };

    const parameters: SetPolicyExpenseMaxAmountNoItemizedReceipt = {
        policyID,
        maxExpenseAmountNoItemizedReceipt: parsedMaxExpenseAmountNoItemizedReceipt,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_EXPENSE_MAX_AMOUNT_NO_ITEMIZED_RECEIPT, parameters, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

/**
 * Call the API to set the max expense amount for the given policy
 * @param policyID - id of the policy to set the max expense amount
 * @param maxExpenseAmount - new value of the max expense amount
 */
function setPolicyMaxExpenseAmount(
    policyID: string,
    maxExpenseAmount: string,
    currentMaxExpenseAmount: number | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const parsedMaxExpenseAmount = maxExpenseAmount === '' ? CONST.DISABLED_MAX_EXPENSE_VALUE : CurrencyUtils.convertToBackendAmount(parseFloat(maxExpenseAmount));

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    maxExpenseAmount: parsedMaxExpenseAmount,
                    pendingFields: {
                        maxExpenseAmount: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {maxExpenseAmount: null},
                    errorFields: null,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    maxExpenseAmount: currentMaxExpenseAmount,
                    pendingFields: {maxExpenseAmount: null},
                    errorFields: {maxExpenseAmount: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                },
            },
        ],
    };

    const parameters = {
        policyID,
        maxExpenseAmount: parsedMaxExpenseAmount,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_EXPENSE_MAX_AMOUNT, parameters, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

/**
 * @param policyID
 * @param prohibitedExpenses - The full prohibited expenses values to save
 * @param previousProhibitedExpenses - The previous prohibited expenses values from Onyx
 */
function setPolicyProhibitedExpenses(policyID: string, prohibitedExpenses: ProhibitedExpenses, previousProhibitedExpenses: ProhibitedExpenses | undefined) {
    const prohibitedExpenseKeys = Object.values(CONST.POLICY.PROHIBITED_EXPENSES);
    const changedKeys = prohibitedExpenseKeys.filter((key) => prohibitedExpenses[key] !== previousProhibitedExpenses?.[key]);

    if (changedKeys.length === 0) {
        return;
    }

    const pendingFields = changedKeys.reduce<NonNullable<ProhibitedExpenses['pendingFields']>>((acc, key) => {
        acc[key] = CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE;
        return acc;
    }, {});

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    prohibitedExpenses: {
                        ...prohibitedExpenses,
                        pendingFields,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    prohibitedExpenses: {
                        pendingFields: Object.fromEntries(changedKeys.map((key) => [key, null])),
                    },
                    errorFields: null,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    prohibitedExpenses: previousProhibitedExpenses,
                    errorFields: {prohibitedExpenses: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                },
            },
        ],
    };

    const {pendingFields: pendingFieldsToRemove, ...prohibitedExpensesWithoutPendingFields} = prohibitedExpenses;
    const parameters: SetPolicyProhibitedExpensesParams = {
        policyID,
        prohibitedExpenses: JSON.stringify(prohibitedExpensesWithoutPendingFields),
    };

    API.write(WRITE_COMMANDS.SET_POLICY_PROHIBITED_EXPENSES, parameters, onyxData);
}

/**
 *
 * @param policyID
 * @param prohibitedExpense
 */

/**
 * Call the API to set the max expense age for the given policy
 * @param policyID - id of the policy to set the max expense age
 * @param maxExpenseAge - the max expense age value given in days
 */
function setPolicyMaxExpenseAge(policyID: string, maxExpenseAge: string, currentMaxExpenseAge: number | undefined, reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {}) {
    const parsedMaxExpenseAge = maxExpenseAge === '' ? CONST.DISABLED_MAX_EXPENSE_VALUE : parseInt(maxExpenseAge, 10);

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    maxExpenseAge: parsedMaxExpenseAge,
                    pendingFields: {
                        maxExpenseAge: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        maxExpenseAge: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    maxExpenseAge: currentMaxExpenseAge,
                    pendingFields: {maxExpenseAge: null},
                    errorFields: {maxExpenseAge: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                },
            },
        ],
    };

    const parameters = {
        policyID,
        maxExpenseAge: parsedMaxExpenseAge,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_EXPENSE_MAX_AGE, parameters, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

/**
 * Call the API to set the custom rules for the given policy
 * @param policyID - id of the policy to set the max expense age
 * @param customRules - the custom rules description in natural language
 */
function updateCustomRules(policyID: string, customRules: string, currentCustomRules: string | undefined) {
    const parsedCustomRules = ReportUtils.getParsedComment(customRules);
    if (parsedCustomRules === currentCustomRules) {
        return;
    }

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    customRules: parsedCustomRules,
                    pendingFields: {
                        customRules: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        customRules: null,
                        // TODO
                        // maxExpenseAge: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    customRules: currentCustomRules,
                    pendingFields: {customRules: null},
                    errorFields: {customRules: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                    // TODO
                    // pendingFields: {maxExpenseAge: null},
                    // errorFields: {maxExpenseAge: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                },
            },
        ],
    };

    const parameters = {
        policyID,
        description: parsedCustomRules,
    };

    API.write(WRITE_COMMANDS.UPDATE_CUSTOM_RULES, parameters, onyxData);
}

/**
 * Call the API to enable or disable the billable mode for the given policy
 * @param policyID - id of the policy to enable or disable the billable mode
 * @param defaultBillable - whether the billable mode is enabled in the given policy
 */
function setPolicyBillableMode(
    policyID: string,
    defaultBillable: boolean,
    currentDefaultBillable: boolean | undefined,
    currentDefaultBillableDisabled: boolean | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    defaultBillable,
                    disabledFields: {
                        defaultBillable: false,
                    },
                    pendingFields: {
                        defaultBillable: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                        disabledFields: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        defaultBillable: null,
                        disabledFields: null,
                    },
                    errorFields: null,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    disabledFields: {defaultBillable: currentDefaultBillableDisabled},
                    defaultBillable: currentDefaultBillable,
                    pendingFields: {defaultBillable: null, disabledFields: null},
                    errorFields: {defaultBillable: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                },
            },
        ],
    };

    const parameters: SetPolicyBillableModeParams = {
        policyID,
        defaultBillable,
        disabledFields: JSON.stringify({
            defaultBillable: false,
        }),
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_BILLABLE_MODE, parameters, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

function getCashExpenseReimbursableMode(policy: OnyxEntry<Policy>): PolicyCashExpenseMode | undefined {
    if (!policy) {
        return undefined;
    }

    // `defaultReimbursable` is optional on the policy blob. An absent value means "reimbursable",
    // which is what the backend and the expense creation path both assume, so read it the same way
    // here. Treating an absent value as `false` made this page claim "always non-reimbursable" on
    // workspaces that actually create reimbursable expenses.
    const defaultReimbursable = policy.defaultReimbursable ?? true;
    const isReimbursableDisabled = !!policy.disabledFields?.reimbursable;

    if (defaultReimbursable && !isReimbursableDisabled) {
        return CONST.POLICY.CASH_EXPENSE_REIMBURSEMENT_CHOICES.REIMBURSABLE_DEFAULT;
    }

    if (!defaultReimbursable && !isReimbursableDisabled) {
        return CONST.POLICY.CASH_EXPENSE_REIMBURSEMENT_CHOICES.NON_REIMBURSABLE_DEFAULT;
    }

    if (defaultReimbursable && isReimbursableDisabled) {
        return CONST.POLICY.CASH_EXPENSE_REIMBURSEMENT_CHOICES.ALWAYS_REIMBURSABLE;
    }

    return CONST.POLICY.CASH_EXPENSE_REIMBURSEMENT_CHOICES.ALWAYS_NON_REIMBURSABLE;
}

/**
 * Call the API to enable or disable the reimbursable mode for the given policy
 * @param policyID - id of the policy to enable or disable the reimbursable mode
 * @param reimbursableMode - reimbursable mode to set for the given policy
 * @param originalDefaultReimbursable - original default reimbursable value
 * @param originalDefaultReimbursableDisabled - original default reimbursable disabled value
 */
function setPolicyReimbursableMode(
    policyID: string,
    reimbursableMode: PolicyCashExpenseMode,
    originalDefaultReimbursable: boolean | undefined,
    originalDefaultReimbursableDisabled: boolean | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const defaultReimbursable =
        reimbursableMode === CONST.POLICY.CASH_EXPENSE_REIMBURSEMENT_CHOICES.REIMBURSABLE_DEFAULT || reimbursableMode === CONST.POLICY.CASH_EXPENSE_REIMBURSEMENT_CHOICES.ALWAYS_REIMBURSABLE;
    const reimbursableDisabled =
        reimbursableMode === CONST.POLICY.CASH_EXPENSE_REIMBURSEMENT_CHOICES.ALWAYS_REIMBURSABLE ||
        reimbursableMode === CONST.POLICY.CASH_EXPENSE_REIMBURSEMENT_CHOICES.ALWAYS_NON_REIMBURSABLE;

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    defaultReimbursable,
                    disabledFields: {
                        reimbursable: reimbursableDisabled,
                    },
                    pendingFields: {
                        defaultReimbursable: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                        disabledFields: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        defaultReimbursable: null,
                        disabledFields: null,
                    },
                    errorFields: null,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    disabledFields: {reimbursable: originalDefaultReimbursableDisabled},
                    defaultReimbursable: originalDefaultReimbursable,
                    pendingFields: {defaultReimbursable: null, disabledFields: null},
                    errorFields: {defaultReimbursable: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                },
            },
        ],
    };

    const parameters: SetPolicyCashExpenseModeParams = {
        policyID,
        defaultReimbursable,
        disabledFields: JSON.stringify({
            reimbursable: reimbursableDisabled,
        }),
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_REIMBURSABLE_MODE, parameters, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

/**
 * Call the API to disable the billable mode for the given policy
 * @param policyID - id of the policy to enable or disable the billable mode
 */
function disableWorkspaceBillableExpenses(policyID: string) {
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    disabledFields: {
                        defaultBillable: true,
                    },
                    pendingFields: {
                        disabledFields: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        disabledFields: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {disabledFields: null},
                    disabledFields: {defaultBillable: false},
                },
            },
        ],
    };

    const parameters: DisablePolicyBillableModeParams = {
        policyID,
    };

    API.write(WRITE_COMMANDS.DISABLE_POLICY_BILLABLE_MODE, parameters, onyxData);
}

/**
 * The pending state might be set by either setPolicyBillableMode or disableWorkspaceBillableExpenses.
 * setPolicyBillableMode changes disabledFields and defaultBillable and is called when disabledFields.defaultBillable is set.
 * Otherwise, disableWorkspaceBillableExpenses is used and it changes only disabledFields
 */
function getBillableExpensesPendingAction(policy: OnyxEntry<Policy>): PendingAction | undefined {
    if (policy?.pendingFields?.defaultBillable) {
        return policy.pendingFields.defaultBillable;
    }

    if (policy?.disabledFields?.defaultBillable && policy?.pendingFields?.disabledFields) {
        return policy.pendingFields.disabledFields;
    }

    return undefined;
}

function toggleBillableExpenses(policy: OnyxEntry<Policy>, reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {}) {
    if (policy?.disabledFields?.defaultBillable) {
        // Enabling billable tracking sends the same SET_POLICY_BILLABLE_MODE command that completes the "Review
        // your workspace settings" onboarding task as a side effect, so forward the optimistic completion data too.
        setPolicyBillableMode(policy.id, false, policy?.defaultBillable, true, reviewWorkspaceSettingsTaskData);
    } else if (policy) {
        disableWorkspaceBillableExpenses(policy.id);
    }
}

function getWorkspaceEReceiptsEnabledOnyxData(policyID: string, enabled: boolean, currentEnabled: boolean | undefined): OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> {
    return {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    eReceipts: enabled,
                    pendingFields: {
                        eReceipts: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        eReceipts: null,
                    },
                    errorFields: null,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    eReceipts: currentEnabled,
                    pendingFields: {defaultBillable: null},
                    errorFields: {defaultBillable: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                },
            },
        ],
    };
}

function setWorkspaceEReceiptsEnabled(policyID: string, enabled: boolean, currentEnabled: boolean | undefined) {
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = getWorkspaceEReceiptsEnabledOnyxData(policyID, enabled, currentEnabled);

    const parameters = {
        policyID,
        enabled,
    };

    API.write(WRITE_COMMANDS.SET_WORKSPACE_ERECEIPTS_ENABLED, parameters, onyxData);
}

function setPolicyRequireCompanyCardsEnabled(policy: Policy, requireCompanyCardsEnabled: boolean) {
    const policyID = policy.id;
    const originalRequireCompanyCardsEnabled = !!policy?.requireCompanyCardsEnabled;

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    requireCompanyCardsEnabled,
                    pendingFields: {
                        requireCompanyCardsEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        requireCompanyCardsEnabled: null,
                    },
                    errorFields: null,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    requireCompanyCardsEnabled: originalRequireCompanyCardsEnabled,
                    pendingFields: {requireCompanyCardsEnabled: null},
                    errorFields: {requireCompanyCardsEnabled: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                },
            },
        ],
    };

    const parameters = {
        policyID,
        enabled: requireCompanyCardsEnabled,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_REQUIRE_COMPANY_CARDS_ENABLED, parameters, onyxData);
}

function setPolicyAttendeeTrackingEnabled(policyID: string, isAttendeeTrackingEnabled: boolean, currentIsAttendeeTrackingEnabled: boolean | undefined) {
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    isAttendeeTrackingEnabled,
                    pendingFields: {
                        isAttendeeTrackingEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        isAttendeeTrackingEnabled: null,
                    },
                    errorFields: null,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    isAttendeeTrackingEnabled: currentIsAttendeeTrackingEnabled,
                    pendingFields: {isAttendeeTrackingEnabled: null},
                    errorFields: {isAttendeeTrackingEnabled: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                },
            },
        ],
    };

    const parameters = {
        policyID,
        enabled: isAttendeeTrackingEnabled,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_ATTENDEE_TRACKING_ENABLED, parameters, onyxData);
}

function setPolicyReceiptVisibilityPublic(policyID: string, isReceiptVisibilityPublic: boolean, currentIsReceiptVisibilityPublic: boolean | undefined) {
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    isReceiptVisibilityPublic,
                    pendingFields: {
                        isReceiptVisibilityPublic: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        isReceiptVisibilityPublic: null,
                    },
                    errorFields: null,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    isReceiptVisibilityPublic: currentIsReceiptVisibilityPublic ?? null,
                    pendingFields: {isReceiptVisibilityPublic: null},
                    errorFields: {isReceiptVisibilityPublic: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                },
            },
        ],
    };

    const parameters = {
        policyID,
        enabled: isReceiptVisibilityPublic,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_PUBLIC_RECEIPT_VISIBILITY_ENABLED, parameters, onyxData);
}

function setPolicyAutomaticJoiningEnabled(policyID: string, automaticJoiningEnabled: boolean, currentAutomaticJoiningEnabled: boolean | undefined) {
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    automaticJoiningEnabled,
                    pendingFields: {
                        automaticJoiningEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        automaticJoiningEnabled: null,
                    },
                    errorFields: {automaticJoiningEnabled: null},
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    automaticJoiningEnabled: currentAutomaticJoiningEnabled ?? null,
                    pendingFields: {automaticJoiningEnabled: null},
                    errorFields: {automaticJoiningEnabled: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                },
            },
        ],
    };

    const parameters = {
        policyID,
        enabled: automaticJoiningEnabled,
    };

    API.write(WRITE_COMMANDS.POLICY_SET_AUTO_JOINING, parameters, onyxData);
}

/**
 * Call the API to set default report title pattern for the given policy
 * @param policyID - id of the policy to apply the naming pattern to
 * @param customName - name pattern to be used for the reports
 */
function setPolicyDefaultReportTitle(
    policyID: string,
    customName: string,
    currentReportTitleField: PolicyReportField | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    if (customName === currentReportTitleField?.defaultValue) {
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                fieldList: {
                    [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: {
                        defaultValue: customName,
                        pendingFields: {defaultValue: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                fieldList: {
                    [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: {pendingFields: {defaultValue: null}},
                },
                errorFields: null,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                fieldList: {
                    [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: {...currentReportTitleField, pendingFields: {defaultValue: null}},
                },
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The report title screens read errors under defaultValue, but ErrorFields expects a message at the title key.
                errorFields: {
                    fieldList: {
                        [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: {
                            defaultValue: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                        },
                    },
                } as unknown as ErrorFields,
            },
        },
    ];

    const parameters: SetPolicyDefaultReportTitleParams = {
        value: customName,
        policyID,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_DEFAULT_REPORT_TITLE, parameters, withReviewWorkspaceSettingsTaskData({optimisticData, successData, failureData}, reviewWorkspaceSettingsTaskData));
}

/**
 * Call the API to enable or disable enforcing the naming pattern for member created reports on a policy
 * @param policyID - id of the policy to apply the naming pattern to
 * @param enforced - flag whether to enforce policy name
 */
function setPolicyPreventMemberCreatedTitle(
    policyID: string,
    enforced: boolean,
    currentReportTitleField: PolicyReportField | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    // When fieldList is empty, deletable is undefined. We treat undefined as true (not enforced) to match OldDot's fallback behavior.
    const currentDeletable = currentReportTitleField?.deletable ?? true;
    if (!enforced === currentDeletable) {
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                fieldList: {
                    [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: {...currentReportTitleField, deletable: !enforced, pendingFields: {deletable: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}},
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                fieldList: {
                    [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: {pendingFields: {deletable: null}},
                },
                errorFields: null,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                fieldList: {
                    [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: {...currentReportTitleField, pendingFields: {deletable: null}},
                },
                errorFields: {
                    fieldList: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        },
    ];

    const parameters: SetPolicyPreventMemberCreatedTitleParams = {
        enforced,
        policyID,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(
        WRITE_COMMANDS.SET_POLICY_PREVENT_MEMBER_CREATED_TITLE,
        parameters,
        withReviewWorkspaceSettingsTaskData({optimisticData, successData, failureData}, reviewWorkspaceSettingsTaskData),
    );
}

/**
 * Call the API to enable or disable self approvals for the reports
 * @param policyID - id of the policy to apply the naming pattern to
 * @param preventSelfApproval - flag whether to prevent workspace members from approving their own expense reports
 * @param currentPreventSelfApproval - current value of preventSelfApproval
 */
function setPolicyPreventSelfApproval(
    policyID: string,
    preventSelfApproval: boolean,
    currentPreventSelfApproval: boolean | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    if (preventSelfApproval === currentPreventSelfApproval) {
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                preventSelfApproval,
                pendingFields: {
                    preventSelfApproval: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                pendingFields: {
                    preventSelfApproval: null,
                },
                errorFields: null,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                preventSelfApproval: currentPreventSelfApproval ?? false,
                pendingFields: {
                    preventSelfApproval: null,
                },
                errorFields: {
                    preventSelfApproval: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        },
    ];

    const parameters: SetPolicyPreventSelfApprovalParams = {
        preventSelfApproval,
        policyID,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_PREVENT_SELF_APPROVAL, parameters, withReviewWorkspaceSettingsTaskData({optimisticData, successData, failureData}, reviewWorkspaceSettingsTaskData));

    // Changing preventSelfApproval on a policy changes which bills appear in Needs approval.
    if (!getIsOffline()) {
        evictBillSearchSnapshots();
    }
}

/**
 * Call the API to control whether non-reimbursable reports can be marked as paid
 * @param policyID - ID of the policy to update
 * @param preventPayoutNonReimbursableReports - Whether non-reimbursable reports can be marked as paid. Set to true to prevent payout, false to allow it.
 * @param currentPreventPayoutNonReimbursableReports - current value of preventPayoutNonReimbursableReports
 */
function setPolicyPreventPayoutNonReimbursableReports(policyID: string, preventPayoutNonReimbursableReports: boolean, currentPreventPayoutNonReimbursableReports: boolean | undefined) {
    if (preventPayoutNonReimbursableReports === currentPreventPayoutNonReimbursableReports) {
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                preventPayoutNonReimbursableReports,
                pendingFields: {
                    preventPayoutNonReimbursableReports: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                pendingFields: {
                    preventPayoutNonReimbursableReports: null,
                },
                errorFields: null,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                preventPayoutNonReimbursableReports: currentPreventPayoutNonReimbursableReports ?? null,
                pendingFields: {
                    preventPayoutNonReimbursableReports: null,
                },
                errorFields: {
                    preventPayoutNonReimbursableReports: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        },
    ];

    const parameters: SetPolicyPreventPayoutNonReimbursableReportsParams = {
        policyID,
        enabled: preventPayoutNonReimbursableReports,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_PREVENT_PAYOUT_NON_REIMBURSABLE_REPORTS, parameters, {
        optimisticData,
        successData,
        failureData,
    });
}

function setPolicyAllowAutoSubmitWithViolationsAndComments(policyID: string, enabled: boolean, currentValue: boolean) {
    if (enabled === currentValue) {
        return;
    }

    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
    const parameters: SetPolicyAllowAutoSubmitWithViolationsAndCommentsParams = {
        policyID,
        enabled,
    };
    API.write(WRITE_COMMANDS.SET_POLICY_ALLOW_AUTO_SUBMIT_WITH_VIOLATIONS_AND_COMMENTS, parameters, {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    shouldAllowAutoSubmitWithViolationsAndComments: enabled,
                    pendingFields: {
                        shouldAllowAutoSubmitWithViolationsAndComments: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                    errorFields: {
                        shouldAllowAutoSubmitWithViolationsAndComments: null,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    pendingFields: {
                        shouldAllowAutoSubmitWithViolationsAndComments: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    shouldAllowAutoSubmitWithViolationsAndComments: currentValue,
                    pendingFields: {
                        shouldAllowAutoSubmitWithViolationsAndComments: null,
                    },
                    errorFields: {
                        shouldAllowAutoSubmitWithViolationsAndComments: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                    },
                },
            },
        ],
    });
}

/**
 * Call the API to apply automatic approval limit for the given policy
 * @param policyID - id of the policy to apply the limit to
 * @param limit - max amount for auto-approval of the reports in the given policy
 * @param currentAutoApprovalLimit - current value of autoApproval.limit
 */
function setPolicyAutomaticApprovalLimit(
    policyID: string,
    limit: string,
    currentAutoApprovalLimit: number | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const fallbackLimit = limit === '' ? '0' : limit;
    const parsedLimit = CurrencyUtils.convertToBackendAmount(parseFloat(fallbackLimit));

    if (parsedLimit === (currentAutoApprovalLimit ?? CONST.POLICY.AUTO_APPROVE_REPORTS_UNDER_DEFAULT_CENTS)) {
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                autoApproval: {
                    limit: parsedLimit,
                    pendingFields: {limit: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                autoApproval: {
                    pendingFields: {
                        limit: null,
                    },
                },
                errorFields: null,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                autoApproval: {
                    limit: currentAutoApprovalLimit ?? CONST.POLICY.AUTO_APPROVE_REPORTS_UNDER_DEFAULT_CENTS,
                    pendingFields: {
                        limit: null,
                    },
                },
                errorFields: {
                    autoApproval: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        },
    ];

    const parameters: SetPolicyAutomaticApprovalLimitParams = {
        limit: parsedLimit,
        policyID,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(
        WRITE_COMMANDS.SET_POLICY_AUTOMATIC_APPROVAL_LIMIT,
        parameters,
        withReviewWorkspaceSettingsTaskData({optimisticData, successData, failureData}, reviewWorkspaceSettingsTaskData),
    );
}

/**
 * Call the API to set the audit rate for the given policy
 * @param policyID - id of the policy to apply the limit to
 * @param auditRate - percentage of the reports to be qualified for a random audit
 * @param currentAutoApprovalAuditRate - current value of autoApproval.auditRate
 */
function setPolicyAutomaticApprovalRate(
    policyID: string,
    auditRate: string,
    currentAutoApprovalAuditRate: number | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const fallbackAuditRate = auditRate === '' ? '0' : auditRate;
    const parsedAuditRate = parseInt(fallbackAuditRate, 10) / 100;

    // The auditRate arrives as an int to this method so we will convert it to a float before sending it to the API.
    if (parsedAuditRate === (currentAutoApprovalAuditRate ?? CONST.POLICY.RANDOM_AUDIT_DEFAULT_PERCENTAGE)) {
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                autoApproval: {
                    auditRate: parsedAuditRate,
                    pendingFields: {
                        auditRate: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                autoApproval: {
                    pendingFields: {
                        auditRate: null,
                    },
                },
                errorFields: null,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                autoApproval: {
                    auditRate: currentAutoApprovalAuditRate ?? CONST.POLICY.RANDOM_AUDIT_DEFAULT_PERCENTAGE,
                    pendingFields: {
                        auditRate: null,
                    },
                },
                errorFields: {
                    autoApproval: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        },
    ];

    const parameters: SetPolicyAutomaticApprovalRateParams = {
        auditRate: parsedAuditRate,
        policyID,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(
        WRITE_COMMANDS.SET_POLICY_AUTOMATIC_APPROVAL_RATE,
        parameters,
        withReviewWorkspaceSettingsTaskData({optimisticData, successData, failureData}, reviewWorkspaceSettingsTaskData),
    );
}

/**
 * Call the API to enable auto-approval for the reports in the given policy
 * @param policyID - id of the policy to apply the limit to
 * @param enabled - whether auto-approve for the reports is enabled in the given policy
 */
function enableAutoApprovalOptions(
    policyID: string,
    enabled: boolean,
    currentShouldShowAutoApprovalOptions: boolean | undefined,
    currentAutoApprovalLimit: number | undefined,
    currentAutoApprovalAuditRate: number | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    if (enabled === currentShouldShowAutoApprovalOptions) {
        return;
    }

    const autoApprovalValues = {
        auditRate: enabled ? CONST.POLICY.RANDOM_AUDIT_SUGGESTED_PERCENTAGE : 0,
        limit: enabled ? CONST.POLICY.AUTO_APPROVE_REPORTS_UNDER_SUGGESTED_CENTS : 0,
    };
    const autoApprovalFailureValues = {autoApproval: {limit: currentAutoApprovalLimit, auditRate: currentAutoApprovalAuditRate, pendingFields: null}};
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                autoApproval: {
                    ...autoApprovalValues,
                    pendingFields: {
                        limit: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                        auditRate: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
                shouldShowAutoApprovalOptions: enabled,
                pendingFields: {
                    shouldShowAutoApprovalOptions: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                autoApproval: {pendingFields: null},
                pendingFields: {
                    shouldShowAutoApprovalOptions: null,
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                ...autoApprovalFailureValues,
                shouldShowAutoApprovalOptions: currentShouldShowAutoApprovalOptions,
                pendingFields: {
                    shouldShowAutoApprovalOptions: null,
                },
            },
        },
    ];

    const parameters: EnablePolicyAutoApprovalOptionsParams = {
        enabled,
        policyID,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(
        WRITE_COMMANDS.ENABLE_POLICY_AUTO_APPROVAL_OPTIONS,
        parameters,
        withReviewWorkspaceSettingsTaskData({optimisticData, successData, failureData}, reviewWorkspaceSettingsTaskData),
    );
}

/**
 * Call the API to set the limit for auto-payments in the given policy
 * @param policyID - id of the policy to apply the limit to
 * @param limit - max amount for auto-payment for the reports in the given policy
 */
function setPolicyAutoReimbursementLimit(
    policyID: string,
    limit: string,
    currentAutoReimbursementLimit: number | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const fallbackLimit = limit === '' ? '0' : limit;
    const parsedLimit = CurrencyUtils.convertToBackendAmount(parseFloat(fallbackLimit));

    if (parsedLimit === (currentAutoReimbursementLimit ?? 0)) {
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                autoReimbursement: {
                    limit: parsedLimit,
                    pendingFields: {
                        limit: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                autoReimbursement: {
                    limit: parsedLimit,
                    pendingFields: {
                        limit: null,
                    },
                },
                errorFields: null,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                autoReimbursement: {limit: currentAutoReimbursementLimit ?? 0, pendingFields: {limit: null}},
                errorFields: {
                    autoReimbursement: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        },
    ];

    const parameters: SetPolicyAutoReimbursementLimitParams = {
        limit: parsedLimit,
        policyID,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(
        WRITE_COMMANDS.SET_POLICY_AUTO_REIMBURSEMENT_LIMIT,
        parameters,
        withReviewWorkspaceSettingsTaskData({optimisticData, successData, failureData}, reviewWorkspaceSettingsTaskData),
    );
}

/**
 * Call the API to enable auto-payment for the reports in the given policy
 *
 * @param policyID - id of the policy to apply the limit to
 * @param enabled - whether auto-payment for the reports is enabled in the given policy
 */
function enablePolicyAutoReimbursementLimit(
    policyID: string,
    enabled: boolean,
    currentShouldShowAutoReimbursementLimitOption: boolean | undefined,
    currentAutoReimbursementLimit: number | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    if (enabled === currentShouldShowAutoReimbursementLimitOption) {
        return;
    }

    const autoReimbursementFailureValues = {autoReimbursement: {limit: currentAutoReimbursementLimit, pendingFields: null}};
    const autoReimbursementValues = {limit: enabled ? CONST.POLICY.AUTO_REIMBURSEMENT_LIMIT_SUGGESTED_CENTS : CONST.POLICY.AUTO_REIMBURSEMENT_LIMIT_DEFAULT_CENTS};
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                autoReimbursement: {
                    ...autoReimbursementValues,
                    pendingFields: {
                        limit: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
                shouldShowAutoReimbursementLimitOption: enabled,
                pendingFields: {
                    shouldShowAutoReimbursementLimitOption: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                autoReimbursement: {pendingFields: null},
                pendingFields: {
                    shouldShowAutoReimbursementLimitOption: null,
                },
                errorFields: null,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                ...autoReimbursementFailureValues,
                shouldShowAutoReimbursementLimitOption: currentShouldShowAutoReimbursementLimitOption,
                pendingFields: {
                    shouldShowAutoReimbursementLimitOption: null,
                },
            },
        },
    ];

    const parameters: EnablePolicyAutoReimbursementLimitParams = {
        enabled,
        policyID,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(
        WRITE_COMMANDS.ENABLE_POLICY_AUTO_REIMBURSEMENT_LIMIT,
        parameters,
        withReviewWorkspaceSettingsTaskData({optimisticData, successData, failureData}, reviewWorkspaceSettingsTaskData),
    );
}

function updateInvoiceCompanyName(policyID: string, companyName: string, currentCompanyName: string | undefined) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                invoice: {
                    companyName,
                    pendingFields: {
                        companyName: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                invoice: {
                    pendingFields: {
                        companyName: null,
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                invoice: {
                    companyName: currentCompanyName,
                    pendingFields: {
                        companyName: null,
                    },
                },
            },
        },
    ];

    const parameters: UpdateInvoiceCompanyNameParams = {
        policyID,
        companyName,
    };

    API.write(WRITE_COMMANDS.UPDATE_INVOICE_COMPANY_NAME, parameters, {optimisticData, successData, failureData});
}

function updateInvoiceCompanyWebsite(policyID: string, companyWebsite: string, currentCompanyWebsite: string | undefined) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                invoice: {
                    companyWebsite,
                    pendingFields: {
                        companyWebsite: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                invoice: {
                    pendingFields: {
                        companyWebsite: null,
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                invoice: {
                    companyWebsite: currentCompanyWebsite,
                    pendingFields: {
                        companyWebsite: null,
                    },
                },
            },
        },
    ];

    const parameters: UpdateInvoiceCompanyWebsiteParams = {
        policyID,
        companyWebsite,
    };

    API.write(WRITE_COMMANDS.UPDATE_INVOICE_COMPANY_WEBSITE, parameters, {optimisticData, successData, failureData});
}

type AccessiblePoliciesOnyxData = {
    requestID: string;
    optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.VALIDATE_USER_AND_GET_ACCESSIBLE_POLICIES>>;
    successData: Array<OnyxUpdate<typeof ONYXKEYS.VALIDATE_USER_AND_GET_ACCESSIBLE_POLICIES | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>>;
    failureData: Array<OnyxUpdate<typeof ONYXKEYS.VALIDATE_USER_AND_GET_ACCESSIBLE_POLICIES>>;
};

/**
 * Builds the loading, success and failure Onyx data shared by the accessible policies commands.
 */
function buildAccessiblePoliciesOnyxData(): AccessiblePoliciesOnyxData {
    const requestID = rand64();
    const optimisticData: AccessiblePoliciesOnyxData['optimisticData'] = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.VALIDATE_USER_AND_GET_ACCESSIBLE_POLICIES,
            value: {
                loading: true,
                errors: null,
                requestID,
            },
        },
    ];

    const successData: AccessiblePoliciesOnyxData['successData'] = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.VALIDATE_USER_AND_GET_ACCESSIBLE_POLICIES,
            value: {
                loading: false,
                errors: null,
                requestID,
            },
        },
    ];

    const failureData: AccessiblePoliciesOnyxData['failureData'] = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.VALIDATE_USER_AND_GET_ACCESSIBLE_POLICIES,
            value: {
                loading: false,
                requestID,
            },
        },
    ];

    return {requestID, optimisticData, successData, failureData};
}

/**
 * Returns a list of the policies accessible to the current user.
 */
function getAccessiblePolicies(): string {
    const {requestID, optimisticData, successData, failureData} = buildAccessiblePoliciesOnyxData();

    API.write(WRITE_COMMANDS.GET_ACCESSIBLE_POLICIES, null, {
        optimisticData,
        successData,
        failureData,
    });

    return requestID;
}

/**
 * Validates the user account with the given validate code and returns a list of accessible policies.
 *
 * @param validateEmailTaskReport The join-workspace intent's "validate your email" Concierge task, when one exists.
 * Auth auto-completes it as part of this command via a forwarded CompleteTask, but ticking it here too avoids waiting
 * on that command's Pusher update to reach the client. The tick rides the command's successData so it only lands once
 * the command has actually succeeded - an invalid validate code must leave the task open. See
 * getOnboardingTaskCompletionOnSuccessData.
 */
function validateUserAndGetAccessiblePolicies(
    validateCode: string,
    validateEmailTaskReport?: OnyxEntry<Report>,
    validateEmailTaskParentReport?: OnyxEntry<Report>,
    isValidateEmailTaskParentReportArchived?: boolean,
    validateEmailTaskHasOutstandingChildTask?: boolean,
    validateEmailTaskParentReportAction?: OnyxEntry<ReportAction>,
    currentUserAccountID?: number,
): string {
    const {requestID, optimisticData, successData, failureData} = buildAccessiblePoliciesOnyxData();

    let completedTaskReportActionID: string | undefined;
    if (validateEmailTaskReport && currentUserAccountID) {
        const validateEmailTaskCompletion = getOnboardingTaskCompletionOnSuccessData(
            validateEmailTaskReport,
            validateEmailTaskParentReport,
            isValidateEmailTaskParentReportArchived ?? false,
            currentUserAccountID,
            validateEmailTaskHasOutstandingChildTask ?? false,
            validateEmailTaskParentReportAction,
        );
        successData.push(...validateEmailTaskCompletion.successData);
        completedTaskReportActionID = validateEmailTaskCompletion.completedTaskReportActionID;
    }

    API.write(WRITE_COMMANDS.VALIDATE_USER_AND_GET_ACCESSIBLE_POLICIES, {validateCode, completedTaskReportActionID}, {optimisticData, successData, failureData});

    return requestID;
}

/**
 * Clear the errors from the get accessible policies request
 */
function clearGetAccessiblePoliciesErrors() {
    Onyx.merge(ONYXKEYS.VALIDATE_USER_AND_GET_ACCESSIBLE_POLICIES, {errors: null});
}

/**
 * Call the API to calculate the bill for the new dot
 */
function calculateBillNewDot() {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.IS_LOADING_BILL_WHEN_DOWNGRADE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.IS_LOADING_BILL_WHEN_DOWNGRADE,
            value: true,
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.IS_LOADING_BILL_WHEN_DOWNGRADE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.IS_LOADING_BILL_WHEN_DOWNGRADE,
            value: false,
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.IS_LOADING_BILL_WHEN_DOWNGRADE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.IS_LOADING_BILL_WHEN_DOWNGRADE,
            value: false,
        },
    ];

    // eslint-disable-next-line rulesdir/no-api-side-effects-method
    API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.CALCULATE_BILL_NEW_DOT, null, {
        optimisticData,
        successData,
        failureData,
    });
}

/**
 * Call the API to pay and downgrade
 */
function payAndDowngrade() {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.BILLING_RECEIPT_DETAILS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.BILLING_RECEIPT_DETAILS,
            value: {
                errors: null,
                hasPaymentFailed: null,
                isLoading: true,
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.BILLING_RECEIPT_DETAILS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.BILLING_RECEIPT_DETAILS,
            value: {
                isLoading: false,
            },
        },
    ];

    // Failure data is applied after the server's response, so writing a fallback message to errors here would replace a decline reason the server sent.
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.BILLING_RECEIPT_DETAILS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.BILLING_RECEIPT_DETAILS,
            value: {
                hasPaymentFailed: true,
                isLoading: false,
            },
        },
    ];
    API.write(WRITE_COMMANDS.PAY_AND_DOWNGRADE, null, {optimisticData, successData, failureData});
}

function clearBillingReceiptDetailsErrors() {
    Onyx.merge(ONYXKEYS.BILLING_RECEIPT_DETAILS, {errors: null, hasPaymentFailed: null});
}

function setIsComingFromGlobalReimbursementsFlow(value: boolean) {
    Onyx.set(ONYXKEYS.IS_COMING_FROM_GLOBAL_REIMBURSEMENTS_FLOW, value);
}

function clearPolicyTitleFieldError(policyID: string) {
    if (!policyID) {
        return;
    }
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        errorFields: {
            fieldList: {
                [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: null,
            },
        },
    });
}

/**
 * Set the workspace currency for the workspace confirmation form
 */
function setWorkspaceConfirmationCurrency(currency: string) {
    Onyx.merge(ONYXKEYS.FORMS.WORKSPACE_CONFIRMATION_FORM_DRAFT, {currency});
}

export {
    leaveWorkspace,
    queueBulkLeavePolicy,
    addBillingCardAndRequestPolicyOwnerChange,
    deleteWorkspace,
    archivePolicy,
    queueBulkArchivePolicy,
    unarchivePolicy,
    updateAddress,
    updateLastAccessedWorkspace,
    dismissWorkspaceError,
    setWorkspaceDefaultSpendCategory,
    getDisplayNameForWorkspace,
    generateDefaultWorkspaceName,
    updateGeneralSettings,
    deleteWorkspaceAvatar,
    updateWorkspaceAvatar,
    updatePolicyRulesDocument,
    deletePolicyRulesDocument,
    clearAvatarErrors,
    generatePolicyID,
    createWorkspace,
    openPolicyTaxesPage,
    openWorkspaceInvitePage,
    openWorkspace,
    removeWorkspace,
    createWorkspaceFromIOUPayment,
    clearErrors,
    clearUberEmployeeError,
    dismissAddedWithPrimaryLoginMessages,
    openDraftWorkspaceRequest,
    createDraftInitialWorkspace,
    setWorkspaceInviteMessageDraft,
    setWorkspaceApprovalMode,
    setWorkspaceAutoHarvesting,
    setWorkspaceAutoReportingFrequency,
    setWorkspaceCurrencyConversionFeesPreference,
    setWorkspaceAutoReportingOffset,
    setWorkspaceTimezone,
    toggleCollectDepositAccounts,
    setReimbursementCountries,
    updateWorkspaceDescription,
    updateWorkspaceClientID,
    setWorkspacePayer,
    setWorkspaceReimbursement,
    openPolicyWorkflowsPage,
    enableCompanyCards,
    enablePolicyConnections,
    enablePolicyHR,
    enablePolicyRecruiting,
    enablePolicyFeatureForConnection,
    enablePolicyReportFields,
    enablePolicyInvoiceFields,
    enablePolicyTaxes,
    enablePolicyWorkflows,
    enablePolicyTimeTracking,
    changePolicyUberBillingAccount,
    enableDistanceRequestTax,
    dismissUKFuelRateTaxError,
    enablePolicyInvoicing,
    openPolicyMoreFeaturesPage,
    openPolicyProfilePage,
    openPolicyInitialPage,
    buildOptimisticDistanceRateCustomUnits,
    generateCustomUnitID,
    clearQBOErrorField,
    clearXeroErrorField,
    clearSageIntacctErrorField,
    clearNetSuiteErrorField,
    clearNetSuitePendingField,
    clearNetSuiteAutoSyncErrorField,
    removeNetSuiteCustomFieldByIndex,
    setWorkspaceCurrencyDefault,
    setForeignCurrencyDefault,
    setPolicyCustomTaxName,
    clearPolicyErrorField,
    isCurrencySupportedForDirectReimbursement,
    isCurrencySupportedForGlobalReimbursement,
    getInvoicePrimaryWorkspace,
    createDraftWorkspace,
    savePreferredExportMethod,
    buildPolicyData,
    enableExpensifyCard,
    createPolicyExpenseChats,
    upgradeToCorporate,
    bulkUpgradeToCorporate,
    openPolicyExpensifyCardsPage,
    updateMemberCustomField,
    openPolicyEditCardLimitTypePage,
    requestExpensifyCardLimitIncrease,
    hasInvoicingDetails,
    enablePolicyRules,
    setPolicyDefaultReportTitle,
    clearQBDErrorField,
    setPolicyPreventMemberCreatedTitle,
    setPolicyPreventSelfApproval,
    setPolicyAllowAutoSubmitWithViolationsAndComments,
    setPolicyPreventPayoutNonReimbursableReports,
    setPolicyAutomaticApprovalLimit,
    setPolicyAutomaticApprovalRate,
    setPolicyAutoReimbursementLimit,
    enablePolicyAutoReimbursementLimit,
    enableAutoApprovalOptions,
    setPolicyMaxExpenseAmountNoReceipt,
    setPolicyMaxExpenseAmountNoItemizedReceipt,
    setPolicyMaxExpenseAmount,
    setPolicyMaxExpenseAge,
    updateCustomRules,
    setPolicyProhibitedExpenses,
    setDuplicateWorkspaceData,
    clearDuplicateWorkspace,
    setPolicyBillableMode,
    disableWorkspaceBillableExpenses,
    getBillableExpensesPendingAction,
    toggleBillableExpenses,
    setWorkspaceEReceiptsEnabled,
    verifySetupIntentAndRequestPolicyOwnerChange,
    updateInvoiceCompanyName,
    updateInvoiceCompanyWebsite,
    downgradeToTeam,
    getAccessiblePolicies,
    validateUserAndGetAccessiblePolicies,
    clearGetAccessiblePoliciesErrors,
    calculateBillNewDot,
    payAndDowngrade,
    togglePolicyUberAutoInvite,
    openDuplicatePolicyPage,
    togglePolicyUberAutoRemove,
    clearBillingReceiptDetailsErrors,
    clearQuickbooksOnlineAutoSyncErrorField,
    duplicateWorkspace,
    removePolicyReceiptPartnersConnection,
    openPolicyReceiptPartnersPage,
    setIsComingFromGlobalReimbursementsFlow,
    setPolicyAttendeeTrackingEnabled,
    setPolicyReceiptVisibilityPublic,
    setPolicyAutomaticJoiningEnabled,
    setPolicyReimbursableMode,
    getCashExpenseReimbursableMode,
    clearPolicyTitleFieldError,
    inviteWorkspaceEmployeesToUber,
    setWorkspaceConfirmationCurrency,
    setPolicyRequireCompanyCardsEnabled,
    setPolicyTimeTrackingDefaultRate,
    upgradeSubmit,
};
export type {BuildPolicyDataKeys, CurrentUser, DeleteWorkspaceBlockedErrorKey, PolicyOwner};
