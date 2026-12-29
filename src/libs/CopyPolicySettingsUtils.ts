import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type {Policy} from '@src/types/onyx';
import type {ConnectionName} from '@src/types/onyx/Policy';

import type {Part} from './actions/Policy/CopyPolicySettings';
import type {ControlOnlyCopyReason} from './CopyPolicySettingsControlRules';

import {isAuthenticationError} from './actions/connections';
import {PART_TO_POLICY_FEATURE} from './actions/Policy/CopyPolicySettings';
import {canPolicyAccessFeature, isCollectPolicy, isInvoiceFieldsEnabled, isPolicyProvisionedForTravel, isPreApproveJoinRequestsAvailable, isTimeTrackingEnabled} from './PolicyUtils';

type FeatureRow = {
    part: Part;
    labelKey: TranslationPaths;
};

const FEATURE_ROWS = [
    {part: 'overview', labelKey: 'workspace.common.profile'},
    {part: 'currency', labelKey: 'common.currency'},
    {part: 'members', labelKey: 'workspace.common.members'},
    {part: 'reports', labelKey: 'workspace.common.reports'},
    {part: 'accounting', labelKey: 'workspace.common.accounting'},
    {part: 'categories', labelKey: 'workspace.common.categories'},
    {part: 'tags', labelKey: 'workspace.common.tags'},
    {part: 'taxes', labelKey: 'workspace.common.taxes'},
    {part: 'workflows', labelKey: 'workspace.common.workflows'},
    {part: 'rules', labelKey: 'workspace.common.rules'},
    {part: 'codingRules', labelKey: 'workspace.duplicateWorkspace.merchantRules'},
    {part: 'distanceRates', labelKey: 'workspace.common.distanceRates'},
    {part: 'perDiem', labelKey: 'workspace.common.perDiem'},
    {part: 'invoices', labelKey: 'workspace.common.invoices'},
    {part: 'travel', labelKey: 'workspace.common.travel'},
    {part: 'timeTracking', labelKey: 'workspace.moreFeatures.timeTracking.title'},
    {part: 'receiptPartners', labelKey: 'workspace.moreFeatures.receiptPartners.title'},
] as const satisfies readonly FeatureRow[];

type CopyPolicySettingsSourceFeatureContext = {
    policy: Policy | undefined;
    hasOverviewContent: boolean;
    shouldShowCurrency: boolean;
    memberCount: number;
    hasAutomaticJoiningToCopy: boolean;
    categoriesCount: number;
    totalTags: number;
    reportFieldsCount: number;
    taxesCount: number;
    distanceRatesCount: number;
    perDiemCount: number;
    connectedIntegrationCount: number;
    hasWorkflowRules: boolean;
    hasWorkspaceRules: boolean;
    codingRulesCount: number;
    hasInvoiceConfiguration: boolean;
    isCollectPolicy: boolean;
};

/**
 * Identifier for the external account a policy's accounting connection points to. `companyID`
 * is stored in different paths on each integration's connection JSON, so we read each one out
 * to a single shape we can compare across policies.
 */
type AccountingConnectionIdentity = {
    connectionName: ConnectionName;
    companyID: string | undefined;
};

/**
 * Reads the external companyID from a credentials block. Some App types don't yet model the
 * `credentials.companyID` field on every connection, so we narrow it inline rather than
 * widening the global types.
 */
function readCredentialsCompanyID(config: unknown): string | undefined {
    if (!config || typeof config !== 'object') {
        return undefined;
    }
    const credentials = (config as {credentials?: unknown}).credentials;
    if (!credentials || typeof credentials !== 'object') {
        return undefined;
    }
    const companyID = (credentials as {companyID?: unknown}).companyID;
    return typeof companyID === 'string' && companyID.length > 0 ? companyID : undefined;
}

/**
 * Returns the external companyID for the given accounting connection on a policy, or
 * undefined when the connection isn't set up / the identifier is missing.
 */
function getConnectionCompanyID(policy: Policy | undefined, connectionName: ConnectionName): string | undefined {
    const connections = policy?.connections;
    if (!connections) {
        return undefined;
    }

    switch (connectionName) {
        case CONST.POLICY.CONNECTIONS.NAME.QBO: {
            const realmId = connections[CONST.POLICY.CONNECTIONS.NAME.QBO]?.config?.realmId;
            // A failed entity switch can leave realmId as an empty string, so `||` turns it into "no company"
            // the same way readCredentialsCompanyID does
            return realmId || undefined;
        }
        case CONST.POLICY.CONNECTIONS.NAME.NETSUITE: {
            const netsuiteAccountID = connections[CONST.POLICY.CONNECTIONS.NAME.NETSUITE]?.accountID;
            // An empty accountID means no company, as in readCredentialsCompanyID, so `||` is needed here
            return netsuiteAccountID || undefined;
        }
        case CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT:
            return readCredentialsCompanyID(connections[CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]?.config);
        case CONST.POLICY.CONNECTIONS.NAME.XERO:
            return readCredentialsCompanyID(connections[CONST.POLICY.CONNECTIONS.NAME.XERO]?.config);
        case CONST.POLICY.CONNECTIONS.NAME.QBD:
            return readCredentialsCompanyID(connections[CONST.POLICY.CONNECTIONS.NAME.QBD]?.config);
        case CONST.POLICY.CONNECTIONS.NAME.CERTINIA:
            return readCredentialsCompanyID(connections[CONST.POLICY.CONNECTIONS.NAME.CERTINIA]?.config);
        case CONST.POLICY.CONNECTIONS.NAME.RILLET:
            return readCredentialsCompanyID(connections[CONST.POLICY.CONNECTIONS.NAME.RILLET]?.config);
        case CONST.POLICY.CONNECTIONS.NAME.DUALENTRY:
            return readCredentialsCompanyID(connections[CONST.POLICY.CONNECTIONS.NAME.DUALENTRY]?.config);
        case CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE:
            return readCredentialsCompanyID(connections[CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]?.config);
        case CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS:
            return readCredentialsCompanyID(connections[CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS]?.config);
        case CONST.POLICY.CONNECTIONS.NAME.ODOO: {
            // Odoo company IDs repeat across databases, so the database URL is part of the identity
            const odooConfig = connections[CONST.POLICY.CONNECTIONS.NAME.ODOO]?.config;
            if (!odooConfig?.url) {
                return undefined;
            }
            return odooConfig.subsidiaryID ? `${odooConfig.url}:${odooConfig.subsidiaryID}` : odooConfig.url;
        }
        case CONST.POLICY.CONNECTIONS.NAME.DIGITS: {
            // Digits credentials carry a per-sign-in connection key rather than the company, so two workspaces signed
            // in to the same Digits company are only recognized as such by the company the sync returned.
            const companyID = connections[CONST.POLICY.CONNECTIONS.NAME.DIGITS]?.data?.company?.id;
            return companyID || undefined;
        }
        case CONST.POLICY.CONNECTIONS.NAME.COUNT: {
            // A COUNT sign-in covers exactly one COUNT workspace, so its ID is only known once the sync has returned it
            const workspaceID = connections[CONST.POLICY.CONNECTIONS.NAME.COUNT]?.data?.workspace?.id;
            return workspaceID || undefined;
        }
        default:
            return undefined;
    }
}

/**
 * Returns the identity of the first valid accounting connection on a policy, or `null` when
 * the policy has no accounting connection set up (or all connections are unauthenticated).
 */
function getAccountingConnectionIdentity(policy: Policy | undefined): AccountingConnectionIdentity | null {
    if (!policy?.connections) {
        return null;
    }
    for (const connectionName of CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES) {
        if (!policy.connections[connectionName] || isAuthenticationError(policy, connectionName)) {
            continue;
        }
        return {connectionName, companyID: getConnectionCompanyID(policy, connectionName)};
    }
    return null;
}

/**
 * Returns true when source and target share the same accounting connection (or both have
 * none). Categories/Tags/Reports/Taxes IDs are only valid against the
 * target's existing connection, so the connections must already match.
 */
function arePoliciesAccountingCompatible(source: Policy | undefined, target: Policy | undefined): boolean {
    if (!target) {
        return false;
    }

    const sourceIdentity = getAccountingConnectionIdentity(source);
    const targetIdentity = getAccountingConnectionIdentity(target);

    if (!sourceIdentity && !targetIdentity) {
        return true;
    }
    if (!sourceIdentity || !targetIdentity) {
        return false;
    }
    if (sourceIdentity.connectionName !== targetIdentity.connectionName) {
        return false;
    }
    if (!sourceIdentity.companyID || !targetIdentity.companyID) {
        return false;
    }
    return sourceIdentity.companyID === targetIdentity.companyID;
}

/**
 * Copying accounting settings is allowed when the target is unconnected or already matches the source.
 * Swap (target connected to a different account) and wipe (source unconnected, target connected) are rejected.
 */
function isTargetCompatibleForAccountingPart(source: Policy | undefined, target: Policy | undefined): boolean {
    if (!target) {
        return false;
    }

    const targetIdentity = getAccountingConnectionIdentity(target);
    if (!targetIdentity || !targetIdentity.companyID) {
        return true;
    }

    const sourceIdentity = getAccountingConnectionIdentity(source);
    if (!sourceIdentity || !sourceIdentity.companyID) {
        return false;
    }
    if (sourceIdentity.connectionName !== targetIdentity.connectionName) {
        return false;
    }
    return sourceIdentity.companyID === targetIdentity.companyID;
}

/**
 * Returns true when every target shares the same accounting connection as the source (or all
 * are unconnected). Used to gate Categories/Tags/Reports/Taxes when "accounting" is not also
 * being copied.
 */
function areAllTargetsAccountingCompatible(source: Policy | undefined, targets: ReadonlyArray<Policy | undefined>): boolean {
    return targets.every((target) => arePoliciesAccountingCompatible(source, target));
}

/**
 * Returns true when every target accepts the source's accounting connection (install or
 * already matching). Used to gate the "accounting" feature row.
 */
function areAllTargetsCompatibleForAccountingPart(source: Policy | undefined, targets: ReadonlyArray<Policy | undefined>): boolean {
    return targets.every((target) => isTargetCompatibleForAccountingPart(source, target));
}

const DEFAULT_POLICY_CURRENCY = CONST.CURRENCY.USD;

/**
 * Whether a policy has a withdrawal (business) bank account attached - the condition that makes
 * setCurrency reject a currency change and causes the copy deadlock. Mirrors Web-E
 * Policy::isACHEnabled (a bankAccountID, or both a routing and account number). The backend's
 * hasWithdrawalAccount also covers the AU reimbursement-country account, which the App's Policy type
 * doesn't model - the backend stays the source of truth, this client check is the UX gate.
 */
function policyHasWithdrawalAccount(policy: Policy | undefined): boolean {
    const achAccount = policy?.achAccount;
    if ((achAccount?.bankAccountID ?? CONST.DEFAULT_NUMBER_ID) > 0) {
        return true;
    }
    return !!achAccount?.routingNumber && !!achAccount?.accountNumber;
}

function hasDifferentCurrency(source: Policy, target: Policy | undefined): boolean {
    if (!target) {
        return false;
    }
    const sourceCurrency = source.outputCurrency ?? DEFAULT_POLICY_CURRENCY;
    const targetCurrency = target.outputCurrency ?? DEFAULT_POLICY_CURRENCY;
    return sourceCurrency !== targetCurrency;
}

/**
 * Returns true when at least one target has a different currency from the source. The Currency menu
 * item is shown in this case so the user can see whether currency will be copied (or why it can't).
 */
function hasCurrencyConflictWithAnyTarget(source: Policy | undefined, targets: ReadonlyArray<Policy | undefined>): boolean {
    return !!source && targets.some((target) => hasDifferentCurrency(source, target));
}

/**
 * Returns true when a duplicate needs the Members part to copy pre-approve join requests. New workspaces start
 * with it on, so only a source showing it off needs copying. Existing workspaces are skipped because copying
 * members removes target members who aren't on the source.
 */
function hasAutomaticJoiningToCopy(source: Policy | undefined, isNewPolicy: boolean, isFromPublicDomain: boolean | undefined): boolean {
    return isNewPolicy && isPreApproveJoinRequestsAvailable(source, isFromPublicDomain) && source?.automaticJoiningEnabled === false;
}

/**
 * Returns true when at least one target has a bank account with a different currency than the source
 * (Case 4 / Expensify#642646). Changing the target's currency while a BA is attached is blocked by
 * setCurrency, so the Currency menu item must be disabled in this case.
 */
function isCurrencyBlockedByTargetBA(source: Policy | undefined, targets: ReadonlyArray<Policy | undefined>): boolean {
    return !!source && targets.some((target) => hasDifferentCurrency(source, target) && policyHasWithdrawalAccount(target));
}

/**
 * Returns true when at least one target triggers "Case 6": the source has a bank account, the
 * target has a different currency and no BA of its own. Copying workflows would attach the source's
 * BA without updating currency, leaving the target in a deadlock. The Currency item is force-selected
 * alongside workflows so the "currency" Part runs first and aligns the currencies (App#92397).
 */
function needsCurrencyForWorkflows(source: Policy | undefined, targets: ReadonlyArray<Policy | undefined>): boolean {
    return (
        !!source &&
        // Auth remaps reimbursement banking only when the source has a saved bank account ID.
        (source.achAccount?.bankAccountID ?? CONST.DEFAULT_NUMBER_ID) > CONST.DEFAULT_NUMBER_ID &&
        targets.some((target) => hasDifferentCurrency(source, target) && !policyHasWithdrawalAccount(target))
    );
}

/**
 * Whether a copy-settings part should appear on the Select Features step for the source policy.
 * Matches WorkspaceDuplicateSelectFeaturesForm visibility rules.
 */
function isCopyPolicySettingsPartEnabledOnSource(part: Part, context: CopyPolicySettingsSourceFeatureContext): boolean {
    const {policy} = context;

    switch (part) {
        case 'overview':
            return context.hasOverviewContent;
        case 'currency':
            return context.shouldShowCurrency;
        case 'members':
            return context.memberCount > 1 || context.hasAutomaticJoiningToCopy;
        case 'reports':
            return (
                context.reportFieldsCount > 0 || Object.values(policy?.exportLayouts ?? {}).some((layout) => !!layout && layout.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
            );
        case 'accounting':
            return context.connectedIntegrationCount > 0;
        case 'categories':
            return context.categoriesCount > 0;
        case 'tags':
            return context.totalTags > 0;
        case 'taxes':
            return context.taxesCount > 0;
        case 'workflows':
            return context.hasWorkflowRules;
        case 'rules':
            return context.hasWorkspaceRules && !context.isCollectPolicy;
        case 'codingRules':
            return (
                !context.isCollectPolicy &&
                (context.codingRulesCount > 0 ||
                    [...Object.values(policy?.rules?.codingRules ?? {}), ...(policy?.rules?.approvalRules ?? []), ...(policy?.rules?.expenseRules ?? [])].some(
                        (rule) => !!rule && (!('pendingAction' in rule) || rule.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE),
                    ))
            );
        case 'distanceRates':
            return context.distanceRatesCount > 0 && !!policy?.areDistanceRatesEnabled;
        case 'perDiem':
            return context.perDiemCount > 0;
        case 'invoices':
            return !!policy?.areInvoicesEnabled && context.hasInvoiceConfiguration;
        case 'travel':
            return !!policy?.isTravelEnabled;
        case 'timeTracking':
            return isTimeTrackingEnabled(policy);
        case 'receiptPartners':
            return !!policy?.receiptPartners?.enabled || !!policy?.receiptPartners?.uber?.organizationID;
        default:
            return false;
    }
}

/**
 * Parts that always require a Control target, regardless of what `canPolicyAccessFeature` says about
 * the underlying feature toggle. Collect can turn Rules on for the handful of items it supports, but
 * it can't receive a Control workspace's Rules configuration: both parts copy Control-only policy
 * fields (`maxExpenseAmount`, `eReceipts`, `preventSelfApproval`, `glCodes`, ...) that the backend
 * rejects on a Collect target, so the copy has to be gated behind the Upgrade step instead.
 */
const CONTROL_ONLY_COPY_PARTS = new Set<Part>(['rules', 'codingRules']);

/**
 * The selected parts that the Collect (Team) targets can't receive on their current plan. Most parts
 * defer to `canPolicyAccessFeature` (the single source of truth for which features require a Control
 * plan). `CONTROL_ONLY_COPY_PARTS` covers the parts that need Control to be copied even when the
 * target could enable the feature itself, and `controlOnlyReasons` covers the parts whose source uses a
 * Control-only setting inside them (see `getControlOnlyCopyReasons`). Returns empty when there are no Collect targets.
 */
function getControlOnlySelectedParts(
    targetPolicies: ReadonlyArray<Policy | undefined>,
    selectedParts: readonly Part[],
    sourcePolicy?: Policy | null,
    controlOnlyReasons: readonly ControlOnlyCopyReason[] = [],
): Part[] {
    const collectTargets = targetPolicies.filter((policy): policy is Policy => isCollectPolicy(policy));
    if (collectTargets.length === 0) {
        return [];
    }
    const hasInvoiceFields =
        isInvoiceFieldsEnabled(sourcePolicy ?? undefined) || Object.values(sourcePolicy?.fieldList ?? {}).some((field) => field.target === CONST.REPORT_FIELD_TARGETS.INVOICE);
    return selectedParts.filter((part) => {
        if (CONTROL_ONLY_COPY_PARTS.has(part) || controlOnlyReasons.some((reason) => reason.part === part)) {
            return true;
        }
        const featureName = part === 'invoices' && hasInvoiceFields ? CONST.POLICY.MORE_FEATURES.ARE_INVOICE_FIELDS_ENABLED : PART_TO_POLICY_FEATURE[part];
        if (!featureName) {
            return false;
        }
        return collectTargets.some((policy) => !canPolicyAccessFeature(policy, featureName));
    });
}

/**
 * What to tell the user needs Control, as translation keys without repeats. A part that needs Control on its
 * own is named by the part. A part that only needs it because the source uses a Control-only setting inside
 * it is named by those settings, since the part itself (Members, Categories) doesn't require Control.
 */
function getControlOnlyLabelKeys(
    targetPolicies: ReadonlyArray<Policy | undefined>,
    selectedParts: readonly Part[],
    sourcePolicy?: Policy | null,
    controlOnlyReasons: readonly ControlOnlyCopyReason[] = [],
): TranslationPaths[] {
    const partsNeedingControl = new Set(getControlOnlySelectedParts(targetPolicies, selectedParts, sourcePolicy));
    const labelKeys = getControlOnlySelectedParts(targetPolicies, selectedParts, sourcePolicy, controlOnlyReasons).flatMap((part) => {
        if (partsNeedingControl.has(part)) {
            const partLabelKey = FEATURE_ROWS.find((row) => row.part === part)?.labelKey;
            return partLabelKey ? [partLabelKey] : [];
        }
        return controlOnlyReasons.filter((reason) => reason.part === part).map((reason) => reason.labelKey);
    });
    return [...new Set(labelKeys)];
}

/**
 * Returns the Collect (Team) targets that must be upgraded to Control before the copy can run.
 * When a selected part is unavailable on the Collect targets, every selected Collect target is returned so the
 * upgrade step can upgrade them all. Otherwise only the targets that a Control-only setting of the source reaches are.
 */
function getCollectTargetsToUpgrade(
    targetPolicies: ReadonlyArray<Policy | undefined>,
    selectedParts: readonly Part[],
    sourcePolicy?: Policy | null,
    controlOnlyReasons: readonly ControlOnlyCopyReason[] = [],
): Policy[] {
    const collectTargets = targetPolicies.filter((policy): policy is Policy => isCollectPolicy(policy));
    if (getControlOnlySelectedParts(targetPolicies, selectedParts, sourcePolicy).length > 0) {
        return collectTargets;
    }
    const policyIDsNeedingControl = new Set(controlOnlyReasons.flatMap(({policyIDs}) => policyIDs));
    return collectTargets.filter((policy) => policyIDsNeedingControl.has(policy.id));
}

/** Whether the Upgrade step should be shown between Select Features and Confirm. */
function shouldShowCopyPolicySettingsUpgradeStep(
    targetPolicies: ReadonlyArray<Policy | undefined>,
    selectedParts: readonly Part[],
    sourcePolicy?: Policy | null,
    controlOnlyReasons: readonly ControlOnlyCopyReason[] = [],
): boolean {
    return getCollectTargetsToUpgrade(targetPolicies, selectedParts, sourcePolicy, controlOnlyReasons).length > 0;
}

/** Subtitle for the receipt partners row when Uber is connected on the source. */
function getReceiptPartnersCopySettingsDescription(policy: Policy | undefined, translate: LocalizedTranslate): string {
    const organizationName = policy?.receiptPartners?.uber?.organizationName;
    if (organizationName) {
        return organizationName;
    }
    return translate('common.enabled');
}

/** Subtitle for the time tracking row; rate is shown without currency because targets may use a different output currency. */
function getTimeTrackingCopySettingsDescription(policy: Policy | undefined, translate: LocalizedTranslate): string {
    const hourlyRate = policy?.units?.time?.rate;
    if (hourlyRate !== undefined) {
        return `${translate('common.enabled')}, ${translate('workspace.moreFeatures.timeTracking.defaultHourlyRate')}: ${hourlyRate}`;
    }
    return translate('common.enabled');
}

/** Cached policies may only have provisioning markers until the full travel settings load. */
function hasTravelEntity(policy: Policy | undefined): boolean {
    return !!policy?.travelSettings?.spotnanaEntityID || isPolicyProvisionedForTravel(policy);
}

function shouldRequireTravelTerms(policy: Policy | undefined, parts: readonly Part[]): boolean {
    return parts.includes('travel') && hasTravelEntity(policy);
}

export {
    getConnectionCompanyID,
    getAccountingConnectionIdentity,
    arePoliciesAccountingCompatible,
    areAllTargetsAccountingCompatible,
    isTargetCompatibleForAccountingPart,
    areAllTargetsCompatibleForAccountingPart,
    hasAutomaticJoiningToCopy,
    hasCurrencyConflictWithAnyTarget,
    isCurrencyBlockedByTargetBA,
    needsCurrencyForWorkflows,
    isCopyPolicySettingsPartEnabledOnSource,
    policyHasWithdrawalAccount,
    getTimeTrackingCopySettingsDescription,
    hasTravelEntity,
    shouldRequireTravelTerms,
    getReceiptPartnersCopySettingsDescription,
    getCollectTargetsToUpgrade,
    shouldShowCopyPolicySettingsUpgradeStep,
    getControlOnlyLabelKeys,
    getControlOnlySelectedParts,
    FEATURE_ROWS,
};
export type {CopyPolicySettingsSourceFeatureContext};
