/**
 * Builds the ordered Workspace menu items with their visibility and indicator states.
 */
import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import {isMergeHRCompleteSetupNeeded, shouldShowHRConnectionError} from '@libs/merge/HRUtils';
import {getObjectKeys} from '@libs/ObjectUtils';
import {
    arePolicyRulesEnabled,
    canMemberRead,
    canMemberWrite,
    canPolicyAccessFeature,
    hasPolicyCategoriesError,
    hasPolicyRulesError,
    hasVendorFeature,
    isGroupPolicy,
    isMatchingVendorListLoaded,
    isPerDiemEnabled,
    isQBORefreshTokenExpiringSoonSelector,
    isTimeTrackingEnabled,
    shouldShowEmployeeListError,
    shouldShowReimbursableExportDestinationAccountError,
    shouldShowReportFieldError,
    shouldShowSyncError,
    shouldShowTaxRateError,
    shouldShowUKFuelRateTaxError,
} from '@libs/PolicyUtils';
import type {PolicyFeature} from '@libs/PolicyUtils';

import type WORKSPACE_TO_RHP from '@navigation/linkingConfig/RELATIONS/WORKSPACE_TO_RHP';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type * as OnyxTypes from '@src/types/onyx';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type {PolicyFeatureName} from '@src/types/onyx/Policy';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import type IconAsset from '@src/types/utils/IconAsset';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import type {ValueOf} from 'type-fest';

/**
 * Icons used by Workspace menu items. They are injected instead of imported from Expensicons so the page keeps lazy-loading them and this helper remains unit-testable.
 * Keep this map in sync with the icons referenced by the menu items below.
 */
type WorkspaceMenuIconMap = Record<
    | 'Building'
    | 'Users'
    | 'Hashtag'
    | 'Document'
    | 'Connect'
    | 'Briefcase'
    | 'Folder'
    | 'Tag'
    | 'Coins'
    | 'Workflows'
    | 'Car'
    | 'LuggageWithLines'
    | 'ExpensifyCard'
    | 'CreditCard'
    | 'CalendarSolid'
    | 'Clock'
    | 'InvoiceGeneric'
    | 'Gear'
    | 'Bolt'
    | 'Bot',
    IconAsset
>;

/** Workspace screens that can be opened from the top-level Workspace menu. */
type WorkspaceTopLevelScreens = keyof typeof WORKSPACE_TO_RHP;

/** Data needed to render and navigate from a Workspace menu item. */
type WorkspaceMenuItem = WithRequiredSentryLabel & {
    translationKey: TranslationPaths;
    icon: IconAsset;
    getRoute: () => Route;
    brickRoadIndicator?: ValueOf<typeof CONST.BRICK_ROAD_INDICATOR_STATUS>;
    screenName: WorkspaceTopLevelScreens;
    badgeTranslationKey?: TranslationPaths;
    badgeText?: string;
    isBadgeSuccess?: boolean;
    highlighted?: boolean;

    /** Other names the Search router also matches this item by */
    searchAliasKeys?: TranslationPaths[];

    /** Other screens that render this item's page, so the menu treats them as this item */
    aliasScreenNames?: WorkspaceTopLevelScreens[];

    /** Title of the section the item is grouped under. Undefined for Overview, which sits above every section, and for every item of a workspace that isn't a group policy. */
    sectionTranslationKey?: TranslationPaths;
};

/** Section titles of the Workspace menu, in display order. They match the More features sections so both pages group features the same way. */
const WORKSPACE_MENU_SECTION_TITLES = {
    ORGANIZE: 'workspace.moreFeatures.organizeSection.title',
    MANAGE: 'workspace.moreFeatures.manageSection.title',
    SPEND: 'workspace.moreFeatures.spendSection.title',
    EARN: 'workspace.moreFeatures.earnSection.title',
    CONFIGURE: 'workspace.moreFeatures.configureSection.title',
} as const satisfies Record<string, TranslationPaths>;

/** Inputs used to build the Workspace menu while preserving its visibility and indicator rules. */
type GetWorkspaceMenuItemsParams = {
    /** Workspace policy used to determine menu visibility and indicators. */
    policy: OnyxTypes.Policy | undefined;
    /** Workspace policy ID used to build destination routes. */
    policyID: string | undefined;
    /** Login used to determine the member's feature access. */
    currentUserLogin?: string;
    /** Personal details used to determine the member's feature access. */
    currentUserPersonalDetails?: CurrentUserPersonalDetails;
    /** Lazily loaded icons used by the menu items. */
    icons: WorkspaceMenuIconMap;
    /** Whether an accounting connection is currently syncing. */
    isConnectionInProgress?: boolean;
    /** Categories used to determine category-related errors. */
    policyCategories?: OnyxTypes.PolicyCategories;
    /** Whether any of the workspace agents has errors. */
    hasAgentErrors?: boolean;
    /** Whether any of the policy's merchant rules failed to save, used to surface a red dot on the Rules row. */
    hasMerchantRuleErrors?: boolean;
    /** Previous pending fields used to identify the most recently enabled feature. */
    previousPendingFields?: OnyxTypes.Policy['pendingFields'];
    /** Whether receipt partner credentials require attention. */
    shouldShowEnterCredentialsError?: boolean;
    /** Whether the company cards row should show an error indicator. */
    shouldShowRBR?: boolean;
    /** Whether a workflow the user can fix has an approver who is no longer a workspace member, which shows an error on the Workflows row. */
    hasApprovalWorkflowWithNonMemberApprover?: boolean;
    /** Whether the vendor matching beta is enabled. */
    isVendorMatchingBetaEnabled?: boolean;
    /** Whether the Members row promotes the Approve-only and Guest roles with a badge. */
    shouldShowNewRolesBadge?: boolean;
    /** Formats the invoice account balance for its menu badge. */
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
};

function getWorkspaceMenuItems({
    policy,
    policyID,
    currentUserLogin,
    currentUserPersonalDetails,
    icons,
    isConnectionInProgress = false,
    policyCategories,
    hasAgentErrors,
    hasMerchantRuleErrors,
    previousPendingFields,
    shouldShowEnterCredentialsError = false,
    shouldShowRBR = false,
    hasApprovalWorkflowWithNonMemberApprover = false,
    isVendorMatchingBetaEnabled = false,
    shouldShowNewRolesBadge = false,
    convertToDisplayString,
}: GetWorkspaceMenuItemsParams): WorkspaceMenuItem[] {
    const isAgentAccount = currentUserPersonalDetails?.isCustomAgent;
    const canReadPolicyFeature = (policyFeature: PolicyFeature) => canMemberRead(policy, currentUserLogin ?? '', policyFeature);
    const canReadMoreFeatures = canReadPolicyFeature(CONST.POLICY.POLICY_FEATURE.MORE_FEATURES);
    const shouldShowProtectedItems = [
        CONST.POLICY.POLICY_FEATURE.REPORT_FIELDS,
        CONST.POLICY.POLICY_FEATURE.ACCOUNTING,
        CONST.POLICY.POLICY_FEATURE.CATEGORIES,
        CONST.POLICY.POLICY_FEATURE.TAGS,
        CONST.POLICY.POLICY_FEATURE.TAXES,
        CONST.POLICY.POLICY_FEATURE.WORKFLOWS,
        CONST.POLICY.POLICY_FEATURE.RULES,
        CONST.POLICY.POLICY_FEATURE.DISTANCE_RATES,
        CONST.POLICY.POLICY_FEATURE.EXPENSIFY_CARD,
        CONST.POLICY.POLICY_FEATURE.COMPANY_CARDS,
        CONST.POLICY.POLICY_FEATURE.PER_DIEM,
        CONST.POLICY.POLICY_FEATURE.MORE_FEATURES,
    ].some(canReadPolicyFeature);

    const accountingConnectionNames = CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES;
    const hasSyncError = shouldShowSyncError(policy, isConnectionInProgress, accountingConnectionNames);
    const hasHRError = shouldShowHRConnectionError(policy, isConnectionInProgress, canMemberWrite(policy, currentUserLogin ?? '', CONST.POLICY.POLICY_FEATURE.ACCOUNTING));
    const hasConnectionFeatureError =
        !isEmptyObject(policy?.errorFields?.[CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED] ?? {}) ||
        !isEmptyObject(policy?.errorFields?.[CONST.POLICY.MORE_FEATURES.ARE_RECEIPT_PARTNERS_ENABLED] ?? {});
    const getConnectionsBrickRoadIndicator = () => {
        if (hasSyncError || shouldShowReimbursableExportDestinationAccountError(policy) || hasHRError || shouldShowEnterCredentialsError || hasConnectionFeatureError) {
            return CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR;
        }
        if (isMergeHRCompleteSetupNeeded(policy) || isQBORefreshTokenExpiringSoonSelector(policy)) {
            return CONST.BRICK_ROAD_INDICATOR_STATUS.INFO;
        }
    };
    const hasMembersError = shouldShowEmployeeListError(policy);
    const hasPolicyCategoryError = hasPolicyCategoriesError(policyCategories);
    const hasGeneralSettingsError =
        !isEmptyObject(policy?.errorFields?.name ?? {}) ||
        !isEmptyObject(policy?.errorFields?.avatarURL ?? {}) ||
        !isEmptyObject(policy?.errorFields?.outputCurrency ?? {}) ||
        !isEmptyObject(policy?.errorFields?.address ?? {});

    const policyFeatureStates: Partial<Record<PolicyFeatureName, boolean | undefined>> = {
        [CONST.POLICY.MORE_FEATURES.ARE_DISTANCE_RATES_ENABLED]: policy?.areDistanceRatesEnabled,
        [CONST.POLICY.MORE_FEATURES.ARE_WORKFLOWS_ENABLED]: policy?.areWorkflowsEnabled,
        [CONST.POLICY.MORE_FEATURES.ARE_CATEGORIES_ENABLED]: policy?.areCategoriesEnabled,
        [CONST.POLICY.MORE_FEATURES.ARE_TAGS_ENABLED]: policy?.areTagsEnabled,
        [CONST.POLICY.MORE_FEATURES.ARE_TAXES_ENABLED]: policy?.tax?.trackingEnabled,
        [CONST.POLICY.MORE_FEATURES.ARE_COMPANY_CARDS_ENABLED]: policy?.areCompanyCardsEnabled,
        [CONST.POLICY.MORE_FEATURES.ARE_EXPENSIFY_CARDS_ENABLED]: policy?.areExpensifyCardsEnabled,
        [CONST.POLICY.MORE_FEATURES.ARE_REPORT_FIELDS_ENABLED]: policy?.areReportFieldsEnabled,
        [CONST.POLICY.MORE_FEATURES.ARE_RULES_ENABLED]: arePolicyRulesEnabled(policy, policyCategories),
        [CONST.POLICY.MORE_FEATURES.ARE_INVOICES_ENABLED]: policy?.areInvoicesEnabled,
        [CONST.POLICY.MORE_FEATURES.ARE_PER_DIEM_RATES_ENABLED]: isPerDiemEnabled(policy) && canPolicyAccessFeature(policy, CONST.POLICY.MORE_FEATURES.ARE_PER_DIEM_RATES_ENABLED),
        [CONST.POLICY.MORE_FEATURES.IS_TRAVEL_ENABLED]: policy?.isTravelEnabled,
        [CONST.POLICY.MORE_FEATURES.IS_TIME_TRACKING_ENABLED]: isTimeTrackingEnabled(policy),
    };
    const highlightedPolicyFeature = getObjectKeys(policyFeatureStates).find((key) => policyFeatureStates[key] && !previousPendingFields?.[key] && policy?.pendingFields?.[key]);

    const overviewItem: WorkspaceMenuItem = {
        translationKey: 'workspace.common.profile',
        icon: icons.Building,
        getRoute: () => ROUTES.WORKSPACE_OVERVIEW.getRoute(policyID),
        brickRoadIndicator: hasGeneralSettingsError ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined,
        screenName: SCREENS.WORKSPACE.PROFILE,
        sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.INITIAL.PROFILE,
    };

    // Members, Agents and Rooms stay visible without protected feature access (personal policies, members without admin access,
    // and while the policy is loading), so each row keeps its own gate instead of a section-wide condition.
    const canShowProtectedItems = isGroupPolicy(policy) && shouldShowProtectedItems;

    const organizeItems: WorkspaceMenuItem[] = [];
    if (canShowProtectedItems && canReadPolicyFeature(CONST.POLICY.POLICY_FEATURE.REPORT_FIELDS)) {
        organizeItems.push({
            translationKey: 'common.reports',
            icon: icons.Document,
            getRoute: () => ROUTES.WORKSPACE_REPORTS.getRoute(policyID),
            brickRoadIndicator: shouldShowReportFieldError(policy, CONST.REPORT_FIELD_TARGETS.EXPENSE) ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined,
            screenName: SCREENS.WORKSPACE.REPORTS,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.INITIAL.REPORTS,
        });
    }

    if (canShowProtectedItems && policyFeatureStates[CONST.POLICY.MORE_FEATURES.ARE_CATEGORIES_ENABLED] && canReadPolicyFeature(CONST.POLICY.POLICY_FEATURE.CATEGORIES)) {
        organizeItems.push({
            translationKey: 'workspace.common.categories',
            icon: icons.Folder,
            getRoute: () => ROUTES.WORKSPACE_CATEGORIES.getRoute(policyID),
            brickRoadIndicator: hasPolicyCategoryError ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined,
            screenName: SCREENS.WORKSPACE.CATEGORIES,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.INITIAL.CATEGORIES,
            highlighted: highlightedPolicyFeature === CONST.POLICY.MORE_FEATURES.ARE_CATEGORIES_ENABLED,
        });
    }

    if (canShowProtectedItems && policyFeatureStates[CONST.POLICY.MORE_FEATURES.ARE_TAGS_ENABLED] && canReadPolicyFeature(CONST.POLICY.POLICY_FEATURE.TAGS)) {
        organizeItems.push({
            translationKey: 'workspace.common.tags',
            icon: icons.Tag,
            getRoute: () => ROUTES.WORKSPACE_TAGS.getRoute(policyID),
            screenName: SCREENS.WORKSPACE.TAGS,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.INITIAL.TAGS,
            highlighted: highlightedPolicyFeature === CONST.POLICY.MORE_FEATURES.ARE_TAGS_ENABLED,
        });
    }

    if (canShowProtectedItems && canReadPolicyFeature(CONST.POLICY.POLICY_FEATURE.ACCOUNTING)) {
        organizeItems.push({
            translationKey: 'workspace.common.connections',
            searchAliasKeys: ['workspace.common.accounting', 'workspace.common.hr', 'workspace.common.recruiting', 'workspace.common.receiptPartners', 'workspace.common.mcp'],
            aliasScreenNames: [SCREENS.WORKSPACE.ACCOUNTING.ROOT, SCREENS.WORKSPACE.HR, SCREENS.WORKSPACE.RECRUITING, SCREENS.WORKSPACE.RECEIPT_PARTNERS, SCREENS.WORKSPACE.MCP],
            icon: icons.Connect,
            getRoute: () => ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID),
            brickRoadIndicator: getConnectionsBrickRoadIndicator(),
            screenName: SCREENS.WORKSPACE.CONNECTIONS,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.INITIAL.CONNECTIONS,
        });
    }

    if (canShowProtectedItems && policyFeatureStates[CONST.POLICY.MORE_FEATURES.ARE_TAXES_ENABLED] && canReadPolicyFeature(CONST.POLICY.POLICY_FEATURE.TAXES)) {
        organizeItems.push({
            translationKey: 'workspace.common.taxes',
            icon: icons.Coins,
            getRoute: () => ROUTES.WORKSPACE_TAXES.getRoute(policyID),
            brickRoadIndicator: shouldShowTaxRateError(policy) ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined,
            screenName: SCREENS.WORKSPACE.TAXES,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.INITIAL.TAXES,
            highlighted: highlightedPolicyFeature === CONST.POLICY.MORE_FEATURES.ARE_TAXES_ENABLED,
        });
    }

    if (canShowProtectedItems && canReadPolicyFeature(CONST.POLICY.POLICY_FEATURE.VENDORS) && hasVendorFeature(policy, isVendorMatchingBetaEnabled) && isMatchingVendorListLoaded(policy)) {
        organizeItems.push({
            translationKey: 'workspace.common.vendors',
            icon: icons.Briefcase,
            getRoute: () => ROUTES.WORKSPACE_VENDORS.getRoute(policyID),
            screenName: SCREENS.WORKSPACE.VENDORS,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.INITIAL.VENDORS,
        });
    }

    const manageItems: WorkspaceMenuItem[] = [];
    if (!policy || canReadPolicyFeature(CONST.POLICY.POLICY_FEATURE.MEMBERS)) {
        manageItems.push({
            translationKey: 'workspace.common.members',
            icon: icons.Users,
            getRoute: () => ROUTES.WORKSPACE_MEMBERS.getRoute(policyID),
            brickRoadIndicator: hasMembersError ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined,
            screenName: SCREENS.WORKSPACE.MEMBERS,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.INITIAL.MEMBERS,
            badgeTranslationKey: shouldShowNewRolesBadge ? 'workspace.common.newRoles' : undefined,
            isBadgeSuccess: shouldShowNewRolesBadge,
        });
    }

    if (canShowProtectedItems && policyFeatureStates[CONST.POLICY.MORE_FEATURES.ARE_WORKFLOWS_ENABLED] && canReadPolicyFeature(CONST.POLICY.POLICY_FEATURE.WORKFLOWS)) {
        const hasWorkflowsError =
            !isEmptyObject(policy?.errorFields?.reimburser ?? {}) || !isEmptyObject(policy?.errorFields?.reimbursementCountries ?? {}) || hasApprovalWorkflowWithNonMemberApprover;
        manageItems.push({
            translationKey: 'workspace.common.workflows',
            icon: icons.Workflows,
            getRoute: () => ROUTES.WORKSPACE_WORKFLOWS.getRoute(policyID),
            brickRoadIndicator: hasWorkflowsError ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined,
            screenName: SCREENS.WORKSPACE.WORKFLOWS,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.INITIAL.WORKFLOWS,
            highlighted: highlightedPolicyFeature === CONST.POLICY.MORE_FEATURES.ARE_WORKFLOWS_ENABLED,
        });
    }

    if (canShowProtectedItems && policyFeatureStates[CONST.POLICY.MORE_FEATURES.ARE_RULES_ENABLED] && canReadPolicyFeature(CONST.POLICY.POLICY_FEATURE.RULES)) {
        manageItems.push({
            translationKey: 'workspace.common.rules',
            icon: icons.Bolt,
            getRoute: () => ROUTES.WORKSPACE_RULES.getRoute(policyID),
            brickRoadIndicator: hasPolicyRulesError(policy, hasMerchantRuleErrors ?? false) ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined,
            screenName: SCREENS.WORKSPACE.RULES,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.INITIAL.RULES,
            highlighted: highlightedPolicyFeature === CONST.POLICY.MORE_FEATURES.ARE_RULES_ENABLED,
        });
    }

    if (isGroupPolicy(policy) && canReadPolicyFeature(CONST.POLICY.POLICY_FEATURE.AGENTS) && !isAgentAccount) {
        manageItems.push({
            translationKey: 'agentsPage.title',
            icon: icons.Bot,
            getRoute: () => ROUTES.WORKSPACE_AGENTS.getRoute(policyID),
            screenName: SCREENS.WORKSPACE.AGENTS,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.INITIAL.AGENTS,
            badgeTranslationKey: 'common.beta',
            brickRoadIndicator: hasAgentErrors ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined,
        });
    }

    manageItems.push({
        translationKey: 'workspace.common.rooms',
        icon: icons.Hashtag,
        getRoute: () => ROUTES.WORKSPACE_ROOMS.getRoute(policyID),
        screenName: SCREENS.WORKSPACE.ROOMS,
        sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.INITIAL.ROOMS,
    });

    const spendItems: WorkspaceMenuItem[] = [];
    if (canShowProtectedItems && policyFeatureStates[CONST.POLICY.MORE_FEATURES.ARE_EXPENSIFY_CARDS_ENABLED] && canReadPolicyFeature(CONST.POLICY.POLICY_FEATURE.EXPENSIFY_CARD)) {
        spendItems.push({
            translationKey: 'workspace.common.expensifyCard',
            icon: icons.ExpensifyCard,
            getRoute: () => ROUTES.WORKSPACE_EXPENSIFY_CARD.getRoute(policyID),
            screenName: SCREENS.WORKSPACE.EXPENSIFY_CARD,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.INITIAL.EXPENSIFY_CARD,
            highlighted: highlightedPolicyFeature === CONST.POLICY.MORE_FEATURES.ARE_EXPENSIFY_CARDS_ENABLED,
        });
    }

    if (canShowProtectedItems && policyFeatureStates[CONST.POLICY.MORE_FEATURES.ARE_COMPANY_CARDS_ENABLED] && canReadPolicyFeature(CONST.POLICY.POLICY_FEATURE.COMPANY_CARDS)) {
        spendItems.push({
            translationKey: 'workspace.common.companyCards',
            icon: icons.CreditCard,
            getRoute: () => ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policyID),
            brickRoadIndicator: shouldShowRBR ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined,
            screenName: SCREENS.WORKSPACE.COMPANY_CARDS,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.INITIAL.COMPANY_CARDS,
            highlighted: highlightedPolicyFeature === CONST.POLICY.MORE_FEATURES.ARE_COMPANY_CARDS_ENABLED,
        });
    }

    if (canShowProtectedItems && policyFeatureStates[CONST.POLICY.MORE_FEATURES.IS_TRAVEL_ENABLED] && canReadMoreFeatures) {
        spendItems.push({
            translationKey: 'workspace.common.travel',
            icon: icons.LuggageWithLines,
            getRoute: () => ROUTES.WORKSPACE_TRAVEL.getRoute(policyID),
            screenName: SCREENS.WORKSPACE.TRAVEL,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.INITIAL.TRAVEL,
            highlighted: highlightedPolicyFeature === CONST.POLICY.MORE_FEATURES.IS_TRAVEL_ENABLED,
        });
    }

    if (canShowProtectedItems && policyFeatureStates[CONST.POLICY.MORE_FEATURES.ARE_DISTANCE_RATES_ENABLED] && canReadPolicyFeature(CONST.POLICY.POLICY_FEATURE.DISTANCE_RATES)) {
        spendItems.push({
            translationKey: 'workspace.common.distanceRates',
            brickRoadIndicator: shouldShowUKFuelRateTaxError(policy) ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined,
            icon: icons.Car,
            getRoute: () => ROUTES.WORKSPACE_DISTANCE_RATES.getRoute(policyID),
            screenName: SCREENS.WORKSPACE.DISTANCE_RATES,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.INITIAL.DISTANCE_RATES,
            highlighted: highlightedPolicyFeature === CONST.POLICY.MORE_FEATURES.ARE_DISTANCE_RATES_ENABLED,
        });
    }

    if (canShowProtectedItems && policyFeatureStates[CONST.POLICY.MORE_FEATURES.ARE_PER_DIEM_RATES_ENABLED] && canReadPolicyFeature(CONST.POLICY.POLICY_FEATURE.PER_DIEM)) {
        spendItems.push({
            translationKey: 'common.perDiem',
            icon: icons.CalendarSolid,
            getRoute: () => ROUTES.WORKSPACE_PER_DIEM.getRoute(policyID),
            screenName: SCREENS.WORKSPACE.PER_DIEM,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.INITIAL.PER_DIEM,
            highlighted: highlightedPolicyFeature === CONST.POLICY.MORE_FEATURES.ARE_PER_DIEM_RATES_ENABLED,
        });
    }

    if (canShowProtectedItems && policyFeatureStates[CONST.POLICY.MORE_FEATURES.IS_TIME_TRACKING_ENABLED] && canReadMoreFeatures) {
        spendItems.push({
            translationKey: 'iou.time',
            icon: icons.Clock,
            getRoute: () => ROUTES.WORKSPACE_TIME_TRACKING.getRoute(policyID),
            screenName: SCREENS.WORKSPACE.TIME_TRACKING,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.INITIAL.TIME_TRACKING,
            highlighted: highlightedPolicyFeature === CONST.POLICY.MORE_FEATURES.IS_TIME_TRACKING_ENABLED,
        });
    }

    const earnItems: WorkspaceMenuItem[] = [];
    if (canShowProtectedItems && policyFeatureStates[CONST.POLICY.MORE_FEATURES.ARE_INVOICES_ENABLED] && canReadMoreFeatures) {
        const currencyCode = policy?.outputCurrency ?? CONST.CURRENCY.USD;
        earnItems.push({
            translationKey: 'workspace.common.invoices',
            icon: icons.InvoiceGeneric,
            getRoute: () => ROUTES.WORKSPACE_INVOICES.getRoute(policyID),
            brickRoadIndicator: shouldShowReportFieldError(policy, CONST.REPORT_FIELD_TARGETS.INVOICE) ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined,
            badgeText: convertToDisplayString(policy?.invoice?.bankAccount?.stripeConnectAccountBalance ?? 0, currencyCode),
            screenName: SCREENS.WORKSPACE.INVOICES,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.INITIAL.INVOICES,
            highlighted: highlightedPolicyFeature === CONST.POLICY.MORE_FEATURES.ARE_INVOICES_ENABLED,
        });
    }

    const configureItems: WorkspaceMenuItem[] = [];
    if (canShowProtectedItems && canReadMoreFeatures) {
        configureItems.push({
            translationKey: 'workspace.common.moreFeatures',
            icon: icons.Gear,
            getRoute: () => ROUTES.WORKSPACE_MORE_FEATURES.getRoute(policyID),
            screenName: SCREENS.WORKSPACE.MORE_FEATURES,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.INITIAL.MORE_FEATURES,
        });
    }

    // A workspace that isn't a group policy only ever shows Overview, Members and Rooms, which is too short a list to split under a title.
    if (!isGroupPolicy(policy)) {
        return [overviewItem, ...manageItems];
    }

    const sectionedItems = [
        {sectionTranslationKey: WORKSPACE_MENU_SECTION_TITLES.ORGANIZE, items: organizeItems},
        {sectionTranslationKey: WORKSPACE_MENU_SECTION_TITLES.MANAGE, items: manageItems},
        {sectionTranslationKey: WORKSPACE_MENU_SECTION_TITLES.SPEND, items: spendItems},
        {sectionTranslationKey: WORKSPACE_MENU_SECTION_TITLES.EARN, items: earnItems},
        {sectionTranslationKey: WORKSPACE_MENU_SECTION_TITLES.CONFIGURE, items: configureItems},
    ].flatMap(({sectionTranslationKey, items}) => items.map((item) => ({...item, sectionTranslationKey})));

    return [overviewItem, ...sectionedItems];
}

export default getWorkspaceMenuItems;
