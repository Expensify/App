import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';

import useBankLinkedPersonalCards from '@hooks/useBankLinkedPersonalCards';
import useCardFeeds from '@hooks/useCardFeeds';
import useLocalize from '@hooks/useLocalize';
import useOnboardingIntent from '@hooks/useOnboardingIntent';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useRulesPrefetch from '@hooks/useRulesPrefetch';
import useWorkspaceAccountID from '@hooks/useWorkspaceAccountID';

import {isOnboardingAccountingConnector} from '@libs/AccountingUtils';
import {hasCompanyCardFeeds} from '@libs/CardUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {hasTenOrMoreEmployees} from '@libs/OnboardingUtils';
import {
    arePolicyRulesEnabled,
    getValidConnectedIntegration,
    hasAccountingFeatureConnection,
    hasConfiguredRules,
    hasSetUpCategories,
    isConnectPageConnectionName,
    isPaidGroupPolicy,
    isPendingDeletePolicy,
    isPolicyAdmin,
    isPolicyOwner,
    isSubmitPolicy,
    isWorkspaceProvisionedForTravel,
} from '@libs/PolicyUtils';

import isWithinGettingStartedPeriod from '@pages/home/GettingStartedSection/utils/isWithinGettingStartedPeriod';

import {clearInviteDraft} from '@userActions/Policy/Member';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';

import {hasIssuedExpensifyCardSelector} from '@selectors/Card';
import {createHasExpenseDefaultRulesSelector} from '@selectors/Rule';
import {accountIDSelector} from '@selectors/Session';

import useAddFirstReceiptItem from './useAddFirstReceiptItem';

/** The admin plus at least one invited member */
const MIN_MEMBERS_FOR_INVITE_COMPLETE = 2;

type GettingStartedItemKey =
    | 'createWorkspace'
    | 'addFirstReceipt'
    | 'customizeExpenseCategories'
    | 'customizeSpendCategories'
    | 'customizeCategories'
    | 'linkPersonalCard'
    | 'linkCompanyCards'
    | 'issueExpensifyCards'
    | 'setupTravel'
    | 'inviteAccountant'
    | 'connectAccounting'
    | 'inviteTeam'
    | 'testApprovals'
    | 'setupRules'
    | 'addName'
    | 'downloadApp';

type GettingStartedItem = {
    key: GettingStartedItemKey;
    label: string;
    subText: string;
    isComplete: boolean;
    route?: Route;
    isFeatureEnabled?: boolean;
    onPress?: () => void;
};

type UseGettingStartedItemsResult = {
    shouldShowSection: boolean;
    items: GettingStartedItem[];
};

function useGettingStartedItems(): UseGettingStartedItemsResult {
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const intent = useOnboardingIntent();
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const [hasMerchantRules] = useOnyx(ONYXKEYS.COLLECTION.RULE, {selector: createHasExpenseDefaultRulesSelector(activePolicyID)});
    const [currentUserAccountID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    const [firstDayFreeTrial] = useOnyx(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL);
    // Prefer the durable server choice, except when Other represents a more specific client-side connector selection.
    const [serverReportedIntegration] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: (introSelected) => introSelected?.userReportedIntegration});
    const [localReportedIntegration] = useOnyx(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION);
    // The server copy is the durable one; the local copy covers the moment right after onboarding, before the server answers.
    const [serverCompanySize] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: (introSelected) => introSelected?.companySize});
    const [localCompanySize] = useOnyx(ONYXKEYS.ONBOARDING_COMPANY_SIZE);
    const shouldUseLocalConnector = serverReportedIntegration === 'other' && !!localReportedIntegration && isOnboardingAccountingConnector(localReportedIntegration);
    const selectedIntegration = shouldUseLocalConnector ? localReportedIntegration : (serverReportedIntegration ?? localReportedIntegration);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${activePolicyID}`);
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${activePolicyID}`);

    // The checklist reads the rules collection, and nothing on Home opens a workspace to populate it.
    useRulesPrefetch(activePolicyID, arePolicyRulesEnabled(policy, policyCategories));
    const [allCardFeeds] = useCardFeeds(activePolicyID);
    const workspaceAccountID = useWorkspaceAccountID(activePolicyID);

    // Subscribe to this workspace's Expensify Card list by its exact key rather than the whole cards collection. This scopes the
    // re-render to this workspace's issued-card state and prevents a workspaceAccountID that is a substring of another
    // workspace's ID from marking this step complete. Mirrors the pattern used in WorkspaceMoreFeaturesPage.
    const [hasIssuedExpensifyCard = false] = useOnyx(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${workspaceAccountID}_${CONST.EXPENSIFY_CARD.BANK}`, {
        selector: hasIssuedExpensifyCardSelector,
    });
    const {addFirstReceiptItem} = useAddFirstReceiptItem();
    const personalCards = useBankLinkedPersonalCards();
    const isAccountingEnabled = !!policy?.areConnectionsEnabled || hasAccountingFeatureConnection(policy);

    const emptyResult: UseGettingStartedItemsResult = {shouldShowSection: false, items: []};

    // Hide the whole section as soon as every onboarding to-do is complete, instead of keeping it
    // around for the full Getting Started window.
    const buildResult = (builtItems: GettingStartedItem[]): UseGettingStartedItemsResult => {
        if (builtItems.every((item) => item.isComplete)) {
            return emptyResult;
        }
        return {shouldShowSection: true, items: builtItems};
    };

    // "Submit expenses to my employer" writes EMPLOYER when the user picks it themselves and SUBMIT when they were
    // invited to someone else's workspace. Only the former should see this section, which the ownership gate below enforces.
    const isSubmitIntent = intent === CONST.ONBOARDING_CHOICES.EMPLOYER || intent === CONST.ONBOARDING_CHOICES.SUBMIT;

    if (intent !== CONST.ONBOARDING_CHOICES.MANAGE_TEAM && intent !== CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE && intent !== CONST.ONBOARDING_CHOICES.TRACK_PERSONAL && !isSubmitIntent) {
        return emptyResult;
    }

    // Submit is a free plan, so nvp_private_firstDayFreeTrial is only ever written if the user later upgrades, and by then the
    // workspace is a paid one that the isSubmitPolicy gate below excludes. nvp_private_firstPolicyCreatedDate is no good
    // either: it points at the account's very first workspace, which can be an older one the user has since deleted, so a
    // brand-new Submit workspace would inherit an expired window. Anchor on the Submit workspace's own creation time, which
    // createWorkspace also writes optimistically so the section still renders while the user is offline.
    if (!isWithinGettingStartedPeriod(isSubmitIntent ? policy?.created : firstDayFreeTrial)) {
        return emptyResult;
    }

    const hasUsableWorkspace = !!activePolicyID && !!policy && !isPendingDeletePolicy(policy);

    // These steps describe a Submit workspace, and the one for this intent is auto-created by useAutoCreateSubmitWorkspace, so
    // there is no "Create a workspace" step to offer. That step would also send the user to WORKSPACE_CONFIRMATION, which
    // creates a paid workspace, and completing it would make the section disappear rather than advance. Hide instead. This
    // also covers the user who already owns an editable Team or Corporate workspace, for whom useAutoCreateSubmitWorkspace
    // deliberately creates nothing, so these steps would otherwise run against a workspace they do not describe.
    if (isSubmitIntent && (!hasUsableWorkspace || !isSubmitPolicy(policy))) {
        return emptyResult;
    }

    // When there is no active workspace to run onboarding against (e.g. the user just deleted their only
    // workspace), keep the section visible with a single actionable step to create one instead of hiding it.
    if (!isSubmitIntent && (!hasUsableWorkspace || !isPaidGroupPolicy(policy))) {
        return {
            shouldShowSection: true,
            items: [
                {
                    key: 'createWorkspace',
                    label: translate('homePage.gettingStartedSection.createWorkspace'),
                    subText: translate('homePage.gettingStartedSection.createWorkspaceSubText'),
                    isComplete: false,
                    onPress: () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_CONFIRMATION.path)),
                },
            ],
        };
    }

    // Both guards above already return when there is no usable workspace. This repeats the check so TypeScript narrows
    // activePolicyID and policy for the rest of the hook.
    if (!activePolicyID || !policy) {
        return emptyResult;
    }

    // Submit workspaces use a flat role model. `getRoleForCallerOnNewPolicy` hands even the creator the `editor` role, and
    // `updateWorkspaceMembersRole` refuses to change it, so `isPolicyAdmin` is never true for them. Gate the Submit intent on
    // ownership instead: true for the workspace auto-created during onboarding, false for members invited to someone else's.
    if (isSubmitIntent ? !isPolicyOwner(policy, currentUserAccountID) : !isPolicyAdmin(policy)) {
        return emptyResult;
    }

    // The Submit intent has no "Create a workspace" step, because the workspace already exists here.
    if (isSubmitIntent) {
        const submitItems: GettingStartedItem[] = [];

        // Only surface the categories step while the Categories feature is enabled. Disabling it from the
        // More features menu hides this step, and re-enabling it brings the step back.
        if (policy.areCategoriesEnabled) {
            submitItems.push({
                key: 'customizeExpenseCategories',
                label: translate('homePage.gettingStartedSection.customizeExpenseCategories'),
                subText: translate('homePage.gettingStartedSection.customizeExpenseCategoriesSubText'),
                isComplete: hasSetUpCategories(policyCategories),
                route: ROUTES.WORKSPACE_CATEGORIES.getRoute(activePolicyID),
            });
        }

        submitItems.push(addFirstReceiptItem);

        submitItems.push({
            key: 'linkPersonalCard',
            label: translate('homePage.gettingStartedSection.linkPersonalCard'),
            subText: translate('homePage.gettingStartedSection.linkPersonalCardSubText'),
            isComplete: Object.keys(personalCards).length > 0,
            route: ROUTES.SETTINGS_WALLET,
        });

        return buildResult(submitItems);
    }

    const items: GettingStartedItem[] = [];

    items.push({
        key: 'createWorkspace',
        label: translate('homePage.gettingStartedSection.createWorkspace'),
        subText: translate('homePage.gettingStartedSection.createWorkspaceSubText'),
        isComplete: true,
        route: shouldUseNarrowLayout ? ROUTES.WORKSPACE_INITIAL.getRoute(activePolicyID, ROUTES.HOME) : ROUTES.WORKSPACE_OVERVIEW.getRoute(activePolicyID),
    });

    if (intent === CONST.ONBOARDING_CHOICES.TRACK_PERSONAL) {
        // Only surface the categories step while the Categories feature is enabled. Disabling it from the
        // More features menu hides this step, and re-enabling it brings the step back.
        if (policy.areCategoriesEnabled) {
            items.push({
                key: 'customizeSpendCategories',
                label: translate('homePage.gettingStartedSection.customizeSpendCategories'),
                subText: translate('homePage.gettingStartedSection.customizeSpendCategoriesSubText'),
                isComplete: hasSetUpCategories(policyCategories),
                route: ROUTES.WORKSPACE_CATEGORIES.getRoute(activePolicyID),
                isFeatureEnabled: true,
            });
        }

        items.push(addFirstReceiptItem);

        items.push({
            key: 'linkPersonalCard',
            label: translate('homePage.gettingStartedSection.linkPersonalCard'),
            subText: translate('homePage.gettingStartedSection.linkPersonalCardSubText'),
            isComplete: Object.keys(personalCards).length > 0,
            route: ROUTES.SETTINGS_WALLET,
        });

        return buildResult(items);
    }

    const activeMemberCount = Object.values(policy.employeeList ?? {}).filter((member) => member?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE).length;

    if (intent === CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE) {
        if (policy.areCategoriesEnabled) {
            items.push({
                key: 'customizeCategories',
                label: translate('homePage.gettingStartedSection.customizeCategories'),
                subText: translate('homePage.gettingStartedSection.customizeCategoriesSubText'),
                isComplete: hasSetUpCategories(policyCategories),
                route: ROUTES.WORKSPACE_CATEGORIES.getRoute(activePolicyID),
            });
        }

        items.push(addFirstReceiptItem);

        if (policy.areCompanyCardsEnabled) {
            items.push({
                key: 'linkCompanyCards',
                label: translate('homePage.gettingStartedSection.linkCompanyCards'),
                subText: translate('homePage.gettingStartedSection.linkCompanyCardsSubText'),
                isComplete: hasCompanyCardFeeds(allCardFeeds),
                route: ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(activePolicyID),
            });
        }

        if (policy.isTravelEnabled) {
            items.push({
                key: 'setupTravel',
                label: translate('homePage.gettingStartedSection.setupTravel'),
                subText: translate('homePage.gettingStartedSection.setupTravelSubText'),
                isComplete: isWorkspaceProvisionedForTravel(policy.travelSettings),
                route: ROUTES.WORKSPACE_TRAVEL.getRoute(activePolicyID),
            });
        }

        items.push({
            key: 'inviteAccountant',
            label: translate('homePage.gettingStartedSection.inviteAccountant'),
            subText: translate('homePage.gettingStartedSection.inviteAccountantSubText'),
            isComplete: activeMemberCount >= MIN_MEMBERS_FOR_INVITE_COMPLETE,
            route: ROUTES.WORKSPACE_MEMBERS.getRoute(activePolicyID),
        });

        return buildResult(items);
    }

    const isDirectConnect = !!selectedIntegration && isOnboardingAccountingConnector(selectedIntegration);
    // Only route to the Connections page when the user picked a directly supported integration or the workspace already has a
    // real accounting connection. Otherwise (e.g. the "Other" onboarding choice merely enables the connections feature) we send
    // the user to customize categories instead of back to the integration list they already opted out of.
    const shouldShowConnectAccounting = isAccountingEnabled && (isDirectConnect || hasAccountingFeatureConnection(policy));

    if (shouldShowConnectAccounting) {
        let integrationName: string | undefined;
        if (isDirectConnect) {
            integrationName =
                selectedIntegration === CONST.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE
                    ? CONST.ONBOARDING_ACCOUNTING_MAPPING.intuitEnterpriseSuite
                    : CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[selectedIntegration];
        }
        const isConnectAccountingComplete = !!getValidConnectedIntegration(policy) || Object.values(policy?.connections ?? {}).some((conn) => !!conn?.lastSync?.successfulDate);
        // Onboarding reports Intuit Enterprise Suite by its own name, while the workspace connects to it through QBO
        const isIntuitEnterpriseSuite = selectedIntegration === CONST.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE;
        const reportedConnectionName = isIntuitEnterpriseSuite ? CONST.POLICY.CONNECTIONS.NAME.QBO : selectedIntegration;
        const connectPageRoute =
            !isConnectAccountingComplete && isConnectPageConnectionName(reportedConnectionName)
                ? ROUTES.POLICY_ACCOUNTING_CONNECT.getRoute(activePolicyID, reportedConnectionName, isIntuitEnterpriseSuite)
                : undefined;
        items.push({
            key: 'connectAccounting',
            label: integrationName ? translate('homePage.gettingStartedSection.connectAccounting', {integrationName}) : translate('homePage.gettingStartedSection.connectAccountingDefault'),
            subText: translate('homePage.gettingStartedSection.connectAccountingSubText'),
            isComplete: isConnectAccountingComplete,
            route: connectPageRoute ? undefined : ROUTES.WORKSPACE_CONNECTIONS.getRoute(activePolicyID, undefined, undefined, undefined, undefined, CONST.TAB.CONNECTIONS.ACCOUNTING),
            // Opening the Connections page first keeps Home in the browser history, so Back returns to Home
            onPress: connectPageRoute
                ? () => {
                      Navigation.navigate(ROUTES.POLICY_ACCOUNTING.getRoute(activePolicyID));
                      Navigation.setNavigationActionToMicrotaskQueue(() => {
                          Navigation.navigate(connectPageRoute);
                      });
                  }
                : undefined,
        });
    } else if (policy.areCategoriesEnabled) {
        items.push({
            key: 'customizeCategories',
            label: translate('homePage.gettingStartedSection.customizeCategories'),
            subText: translate('homePage.gettingStartedSection.customizeCategoriesSubText'),
            isComplete: hasSetUpCategories(policyCategories),
            route: ROUTES.WORKSPACE_CATEGORIES.getRoute(activePolicyID),
        });
    }

    // The two card features are independent: each shows its own getting-started step only when that feature was enabled during onboarding
    if (policy.areCompanyCardsEnabled) {
        items.push({
            key: 'linkCompanyCards',
            label: translate('homePage.gettingStartedSection.linkCompanyCards'),
            subText: translate('homePage.gettingStartedSection.linkCompanyCardsSubText'),
            isComplete: hasCompanyCardFeeds(allCardFeeds),
            route: ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(activePolicyID),
        });
    }

    if (policy.areExpensifyCardsEnabled) {
        items.push({
            key: 'issueExpensifyCards',
            label: translate('homePage.gettingStartedSection.issueExpensifyCards'),
            subText: translate('homePage.gettingStartedSection.issueExpensifyCardsSubtitle'),
            isComplete: hasIssuedExpensifyCard,
            route: ROUTES.WORKSPACE_EXPENSIFY_CARD.getRoute(activePolicyID),
        });
    }

    if (policy.isTravelEnabled) {
        items.push({
            key: 'setupTravel',
            label: translate('homePage.gettingStartedSection.setupTravel'),
            subText: translate('homePage.gettingStartedSection.setupTravelSubText'),
            isComplete: isWorkspaceProvisionedForTravel(policy.travelSettings),
            route: ROUTES.WORKSPACE_TRAVEL.getRoute(activePolicyID),
        });
    }

    if (policy.areWorkflowsEnabled) {
        const isTestApprovalsVariant = hasTenOrMoreEmployees(serverCompanySize ?? localCompanySize);
        items.push({
            key: isTestApprovalsVariant ? 'testApprovals' : 'inviteTeam',
            label: translate(isTestApprovalsVariant ? 'homePage.gettingStartedSection.testApprovals' : 'homePage.gettingStartedSection.inviteTeam'),
            subText: translate(isTestApprovalsVariant ? 'homePage.gettingStartedSection.testApprovalsSubText' : 'homePage.gettingStartedSection.inviteTeamSubText'),
            isComplete: activeMemberCount >= MIN_MEMBERS_FOR_INVITE_COMPLETE,
            // Opening Members first keeps it under the invite page, so Back lands on the member list
            onPress: () => {
                if (isAccountLocked) {
                    showLockedAccountModal();
                    return;
                }
                const membersRoute = ROUTES.WORKSPACE_MEMBERS.getRoute(activePolicyID);
                clearInviteDraft(activePolicyID);
                Navigation.navigate(membersRoute);
                Navigation.setNavigationActionToMicrotaskQueue(() => {
                    Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_INVITE.path, membersRoute));
                });
            },
        });
    }

    if (arePolicyRulesEnabled(policy, policyCategories)) {
        items.push({
            key: 'setupRules',
            label: translate('homePage.gettingStartedSection.setupRules'),
            subText: translate('homePage.gettingStartedSection.setupRulesSubText'),
            isComplete: hasConfiguredRules(policy, policyCategories, hasMerchantRules ?? false),
            route: ROUTES.WORKSPACE_RULES.getRoute(activePolicyID),
        });
    }

    return buildResult(items);
}

export default useGettingStartedItems;
export type {GettingStartedItem, GettingStartedItemKey};
