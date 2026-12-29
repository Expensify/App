import Button from '@components/Button';
import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import useHorizontalSafeAreaReach from '@components/HorizontalSafeArea/useHorizontalSafeAreaReach';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import TabSelectorBase from '@components/TabSelector/TabSelectorBase';
import TabSelectorContextProvider from '@components/TabSelector/TabSelectorContext';
import type {TabSelectorBaseItem} from '@components/TabSelector/types';

import useCanReadPolicyFeature from '@hooks/useCanReadPolicyFeature';
import useCleanupSelectedOptions from '@hooks/useCleanupSelectedOptions';
import useConfirmModal from '@hooks/useConfirmModal';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useMobileSelectionMode from '@hooks/useMobileSelectionMode';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import usePolicyConnectionsPrefetch from '@hooks/usePolicyConnectionsPrefetch';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useRulesPrefetch from '@hooks/useRulesPrefetch';
import useShouldDisplayButtonsInSeparateLine from '@hooks/useShouldDisplayButtonsInSeparateLine';
import useThemeStyles from '@hooks/useThemeStyles';
import useWorkspaceDocumentTitle from '@hooks/useWorkspaceDocumentTitle';

import {turnOffMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import {getPolicyRules, openPolicyRulesPage} from '@libs/actions/Policy/Rules';
import Tab from '@libs/actions/Tab';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {WorkspaceSplitNavigatorParamList} from '@libs/Navigation/types';
import {isCollectPolicy, tryNavigateToControlPolicyUpgrade} from '@libs/PolicyUtils';
import {canImportQuickbooksOnlineRules} from '@libs/QuickbooksOnlineRulesImportUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import WorkspacePageWithSections from '@pages/workspace/WorkspacePageWithSections';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type DismissedProductTraining from '@src/types/onyx/DismissedProductTraining';
import type DeepValueOf from '@src/types/utils/DeepValueOf';

import type {OnyxEntry} from 'react-native-onyx';

import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

import type {RulesTab, TableSelectionTab} from './tabs/useRulesTableBulkActions';

import getImportMerchantRulesOption, {getImportQuickbooksOnlineRulesOption} from './getImportMerchantRulesOption';
import RulesAgentsTab from './tabs/RulesAgentsTab';
import RulesCardRestrictionsTab from './tabs/RulesCardRestrictionsTab';
import RulesExpenseDefaultsTab from './tabs/RulesExpenseDefaultsTab';
import RulesFlagForReviewTab from './tabs/RulesFlagForReviewTab';
import RulesGeneralTab from './tabs/RulesGeneralTab';
import RulesRequireFieldsTab from './tabs/RulesRequireFieldsTab';
import useRulesTableBulkActions, {isTableSelectionTab} from './tabs/useRulesTableBulkActions';

const RULES_TAB = CONST.TAB.RULES;

const RULES_TAB_VALUES = new Set<string>(Object.values(RULES_TAB));

function isRulesTab(key: string): key is RulesTab {
    return RULES_TAB_VALUES.has(key);
}

function updateSelectionKeysIfChanged(previousKeys: ReadonlySet<string> | undefined, nextKeys: ReadonlySet<string>) {
    if (!previousKeys) {
        return nextKeys.size ? nextKeys : previousKeys;
    }

    const nextKeyIterator = nextKeys.values();
    if (previousKeys.size === nextKeys.size && Array.from(previousKeys).every((key) => key === nextKeyIterator.next().value)) {
        return previousKeys;
    }

    return nextKeys;
}

type PolicyRulesPageRevampProps = PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.RULES>;

const agentsRulesBannerDismissedSelector = (value: OnyxEntry<DismissedProductTraining>): boolean => !!value?.[CONST.AGENTS_RULES_BANNER];

function PolicyRulesPageRevamp({route}: PolicyRulesPageRevampProps) {
    const {translate} = useLocalize();
    const {policyID, tab: requestedTab} = route.params;
    const policy = usePolicy(policyID);

    // The QuickBooks Online import option needs connection data that only the active workspace has at start, and the hook runs before the access check
    const canReadAccounting = useCanReadPolicyFeature(policyID, CONST.POLICY.POLICY_FEATURE.ACCOUNTING);
    // HR connections share this object, so only another accounting provider rules out QuickBooks Online
    const mightUseQuickbooksOnline = !CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES.some(
        (connectionName) => connectionName !== CONST.POLICY.CONNECTIONS.NAME.QBO && !!policy?.connections?.[connectionName],
    );
    usePolicyConnectionsPrefetch(policy, canReadAccounting && mightUseQuickbooksOnline);
    useWorkspaceDocumentTitle(policy?.name, 'workspace.common.rules');
    const styles = useThemeStyles();
    const horizontalSafeAreaReach = useHorizontalSafeAreaReach();
    // A row keeps the tab row as wide as its tabs, but it also keeps the row from stretching to the screen edge
    // through the horizontal safe area, so the tabs reaching that edge lay out in a column instead.
    const doesTabRowReachScreenEdge = !!horizontalSafeAreaReach.left || !!horizontalSafeAreaReach.right;
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {pageGutter} = useLayoutSpacing();
    const icons = useMemoizedLazyExpensifyIcons(['Plus', 'Feed', 'CreditCardExclamation', 'DocumentMagicWand', 'Task', 'Flag', 'Bot', 'Trashcan', 'Table']);
    const {canWrite: canWriteRules, showReadOnlyModal} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.RULES);
    const isMobileSelectionModeEnabled = useMobileSelectionMode();
    const shouldDisplayButtonsInSeparateLine = useShouldDisplayButtonsInSeparateLine();
    const [isAgentsRulesBannerDismissed = false] = useOnyx(ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING, {selector: agentsRulesBannerDismissedSelector});

    const [lastSelectedTab] = useOnyx(`${ONYXKEYS.COLLECTION.SELECTED_TAB}${CONST.TAB.RULES_TAB_TYPE}`);
    const lastSelectedTabStr = lastSelectedTab as string | undefined;
    const resolvedTab: RulesTab = lastSelectedTabStr && isRulesTab(lastSelectedTabStr) ? lastSelectedTabStr : RULES_TAB.GENERAL;
    const activeTab = resolvedTab;
    const [selectedRuleKeysByTab, setSelectedRuleKeysByTab] = useState<Partial<Record<TableSelectionTab, ReadonlySet<string>>>>({});

    const {showConfirmModal} = useConfirmModal();

    useEffect(() => {
        // Fetch once on mount and whenever policyID changes. setRule already updates Onyx, so refetching
        // after a save can overwrite a newly added rule with stale data.
        openPolicyRulesPage(policyID);
        // The mount fetch is this page's own, rather than the shared hook's once per session, because this page
        // lists the rules themselves and a stale collection here is visible to the admin.
        getPolicyRules(policyID);
    }, [policyID]);

    // Refill the workspace rules on cache clear or reconnect without remounting the page.
    useRulesPrefetch(policyID);

    // A read issued while offline is discarded rather than queued, so the mount fetch can leave this page with
    // nothing to list. Pending writes flush before the read, so this cannot overwrite a rule saved offline.
    useNetwork({
        onReconnect: () => {
            openPolicyRulesPage(policyID);
        },
    });

    useEffect(() => {
        // Collect can only use the General tab; keep them there if a non-General tab is persisted.
        // Wait until policy is loaded so we do not reset Control users while Onyx is still hydrating.
        if (!isCollectPolicy(policy) || activeTab === RULES_TAB.GENERAL) {
            return;
        }

        Tab.setSelectedTab(CONST.TAB.RULES_TAB_TYPE, RULES_TAB.GENERAL);
    }, [activeTab, policy]);

    useEffect(() => {
        // The tab param is an entry hint (deep link, post-upgrade bounce-back); the selected tab itself lives in Onyx.
        if (!requestedTab || !isRulesTab(requestedTab)) {
            return;
        }

        Tab.setSelectedTab(CONST.TAB.RULES_TAB_TYPE, requestedTab);
    }, [requestedTab]);

    const clearAllTableSelection = () => {
        setSelectedRuleKeysByTab((prev) => (Object.keys(prev).length > 0 ? {} : prev));
        turnOffMobileSelectionMode();
    };

    useCleanupSelectedOptions(clearAllTableSelection);

    const clearTableSelection = () => {
        if (!isTableSelectionTab(activeTab)) {
            return;
        }

        setSelectedRuleKeysByTab((prev) => {
            if (!prev[activeTab]?.size) {
                return prev;
            }

            return {...prev, [activeTab]: new Set<string>()};
        });
        turnOffMobileSelectionMode();
    };

    const updateTabSelectionKeys = (tab: TableSelectionTab, selectedRowKeys: ReadonlySet<string>) => {
        setSelectedRuleKeysByTab((prev) => {
            const nextKeys = updateSelectionKeysIfChanged(prev[tab], selectedRowKeys);
            if (prev[tab] === nextKeys) {
                return prev;
            }

            return {...prev, [tab]: nextKeys};
        });
    };

    const handleSpendRuleSelectionChange = (selectedRowKeys: ReadonlySet<string>) => updateTabSelectionKeys(RULES_TAB.CARD_RESTRICTIONS, selectedRowKeys);
    const handleExpenseDefaultSelectionChange = (selectedRowKeys: ReadonlySet<string>) => updateTabSelectionKeys(RULES_TAB.EXPENSE_DEFAULTS, selectedRowKeys);
    const handleRequireFieldsRuleSelectionChange = (selectedRowKeys: ReadonlySet<string>) => updateTabSelectionKeys(RULES_TAB.REQUIRE_FIELDS, selectedRowKeys);
    const handleFlagForReviewRuleSelectionChange = (selectedRowKeys: ReadonlySet<string>) => updateTabSelectionKeys(RULES_TAB.FLAG_FOR_REVIEW, selectedRowKeys);

    const {selectedRuleKeys, getFilteredSelectedKeys, deleteSelectedForActiveTab} = useRulesTableBulkActions({
        policyID,
        activeTab,
        selectedRuleKeysByTab,
        canWriteRules,
        clearTableSelection,
    });

    const selectionModeHeader = isMobileSelectionModeEnabled && shouldUseNarrowLayout;
    const isTableTab =
        activeTab === RULES_TAB.CARD_RESTRICTIONS || activeTab === RULES_TAB.EXPENSE_DEFAULTS || activeTab === RULES_TAB.REQUIRE_FIELDS || activeTab === RULES_TAB.FLAG_FOR_REVIEW;
    const isAgentsTab = activeTab === RULES_TAB.AGENTS;
    const isGeneralTab = activeTab === RULES_TAB.GENERAL;

    // The wide layout offers these actions in the floating bar over the table instead, so its header keeps the
    // page's own buttons no matter what is selected.
    const shouldShowBulkActions = canWriteRules && isTableTab && shouldUseNarrowLayout && isMobileSelectionModeEnabled;
    const shouldShowAddRuleButton = isGeneralTab || !shouldShowBulkActions;

    const handleBackButtonPress = () => {
        if (isMobileSelectionModeEnabled) {
            clearTableSelection();
            return;
        }

        Navigation.goBack();
    };

    const getBulkActionsButtonOptions = (): Array<DropdownOption<DeepValueOf<typeof CONST.POLICY.BULK_ACTION_TYPES>>> => {
        return [
            {
                icon: icons.Trashcan,
                text: translate('workspace.rules.bulkActions.deleteMultiple', {
                    count: selectedRuleKeys.size,
                }),
                value: CONST.POLICY.BULK_ACTION_TYPES.DELETE,
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.BULK_ACTIONS_DELETE,
                shouldSkipFocusRestore: true,
                onSelected: async () => {
                    const {action} = await showConfirmModal({
                        title: translate('workspace.rules.merchantRules.deleteRule'),
                        prompt: translate('workspace.rules.bulkActions.deleteMultipleConfirmation', {count: selectedRuleKeys.size}),
                        confirmText: translate('common.delete'),
                        cancelText: translate('common.cancel'),
                        buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                    });

                    if (action !== ModalActions.CONFIRM) {
                        return;
                    }

                    deleteSelectedForActiveTab();
                },
            },
        ];
    };

    const tabs: TabSelectorBaseItem[] = [
        {
            key: RULES_TAB.GENERAL,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.TAB.GENERAL,
            title: translate('workspace.rules.tabs.general'),
            icon: icons.Feed,
        },
        {
            key: RULES_TAB.CARD_RESTRICTIONS,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.TAB.CARD_RESTRICTIONS,
            title: translate('workspace.rules.tabs.cardRestrictions'),
            icon: icons.CreditCardExclamation,
        },
        {
            key: RULES_TAB.EXPENSE_DEFAULTS,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.TAB.EXPENSE_DEFAULTS,
            title: translate('workspace.rules.tabs.expenseDefaults'),
            icon: icons.DocumentMagicWand,
        },
        {
            key: RULES_TAB.REQUIRE_FIELDS,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.TAB.REQUIRE_FIELDS,
            title: translate('workspace.rules.tabs.requireFields'),
            icon: icons.Task,
        },
        {
            key: RULES_TAB.FLAG_FOR_REVIEW,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.TAB.FLAG_FOR_REVIEW,
            title: translate('workspace.rules.tabs.flagForReview'),
            icon: icons.Flag,
        },
        {
            key: RULES_TAB.AGENTS,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.TAB.AGENTS,
            title: translate('workspace.rules.tabs.agents'),
            icon: icons.Bot,
        },
    ];

    const rulesUpgradeAlias = CONST.UPGRADE_FEATURE_INTRO_MAPPING.rules.alias;
    const rulesUpgradeBackTo = ROUTES.WORKSPACE_RULES.getRoute(policyID);

    // The rules file only comes from QuickBooks Online, so its import is offered to workspaces with a working connection to it and its import settings
    const canImportFromQuickbooksOnline = canImportQuickbooksOnlineRules(policy);

    const handleNewRule = () => {
        if (!canWriteRules) {
            showReadOnlyModal();
            return;
        }
        if (tryNavigateToControlPolicyUpgrade(policy, rulesUpgradeAlias, rulesUpgradeBackTo)) {
            return;
        }
        Navigation.navigate(ROUTES.RULES_NEW.getRoute(policyID));
    };

    const handleTabPress = (key: string) => {
        if (!isRulesTab(key)) {
            return;
        }

        // Come back to the tab the user asked for, so upgrading lands them where they were headed.
        if (key !== RULES_TAB.GENERAL && tryNavigateToControlPolicyUpgrade(policy, rulesUpgradeAlias, ROUTES.WORKSPACE_RULES.getRoute(policyID, key))) {
            return;
        }

        setSelectedRuleKeysByTab({});
        turnOffMobileSelectionMode();
        Tab.setSelectedTab(CONST.TAB.RULES_TAB_TYPE, key);

        // Drop the entry hint once the user picks their own tab, otherwise a refresh would re-apply it over that choice.
        if (requestedTab) {
            Navigation.setParams({tab: undefined});
        }
    };

    const getHeaderContent = () => {
        if (shouldShowBulkActions) {
            return (
                <ButtonWithDropdownMenu
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    onPress={() => null}
                    shouldAlwaysShowDropdownMenu
                    size={CONST.BUTTON_SIZE.MEDIUM}
                    customText={translate('workspace.common.selected', {count: selectedRuleKeys.size})}
                    options={getBulkActionsButtonOptions()}
                    isSplitButton={false}
                    style={[shouldDisplayButtonsInSeparateLine && styles.w100, shouldDisplayButtonsInSeparateLine && styles.mb3]}
                    isDisabled={!selectedRuleKeys.size}
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.BULK_ACTIONS_DROPDOWN}
                />
            );
        }

        if (!shouldShowAddRuleButton) {
            return null;
        }

        const importOptionParams = {
            policyID,
            canWriteRules,
            showReadOnlyModal,
            translate,
            icon: icons.Table,
            // Collect sees More on General, so gate it like New rule. backTo only applies after a successful upgrade.
            tryNavigateToUpgrade: (backTo: Route) => tryNavigateToControlPolicyUpgrade(policy, rulesUpgradeAlias, backTo),
        };
        const moreOptions: Array<DropdownOption<DeepValueOf<typeof CONST.POLICY.SECONDARY_ACTIONS>>> = [
            getImportMerchantRulesOption(importOptionParams),
            ...(canImportFromQuickbooksOnline ? [getImportQuickbooksOnlineRulesOption(importOptionParams)] : []),
        ];

        return (
            <View style={[styles.flexRow, styles.gap2, shouldDisplayButtonsInSeparateLine && styles.w100]}>
                <Button
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    onPress={handleNewRule}
                    style={[shouldDisplayButtonsInSeparateLine && styles.flex1]}
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.NEW_RULE_BUTTON}
                >
                    <Button.Icon src={icons.Plus} />
                    <Button.Text>{translate('workspace.rules.merchantRules.addRuleTitle')}</Button.Text>
                </Button>
                <ButtonWithDropdownMenu
                    // onPress is required by ButtonWithDropdownMenu but never fires for a non-split button, where pressing only opens the dropdown menu
                    onPress={() => {}}
                    shouldAlwaysShowDropdownMenu
                    customText={translate('common.more')}
                    options={moreOptions}
                    isSplitButton={false}
                    wrapperStyle={styles.flexGrow0}
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.IMPORT_MERCHANT_RULES}
                />
            </View>
        );
    };

    const headerButtons = getHeaderContent();
    const rulesTabSelector = (
        <View style={[styles.flexShrink0, styles.w100]}>
            <View style={[!doesTabRowReachScreenEdge && styles.flexRow, styles.mb1, styles.w100]}>
                <TabSelectorBase
                    contentContainerStyles={pageGutter}
                    tabs={tabs}
                    activeTabKey={activeTab}
                    onTabPress={handleTabPress}
                />
            </View>
        </View>
    );
    // Outside the list so it stays pinned: it counts selected rows, which is useless once it scrolls away.
    const separateLineButtons = shouldDisplayButtonsInSeparateLine && !!headerButtons ? <View style={[styles.flexShrink0, pageGutter, styles.pb5, styles.w100]}>{headerButtons}</View> : null;
    const sharedTableTabProps = {
        policyID,
        canWriteRules,
        headerComponent: rulesTabSelector,
        bulkActionOptions: canWriteRules ? getBulkActionsButtonOptions() : undefined,
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_RULES_ENABLED}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyFeature={CONST.POLICY.POLICY_FEATURE.RULES}
        >
            <WorkspacePageWithSections
                testID="PolicyRulesPage"
                headerText={translate(selectionModeHeader ? 'common.selectMultiple' : 'workspace.common.rules')}
                shouldShowOfflineIndicatorInWideScreen
                route={route}
                shouldUseHeadlineHeader={!selectionModeHeader}
                onBackButtonPress={handleBackButtonPress}
                policyFeature={CONST.POLICY.POLICY_FEATURE.RULES}
                shouldShowNotFoundPage={false}
                shouldShowLoading={false}
                addBottomSafeAreaPadding
                headerContent={!shouldDisplayButtonsInSeparateLine && headerButtons}
            >
                {/* Each tab renders its own copy of the tab row in its list header, so the provider sits above the tabs to
                keep the row's scroll offset across tab changes. */}
                <TabSelectorContextProvider activeTabKey={activeTab}>
                    <View style={[styles.flex1, styles.w100, styles.mnh0]}>
                        {separateLineButtons}
                        <View
                            style={[
                                styles.flex1,
                                styles.mnh0,
                                styles.w100,
                                shouldUseNarrowLayout ? styles.workspaceSectionMobile : styles.workspaceSection,
                                (isTableTab || isAgentsTab || isGeneralTab) && styles.mw100,
                            ]}
                        >
                            {isGeneralTab && (
                                <RulesGeneralTab
                                    policyID={policyID}
                                    canWriteRules={canWriteRules}
                                    isAgentsRulesBannerDismissed={isAgentsRulesBannerDismissed}
                                    onOpenAgentsTab={() => handleTabPress(RULES_TAB.AGENTS)}
                                    headerComponent={rulesTabSelector}
                                />
                            )}
                            {isTableTab && (
                                <View style={[styles.flex1, styles.mnh0]}>
                                    {activeTab === RULES_TAB.CARD_RESTRICTIONS && (
                                        <RulesCardRestrictionsTab
                                            {...sharedTableTabProps}
                                            selectedKeys={getFilteredSelectedKeys(RULES_TAB.CARD_RESTRICTIONS)}
                                            onSelectionChange={handleSpendRuleSelectionChange}
                                        />
                                    )}
                                    {activeTab === RULES_TAB.EXPENSE_DEFAULTS && (
                                        <RulesExpenseDefaultsTab
                                            {...sharedTableTabProps}
                                            selectedKeys={getFilteredSelectedKeys(RULES_TAB.EXPENSE_DEFAULTS)}
                                            onSelectionChange={handleExpenseDefaultSelectionChange}
                                        />
                                    )}
                                    {activeTab === RULES_TAB.REQUIRE_FIELDS && (
                                        <RulesRequireFieldsTab
                                            {...sharedTableTabProps}
                                            selectedKeys={getFilteredSelectedKeys(RULES_TAB.REQUIRE_FIELDS)}
                                            onSelectionChange={handleRequireFieldsRuleSelectionChange}
                                            showReadOnlyModal={showReadOnlyModal}
                                        />
                                    )}
                                    {activeTab === RULES_TAB.FLAG_FOR_REVIEW && (
                                        <RulesFlagForReviewTab
                                            {...sharedTableTabProps}
                                            selectedKeys={getFilteredSelectedKeys(RULES_TAB.FLAG_FOR_REVIEW)}
                                            onSelectionChange={handleFlagForReviewRuleSelectionChange}
                                            showReadOnlyModal={showReadOnlyModal}
                                        />
                                    )}
                                </View>
                            )}
                            {isAgentsTab && (
                                <View style={[styles.flex1, styles.mnh0, styles.w100]}>
                                    <RulesAgentsTab
                                        policyID={policyID}
                                        canWriteRules={canWriteRules}
                                        showReadOnlyModal={showReadOnlyModal}
                                        headerComponent={rulesTabSelector}
                                    />
                                </View>
                            )}
                        </View>
                    </View>
                </TabSelectorContextProvider>
            </WorkspacePageWithSections>
        </AccessOrNotFoundWrapper>
    );
}

export default PolicyRulesPageRevamp;
