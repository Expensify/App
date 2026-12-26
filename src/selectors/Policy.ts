import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import {hasSynchronizationErrorMessage, isConnectionInProgress, isConnectionUnverified} from '@libs/actions/connections';
import {getDisplayNameForWorkspace} from '@libs/actions/Policy/Policy';
import {getConnectedHRProvider} from '@libs/merge/HRUtils';
import {isMergeConnectionName, isMergeSyncing} from '@libs/merge/MergeUtils';
import {getConnectedATSProvider} from '@libs/merge/RecruitingUtils';
import type {PolicyPaymentAttribution} from '@libs/PolicyPaymentUtils';
import {
    canCreateReportOnPolicy,
    canEditWorkspaceSettings,
    canMemberWrite,
    canSendInvoice,
    getActiveAdminWorkspaces,
    getActiveEmployeeWorkspaces,
    getActivePolicies,
    getActivePoliciesWithExpenseChat,
    getOwnedPaidPolicies,
    getPolicyIDFromDomainName,
    getPolicyRole,
    hasAnyPaidPolicy,
    hasPolicyWithXeroConnection,
    // eslint-disable-next-line no-restricted-imports -- isPaidGroupPolicy is intentional: copy-settings targets are billing/paid-only (Collect/Control), so free group plans like Submit must be excluded (see createCopySettingsEligibleTargetsSelector).
    isPaidGroupPolicy,
    isPendingDeletePolicy,
    isPerDiemEligiblePolicy,
    isPolicyAccessible,
    canRoleWriteAccounting,
    isPolicyAdmin,
    isArchivedOrPendingDeletePolicy,
    isArchivedPolicy,
    isGroupPolicy,
    isPolicyProvisionedForTravel,
    isSubmitterAndApprover,
    isTimeTrackingEnabled,
    shouldShowPolicy,
} from '@libs/PolicyUtils';
import {getReportFieldKeyFromName} from '@libs/SearchColumnsUtils';
import type {ReportFieldColumnNames} from '@libs/SearchColumnsUtils';
import type {BillingRestrictionPolicy} from '@libs/SubscriptionUtils';
import {getDefaultAvatarURL} from '@libs/UserAvatarUtils';
import {isReportFieldTargetValid} from '@libs/WorkspaceReportFieldUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Card, FullPolicySnapshot, Policy, PolicyConnectionSyncProgress, PolicyDataLoadingState, PolicyEmployee, PolicyReportField} from '@src/types/onyx';
import type {PolicyConnectionName, PolicyDetailsForNonMembers} from '@src/types/onyx/Policy';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import ObjectUtils from '@src/types/utils/ObjectUtils';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import escapeRegExp from 'lodash/escapeRegExp';

type ReusablePolicyConnectionName =
    | typeof CONST.POLICY.CONNECTIONS.NAME.NETSUITE
    | typeof CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT
    | typeof CONST.POLICY.CONNECTIONS.NAME.QBD
    | typeof CONST.POLICY.CONNECTIONS.NAME.CERTINIA
    | typeof CONST.POLICY.CONNECTIONS.NAME.RILLET
    | typeof CONST.POLICY.CONNECTIONS.NAME.DUALENTRY
    | typeof CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE
    | typeof CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS
    | typeof CONST.POLICY.CONNECTIONS.NAME.DIGITS
    | typeof CONST.POLICY.CONNECTIONS.NAME.ODOO
    | typeof CONST.POLICY.CONNECTIONS.NAME.COUNT;

const ownerPoliciesSelector = (policies: OnyxCollection<Policy>, currentUserAccountID: number) => getOwnedPaidPolicies(policies, currentUserAccountID);

type OwnedPaidPoliciesCounts = {
    /** Number of non-archived paid policies owned by the user */
    total: number;

    /** Number of owned paid policies that are neither archived nor pending deletion */
    active: number;
};

/**
 * Creates a selector returning only the counts of owned paid policies, so subscribers don't re-render
 * when anything else on the policy collection changes. Archived workspaces are no longer billed and stay
 * in the policy collection after they are archived, so they must not count towards "is this the user's
 * last paid workspace" checks (final bill calculation, outstanding balance guard).
 */
const createOwnedPaidPoliciesCountsSelector =
    (currentUserAccountID: number | undefined) =>
    (policies: OnyxCollection<Policy>): OwnedPaidPoliciesCounts => {
        const ownedPaidPolicies = getOwnedPaidPolicies(policies, currentUserAccountID).filter((policy) => !isArchivedPolicy(policy));
        return {
            total: ownedPaidPolicies.length,
            active: ownedPaidPolicies.filter((policy) => !isPendingDeletePolicy(policy)).length,
        };
    };

/** Creates a selector returning the IDs of the owner's paid workspaces that the current user is an admin on. */
const createOwnedPaidAdminPolicyIDsSelector =
    (ownerAccountID: number | undefined) =>
    (policies: OnyxCollection<Policy>): string[] =>
        getOwnedPaidPolicies(policies, ownerAccountID)
            .filter((policy) => isPolicyAdmin(policy) && !isArchivedOrPendingDeletePolicy(policy))
            .map((policy) => policy.id);

/** Whether any workspace collects deposit account details, which is what makes the collect flow relevant. */
const isCollectingDepositAccountsSelector = (policies: OnyxCollection<Policy>): boolean =>
    Object.values(policies ?? {}).some((policy) => !!policy?.isCollectDepositAccountsEnabled && !isArchivedOrPendingDeletePolicy(policy));

/**
 * Whether any collecting workspace would have to pay this country from abroad, which means wire details.
 * One account has to serve every collecting workspace, so a single one banking elsewhere settles it.
 */
const createIsInternationalCountrySelector =
    (countryISO: string) =>
    (policies: OnyxCollection<Policy>): boolean =>
        Object.values(policies ?? {}).some(
            (policy) => !!policy?.isCollectDepositAccountsEnabled && !isArchivedOrPendingDeletePolicy(policy) && !(countryISO in (policy.reimbursement?.countries ?? {})),
        );

/** Whether the user both submits and approves on the workspaces they are in, which decides who gets the "My expenses" search. */
const createIsSubmitterAndApproverSelector = (currentUserEmail: string | undefined) => (policies: OnyxCollection<Policy>) => isSubmitterAndApprover(policies, currentUserEmail);

/**
 * Creates a selector returning only the IDs of policies eligible as copy-settings targets, so
 * subscribers don't re-render when anything else on the policy collection changes. Targets are
 * limited to paid group workspaces (Collect/Control) the user administers - copy-settings carries
 * paid features, and Collect targets are upgraded to Control in-flow, so Submit/Personal workspaces
 * are never valid targets.
 */
const createCopySettingsEligibleTargetsSelector =
    (currentUserLogin: string | undefined) =>
    (policies: OnyxCollection<Policy>): string[] =>
        Object.values(policies ?? {})
            .filter((policy): policy is Policy => !!policy && isPaidGroupPolicy(policy) && isPolicyAdmin(policy, currentUserLogin) && !isPendingDeletePolicy(policy))
            .map((policy) => policy.id);

/** IDs of the workspaces whose reimburser is the current user, who can't leave them */
const createReimburserPolicyIDsSelector =
    (currentUserLogin: string | undefined) =>
    (policies: OnyxCollection<Policy>): string[] =>
        Object.values(policies ?? {})
            .filter((policy): policy is Policy => !!policy && !!currentUserLogin && policy.achAccount?.reimburser === currentUserLogin)
            .map((policy) => policy.id);

type WorkspaceListPolicy = Pick<Policy, 'id' | 'name' | 'type' | 'ownerAccountID' | 'avatarURL' | 'pendingAction' | 'errors'> & {
    /** The current user's role on this policy */
    role: string | undefined;
    /** Whether the policy is optimistically pending deletion */
    isPendingDelete: boolean;

    /** Whether the policy has been archived */
    isArchived: boolean;

    /** Whether the current user has a pending request to join the policy */
    isJoinRequestPending: boolean;

    /** Projection of policyDetailsForNonMembers for join-request-pending policies */
    nonMemberDetails?: Pick<PolicyDetailsForNonMembers, 'name' | 'type' | 'ownerAccountID' | 'ownerEmail' | 'avatar'> & {
        policyID: string;

        /** Default avatar URL for the owner, derived here so the page doesn't re-hash the email on every render */
        ownerDefaultAvatar?: string;
    };
};

/**
 * Creates a selector returning a light, flat projection of the policies shown on the workspaces list,
 * so the page doesn't re-render when deep, frequently mutated policy fields change (isLoading* flags,
 * employeeList, customUnits, connections, etc.).
 */
const createWorkspaceListPoliciesSelector =
    (currentUserLogin: string | undefined, showArchived = false) =>
    (policies: OnyxCollection<Policy>): WorkspaceListPolicy[] => {
        const result: WorkspaceListPolicy[] = [];
        for (const policy of Object.values(policies ?? {})) {
            if (!policy || !shouldShowPolicy(policy, true, currentUserLogin, showArchived)) {
                continue;
            }

            const isArchived = isArchivedPolicy(policy);
            const isJoinRequestPending = !!policy.isJoinRequestPending && !!policy.policyDetailsForNonMembers;

            // A `policy_` record is merged field-by-field, so a freshly joined workspace can show up here before its
            // `id` has landed. Such a row has no key, no avatar seed and nothing to navigate to, so skip it until the
            // next update fills it in. Join requests are exempt because they carry their ID in `nonMemberDetails`.
            if (!policy.id && !isJoinRequestPending) {
                continue;
            }

            let nonMemberDetails: WorkspaceListPolicy['nonMemberDetails'];
            if (isJoinRequestPending) {
                const nonMemberEntry = Object.entries(policy.policyDetailsForNonMembers ?? {}).at(0);
                if (nonMemberEntry) {
                    const [nonMemberPolicyID, details] = nonMemberEntry;
                    nonMemberDetails = {
                        policyID: nonMemberPolicyID,
                        name: details.name,
                        type: details.type,
                        ownerAccountID: details.ownerAccountID,
                        ownerEmail: details.ownerEmail,
                        ownerDefaultAvatar:
                            details.ownerAccountID && details.ownerEmail
                                ? getDefaultAvatarURL({
                                      accountID: details.ownerAccountID,
                                      accountEmail: details.ownerEmail,
                                  })
                                : undefined,
                        avatar: details.avatar,
                    };
                }
            }

            result.push({
                id: policy.id,
                name: policy.name,
                type: policy.type,
                role: getPolicyRole(policy, currentUserLogin),
                ownerAccountID: policy.ownerAccountID,
                avatarURL: policy.avatarURL,
                pendingAction: policy.pendingAction,
                errors: policy.errors,
                isPendingDelete: isPendingDeletePolicy(policy),
                isArchived,
                isJoinRequestPending,
                nonMemberDetails,
            });
        }
        return result;
    };

const activeAdminPoliciesSelector = (policies: OnyxCollection<Policy>, currentUserAccountLogin: string) => getActiveAdminWorkspaces(policies, currentUserAccountLogin);

type BrokenPolicyConnection = {
    /** The policy ID associated with this connection */
    policyID: string;

    /** The policy name associated with this connection */
    policyName: string;

    /** The connection name that has an error */
    connectionName: PolicyConnectionName;

    /** Human-readable integration name (e.g. "QuickBooks Online", "Gusto", "BambooHR"). */
    integrationName: string;
};

/** Only what the Time sensitive widgets read, so the section never deep-compares whole policies */
type TimeSensitiveAdminPolicy = Pick<Policy, 'id' | 'name' | 'achAccount' | 'policyAccountID'>;

type TimeSensitiveAdminPolicies = {
    policies: TimeSensitiveAdminPolicy[];
    brokenConnections: BrokenPolicyConnection[];
};

// derive the broken-connection verdict here: the sync-progress check needs the policy's `connections`
const createTimeSensitiveAdminPoliciesSelector =
    (currentUserLogin: string | undefined, connectionSyncProgress: OnyxCollection<PolicyConnectionSyncProgress>) =>
    (policies: OnyxCollection<Policy>): TimeSensitiveAdminPolicies => {
        const result: TimeSensitiveAdminPolicies = {
            policies: [],
            brokenConnections: [],
        };

        for (const policy of getActiveAdminWorkspaces(policies, currentUserLogin)) {
            result.policies.push({
                id: policy.id,
                name: policy.name,
                achAccount: policy.achAccount,
                policyAccountID: policy.policyAccountID,
            });
        }
        for (const policy of getActivePolicies(policies, currentUserLogin)) {
            if (!canMemberWrite(policy, currentUserLogin ?? '', CONST.POLICY.POLICY_FEATURE.ACCOUNTING)) {
                continue;
            }

            const policyConnections = policy.connections;
            if (!policyConnections) {
                continue;
            }

            const syncProgress = connectionSyncProgress?.[`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${policy.id}`];

            for (const [connectionName] of ObjectUtils.typedEntries(policyConnections)) {
                // Merge reports sync status in the connection's lastSync record, while accounting integrations
                // use the separate sync-progress key with JOB_DONE and timeout handling.
                const isThisConnectionSyncing = isMergeConnectionName(connectionName) ? isMergeSyncing(policy, connectionName) : isConnectionInProgress(syncProgress, policy, connectionName);
                if (!hasSynchronizationErrorMessage(policy, connectionName, isThisConnectionSyncing)) {
                    continue;
                }
                let integrationName: string = CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName];
                if (connectionName === CONST.POLICY.CONNECTIONS.NAME.MERGE_HR) {
                    integrationName = getConnectedHRProvider(policy)?.displayName ?? integrationName;
                } else if (connectionName === CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS) {
                    integrationName = getConnectedATSProvider(policy)?.displayName ?? integrationName;
                }
                result.brokenConnections.push({
                    policyID: policy.id,
                    policyName: policy.name,
                    connectionName,
                    integrationName,
                });
            }
        }

        return result;
    };

// boolean out, so subscribers don't deep-compare a policy array on every policy_ write
const createHasAdminPolicyWithXeroConnectionSelector =
    (currentUserLogin: string | undefined) =>
    (policies: OnyxCollection<Policy>): boolean =>
        hasPolicyWithXeroConnection(getActiveAdminWorkspaces(policies, currentUserLogin));

const hasActiveAdminPoliciesSelector = (policies: OnyxCollection<Policy>, currentUserAccountLogin: string) => getActiveAdminWorkspaces(policies, currentUserAccountLogin).length > 0;

type ProductTrainingPolicyFlags = {
    /** Whether the user is an employee of at least one active workspace */
    isUserPolicyEmployee: boolean;

    /** Whether the user is an admin of at least one active workspace */
    isUserPolicyAdmin: boolean;

    /** Whether any workspace in the collection is a paid one */
    isUserInPaidPolicy: boolean;
};

// Three booleans out, so the session-wide product training provider doesn't re-render on every policy_ write
const productTrainingPolicyFlagsSelector = (policies: OnyxCollection<Policy>, currentUserLogin: string | undefined): ProductTrainingPolicyFlags => ({
    isUserPolicyEmployee: getActiveEmployeeWorkspaces(policies, currentUserLogin).length > 0,
    isUserPolicyAdmin: getActiveAdminWorkspaces(policies, currentUserLogin).length > 0,
    isUserInPaidPolicy: hasAnyPaidPolicy(policies),
});

/**
 * Whether the user could edit the settings of any active group workspace, which is what the upgrade page gates on once a
 * workspace is in the route. Admins pass, and so do editors on a Submit workspace, who `getActiveAdminWorkspaces`
 * leaves out. Personal policies don't count because they can't be upgraded.
 */
const canEditAnyWorkspaceSettingsSelector = (policies: OnyxCollection<Policy>, currentUserAccountLogin: string): boolean =>
    getActivePolicies(policies, currentUserAccountLogin).some((policy) => isGroupPolicy(policy) && canEditWorkspaceSettings(policy, currentUserAccountLogin));

/**
 * Creates a selector for whether the user belongs to any workspace with Travel enabled and provisioned, so subscribers only
 * re-render when that answer changes rather than on every policy collection change.
 */
const createHasTravelEnabledPolicySelector =
    (currentUserLogin: string | undefined) =>
    (policies: OnyxCollection<Policy>): boolean =>
        Object.values(policies ?? {}).some((policy) => policy?.isTravelEnabled && isPolicyProvisionedForTravel(policy) && isPolicyAccessible(policy, currentUserLogin ?? ''));

/**
 * Creates a selector returning only whether the user has any active workspace they can submit expenses to
 * (paid Collect/Control workspaces, plus free Submit (submit2026) workspaces),
 * so subscribers don't re-render when anything else on the policy collection changes.
 */
const createHasWorkspaceToSubmitToSelector =
    (currentUserLogin: string | undefined) =>
    (policies: OnyxCollection<Policy>): boolean =>
        getActivePoliciesWithExpenseChat(policies, currentUserLogin).length > 0;

/**
 * Creates a selector that aggregates the policy report fields from all policies, sorted alphabetically by field key
 * using the provided locale compare function. The report title is stored as a report field too, but it has its own filter.
 */
const createAllPolicyReportFieldsSelector = (policies: OnyxCollection<Policy>, localeCompare: (a: string, b: string) => number) => {
    const allPolicyReportFields = Object.values(policies ?? {}).reduce<Record<string, PolicyReportField>>((acc, policy) => {
        Object.assign(acc, policy?.fieldList ?? {});
        return acc;
    }, {});

    const filterableReportFields = Object.entries(allPolicyReportFields)
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        .filter(([_, value]) => value.fieldID !== CONST.REPORT_FIELD_TITLE_FIELD_ID)
        .sort(([aKey], [bKey]) => localeCompare(aKey, bKey));

    return Object.fromEntries(filterableReportFields);
};

/**
 * Names the column of every report field in the user's workspaces. Fields with the same name in different workspaces share a
 * column, the way they share a filter. The report title is stored as a report field too, but it has its own column.
 * The columns only show on expense reports, so invoice fields are left out. Returns undefined until the workspaces load, so
 * saved columns aren't taken for deleted fields in the meantime.
 */
const reportFieldColumnNamesSelector = (policies: OnyxCollection<Policy>): ReportFieldColumnNames | undefined => {
    if (isEmptyObject(policies)) {
        return undefined;
    }

    const reportFieldColumnNames: ReportFieldColumnNames = {};
    for (const policy of Object.values(policies ?? {})) {
        for (const field of Object.values(policy?.fieldList ?? {})) {
            if (field.fieldID === CONST.REPORT_FIELD_TITLE_FIELD_ID || !isReportFieldTargetValid(field, CONST.REPORT_FIELD_TARGETS.EXPENSE)) {
                continue;
            }
            const column = getReportFieldKeyFromName(field.name);
            reportFieldColumnNames[column] ??= field.name;
        }
    }
    return reportFieldColumnNames;
};

/**
 * Creates a selector returning only the policies the given cards belong to.
 *
 * A card's feed is what names its workspace, so `namedPolicyIDs` carries what the feeds point at. The fund and the
 * domain name are matched as well, for a feed that names no workspace of its own.
 */
const createPoliciesForAssignedCardsSelector = (cards: Array<Pick<Card, 'domainName' | 'fundID'>>, namedPolicyIDs: string[] = []) => {
    const workspaceAccountIDs = new Set(cards.map((card) => Number(card.fundID)).filter((workspaceAccountID) => !!workspaceAccountID));
    const policyIDs = new Set([
        ...namedPolicyIDs.map((policyID) => policyID.toUpperCase()),
        ...cards.map((card) => (card.domainName ? getPolicyIDFromDomainName(card.domainName) : undefined)).filter((policyID): policyID is string => !!policyID),
    ]);

    return (policies: OnyxCollection<Policy>) => {
        if (workspaceAccountIDs.size === 0 && policyIDs.size === 0) {
            return {};
        }

        return Object.entries(policies ?? {}).reduce<NonNullable<OnyxCollection<Policy>>>((acc, [key, policy]) => {
            if ((!!policy?.policyAccountID && workspaceAccountIDs.has(policy.policyAccountID)) || (!!policy?.id && policyIDs.has(policy.id.toUpperCase()))) {
                acc[key] = policy;
            }
            return acc;
        }, {});
    };
};

/**
 * Creates a selector returning only the policies for the given IDs, so a consumer interested in a
 * known handful of workspaces doesn't re-render when unrelated policies change.
 */
const createPoliciesByIDsSelector = (policyIDs: string[]) => {
    const policyKeys = new Set(policyIDs.map((policyID) => `${ONYXKEYS.COLLECTION.POLICY}${policyID}`));

    return (policies: OnyxCollection<Policy>): NonNullable<OnyxCollection<Policy>> => {
        if (policyKeys.size === 0) {
            return {};
        }

        const filtered: NonNullable<OnyxCollection<Policy>> = {};
        for (const key of policyKeys) {
            const policy = policies?.[key];
            if (policy) {
                filtered[key] = policy;
            }
        }
        return filtered;
    };
};

type MemberCustomFields = Pick<PolicyEmployee, ValueOf<typeof CONST.CUSTOM_FIELD_KEYS>>;

type MemberCustomFieldsByPolicyID = Record<string, Record<string, MemberCustomFields>>;

/**
 * Creates a selector returning only the member custom fields of the given policies, keyed by policy ID and then
 * by member login, so a consumer watching for custom field edits doesn't re-render on every other policy write.
 */
const createMemberCustomFieldsSelector = (policyIDs: string[]) => {
    const customFieldKeys = Object.values(CONST.CUSTOM_FIELD_KEYS);

    return (policies: OnyxCollection<Policy>): MemberCustomFieldsByPolicyID => {
        const customFieldsByPolicyID: MemberCustomFieldsByPolicyID = {};
        for (const policyID of policyIDs) {
            const employeeList = policies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`]?.employeeList;
            if (!employeeList) {
                continue;
            }
            const customFieldsByLogin: Record<string, MemberCustomFields> = {};
            for (const [login, employee] of Object.entries(employeeList)) {
                // Despite the non-null employee type, entries can be null or undefined at runtime.
                // Skip them so valid members' custom fields are still selected without crashing Search.
                if (!employee) {
                    continue;
                }
                customFieldsByLogin[login] = Object.fromEntries(customFieldKeys.map((key) => [key, employee[key]]));
            }
            customFieldsByPolicyID[policyID] = customFieldsByLogin;
        }
        return customFieldsByPolicyID;
    };
};

const policyTimeTrackingSelector = (policy: OnyxEntry<Policy>) =>
    policy && {
        outputCurrency: policy.outputCurrency,
        pendingFields: {
            timeTrackingDefaultRate: policy.pendingFields?.timeTrackingDefaultRate,
        },
        units: policy.units,
    };

type PolicySelector = Pick<Policy, 'type' | 'role' | 'pendingAction' | 'avatarURL' | 'name' | 'id' | 'areInvoicesEnabled'>;

const policyMapper = (policy: OnyxEntry<Policy>): PolicySelector | undefined => {
    if (!policy) {
        return undefined;
    }
    return {
        type: policy.type,
        role: policy.role,
        id: policy.id,
        pendingAction: policy.pendingAction,
        avatarURL: policy.avatarURL,
        name: policy.name,
        areInvoicesEnabled: policy.areInvoicesEnabled,
    };
};

// Report previews and their expense cards read only these fields, so writes to lastModified, avatarURL and the like
// don't re-render every preview. Their action buttons read the whole policy for the API calls they make.
type ReportPreviewPolicy = Pick<
    Policy,
    | 'id'
    | 'name'
    | 'type'
    | 'role'
    | 'owner'
    | 'ownerAccountID'
    | 'outputCurrency'
    | 'pendingAction'
    | 'archivedDate'
    | 'approvalMode'
    | 'approver'
    | 'employeeList'
    | 'rules'
    | 'connections'
    | 'preventSelfApproval'
    | 'preventPayoutNonReimbursableReports'
    | 'reimbursementChoice'
    | 'reimburser'
    | 'achAccount'
    | 'autoReimbursement'
    | 'autoReimbursementLimit'
    | 'autoReporting'
    | 'autoReportingFrequency'
    | 'harvesting'
    | 'isAttendeeTrackingEnabled'
    | 'autoCategorizeNewExpenses'
    | 'requireMapOrGPS'
    | 'commuterExclusions'
    | 'dynamicExternalWorkflowHidePeople'
    | 'areInvoicesEnabled'
    | 'areWorkflowsEnabled'
    | 'areCategoriesEnabled'
    | 'areTagsEnabled'
    | 'taxRates'
    | 'customUnits'
>;

const reportPreviewPolicySelector = (policy: OnyxEntry<Policy>): ReportPreviewPolicy | undefined => {
    if (!policy) {
        return undefined;
    }
    return {
        id: policy.id,
        name: policy.name,
        type: policy.type,
        role: policy.role,
        owner: policy.owner,
        ownerAccountID: policy.ownerAccountID,
        outputCurrency: policy.outputCurrency,
        pendingAction: policy.pendingAction,
        archivedDate: policy.archivedDate,
        approvalMode: policy.approvalMode,
        approver: policy.approver,
        employeeList: policy.employeeList,
        rules: policy.rules,
        connections: policy.connections,
        preventSelfApproval: policy.preventSelfApproval,
        preventPayoutNonReimbursableReports: policy.preventPayoutNonReimbursableReports,
        reimbursementChoice: policy.reimbursementChoice,
        reimburser: policy.reimburser,
        achAccount: policy.achAccount,
        autoReimbursement: policy.autoReimbursement,
        autoReimbursementLimit: policy.autoReimbursementLimit,
        autoReporting: policy.autoReporting,
        autoReportingFrequency: policy.autoReportingFrequency,
        harvesting: policy.harvesting,
        isAttendeeTrackingEnabled: policy.isAttendeeTrackingEnabled,
        autoCategorizeNewExpenses: policy.autoCategorizeNewExpenses,
        requireMapOrGPS: policy.requireMapOrGPS,
        commuterExclusions: policy.commuterExclusions,
        dynamicExternalWorkflowHidePeople: policy.dynamicExternalWorkflowHidePeople,
        areInvoicesEnabled: policy.areInvoicesEnabled,
        areWorkflowsEnabled: policy.areWorkflowsEnabled,
        areCategoriesEnabled: policy.areCategoriesEnabled,
        areTagsEnabled: policy.areTagsEnabled,
        taxRates: policy.taxRates,
        customUnits: policy.customUnits,
    };
};

type IOURequestStartPolicies = {
    hasPerDiemPolicy: boolean;
    hasMultiplePerDiemPolicies: boolean;
    firstPerDiemPolicyID: string | undefined;
    hasTimePolicy: boolean;
    hasMultipleTimePolicies: boolean;
    firstTimePolicyID: string | undefined;

    /** false unless the invoice flow asked for it */
    canSendInvoiceFromAnyWorkspace: boolean;
};

// Fixed-size output: same shape on 5 workspaces or 5000, so no employeeList/customUnits deepEqual and no growing ID list
const createIOURequestStartPoliciesSelector =
    (currentUserLogin: string | undefined, isInvoice: boolean) =>
    (policies: OnyxCollection<Policy>): IOURequestStartPolicies => {
        let perDiemCount = 0;
        let timeCount = 0;
        let firstPerDiemPolicyID: string | undefined;
        let firstTimePolicyID: string | undefined;

        for (const policy of getActivePoliciesWithExpenseChat(policies, currentUserLogin)) {
            if (perDiemCount < 2 && isPerDiemEligiblePolicy(policy)) {
                firstPerDiemPolicyID ??= policy.id;
                perDiemCount++;
            }
            if (timeCount < 2 && isTimeTrackingEnabled(policy)) {
                firstTimePolicyID ??= policy.id;
                timeCount++;
            }
            // counts cap at 2, nothing downstream needs the real total
            if (perDiemCount >= 2 && timeCount >= 2) {
                break;
            }
        }

        return {
            hasPerDiemPolicy: perDiemCount > 0,
            hasMultiplePerDiemPolicies: perDiemCount > 1,
            firstPerDiemPolicyID,
            hasTimePolicy: timeCount > 0,
            hasMultipleTimePolicies: timeCount > 1,
            firstTimePolicyID,
            canSendInvoiceFromAnyWorkspace: isInvoice && canSendInvoice(policies, currentUserLogin),
        };
    };

type FilteredPoliciesInfo = {
    /** Number of policies that should be shown to the user (short-circuited at 2) */
    filteredPoliciesCount: number;

    /** The first policy to show the user, projected to the billing-gate fields — see `BillingRestrictionPolicy`. */
    firstPolicy: BillingRestrictionPolicy | undefined;
};

/** Projects a policy down to just the fields the billing gate reads — see `BillingRestrictionPolicy`. */
const billingRestrictionPolicySelector = (policy: OnyxEntry<Policy>): BillingRestrictionPolicy | undefined => (policy ? {id: policy.id, ownerAccountID: policy.ownerAccountID} : undefined);

// Fixed-size output: same shape on 5 workspaces or 5000, so no employeeList/customUnits deepEqual
const createFilteredPoliciesInfoSelector =
    (email: string | undefined) =>
    (policies: OnyxCollection<Policy>): FilteredPoliciesInfo => {
        let filteredPoliciesCount = 0;
        let firstPolicy: BillingRestrictionPolicy | undefined;
        for (const policy of Object.values(policies ?? {})) {
            if (!canCreateReportOnPolicy(policy, email)) {
                continue;
            }
            if (filteredPoliciesCount === 0) {
                firstPolicy = billingRestrictionPolicySelector(policy);
            }
            filteredPoliciesCount++;
            if (filteredPoliciesCount > 1) {
                break;
            }
        }
        return {filteredPoliciesCount, firstPolicy};
    };

const hasOnlyPersonalPoliciesSelector = (policies: OnyxCollection<Policy>): boolean => {
    return !Object.values(policies ?? {}).some((policy) => policy && policy.type !== CONST.POLICY.TYPE.PERSONAL && policy.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
};

/**
 * Returns the name of a workspace the member belongs to that calculates commuter exclusions from the member's
 * home address, so the private home address row can name the workspace relying on it.
 */
const homeAndOfficeCommuterExclusionPolicyNameSelector = (policies: OnyxCollection<Policy>): string | undefined =>
    Object.values(policies ?? {}).find(
        (policy): policy is Policy => !!policy && policy.commuterExclusions?.method === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE && !isArchivedOrPendingDeletePolicy(policy),
    )?.name;

function isAdminPolicyConnectedTo(policy: OnyxEntry<Policy>, connectionName: ReusablePolicyConnectionName): policy is Policy {
    return !!policy && canRoleWriteAccounting(policy.role) && !!policy.connections?.[connectionName];
}

const adminPoliciesConnectedToSageIntacctSelector = (policies: OnyxCollection<Policy>) =>
    Object.values(policies ?? {}).filter<Policy>((policy): policy is Policy => isAdminPolicyConnectedTo(policy, CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT));

const adminPoliciesConnectedToCertiniaSelector = (policies: OnyxCollection<Policy>) =>
    Object.values(policies ?? {}).filter<Policy>((policy): policy is Policy => isAdminPolicyConnectedTo(policy, CONST.POLICY.CONNECTIONS.NAME.CERTINIA));

const adminPoliciesConnectedToNetSuiteSelector = (policies: OnyxCollection<Policy>) =>
    Object.values(policies ?? {}).filter<Policy>((policy): policy is Policy => isAdminPolicyConnectedTo(policy, CONST.POLICY.CONNECTIONS.NAME.NETSUITE));

const adminPoliciesConnectedToQBDSelector = (policies: OnyxCollection<Policy>) =>
    Object.values(policies ?? {}).filter<Policy>((policy): policy is Policy => isAdminPolicyConnectedTo(policy, CONST.POLICY.CONNECTIONS.NAME.QBD));

const adminPoliciesConnectedToRilletSelector = (policies: OnyxCollection<Policy>) =>
    Object.values(policies ?? {}).filter<Policy>((policy): policy is Policy => isAdminPolicyConnectedTo(policy, CONST.POLICY.CONNECTIONS.NAME.RILLET));

const adminPoliciesConnectedToDualEntrySelector = (policies: OnyxCollection<Policy>) =>
    Object.values(policies ?? {}).filter<Policy>((policy): policy is Policy => isAdminPolicyConnectedTo(policy, CONST.POLICY.CONNECTIONS.NAME.DUALENTRY));

const adminPoliciesConnectedToCampfireSelector = (policies: OnyxCollection<Policy>) =>
    Object.values(policies ?? {}).filter<Policy>((policy): policy is Policy => isAdminPolicyConnectedTo(policy, CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE));

const adminPoliciesConnectedToZohoBooksSelector = (policies: OnyxCollection<Policy>) =>
    Object.values(policies ?? {}).filter<Policy>((policy): policy is Policy => isAdminPolicyConnectedTo(policy, CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS));

const adminPoliciesConnectedToDigitsSelector = (policies: OnyxCollection<Policy>) =>
    Object.values(policies ?? {}).filter<Policy>((policy): policy is Policy => isAdminPolicyConnectedTo(policy, CONST.POLICY.CONNECTIONS.NAME.DIGITS));

const adminPoliciesConnectedToOdooSelector = (policies: OnyxCollection<Policy>) =>
    Object.values(policies ?? {}).filter<Policy>((policy): policy is Policy => isAdminPolicyConnectedTo(policy, CONST.POLICY.CONNECTIONS.NAME.ODOO));

const adminPoliciesConnectedToCountSelector = (policies: OnyxCollection<Policy>) =>
    Object.values(policies ?? {}).filter<Policy>((policy): policy is Policy => isAdminPolicyConnectedTo(policy, CONST.POLICY.CONNECTIONS.NAME.COUNT));

const reusableConnectionAdminSelectors: Record<ReusablePolicyConnectionName, (policies: OnyxCollection<Policy>) => Policy[]> = {
    [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: adminPoliciesConnectedToNetSuiteSelector,
    [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: adminPoliciesConnectedToSageIntacctSelector,
    [CONST.POLICY.CONNECTIONS.NAME.QBD]: adminPoliciesConnectedToQBDSelector,
    [CONST.POLICY.CONNECTIONS.NAME.CERTINIA]: adminPoliciesConnectedToCertiniaSelector,
    [CONST.POLICY.CONNECTIONS.NAME.RILLET]: adminPoliciesConnectedToRilletSelector,
    [CONST.POLICY.CONNECTIONS.NAME.DUALENTRY]: adminPoliciesConnectedToDualEntrySelector,
    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: adminPoliciesConnectedToCampfireSelector,
    [CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS]: adminPoliciesConnectedToZohoBooksSelector,
    [CONST.POLICY.CONNECTIONS.NAME.DIGITS]: adminPoliciesConnectedToDigitsSelector,
    [CONST.POLICY.CONNECTIONS.NAME.ODOO]: adminPoliciesConnectedToOdooSelector,
    [CONST.POLICY.CONNECTIONS.NAME.COUNT]: adminPoliciesConnectedToCountSelector,
};

function isReusablePolicyConnection(policy: Policy, connectionName: ReusablePolicyConnectionName, currentPolicyID?: string) {
    if (policy.id === currentPolicyID) {
        return false;
    }

    return !isConnectionUnverified(policy, connectionName) && !hasSynchronizationErrorMessage(policy, connectionName, false);
}

function getReusablePoliciesConnectedTo(policies: OnyxCollection<Policy>, connectionName: ReusablePolicyConnectionName, currentPolicyID?: string) {
    return reusableConnectionAdminSelectors[connectionName](policies).filter((policy) => isReusablePolicyConnection(policy, connectionName, currentPolicyID));
}

const reusablePoliciesConnectedToSelector = (policies: OnyxCollection<Policy>, connectionName: ReusablePolicyConnectionName, currentPolicyID?: string) =>
    getReusablePoliciesConnectedTo(policies, connectionName, currentPolicyID);

const hasReusablePoliciesConnectedToSelector = (policies: OnyxCollection<Policy>, connectionName: ReusablePolicyConnectionName, currentPolicyID?: string) =>
    Object.values(policies ?? {}).some((policy) => isAdminPolicyConnectedTo(policy, connectionName) && isReusablePolicyConnection(policy, connectionName, currentPolicyID));

// Locales are loaded on demand. Instead of getting each workspace translation using `translate`, we hardcoded it here.
// en|es|fr|it|ja|nl|pl|pt-BR|zh-hans
// cspell:disable-next-line
const WORKSPACE_TRANSLATIONS = 'Workspace|Espacio de trabajo|Espace de travail|Spazio di lavoro|ワークスペース|Werkruimte|Przestrzeń robocza|Espaço de trabalho|工作区';

// The group workspace name of each locale is hardcoded for the same reason, so group workspaces created in another language keep the numbering.
// en|es|fr|it|ja|nl|pl|pt-BR|zh-hans|de|el
// cspell:disable
const GROUP_WORKSPACE_TRANSLATIONS = [
    'My Group Workspace',
    'Mi Espacio de Trabajo en Grupo',
    'Mon espace de travail de groupe',
    'Il mio spazio di lavoro di gruppo',
    'マイ・グループワークスペース',
    'Mijn groepswerkruimte',
    'Moja grupa robocza',
    'Meu espaço de trabalho em grupo',
    '我的群组工作区',
    'Mein Gruppen-Arbeitsbereich',
    'Ο χώρος εργασίας της ομάδας μου',
];
// cspell:enable
const GROUP_WORKSPACE_NAME_PATTERN = GROUP_WORKSPACE_TRANSLATIONS.map(escapeRegExp).join('|');

function lastWorkspaceNumberSelector(policies: OnyxCollection<Policy>, email: string, userDisplayName: string | undefined, localeTranslate: LocalizedTranslate): number | undefined {
    const emailParts = email.split('@');
    if (emailParts.length !== 2) {
        return undefined;
    }

    const displayNameForWorkspace = getDisplayNameForWorkspace(email, userDisplayName);
    const isGroupWorkspaceName = displayNameForWorkspace === undefined;
    // find default named workspaces and increment the last number
    const escapedName = escapeRegExp(displayNameForWorkspace ?? localeTranslate('workspace.new.myGroupWorkspace', {}));

    // A group name matches the current translation too, so a locale missing from the hardcoded list still counts its own names.
    const workspaceRegex = isGroupWorkspaceName
        ? new RegExp(`^(?:${escapedName}|${GROUP_WORKSPACE_NAME_PATTERN})\\s*(\\d+)?$`, 'i')
        : new RegExp(`^(?=.*${escapedName})(?:.*(?:${WORKSPACE_TRANSLATIONS})\\s*(\\d+)?)`, 'i');

    const workspaceNumbers = Object.values(policies ?? {})
        .map((policy) => workspaceRegex.exec(policy?.name ?? ''))
        .filter(Boolean) // Remove null matches
        .map((match) => Number(match?.[1] ?? '0'));
    const lastWorkspaceNumber = workspaceNumbers.length > 0 ? Math.max(...workspaceNumbers) : undefined;

    return lastWorkspaceNumber;
}

const policyNameSelector = (policy: OnyxEntry<Policy>) => policy?.name;

const fullPolicySnapshotLastModifiedSelector = (snapshot: OnyxEntry<FullPolicySnapshot>) => snapshot?.lastModified;

/** Maps each policyID to the lastModified of its full policy snapshot, for screens that open reports from several policies. */
const fullPolicySnapshotLastModifiedByPolicyIDSelector = (snapshots: OnyxCollection<FullPolicySnapshot>): Record<string, number> => {
    const lastModifiedByPolicyID: Record<string, number> = {};
    for (const [key, snapshot] of Object.entries(snapshots ?? {})) {
        if (!snapshot?.lastModified) {
            continue;
        }
        lastModifiedByPolicyID[key.slice(ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT.length)] = snapshot.lastModified;
    }
    return lastModifiedByPolicyID;
};

/** The policy fields a workspace avatar renders from. */
const policyAvatarFieldsSelector = (policy: OnyxEntry<Policy>): Pick<Policy, 'avatarURL' | 'name'> | undefined => (policy ? {avatarURL: policy.avatarURL, name: policy.name} : undefined);

const policyTypeSelector = (policy: OnyxEntry<Policy>) => policy?.type;

/** Keeps only the policy fields `getVisibleTransactionViolations` reads, and only the current user's `employeeList` entry. */
const createPolicyViolationVisibilitySelector =
    (email: string) =>
    (policy: OnyxEntry<Policy>): OnyxEntry<Policy> => {
        if (!policy) {
            return policy;
        }
        const {id, name, role, type, owner, outputCurrency, autoReporting, autoReportingFrequency, isAttendeeTrackingEnabled, autoCategorizeNewExpenses} = policy;
        const employee = policy.employeeList?.[email];
        return {
            id,
            name,
            role,
            type,
            owner,
            outputCurrency,
            autoReporting,
            autoReportingFrequency,
            isAttendeeTrackingEnabled,
            autoCategorizeNewExpenses,
            employeeList: employee ? {[email]: employee} : undefined,
        };
    };

const policyRoleSelector = (policy: OnyxEntry<Policy>) => policy?.role;

const areInvoicesEnabledSelector = (policy: OnyxEntry<Policy>) => policy?.areInvoicesEnabled;

const policyDefaultBankAccountIDSelector = (policy: OnyxEntry<Policy>) => policy?.achAccount?.bankAccountID;

const policyGlobalReimbursementFXPreferCompanySelector = (policy: OnyxEntry<Policy>) => !!policy?.globalReimbursementFXPreferCompany;

/** The policy fields that attribute a payment to a bank account (see `getBankAccountLastFourDigits`). */
const policyPaymentAttributionSelector = (policy: OnyxEntry<Policy>): PolicyPaymentAttribution | undefined =>
    policy ? {achAccount: policy.achAccount, reimburser: policy.reimburser} : undefined;

function isAdminForPolicyByIDSelector(policyID?: string) {
    return (policies: OnyxCollection<Policy> | null): boolean => {
        if (!policyID) {
            return true;
        }
        const policy = policies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`];
        return !!policy && policy.role === CONST.POLICY.ROLE.ADMIN;
    };
}

const createAdminPoliciesSelector =
    (currentPolicyID: string | undefined = undefined) =>
    (policies: OnyxCollection<Policy>) => {
        return Object.entries(policies ?? {}).reduce<Record<string, Pick<Policy, 'name' | 'id' | 'avatarURL' | 'created'>>>((acc, [key, policy]) => {
            if (!policy?.id || !policy?.name) {
                return acc;
            }
            const isCurrentPolicy = policy.id === currentPolicyID;
            if (!isCurrentPolicy && (policy.type === CONST.POLICY.TYPE.PERSONAL || policy.role !== CONST.POLICY.ROLE.ADMIN)) {
                return acc;
            }
            acc[key] = {
                id: policy.id,
                name: policy.name,
                avatarURL: policy.avatarURL,
                created: policy.created,
            };
            return acc;
        }, {});
    };

const hasLoadedPolicyMembersSelector = (loadingState: OnyxEntry<PolicyDataLoadingState>) => !!loadingState?.hasOnceLoaded;

/** The IDs of the policies whose full member list has loaded, for checks that run across every workspace. */
const loadedMembersPolicyIDsSelector = (loadingStates: OnyxCollection<PolicyDataLoadingState>): Record<string, true> => {
    const loadedPolicyIDs: Record<string, true> = {};
    for (const [key, loadingState] of Object.entries(loadingStates ?? {})) {
        if (loadingState?.hasOnceLoaded) {
            loadedPolicyIDs[key.slice(ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_MEMBERS_LOADING_STATE.length)] = true;
        }
    }
    return loadedPolicyIDs;
};

const groupByPolicyAccountIDPoliciesSelector = (policies: OnyxCollection<Policy>) =>
    Object.values(policies ?? {}).reduce((m, policy) => {
        if (policy?.policyAccountID) {
            m.set(policy.policyAccountID, policy);
        }
        return m;
    }, new Map<number, Policy>());

export type {MemberCustomFieldsByPolicyID, PolicySelector, TimeSensitiveAdminPolicy};
export {
    reportPreviewPolicySelector,
    createAllPolicyReportFieldsSelector,
    reportFieldColumnNamesSelector,
    ownerPoliciesSelector,
    createOwnedPaidPoliciesCountsSelector,
    createOwnedPaidAdminPolicyIDsSelector,
    createCopySettingsEligibleTargetsSelector,
    createFilteredPoliciesInfoSelector,
    billingRestrictionPolicySelector,
    createWorkspaceListPoliciesSelector,
    createReimburserPolicyIDsSelector,
    activeAdminPoliciesSelector,
    hasActiveAdminPoliciesSelector,
    productTrainingPolicyFlagsSelector,
    canEditAnyWorkspaceSettingsSelector,
    createHasAdminPolicyWithXeroConnectionSelector,
    createTimeSensitiveAdminPoliciesSelector,
    createHasTravelEnabledPolicySelector,
    createHasWorkspaceToSubmitToSelector,
    createPoliciesForAssignedCardsSelector,
    createPoliciesByIDsSelector,
    createMemberCustomFieldsSelector,
    policyTimeTrackingSelector,
    createIOURequestStartPoliciesSelector,
    policyMapper,
    adminPoliciesConnectedToQBDSelector,
    reusablePoliciesConnectedToSelector,
    hasReusablePoliciesConnectedToSelector,
    lastWorkspaceNumberSelector,
    hasOnlyPersonalPoliciesSelector,
    homeAndOfficeCommuterExclusionPolicyNameSelector,
    policyAvatarFieldsSelector,
    policyNameSelector,
    fullPolicySnapshotLastModifiedSelector,
    fullPolicySnapshotLastModifiedByPolicyIDSelector,
    hasLoadedPolicyMembersSelector,
    loadedMembersPolicyIDsSelector,
    policyRoleSelector,
    policyTypeSelector,
    areInvoicesEnabledSelector,
    policyDefaultBankAccountIDSelector,
    policyGlobalReimbursementFXPreferCompanySelector,
    policyPaymentAttributionSelector,
    createAdminPoliciesSelector,
    isAdminForPolicyByIDSelector,
    isCollectingDepositAccountsSelector,
    createIsInternationalCountrySelector,
    createIsSubmitterAndApproverSelector,
    groupByPolicyAccountIDPoliciesSelector,
    createPolicyViolationVisibilitySelector,
};
export type {ReusablePolicyConnectionName};
