/**
 * Control-only settings a source workspace actually uses, per copy part.
 *
 * Keep this in step with `PolicyCopier::getControlCopyRules()` in Auth, which rejects the same copies on
 * the server. A rule fires only for a value someone chose, never for the defaults the Control upgrade
 * writes (`glCodes`, disabled expense limits), so a Control workspace nobody customized copies to Collect.
 * A setting counts only while its feature is on, and only on a Control source: a Collect source holds
 * Control-only settings only as leftovers of a downgrade, which stay off on a Collect target.
 * `reports` and `invoices` need no rule here because the feature gate already requires Control for them.
 */
import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type {Policy, PolicyCategories, PolicyTagLists} from '@src/types/onyx';

import type {Part} from './actions/Policy/CopyPolicySettings';

import {isIntuitEnterpriseSuiteConnection} from './AccountingUtils';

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

    /** The copy drops the source RuleBot or swaps in the target's, so its role reaches only a target that uses the same RuleBot. */
    ruleBotAccountID?: number;

    /** A Submit workspace turns every member role into Editor, so no custom role reaches it. */
    isSubmit: boolean;
};

type ControlRuleSource = {
    policy: Policy;
    categories: PolicyCategories | undefined;
    tagLists: PolicyTagLists | undefined;
    collectTargets: readonly CollectTarget[];

    /** The login of the source RuleBot, whose role the copy doesn't carry over. */
    ruleBotEmail?: string;
};

type ControlCopyRule = {
    part: Part;
    reason: string;
    labelKey: TranslationPaths;
    isFeatureEnabled: (policy: Policy) => boolean;
    isUsed: (source: ControlRuleSource) => boolean;

    /** Set when the setting reaches some targets and not others. It returns the targets the setting reaches, in one pass over the source. */
    getReachedTargets?: (source: ControlRuleSource) => readonly CollectTarget[];
};

const CORPORATE_ONLY_ROLES = new Set<string>([
    CONST.POLICY.ROLE.AUDITOR,
    CONST.POLICY.ROLE.CARD_ADMIN,
    CONST.POLICY.ROLE.PEOPLE_ADMIN,
    CONST.POLICY.ROLE.PAYMENTS_ADMIN,
    CONST.POLICY.ROLE.INTEGRATION_ADMIN,
    CONST.POLICY.ROLE.GUEST,
    CONST.POLICY.ROLE.APPROVE_ONLY,
]);

const BILLCOM_ADDON_CONNECTION_NAME = 'billcomAddon';

const CREDENTIALS_COMPANY_ID_PATH = ['config', 'credentials', 'companyID'];
const SUBSIDIARY_ID_PATH = ['config', 'subsidiaryID'];

/** Where each connection stores the ID of the external company it points at. Its keys are the connections a copy brings over. */
const CONNECTION_COMPANY_ID_PATHS: Record<string, string[]> = {
    [CONST.POLICY.CONNECTIONS.NAME.QBO]: ['config', 'realmId'],
    [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: ['accountID'],
    [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: CREDENTIALS_COMPANY_ID_PATH,
    [CONST.POLICY.CONNECTIONS.NAME.QBD]: CREDENTIALS_COMPANY_ID_PATH,
    [CONST.POLICY.CONNECTIONS.NAME.XERO]: CREDENTIALS_COMPANY_ID_PATH,
    [BILLCOM_ADDON_CONNECTION_NAME]: CREDENTIALS_COMPANY_ID_PATH,
    [CONST.POLICY.CONNECTIONS.NAME.CERTINIA]: CREDENTIALS_COMPANY_ID_PATH,
    [CONST.POLICY.CONNECTIONS.NAME.RILLET]: CREDENTIALS_COMPANY_ID_PATH,
    [CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]: ['config', 'companyID'],
    [CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS]: CREDENTIALS_COMPANY_ID_PATH,
    [CONST.POLICY.CONNECTIONS.NAME.DUALENTRY]: SUBSIDIARY_ID_PATH,
    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: SUBSIDIARY_ID_PATH,
    [CONST.POLICY.CONNECTIONS.NAME.ODOO]: SUBSIDIARY_ID_PATH,
    [CONST.POLICY.CONNECTIONS.NAME.DIGITS]: ['data', 'company', 'id'],
    [CONST.POLICY.CONNECTIONS.NAME.COUNT]: ['data', 'workspace', 'id'],
};

const CONTROL_ONLY_CONNECTION_NAMES = new Set<string>([
    CONST.POLICY.CONNECTIONS.NAME.QBD,
    CONST.POLICY.CONNECTIONS.NAME.NETSUITE,
    CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT,
    CONST.POLICY.CONNECTIONS.NAME.DUALENTRY,
    CONST.POLICY.CONNECTIONS.NAME.RILLET,
    CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL,
    CONST.POLICY.CONNECTIONS.NAME.CERTINIA,
    CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE,
    CONST.POLICY.CONNECTIONS.NAME.DIGITS,
]);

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

function hasConfiguredConnection(policy: Policy, connectionName: string): boolean {
    const connection: unknown = (policy.connections as Record<string, unknown> | undefined)?.[connectionName];
    const path = CONNECTION_COMPANY_ID_PATHS[connectionName];
    return !!connection && typeof connection === 'object' && !!path && isNonEmptyString(getValueAtPath(connection, path));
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

/** A linked withdrawal account stops the currency part from changing the target's currency. */
function hasLinkedWithdrawalAccount(target: Policy): boolean {
    const bankAccountID = getValueAtPath(target, ['achAccount', 'bankAccountID']);
    const australianBankAccountID = getValueAtPath(target, ['reimbursement', 'countries', 'AU', 'bankAccountID']);
    return (
        isPositiveNumber(bankAccountID) ||
        (isNonEmptyString(getValueAtPath(target, ['achAccount', 'routingNumber'])) && isNonEmptyString(getValueAtPath(target, ['achAccount', 'accountNumber']))) ||
        isPositiveNumber(australianBankAccountID)
    );
}

/** Describes a Collect target for the copy. The currency part is copied before the workflows, unless a linked withdrawal account blocks the change. */
function getCollectTarget(target: Policy, sourceCurrency: string, isCurrencyCopied: boolean): CollectTarget {
    const targetCurrency = target.outputCurrency || CONST.CURRENCY.USD;
    return {
        policyID: target.id,
        currency: isCurrencyCopied && !hasLinkedWithdrawalAccount(target) ? sourceCurrency : targetCurrency,
        ownerEmail: target.owner ?? '',
        ruleBotAccountID: target.ruleBotAccountID,
        isSubmit: target.type === CONST.POLICY.TYPE.SUBMIT,
    };
}

function getCustomRoleTargets({policy, collectTargets, ruleBotEmail}: ControlRuleSource): readonly CollectTarget[] {
    const customRoleEmails = Object.entries(policy.employeeList ?? {}).flatMap(([email, employee]) =>
        isActiveItem(employee) && CORPORATE_ONLY_ROLES.has(employee?.role ?? '') ? [email.toLowerCase()] : [],
    );
    if (customRoleEmails.length === 0) {
        return [];
    }
    // The source RuleBot's role reaches a target only when it keeps the same RuleBot, so it is kept apart from the members' roles.
    const sourceRuleBotEmail = ruleBotEmail?.toLowerCase();
    const memberEmails = new Set(customRoleEmails.filter((email) => email !== sourceRuleBotEmail));
    const isRuleBotHoldingRole = sourceRuleBotEmail !== undefined && customRoleEmails.includes(sourceRuleBotEmail);
    return collectTargets.filter(({ownerEmail, ruleBotAccountID, isSubmit}) => {
        if (isSubmit) {
            return false;
        }
        const owner = ownerEmail.toLowerCase();
        const memberRolesReachingTarget = memberEmails.size - (memberEmails.has(owner) ? 1 : 0);
        return memberRolesReachingTarget > 0 || (isRuleBotHoldingRole && ruleBotAccountID === policy.ruleBotAccountID && sourceRuleBotEmail !== owner);
    });
}

function hasCustomRoles(source: ControlRuleSource): boolean {
    return getCustomRoleTargets(source).length > 0;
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

function hasAutoPay(source: ControlRuleSource): boolean {
    return getAutoPayTargets(source).length > 0;
}

function hasCategoryCodes({policy, categories}: ControlRuleSource): boolean {
    // An integration that Collect can use writes a GL code on every category it imports. A payroll code is only ever typed by hand.
    const isGLCodeImported = hasTagManagingConnection(policy);
    return Object.values(categories ?? {}).some(
        (category) => isActiveItem(category) && ((!isGLCodeImported && isNonEmptyString(category['GL Code'])) || isNonEmptyString(category['Payroll Code'])),
    );
}

function hasCategoryLimitsOrRequirements({policy, categories}: ControlRuleSource): boolean {
    // Required attendees do nothing while attendee tracking is off. It is on unless turned off.
    const isAttendeeTrackingEnabled = policy.isAttendeeTrackingEnabled !== false;
    return Object.values(categories ?? {}).some(
        (category) =>
            isActiveItem(category) &&
            (hasExpenseLimitOverride(category.maxExpenseAmount) ||
                hasExpenseLimitOverride(category.maxAmountNoReceipt) ||
                hasExpenseLimitOverride(category.maxAmountNoItemizedReceipt) ||
                isTruthy(category.areCommentsRequired) ||
                (isAttendeeTrackingEnabled && isTruthy(category.areAttendeesRequired)) ||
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
    // Renaming a tax code needs Control. An imported code maps to itself, which any plan can have. A rename made offline only carries the scalar previous code until the server adds the chain.
    return Object.entries(policy.taxRates?.taxes ?? {}).some(
        ([taxCode, tax]) =>
            isActiveItem(tax) && (!!tax.previousTaxCodes?.some((previousTaxCode) => previousTaxCode !== taxCode) || (!!tax.previousTaxCode && tax.previousTaxCode !== taxCode)),
    );
}

function hasControlConnection({policy}: ControlRuleSource): boolean {
    // Intuit Enterprise Suite shares the QuickBooks Online connection, and only its scope tells them apart.
    const isIntuitEnterpriseSuite = hasConfiguredConnection(policy, CONST.POLICY.CONNECTIONS.NAME.QBO) && isIntuitEnterpriseSuiteConnection(policy);
    return isIntuitEnterpriseSuite || [...CONTROL_ONLY_CONNECTION_NAMES].some((connectionName) => hasConfiguredConnection(policy, connectionName));
}

const isAlwaysEnabled = () => true;

const areApprovalsEnabled = (policy: Policy) => policy.approvalMode !== CONST.POLICY.APPROVAL_MODE.OPTIONAL;

/** Auth treats a missing switch as on for categories and tags. */
const areCategoriesEnabled = (policy: Policy) => policy.areCategoriesEnabled !== false;

const areTagsEnabled = (policy: Policy) => policy.areTagsEnabled !== false;

/** A Control workspace without the rules switch predates it, and its category rules are on. */
const areCategoryRulesEnabled = (policy: Policy) => areCategoriesEnabled(policy) && policy.areRulesEnabled !== false;

const isTaxTrackingEnabled = (policy: Policy) => !!policy.tax?.trackingEnabled;

const CONTROL_COPY_RULES: readonly ControlCopyRule[] = [
    {
        part: 'members',
        reason: 'members.customRoles',
        labelKey: 'workspace.copyPolicySettings.upgrade.controlOnlySettings.customRoles',
        isFeatureEnabled: isAlwaysEnabled,
        isUsed: hasCustomRoles,
        getReachedTargets: getCustomRoleTargets,
    },
    {
        part: 'workflows',
        reason: 'workflows.advancedApproval',
        labelKey: 'workspace.copyPolicySettings.upgrade.controlOnlySettings.advancedApproval',
        isFeatureEnabled: isAlwaysEnabled,
        isUsed: hasAdvancedApproval,
    },
    {
        part: 'workflows',
        reason: 'workflows.autoApproval',
        labelKey: 'workspace.copyPolicySettings.upgrade.controlOnlySettings.autoApproval',
        isFeatureEnabled: areApprovalsEnabled,
        isUsed: hasAutoApproval,
    },
    {
        part: 'workflows',
        reason: 'workflows.autoPay',
        labelKey: 'workspace.copyPolicySettings.upgrade.controlOnlySettings.autoPay',
        isFeatureEnabled: isAlwaysEnabled,
        isUsed: hasAutoPay,
        getReachedTargets: getAutoPayTargets,
    },
    {
        part: 'categories',
        reason: 'categories.codes',
        labelKey: 'workspace.copyPolicySettings.upgrade.controlOnlySettings.categoryCodes',
        isFeatureEnabled: areCategoriesEnabled,
        isUsed: hasCategoryCodes,
    },
    {
        part: 'categories',
        reason: 'categories.limitsAndRequirements',
        labelKey: 'workspace.copyPolicySettings.upgrade.controlOnlySettings.categoryLimits',
        isFeatureEnabled: areCategoryRulesEnabled,
        isUsed: hasCategoryLimitsOrRequirements,
    },
    {part: 'tags', reason: 'tags.glCodes', labelKey: 'workspace.copyPolicySettings.upgrade.controlOnlySettings.tagGLCodes', isFeatureEnabled: areTagsEnabled, isUsed: hasTagGLCodes},
    {
        part: 'tags',
        reason: 'tags.multiLevel',
        labelKey: 'workspace.copyPolicySettings.upgrade.controlOnlySettings.multiLevelTags',
        isFeatureEnabled: areTagsEnabled,
        isUsed: hasMultiLevelTags,
    },
    {
        part: 'taxes',
        reason: 'taxes.customCodes',
        labelKey: 'workspace.copyPolicySettings.upgrade.controlOnlySettings.customTaxCodes',
        isFeatureEnabled: isTaxTrackingEnabled,
        isUsed: hasCustomTaxCodes,
    },
    {
        part: 'accounting',
        reason: 'accounting.controlConnection',
        labelKey: 'workspace.copyPolicySettings.upgrade.controlOnlySettings.controlConnection',
        isFeatureEnabled: isAlwaysEnabled,
        isUsed: hasControlConnection,
    },
];

/** The Control-only settings the source uses for the selected parts. Empty when the source can be copied to a Collect workspace as is. */
function getControlOnlyCopyReasons(source: ControlRuleSource | undefined, parts: readonly Part[]): ControlOnlyCopyReason[] {
    if (source?.policy.type !== CONST.POLICY.TYPE.CORPORATE) {
        return [];
    }
    return CONTROL_COPY_RULES.filter((rule) => parts.includes(rule.part) && rule.isFeatureEnabled(source.policy)).flatMap((rule) => {
        const {part, reason, labelKey, getReachedTargets, isUsed} = rule;
        if (getReachedTargets) {
            const policyIDs = getReachedTargets(source).map(({policyID}) => policyID);
            return policyIDs.length > 0 ? [{part, reason, labelKey, policyIDs}] : [];
        }
        return isUsed(source) ? [{part, reason, labelKey, policyIDs: source.collectTargets.map(({policyID}) => policyID)}] : [];
    });
}

export {getControlOnlyCopyReasons, getCollectTarget};
export type {ControlOnlyCopyReason, ControlRuleSource};
