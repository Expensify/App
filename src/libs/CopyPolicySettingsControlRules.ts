/**
 * Control-only settings a source workspace actually uses, per copy part.
 *
 * Keep this in step with `PolicyCopier::getControlCopyRules()` in Auth, which rejects the same copies on
 * the server. A rule fires only for a value someone chose, never for the defaults the Control upgrade
 * writes (`glCodes`, disabled expense limits), so a Control workspace nobody customized copies to Collect.
 * A setting counts only while its feature is on, and only on a Control source: a Collect source holds
 * Control-only settings only as leftovers of a downgrade, which stay off on a Collect target.
 * `invoices` needs no rule here because the feature gate already requires Control for invoice fields.
 */
import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type {Policy, PolicyCategories, PolicyTagLists} from '@src/types/onyx';

import type {Part} from './actions/Policy/CopyPolicySettings';

import {isIntuitEnterpriseSuiteConnection} from './AccountingUtils';
import {policyHasWithdrawalAccount} from './CopyPolicySettingsUtils';
import {isAttendeeTrackingEnabled, isPolicyFeatureEnabled} from './PolicyUtils/features';
import {getABAWithdrawalAccount} from './PolicyUtils/payments';
import {isControlPolicyOnlyRole} from './PolicyUtils/permissions';
import {isSubmitAndClose} from './PolicyUtils/workflows';

type ControlOnlyCopyReason = {
    part: Part;
    reason: string;
    labelKey: TranslationPaths;

    /** The Collect targets the setting reaches. Only those need the upgrade. */
    policyIDs: string[];
};

/** A Collect target as the copy sees it. Custom roles and auto-pay reach only some targets. */
type CollectTarget = {
    policyID: string;

    /** The currency the target has when the workflows are copied. Auto-pay is skipped for a target in another currency than the source. */
    currency: string;

    /** The owner keeps Admin, so a custom role the owner holds on the source doesn't reach their workspace. */
    ownerEmail: string;
};

type ControlRuleSource = {
    policy: Policy;
    categories: PolicyCategories | undefined;
    tagLists: PolicyTagLists | undefined;
    collectTargets: readonly CollectTarget[];
};

type ControlCopyRuleBase = {
    part: Part;
    reason: string;
    labelKey: TranslationPaths;
    isFeatureEnabled: (policy: Policy) => boolean;
};

/** A setting the source either uses or doesn't, for every Collect target alike. */
type SourceWideRule = ControlCopyRuleBase & {
    isUsed: (source: ControlRuleSource) => boolean;
    getReachedTargets?: never;
};

/** A setting that reaches some Collect targets and not others. It returns the targets it reaches, in one pass over the source. */
type PerTargetRule = ControlCopyRuleBase & {
    getReachedTargets: (source: ControlRuleSource) => readonly CollectTarget[];
    isUsed?: never;
};

type ControlCopyRule = SourceWideRule | PerTargetRule;

const CREDENTIALS_COMPANY_ID_PATH = ['config', 'credentials', 'companyID'];

/** The connections only Control can use, and where each stores the ID of the external company it points at. */
const CONTROL_ONLY_CONNECTION_COMPANY_ID_PATHS: Record<string, string[]> = {
    [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: ['accountID'],
    [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: CREDENTIALS_COMPANY_ID_PATH,
    [CONST.POLICY.CONNECTIONS.NAME.QBD]: CREDENTIALS_COMPANY_ID_PATH,
    [CONST.POLICY.CONNECTIONS.NAME.CERTINIA]: CREDENTIALS_COMPANY_ID_PATH,
    [CONST.POLICY.CONNECTIONS.NAME.RILLET]: CREDENTIALS_COMPANY_ID_PATH,
    [CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]: ['config', CONST.BUSINESS_CENTRAL_CONFIG.COMPANY_ID],
    [CONST.POLICY.CONNECTIONS.NAME.DUALENTRY]: ['config', CONST.DUALENTRY_CONFIG.SUBSIDIARY_ID],
    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: ['config', CONST.CAMPFIRE_CONFIG.SUBSIDIARY_ID],
    [CONST.POLICY.CONNECTIONS.NAME.DIGITS]: ['data', 'company', 'id'],
};

/** Integrations that sync tag levels into a workspace. */
const TAG_MANAGING_CONNECTION_NAMES = new Set<string>([
    CONST.POLICY.CONNECTIONS.NAME.EXACT_ONLINE,
    CONST.POLICY.CONNECTIONS.NAME.QBO,
    CONST.POLICY.CONNECTIONS.NAME.QBD,
    CONST.POLICY.CONNECTIONS.NAME.NETSUITE,
    CONST.POLICY.CONNECTIONS.NAME.XERO,
    CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT,
    CONST.POLICY.CONNECTIONS.NAME.DUALENTRY,
    CONST.POLICY.CONNECTIONS.NAME.RILLET,
    CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL,
    CONST.POLICY.CONNECTIONS.NAME.CERTINIA,
    CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE,
    CONST.POLICY.CONNECTIONS.NAME.ODOO,
    CONST.POLICY.CONNECTIONS.NAME.DIGITS,
    CONST.POLICY.CONNECTIONS.NAME.COUNT,
    CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS,
]);

const isPositiveNumber = (value: unknown): boolean => typeof value === 'number' && value > 0;

const isNonEmptyString = (value: unknown): boolean => typeof value === 'string' && value.length > 0;

/** Auth treats any non-empty string, even "0" or "false", as set. */
const isTruthy = (value: unknown): boolean => {
    if (value === null || value === undefined) {
        return false;
    }
    if (typeof value === 'string') {
        return value.length > 0;
    }
    if (typeof value === 'number') {
        return value !== 0;
    }
    if (typeof value === 'boolean') {
        return value;
    }
    return typeof value === 'object' && Object.keys(value).length > 0;
};

const isActiveItem = (item: {pendingAction?: unknown} | null | undefined): boolean => !!item && item.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;

/** A limit counts when it differs from the disabled value the Control upgrade writes. */
function hasExpenseLimitOverride(value: unknown): boolean {
    if (typeof value === 'number') {
        return Math.trunc(value) !== CONST.DISABLED_MAX_EXPENSE_VALUE;
    }
    if (typeof value === 'string' && value.trim().length > 0) {
        return (Number.parseInt(value, 10) || 0) !== CONST.DISABLED_MAX_EXPENSE_VALUE;
    }
    return false;
}

function getValueAtPath(data: unknown, path: string[]): unknown {
    let current = data;
    for (const key of path) {
        if (!current || typeof current !== 'object') {
            return undefined;
        }
        current = Reflect.get(current, key);
    }
    return current;
}

function hasConfiguredConnection(policy: Policy, connectionName: string, companyIDPath: string[]): boolean {
    const connection: unknown = (policy.connections as Record<string, unknown> | undefined)?.[connectionName];
    return !!connection && typeof connection === 'object' && isNonEmptyString(getValueAtPath(connection, companyIDPath));
}

function hasTagManagingConnection(policy: Policy): boolean {
    const connections: Record<string, unknown> = policy.connections ?? {};
    return [...TAG_MANAGING_CONNECTION_NAMES].some((connectionName) => {
        const connection = connections[connectionName];
        if (!connection || typeof connection !== 'object') {
            return false;
        }
        // An Exact OAuth attempt does not manage tags until a verified grant is linked.
        return connectionName !== CONST.POLICY.CONNECTIONS.NAME.EXACT_ONLINE || isNonEmptyString(getValueAtPath(connection, ['config', 'credentialOwnerID']));
    });
}

/** Describes a Collect target for the copy. The currency part is copied before the workflows, unless a linked withdrawal account blocks the change. */
function getCollectTarget(target: Policy, sourceCurrency: string, isCurrencyCopied: boolean): CollectTarget {
    const targetCurrency = target.outputCurrency || CONST.CURRENCY.USD;
    const hasLinkedWithdrawalAccount = policyHasWithdrawalAccount(target) || isPositiveNumber(getABAWithdrawalAccount(target)?.bankAccountID);
    return {
        policyID: target.id,
        currency: isCurrencyCopied && !hasLinkedWithdrawalAccount ? sourceCurrency : targetCurrency,
        ownerEmail: target.owner ?? '',
    };
}

function getCustomRoleTargets({policy, collectTargets}: ControlRuleSource): readonly CollectTarget[] {
    const customRoleEmails = new Set(
        Object.entries(policy.employeeList ?? {}).flatMap(([email, employee]) => (isActiveItem(employee) && isControlPolicyOnlyRole(employee?.role) ? [email.toLowerCase()] : [])),
    );
    return collectTargets.filter(({ownerEmail}) => customRoleEmails.size > (customRoleEmails.has(ownerEmail.toLowerCase()) ? 1 : 0));
}

function hasAdvancedApproval({policy}: ControlRuleSource): boolean {
    return policy.approvalMode === CONST.POLICY.APPROVAL_MODE.ADVANCED || policy.approvalMode === CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL;
}

function hasAutoApproval({policy}: ControlRuleSource): boolean {
    if (!policy.autoApproval) {
        return false;
    }
    // The audit rate alone does nothing without a limit, and the copy carries only this object, so an older enabled flag without a limit transfers nothing.
    return isPositiveNumber(policy.autoApproval.limit);
}

function getAutoPayTargets({policy, collectTargets}: ControlRuleSource): readonly CollectTarget[] {
    // Auto-pay is copied only together with its bank account, and pays only while workflows are on. Disconnecting the bank account keeps the reimburser but clears the ID.
    if (!policy.areWorkflowsEnabled || !policy.autoReimbursement || !isPositiveNumber(policy.achAccount?.bankAccountID) || !isPositiveNumber(policy.autoReimbursement.limit)) {
        return [];
    }
    const sourceCurrency = policy.outputCurrency || CONST.CURRENCY.USD;
    return collectTargets.filter(({currency}) => currency === sourceCurrency);
}

function hasCategoryCodes({policy, categories}: ControlRuleSource): boolean {
    // An integration that Collect can use writes a GL code on every category it imports. A payroll code is only ever typed by hand.
    const isGLCodeImported = hasTagManagingConnection(policy);
    return Object.values(categories ?? {}).some(
        (category) => isActiveItem(category) && ((!isGLCodeImported && isNonEmptyString(category['GL Code'])) || isNonEmptyString(category['Payroll Code'])),
    );
}

function hasCategoryLimitsOrRequirements({policy, categories}: ControlRuleSource): boolean {
    // Required attendees do nothing while attendee tracking is off.
    const areAttendeesTracked = isAttendeeTrackingEnabled(policy);
    return Object.values(categories ?? {}).some(
        (category) =>
            isActiveItem(category) &&
            (hasExpenseLimitOverride(category.maxExpenseAmount) ||
                hasExpenseLimitOverride(category.maxAmountNoReceipt) ||
                hasExpenseLimitOverride(category.maxAmountNoItemizedReceipt) ||
                isTruthy(category.areCommentsRequired) ||
                (areAttendeesTracked && isTruthy(category.areAttendeesRequired)) ||
                isNonEmptyString(category.commentHint)),
    );
}

function hasTagGLCodes({policy, tagLists}: ControlRuleSource): boolean {
    // An integration that Collect can use writes a GL code on every tag it imports.
    if (hasTagManagingConnection(policy)) {
        return false;
    }
    return Object.values(tagLists ?? {}).some((tagList) => Object.values(tagList?.tags ?? {}).some((tag) => isActiveItem(tag) && isNonEmptyString(tag['GL Code'])));
}

function hasMultiLevelTags({policy, tagLists}: ControlRuleSource): boolean {
    if (Object.values(tagLists ?? {}).filter(isActiveItem).length < 2) {
        return false;
    }
    // Integrations sync several tag levels (such as classes and locations) into any plan, so only levels built by hand need Control.
    return !hasTagManagingConnection(policy);
}

function hasCustomTaxCodes({policy}: ControlRuleSource): boolean {
    // Renaming a tax code needs Control. An imported code maps to itself, which any plan can have.
    return Object.entries(policy.taxRates?.taxes ?? {}).some(([taxCode, tax]) => isActiveItem(tax) && !!tax.previousTaxCodes?.some((previousTaxCode) => previousTaxCode !== taxCode));
}

/** The fields the reports part copies. Invoice and paycheck fields share the list but are not part of it. */
function getCopiedReportFields(policy: Policy) {
    return Object.values(policy.fieldList ?? {}).filter((field) => isActiveItem(field) && (!field.target || field.target === CONST.REPORT_FIELD_TARGETS.EXPENSE));
}

function hasReportFields({policy}: ControlRuleSource): boolean {
    // Every workspace has the report title field, so only the others count.
    return getCopiedReportFields(policy).some((field) => field.fieldID !== CONST.REPORT_FIELD_TITLE_FIELD_ID);
}

function hasLockedReportTitle({policy}: ControlRuleSource): boolean {
    return getCopiedReportFields(policy).some((field) => field.fieldID === CONST.REPORT_FIELD_TITLE_FIELD_ID && field.deletable === false);
}

function hasControlConnection({policy}: ControlRuleSource): boolean {
    // Intuit Enterprise Suite shares the QuickBooks Online connection, and only its scope tells them apart.
    const isIntuitEnterpriseSuite = hasConfiguredConnection(policy, CONST.POLICY.CONNECTIONS.NAME.QBO, ['config', 'realmId']) && isIntuitEnterpriseSuiteConnection(policy);
    return isIntuitEnterpriseSuite || Object.entries(CONTROL_ONLY_CONNECTION_COMPANY_ID_PATHS).some(([connectionName, path]) => hasConfiguredConnection(policy, connectionName, path));
}

const isAlwaysEnabled = () => true;

/** A missing approval mode counts as on, as in Auth. */
const hasApprovals = (policy: Policy) => !isSubmitAndClose(policy);

/** Auth treats a missing switch as on for categories and tags. */
const areCategoriesEnabled = (policy: Policy) => policy.areCategoriesEnabled !== false;

const areTagsEnabled = (policy: Policy) => policy.areTagsEnabled !== false;

/** A Control workspace without the rules switch predates it, and its category rules are on. */
const areCategoryRulesEnabled = (policy: Policy) => areCategoriesEnabled(policy) && policy.areRulesEnabled !== false;

const areTaxesEnabled = (policy: Policy) => isPolicyFeatureEnabled(policy, CONST.POLICY.MORE_FEATURES.ARE_TAXES_ENABLED);

/** Auth treats a missing switch as on when the source has report fields. */
const areReportFieldsEnabled = (policy: Policy) => policy.areReportFieldsEnabled !== false;

const CONTROL_COPY_RULES: readonly ControlCopyRule[] = [
    {
        part: CONST.POLICY.POLICY_FEATURE.MEMBERS,
        reason: 'members.customRoles',
        labelKey: 'workspace.copyPolicySettings.upgrade.controlOnlySettings.customRoles',
        isFeatureEnabled: isAlwaysEnabled,
        getReachedTargets: getCustomRoleTargets,
    },
    {
        part: CONST.POLICY.POLICY_FEATURE.WORKFLOWS,
        reason: 'workflows.advancedApproval',
        labelKey: 'workspace.copyPolicySettings.upgrade.controlOnlySettings.advancedApproval',
        isFeatureEnabled: isAlwaysEnabled,
        isUsed: hasAdvancedApproval,
    },
    {
        part: CONST.POLICY.POLICY_FEATURE.WORKFLOWS,
        reason: 'workflows.autoApproval',
        labelKey: 'workspace.copyPolicySettings.upgrade.controlOnlySettings.autoApproval',
        isFeatureEnabled: hasApprovals,
        isUsed: hasAutoApproval,
    },
    {
        part: CONST.POLICY.POLICY_FEATURE.WORKFLOWS,
        reason: 'workflows.autoPay',
        labelKey: 'workspace.copyPolicySettings.upgrade.controlOnlySettings.autoPay',
        isFeatureEnabled: isAlwaysEnabled,
        getReachedTargets: getAutoPayTargets,
    },
    {
        part: CONST.POLICY.POLICY_FEATURE.CATEGORIES,
        reason: 'categories.codes',
        labelKey: 'workspace.copyPolicySettings.upgrade.controlOnlySettings.categoryCodes',
        isFeatureEnabled: areCategoriesEnabled,
        isUsed: hasCategoryCodes,
    },
    {
        part: CONST.POLICY.POLICY_FEATURE.CATEGORIES,
        reason: 'categories.limitsAndRequirements',
        labelKey: 'workspace.copyPolicySettings.upgrade.controlOnlySettings.categoryLimits',
        isFeatureEnabled: areCategoryRulesEnabled,
        isUsed: hasCategoryLimitsOrRequirements,
    },
    {
        part: CONST.POLICY.POLICY_FEATURE.TAGS,
        reason: 'tags.glCodes',
        labelKey: 'workspace.copyPolicySettings.upgrade.controlOnlySettings.tagGLCodes',
        isFeatureEnabled: areTagsEnabled,
        isUsed: hasTagGLCodes,
    },
    {
        part: CONST.POLICY.POLICY_FEATURE.TAGS,
        reason: 'tags.multiLevel',
        labelKey: 'workspace.copyPolicySettings.upgrade.controlOnlySettings.multiLevelTags',
        isFeatureEnabled: areTagsEnabled,
        isUsed: hasMultiLevelTags,
    },
    {
        part: CONST.POLICY.POLICY_FEATURE.TAXES,
        reason: 'taxes.customCodes',
        labelKey: 'workspace.copyPolicySettings.upgrade.controlOnlySettings.customTaxCodes',
        isFeatureEnabled: areTaxesEnabled,
        isUsed: hasCustomTaxCodes,
    },
    {
        part: 'reports',
        reason: 'reports.customFields',
        labelKey: 'workspace.copyPolicySettings.upgrade.controlOnlySettings.reportFields',
        isFeatureEnabled: areReportFieldsEnabled,
        isUsed: hasReportFields,
    },
    {
        part: 'reports',
        reason: 'reports.lockedTitle',
        labelKey: 'workspace.copyPolicySettings.upgrade.controlOnlySettings.lockedReportTitles',
        isFeatureEnabled: isAlwaysEnabled,
        isUsed: hasLockedReportTitle,
    },
    {
        part: CONST.POLICY.POLICY_FEATURE.ACCOUNTING,
        reason: 'accounting.controlConnection',
        labelKey: 'workspace.copyPolicySettings.upgrade.controlOnlySettings.controlConnection',
        isFeatureEnabled: isAlwaysEnabled,
        isUsed: hasControlConnection,
    },
];

function getReachedPolicyIDs(rule: ControlCopyRule, source: ControlRuleSource): string[] {
    if (rule.getReachedTargets) {
        return rule.getReachedTargets(source).map(({policyID}) => policyID);
    }
    return rule.isUsed(source) ? source.collectTargets.map(({policyID}) => policyID) : [];
}

/** The Control-only settings the source uses for the selected parts. Empty when the source can be copied to a Collect workspace as is. */
function getControlOnlyCopyReasons(source: ControlRuleSource | undefined, parts: readonly Part[]): ControlOnlyCopyReason[] {
    if (source?.policy.type !== CONST.POLICY.TYPE.CORPORATE) {
        return [];
    }
    return CONTROL_COPY_RULES.filter((rule) => parts.includes(rule.part) && rule.isFeatureEnabled(source.policy)).flatMap((rule) => {
        const {part, reason, labelKey} = rule;
        const policyIDs = getReachedPolicyIDs(rule, source);
        return policyIDs.length > 0 ? [{part, reason, labelKey, policyIDs}] : [];
    });
}

export {getControlOnlyCopyReasons, getCollectTarget, areCategoriesEnabled, areTagsEnabled, hasTagManagingConnection};
export type {ControlOnlyCopyReason, ControlRuleSource};
