import {write} from '@libs/API';
import type {CopyPolicySettingsParams} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import buildCopyPolicySettingsSource from '@libs/buildCopyPolicySettingsSource';
import buildDuplicateSettingSnapshot, {buildDuplicateSettingCollection} from '@libs/buildDuplicateSettingSnapshot';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import {buildCopiedExpenseDefaultRules} from '@libs/ExpenseDefaultRuleUtils';
import {categoryHasAnyRequireFieldsRule, hasExplicitAmountLimit} from '@libs/PolicyRulesUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CopyPolicySettings as CopyPolicySettingsState, Policy, PolicyCategories, PolicyTagLists, PolicyCategory, Rule} from '@src/types/onyx';
import type {CustomUnit, PolicyFeatureName, Rate, ReimbursementCountryInfo} from '@src/types/onyx/Policy';

import type {OnyxCollection, OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

type Part =
    | 'overview'
    | 'currency'
    | 'members'
    | 'reports'
    | 'accounting'
    | 'categories'
    | 'tags'
    | 'taxes'
    | 'workflows'
    | 'rules'
    | 'codingRules'
    | 'distanceRates'
    | 'perDiem'
    | 'invoices'
    | 'travel'
    | 'timeTracking'
    | 'receiptPartners';

const PARTS_TO_POLICY_FIELDS = {
    overview: ['address', 'description', 'officeLocations'],
    currency: ['outputCurrency'],
    members: ['employeeList', 'automaticJoiningEnabled'],
    reports: ['fieldList', 'areReportFieldsEnabled', 'exportLayouts'],
    accounting: ['connections', 'areConnectionsEnabled'],
    categories: ['areCategoriesEnabled', 'requiresCategory', 'autoCategorizeNewExpenses', 'mccGroup', 'showCategoryGLCodes'],
    tags: ['areTagsEnabled', 'requiresTag', 'hasMultipleTagLists'],
    taxes: ['tax', 'taxRates'],
    // achAccount is intentionally excluded — the backend remaps bankAccountID per-caller
    // (see Auth PR #21638). We rely on the server push for that field.
    workflows: [
        'areWorkflowsEnabled',
        'autoReportingFrequency',
        'autoReporting',
        'autoReportingOffset',
        'autoReportingOffsetSecondSemiMonthly',
        'harvesting',
        'timeZone',
        'globalReimbursementFXPreferCompany',
        'approvalMode',
        'autoApproval',
        'reimbursementChoice',
        'isCollectDepositAccountsEnabled',
    ],
    rules: [
        'areRulesEnabled',
        'maxExpenseAmount',
        'maxExpenseAge',
        'maxExpenseAmountNoReceipt',
        'maxExpenseAmountNoItemizedReceipt',
        'defaultBillable',
        'defaultReimbursable',
        'prohibitedExpenses',
        'eReceipts',
        'isAttendeeTrackingEnabled',
        'preventSelfApproval',
        'preventPayoutNonReimbursableReports',
        'disabledFields',
        'glCodes',
        'showTagGLCodes',
        'shouldShowAutoApprovalOptions',
        'shouldShowAutoReimbursementLimitOption',
        'customRules',
        'isReceiptVisibilityPublic',
    ],
    // Merchant rules also patch policy.rules and areRulesEnabled separately below.
    codingRules: [],
    // Auth resolves government-rate eligibility for each target; use its push for those flags.
    distanceRates: ['areDistanceRatesEnabled', 'customUnits', 'commuterExclusions', 'requireMapOrGPS'],
    perDiem: ['arePerDiemRatesEnabled', 'customUnits'],
    invoices: ['areInvoicesEnabled', 'areInvoiceFieldsEnabled', 'invoice', 'fieldList'],
    // travelSettings is handled separately (buildTravelSettingsPatch): the Spotnana identity
    // fields (spotnanaCompanyID/associatedTravelDomainAccountID) and hasAcceptedTerms are per-policy
    // and must not be copied — each target is re-provisioned with its own entity by the backend.
    travel: ['isTravelEnabled'],
    timeTracking: [],
    receiptPartners: [],
} as const satisfies Record<Part, ReadonlyArray<keyof Policy>>;

type PolicyFieldsForPart = (typeof PARTS_TO_POLICY_FIELDS)[Part][number];

/**
 * Maps each copy-settings part to the policy feature it enables. This carries no plan judgment - it
 * only relates a part to its feature name so `canPolicyAccessFeature` can decide which features a
 * given target can't access. Parts with no plan/feature gate (e.g. overview, members) are omitted.
 *
 * This is intentionally separate from `PARTS_TO_POLICY_FIELDS`: that map lists every Onyx field a
 * part copies, while `codingRules`, `timeTracking` and `receiptPartners` also have separate patches.
 */
const PART_TO_POLICY_FEATURE: Partial<Record<Part, PolicyFeatureName>> = {
    reports: CONST.POLICY.MORE_FEATURES.ARE_REPORT_FIELDS_ENABLED,
    accounting: CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED,
    categories: CONST.POLICY.MORE_FEATURES.ARE_CATEGORIES_ENABLED,
    tags: CONST.POLICY.MORE_FEATURES.ARE_TAGS_ENABLED,
    taxes: CONST.POLICY.MORE_FEATURES.ARE_TAXES_ENABLED,
    workflows: CONST.POLICY.MORE_FEATURES.ARE_WORKFLOWS_ENABLED,
    rules: CONST.POLICY.MORE_FEATURES.ARE_RULES_ENABLED,
    codingRules: CONST.POLICY.MORE_FEATURES.ARE_RULES_ENABLED,
    distanceRates: CONST.POLICY.MORE_FEATURES.ARE_DISTANCE_RATES_ENABLED,
    perDiem: CONST.POLICY.MORE_FEATURES.ARE_PER_DIEM_RATES_ENABLED,
    invoices: CONST.POLICY.MORE_FEATURES.ARE_INVOICES_ENABLED,
    travel: CONST.POLICY.MORE_FEATURES.IS_TRAVEL_ENABLED,
    timeTracking: CONST.POLICY.MORE_FEATURES.IS_TIME_TRACKING_ENABLED,
    receiptPartners: CONST.POLICY.MORE_FEATURES.ARE_RECEIPT_PARTNERS_ENABLED,
};

function setCopyPolicySettingsData(data: Partial<CopyPolicySettingsState>): Promise<void> {
    return Onyx.merge(ONYXKEYS.COPY_POLICY_SETTINGS, data);
}

function clearCopyPolicySettings(): void {
    Onyx.set(ONYXKEYS.COPY_POLICY_SETTINGS, {});
}

function requestCopyPolicySettingsNotification(shouldOnlyNotifyOnFailure = false): void {
    write(WRITE_COMMANDS.COPY_POLICY_SETTINGS_NOTIFY, {shouldOnlyNotifyOnFailure});
}

function findCustomUnitByName(policy: Policy | undefined, unitName: string): CustomUnit | undefined {
    if (!policy?.customUnits) {
        return undefined;
    }
    return Object.values(policy.customUnits).find((unit) => unit.name === unitName);
}

/** Reuses existing unit/rate IDs; new IDs come from Auth to avoid duplicate rates after its push. */
function buildCustomUnitsPatch(sourcePolicy: Policy, targetPolicy: Policy, isDistanceSelected: boolean, isPerDiemSelected: boolean): {customUnits: Record<string, CustomUnit>} | undefined {
    const unitNames = [...(isDistanceSelected ? [CONST.CUSTOM_UNITS.NAME_DISTANCE] : []), ...(isPerDiemSelected ? [CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL] : [])];
    const patch: Record<string, CustomUnit> = {};

    for (const unitName of unitNames) {
        const rawSourceUnit = findCustomUnitByName(sourcePolicy, unitName);
        const targetUnit = findCustomUnitByName(targetPolicy, unitName);
        if (!rawSourceUnit || rawSourceUnit.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || !targetUnit) {
            continue;
        }
        const sourceUnit = buildDuplicateSettingSnapshot(rawSourceUnit);

        const targetRateIDByName = new Map<string, string>();
        for (const targetRate of Object.values(targetUnit.rates ?? {})) {
            if (!targetRate?.name || targetRate.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || !targetRate.customUnitRateID || targetRateIDByName.has(targetRate.name)) {
                continue;
            }
            targetRateIDByName.set(targetRate.name, targetRate.customUnitRateID);
        }

        const rates: Record<string, Rate> = {};
        for (const sourceRate of Object.values(sourceUnit.rates ?? {})) {
            if (!sourceRate || sourceRate.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
                continue;
            }
            const sourceRateName = sourceRate.name;
            const targetRateID = sourceRateName ? targetRateIDByName.get(sourceRateName) : undefined;
            if (!sourceRateName || !targetRateID) {
                continue;
            }

            // Each target rate ID can only stand in for one source rate, so a second source rate of the
            // same name falls through to the server push like any other rate the target doesn't have.
            targetRateIDByName.delete(sourceRateName);
            rates[targetRateID] = {...buildDuplicateSettingSnapshot(sourceRate), customUnitRateID: targetRateID};
        }

        patch[targetUnit.customUnitID] = {...sourceUnit, customUnitID: targetUnit.customUnitID, rates};
    }

    if (Object.keys(patch).length === 0) {
        return undefined;
    }
    return {customUnits: patch};
}

/** Replaces receiptPartners on the target; omits employees and ephemeral Uber UI state. */
function buildReceiptPartnersPatch(sourcePolicy: Policy): Pick<Policy, 'receiptPartners'> | undefined {
    const sourceReceiptPartners = sourcePolicy.receiptPartners;
    if (!sourceReceiptPartners) {
        return undefined;
    }

    const sourceUber = sourceReceiptPartners.uber;
    const uberPatch = sourceUber
        ? {
              ...(sourceUber.enabled !== undefined ? {enabled: sourceUber.enabled} : {}),
              ...(sourceUber.autoInvite !== undefined ? {autoInvite: sourceUber.autoInvite} : {}),
              ...(sourceUber.autoRemove !== undefined ? {autoRemove: sourceUber.autoRemove} : {}),
              ...(sourceUber.organizationID !== undefined ? {organizationID: sourceUber.organizationID} : {}),
              ...(sourceUber.organizationName !== undefined ? {organizationName: sourceUber.organizationName} : {}),
              ...(sourceUber.centralBillingAccountEmail !== undefined ? {centralBillingAccountEmail: sourceUber.centralBillingAccountEmail} : {}),
          }
        : undefined;

    return {
        receiptPartners: {
            ...(sourceReceiptPartners.enabled !== undefined ? {enabled: sourceReceiptPartners.enabled} : {}),
            ...(uberPatch ? {uber: uberPatch} : {}),
        },
    };
}

/** Merges source units.time onto the target without generating IDs. */
function buildTimeTrackingPatch(sourcePolicy: Policy): Pick<Policy, 'units'> | undefined {
    const sourceTime = sourcePolicy.units?.time;
    if (!sourceTime) {
        return undefined;
    }
    return {units: {time: sourceTime}};
}

/** Copies Travel preferences while preserving the target's own identity and consent. */
function buildTravelSettingsPatch(sourcePolicy: Policy, targetPolicy: Policy): Pick<Policy, 'travelSettings'> | undefined {
    if (!sourcePolicy.isTravelEnabled) {
        return undefined;
    }

    return {travelSettings: {...targetPolicy.travelSettings, autoAddTripName: sourcePolicy.travelSettings?.autoAddTripName ?? true}};
}

/**
 * Makes the target's countries match the source's, dropping each source bankAccountID.
 * Keeps a target country that already has its own bank account.
 */
function buildReimbursementCountriesPatch(sourcePolicy: Policy, targetPolicy: Policy): Pick<Policy, 'reimbursement'> | undefined {
    const sourceCountryEntries = Object.entries(sourcePolicy.reimbursement?.countries ?? {});
    const targetCountryEntries = Object.entries(targetPolicy.reimbursement?.countries ?? {});
    if (sourceCountryEntries.length === 0 && targetCountryEntries.length === 0) {
        return undefined;
    }

    const result: Record<string, ReimbursementCountryInfo> = {};
    for (const [countryISO, info] of targetCountryEntries) {
        if (info?.bankAccountID) {
            result[countryISO] = info;
        }
    }

    for (const [countryISO, info] of sourceCountryEntries) {
        if (info?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            continue;
        }
        if (result[countryISO]) {
            continue;
        }
        result[countryISO] = {};
    }

    return {reimbursement: {...targetPolicy.reimbursement, countries: result}};
}

/**
 * The category fields the backend copies for Flag for review and Field requirements rules.
 */
const CATEGORY_RULE_FIELDS = [
    'maxExpenseAmount',
    'expenseLimitType',
    'maxAmountNoReceipt',
    'maxAmountNoItemizedReceipt',
    'areCommentsRequired',
    'areAttendeesRequired',
    'commentHint',
] as const satisfies ReadonlyArray<keyof PolicyCategory>;

/**
 * Returns the categories patch to merge onto a target when `rules` is copied without `categories`.
 */
function buildCategoryRulesPatch(sourceCategories: PolicyCategories, targetCategories: PolicyCategories): PolicyCategories | undefined {
    const patch: PolicyCategories = {};

    for (const sourceCategory of Object.values(sourceCategories)) {
        if (sourceCategory.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            continue;
        }
        const targetCategory = targetCategories[sourceCategory.name];
        if (!targetCategory || targetCategory.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            continue;
        }

        // expenseLimitType and commentHint can be set without a rule existing, so gate on the rule predicates
        // themselves - otherwise a category carrying no rule would still patch (and force-enable) the target.
        if (!hasExplicitAmountLimit(sourceCategory.maxExpenseAmount) && !categoryHasAnyRequireFieldsRule(sourceCategory) && !sourceCategory.commentHint) {
            continue;
        }

        const categoryPatch: Partial<PolicyCategory> = {};
        for (const field of CATEGORY_RULE_FIELDS) {
            if (sourceCategory[field] === undefined || sourceCategory.pendingFields?.[field] === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
                continue;
            }
            // The CATEGORY_RULE_FIELDS values are typed as keyof PolicyCategory, so this assignment is safe.
            (categoryPatch as Record<string, unknown>)[field] = sourceCategory[field];
        }
        if (Object.keys(categoryPatch).length === 0) {
            continue;
        }

        // The Rules page hides disabled categories, so rules copied onto a disabled target category would be
        // invisible - enable it so the copy is actually usable.
        patch[sourceCategory.name] = {
            ...targetCategory,
            ...categoryPatch,
            ...(sourceCategory.enabled && !targetCategory.enabled ? {enabled: true} : {}),
        };
    }

    return Object.keys(patch).length > 0 ? patch : undefined;
}

/**
 * Returns the partial Policy patch derived from the selected `parts`, excluding fields whose
 * mapping is handled separately (customUnits, timeTracking, receiptPartners, categories, tags collection keys).
 */
function buildPolicyFieldPatch(sourcePolicy: Policy, targetPolicy: Policy, parts: Part[]): Partial<Policy> {
    const patch: Partial<Policy> = {};
    const shouldCopyReportFields = parts.includes('reports');
    const shouldCopyInvoiceFields = parts.includes('invoices');

    for (const part of parts) {
        for (const field of PARTS_TO_POLICY_FIELDS[part]) {
            if (field === 'invoice') {
                const invoice = {...targetPolicy.invoice};
                delete invoice.markUp;
                const sourceMarkUp = sourcePolicy.invoice?.markUp;
                if (sourceMarkUp !== undefined || targetPolicy.invoice) {
                    patch.invoice = sourceMarkUp === undefined ? invoice : {...invoice, markUp: sourceMarkUp};
                }
                continue;
            }
            if (field === 'customUnits') {
                continue;
            }
            if (field === 'fieldList') {
                continue;
            }
            if (field === 'automaticJoiningEnabled') {
                // The backend copies a missing value as off.
                patch.automaticJoiningEnabled = sourcePolicy.automaticJoiningEnabled ?? false;
                continue;
            }
            // The PARTS_TO_POLICY_FIELDS values are typed as keyof Policy, so this assignment is safe.
            (patch as Record<string, unknown>)[field] = sourcePolicy[field as keyof Policy];
        }
    }

    if (parts.includes('rules') && (sourcePolicy.rules?.agentRules || targetPolicy.rules?.agentRules)) {
        // Auth replaces Agent rules; the other rule groups belong to codingRules.
        patch.rules = {
            ...targetPolicy.rules,
            agentRules: Object.fromEntries(
                Object.entries(sourcePolicy.rules?.agentRules ?? {})
                    .filter(([, rule]) => !!rule && rule.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
                    .map(([id, rule]) => [id, buildDuplicateSettingSnapshot(rule)]),
            ),
        };
    }

    if (parts.includes('codingRules')) {
        const members = parts.includes('members') ? sourcePolicy.employeeList : targetPolicy.employeeList;
        const approverEmails = new Set(
            Object.entries(members ?? {})
                .filter(([, member]) => !!member && member.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
                .map(([email]) => email.toLowerCase()),
        );
        if (parts.includes('members')) {
            approverEmails.add(targetPolicy.owner.toLowerCase());
        }
        const taxPolicy = parts.includes('taxes') ? sourcePolicy : targetPolicy;
        const taxCodes = new Set(
            Object.entries(taxPolicy.taxRates?.taxes ?? {})
                .filter(([, tax]) => !!tax && !tax.isDisabled && tax.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
                .map(([code]) => code),
        );
        patch.rules = {
            ...(patch.rules ?? targetPolicy.rules),
            // Numeric IDs are reminted by Auth and already have temporary copies in rules_.
            codingRules: Object.fromEntries(
                Object.entries(sourcePolicy.rules?.codingRules ?? {})
                    .filter(([id]) => !(Number(id) > 0))
                    .filter(([, rule]) => !!rule && rule.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
                    .map(([id, rule]) => [id, buildDuplicateSettingSnapshot(rule)]),
            ),
            approvalRules: (sourcePolicy.rules?.approvalRules ?? [])
                .filter((rule) => !!rule && (!('pendingAction' in rule) || rule.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE))
                .filter((rule) => !rule.approver || approverEmails.has(rule.approver.toLowerCase()))
                .map((rule) => buildDuplicateSettingSnapshot(rule)),
            expenseRules: (sourcePolicy.rules?.expenseRules ?? [])
                .filter((rule) => !!rule && (!('pendingAction' in rule) || rule.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE))
                .filter((rule) => {
                    const taxCode = rule.tax?.field_id_TAX?.externalID;
                    return !taxCode || taxCodes.has(taxCode);
                })
                .map((rule) => buildDuplicateSettingSnapshot(rule)),
        };
    }

    if (parts.includes('workflows') && parts.includes('members')) {
        patch.approver = sourcePolicy.approver;
    }

    if (shouldCopyReportFields || shouldCopyInvoiceFields) {
        const shouldCopyField = (field: NonNullable<Policy['fieldList']>[string]) => {
            const isInvoiceField = field?.target === CONST.REPORT_FIELD_TARGETS.INVOICE;
            return (shouldCopyReportFields && !isInvoiceField) || (shouldCopyInvoiceFields && isInvoiceField);
        };
        const retainedTargetFields = Object.entries(targetPolicy.fieldList ?? {}).filter(([, field]) => !shouldCopyField(field));
        const copiedSourceFields = Object.entries(sourcePolicy.fieldList ?? {}).filter(
            ([, field]) => !!field && field.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE && shouldCopyField(field),
        );
        const mergedFields = [...retainedTargetFields, ...copiedSourceFields];
        patch.fieldList = Object.fromEntries(mergedFields);
        if (shouldCopyReportFields && !copiedSourceFields.some(([, field]) => field.fieldID === CONST.REPORT_FIELD_TITLE_FIELD_ID)) {
            const titleField = Object.entries(targetPolicy.fieldList ?? {}).find(
                ([, field]) => field?.fieldID === CONST.REPORT_FIELD_TITLE_FIELD_ID && field.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            );
            if (titleField) {
                patch.fieldList[titleField[0]] = titleField[1];
            }
        }
    }

    return patch;
}

function buildExpandedPendingFields(
    parts: Part[],
    pendingAction: typeof CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD | typeof CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
): Partial<Record<PolicyFieldsForPart, typeof pendingAction>> {
    const pendingFields: Partial<Record<PolicyFieldsForPart, typeof pendingAction>> = {};
    for (const part of parts) {
        for (const field of PARTS_TO_POLICY_FIELDS[part]) {
            pendingFields[field] = pendingAction;
        }
    }
    return pendingFields;
}

function buildClearedPendingFields(parts: Part[]): Partial<Record<PolicyFieldsForPart, null>> {
    const cleared: Partial<Record<PolicyFieldsForPart, null>> = {};
    for (const part of parts) {
        for (const field of PARTS_TO_POLICY_FIELDS[part]) {
            cleared[field] = null;
        }
    }
    return cleared;
}

type CopyPolicySettingsOnyxKeys =
    | typeof ONYXKEYS.COLLECTION.POLICY
    | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES
    | typeof ONYXKEYS.COLLECTION.POLICY_TAGS
    | typeof ONYXKEYS.COLLECTION.RULE
    | typeof ONYXKEYS.COPY_POLICY_SETTINGS
    | typeof ONYXKEYS.NVP_BULK_POLICY_COPY_SETTINGS;

function buildCopyPolicySettingsData(
    sourcePolicyData: Policy,
    targetPolicies: Policy[],
    parts: Part[],
    allPolicyCategories: OnyxCollection<PolicyCategories>,
    allPolicyTags: OnyxCollection<PolicyTagLists>,
    allRules: OnyxCollection<Rule>,
    isOffline = false,
    isNewPolicy = false,
): {
    optimisticData: Array<OnyxUpdate<CopyPolicySettingsOnyxKeys>>;
    successData: Array<OnyxUpdate<CopyPolicySettingsOnyxKeys>>;
    failureData: Array<OnyxUpdate<CopyPolicySettingsOnyxKeys>>;
} {
    const sourcePolicy = buildCopyPolicySettingsSource(sourcePolicyData);
    const optimisticData: Array<OnyxUpdate<CopyPolicySettingsOnyxKeys>> = [];
    const successData: Array<OnyxUpdate<CopyPolicySettingsOnyxKeys>> = [];
    const failureData: Array<OnyxUpdate<CopyPolicySettingsOnyxKeys>> = [];

    const pendingAction = isNewPolicy ? CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD : CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE;
    const pendingFields = buildExpandedPendingFields(parts, pendingAction);
    const clearedPendingFields = buildClearedPendingFields(parts);

    const isCategoriesSelected = parts.includes('categories');
    const isTagsSelected = parts.includes('tags');
    const isDistanceSelected = parts.includes('distanceRates');
    const isPerDiemSelected = parts.includes('perDiem');
    const isTimeTrackingSelected = parts.includes('timeTracking');
    const isReceiptPartnersSelected = parts.includes('receiptPartners');
    const isCodingRulesSelected = parts.includes('codingRules');
    const isRulesSelected = parts.includes('rules');
    const isTravelSelected = parts.includes('travel');
    const isWorkflowsSelected = parts.includes('workflows');
    const timeTrackingPendingFields = isTimeTrackingSelected ? {isTimeTrackingEnabled: pendingAction, timeTrackingDefaultRate: pendingAction} : {};
    const timeTrackingClearedPendingFields = isTimeTrackingSelected ? {isTimeTrackingEnabled: null, timeTrackingDefaultRate: null} : {};
    const receiptPartnersPendingFields = isReceiptPartnersSelected ? {receiptPartners: pendingAction} : {};
    const receiptPartnersClearedPendingFields = isReceiptPartnersSelected ? {receiptPartners: null} : {};
    const reimbursementPendingFields = isWorkflowsSelected ? {reimbursement: pendingAction} : {};
    const reimbursementClearedPendingFields = isWorkflowsSelected ? {reimbursement: null} : {};
    // Auth preserves an explicit source Rules toggle, including when Merchant rules are copied.
    const codingRulesPatch = isCodingRulesSelected ? {areRulesEnabled: sourcePolicy.areRulesEnabled ?? true} : {};
    const codingRulesPendingFields = isCodingRulesSelected ? {areRulesEnabled: pendingAction} : {};
    const codingRulesClearedPendingFields = isCodingRulesSelected ? {areRulesEnabled: null} : {};

    const sourceCategoriesKey = `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${sourcePolicy.id}` as const;
    const sourceTagsKey = `${ONYXKEYS.COLLECTION.POLICY_TAGS}${sourcePolicy.id}` as const;
    const sourceCategories = buildDuplicateSettingCollection(allPolicyCategories?.[sourceCategoriesKey] ?? undefined);
    const sourceTags = Object.fromEntries(
        Object.entries(buildDuplicateSettingCollection(allPolicyTags?.[sourceTagsKey] ?? undefined)).map(([name, tagList]) => [
            name,
            {...tagList, tags: buildDuplicateSettingCollection(tagList.tags)},
        ]),
    );

    for (const targetPolicy of targetPolicies) {
        const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${targetPolicy.id}` as const;
        const policyFieldPatch = buildPolicyFieldPatch(sourcePolicy, targetPolicy, parts);
        const customUnitsPatch = isNewPolicy ? undefined : buildCustomUnitsPatch(sourcePolicy, targetPolicy, isDistanceSelected, isPerDiemSelected);
        const timeTrackingPatch = isTimeTrackingSelected ? buildTimeTrackingPatch(sourcePolicy) : undefined;
        const travelSettingsPatch = isTravelSelected ? buildTravelSettingsPatch(sourcePolicy, targetPolicy) : undefined;
        const receiptPartnersPatch = isReceiptPartnersSelected ? buildReceiptPartnersPatch(sourcePolicy) : undefined;
        const reimbursementCountriesPatch = isWorkflowsSelected ? buildReimbursementCountriesPatch(sourcePolicy, targetPolicy) : undefined;
        // Merchant rules live in their own collection, so each target policy gets its own copies rather than
        // a shared blob on the policy object. The server mints its own IDs, so the optimistic copies are dropped on success.
        const copiedRules = isCodingRulesSelected ? buildCopiedExpenseDefaultRules(allRules, sourcePolicy.id, targetPolicy.id) : {};
        for (const [ruleID, rule] of Object.entries(copiedRules)) {
            const ruleKey = `${ONYXKEYS.COLLECTION.RULE}${ruleID}` as const;
            optimisticData.push({onyxMethod: Onyx.METHOD.SET, key: ruleKey, value: rule});
            successData.push({onyxMethod: Onyx.METHOD.SET, key: ruleKey, value: null});
            failureData.push({onyxMethod: Onyx.METHOD.SET, key: ruleKey, value: null});
        }

        // Step 1+2: SET the full policy with patched fields overlaid.
        // We use SET (not MERGE) because Onyx.merge deep-merges nested objects — source
        // values would be merged into target's, leaving stale nested keys behind.
        optimisticData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: policyKey,
            value: {
                ...targetPolicy,
                ...policyFieldPatch,
                ...(customUnitsPatch ? {customUnits: {...targetPolicy.customUnits, ...customUnitsPatch.customUnits}} : {}),
                ...(timeTrackingPatch
                    ? {
                          units: {
                              ...targetPolicy.units,
                              ...timeTrackingPatch.units,
                          },
                      }
                    : {}),
                ...(travelSettingsPatch ?? {}),
                ...(receiptPartnersPatch ? {receiptPartners: receiptPartnersPatch.receiptPartners} : {}),
                ...(reimbursementCountriesPatch ?? {}),
                ...codingRulesPatch,
                pendingFields: {
                    ...targetPolicy.pendingFields,
                    ...pendingFields,
                    ...timeTrackingPendingFields,
                    ...receiptPartnersPendingFields,
                    ...(reimbursementCountriesPatch ? reimbursementPendingFields : {}),
                    ...codingRulesPendingFields,
                },
            },
        });

        // Success: clear pending markers and any leftover errors from a prior failure
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {
                pendingFields: {
                    ...clearedPendingFields,
                    ...timeTrackingClearedPendingFields,
                    ...receiptPartnersClearedPendingFields,
                    ...reimbursementClearedPendingFields,
                    ...codingRulesClearedPendingFields,
                },
                errors: null,
            },
        });

        if (!isNewPolicy) {
            // Failure: restore the original target policy in full, surface RBR
            failureData.push({
                onyxMethod: Onyx.METHOD.SET,
                key: policyKey,
                value: {
                    ...targetPolicy,
                    errors: getMicroSecondOnyxErrorWithTranslationKey('workspace.copyPolicySettings.error'),
                },
            });
        }

        // Step 3: collection keys (categories / tags) — SET-level overwrite with snapshot rollback
        if (isCategoriesSelected) {
            const targetCategoriesKey = `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${targetPolicy.id}` as const;
            const previousCategories = allPolicyCategories?.[targetCategoriesKey] ?? {};
            optimisticData.push({
                onyxMethod: Onyx.METHOD.SET,
                key: targetCategoriesKey,
                value: sourceCategories,
            });
            failureData.push({
                onyxMethod: Onyx.METHOD.SET,
                key: targetCategoriesKey,
                value: previousCategories,
            });
        }

        // When categories are copied too, the SET above already carries the source's category rules across.
        if (isRulesSelected && !isCategoriesSelected) {
            const targetCategoriesKey = `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${targetPolicy.id}` as const;
            const previousCategories = allPolicyCategories?.[targetCategoriesKey];
            const categoryRulesPatch = previousCategories ? buildCategoryRulesPatch(sourceCategories, previousCategories) : undefined;
            // We should only copy when there's matched target category
            if (previousCategories && categoryRulesPatch) {
                optimisticData.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: targetCategoriesKey,
                    value: categoryRulesPatch,
                });
                failureData.push({
                    onyxMethod: Onyx.METHOD.SET,
                    key: targetCategoriesKey,
                    value: previousCategories,
                });
            }
        }

        if (isTagsSelected) {
            const targetTagsKey = `${ONYXKEYS.COLLECTION.POLICY_TAGS}${targetPolicy.id}` as const;
            const previousTags = allPolicyTags?.[targetTagsKey] ?? {};
            optimisticData.push({
                onyxMethod: Onyx.METHOD.SET,
                key: targetTagsKey,
                value: sourceTags,
            });
            failureData.push({
                onyxMethod: Onyx.METHOD.SET,
                key: targetTagsKey,
                value: previousTags,
            });
        }
    }

    if (isNewPolicy) {
        return {optimisticData, successData, failureData};
    }

    // Surface an RBR on the source policy row so the admin knows the bulk copy failed
    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.POLICY}${sourcePolicy.id}` as const,
        value: {
            errors: getMicroSecondOnyxErrorWithTranslationKey('workspace.copyPolicySettings.error'),
        },
    });

    // Clear source policy errors on success (in case this is a retry after failure)
    successData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.POLICY}${sourcePolicy.id}` as const,
        value: {
            errors: null,
        },
    });

    // Step 4: drive currentStep on the COPY_POLICY_SETTINGS key itself.
    // Success intentionally omits this key — the backend transitions the bulk policy
    // copy NVP state to complete, which the UI uses to show the completion modal.
    // Offline, the copy request isn't processed until we reconnect, so the spinner would keep loading.
    // Skip it and go straight to the Concierge notification step.
    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: ONYXKEYS.COPY_POLICY_SETTINGS,
        value: {currentStep: isOffline ? CONST.POLICY.COPY_SETTINGS_MODAL_STEP.COMPLETE : CONST.POLICY.COPY_SETTINGS_MODAL_STEP.LOADING},
    });

    // Optimistically set NVP state to 'in-progress' to avoid stale state flash
    // (e.g., if prior run left it at 'complete', user would briefly see "All Set")
    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: ONYXKEYS.NVP_BULK_POLICY_COPY_SETTINGS,
        value: {state: CONST.POLICY.COPY_SETTINGS_NVP_STATE.IN_PROGRESS},
    });

    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: ONYXKEYS.COPY_POLICY_SETTINGS,
        value: {currentStep: null},
    });

    return {optimisticData, successData, failureData};
}

function copyPolicySettings(
    sourcePolicy: Policy,
    targetPolicies: Policy[],
    parts: Part[],
    allPolicyCategories: OnyxCollection<PolicyCategories>,
    allPolicyTags: OnyxCollection<PolicyTagLists>,
    allRules: OnyxCollection<Rule>,
    isOffline: boolean,
): void {
    const {optimisticData, successData, failureData} = buildCopyPolicySettingsData(sourcePolicy, targetPolicies, parts, allPolicyCategories, allPolicyTags, allRules, isOffline);

    const params: CopyPolicySettingsParams = {
        policyID: sourcePolicy.id,
        policyIDList: targetPolicies.map((policy) => policy.id).join(','),
        parts: parts.join(','),
    };

    write(WRITE_COMMANDS.COPY_POLICY_SETTINGS, params, {optimisticData, successData, failureData});

    // Same as choosing "Let me know when it's done". The queue sends this after the copy request once back online.
    if (isOffline) {
        requestCopyPolicySettingsNotification();
    }
}

export {setCopyPolicySettingsData, clearCopyPolicySettings, requestCopyPolicySettingsNotification, buildCopyPolicySettingsData, copyPolicySettings, PART_TO_POLICY_FEATURE};
export type {Part};
