import ActivityIndicator from '@components/ActivityIndicator';
import Button from '@components/Button';
import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import type {EmptyStateButton} from '@components/EmptyStateComponent/types';
import HeaderCentralPane from '@components/Header/composed/HeaderCentralPane';
import ImportedFromAccountingSoftware from '@components/ImportedFromAccountingSoftware';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import RenderHTML from '@components/RenderHTML';
import ScreenWrapper from '@components/ScreenWrapper';
import type {WorkspaceCategoryTableRowData} from '@components/Tables/WorkspaceCategoriesTable';
import WorkspaceCategoriesTable from '@components/Tables/WorkspaceCategoriesTable';
import Text from '@components/Text';

import useAlertModals from '@hooks/useAlertModals';
import useCleanupSelectedOptions from '@hooks/useCleanupSelectedOptions';
import useConfirmModal from '@hooks/useConfirmModal';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useEndSelectionWhenBulkEditCleared from '@hooks/useEndSelectionWhenBulkEditCleared';
import useEnvironment from '@hooks/useEnvironment';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useMembersNeedCategoryModal from '@hooks/useMembersNeedCategoryModal';
import useMobileSelectionMode from '@hooks/useMobileSelectionMode';
import useNetwork from '@hooks/useNetwork';
import useOnboardingTaskInformation from '@hooks/useOnboardingTaskInformation';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {usePersonalDetailsByLogins} from '@hooks/usePersonalDetailByLogin';
import usePolicyData from '@hooks/usePolicyData';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useRulesPrefetch from '@hooks/useRulesPrefetch';
import useScreenBoundDynamicRoute from '@hooks/useScreenBoundDynamicRoute';
import useSearchBackPress from '@hooks/useSearchBackPress';
import useShouldDisplayButtonsInSeparateLine from '@hooks/useShouldDisplayButtonsInSeparateLine';
import useThemeStyles from '@hooks/useThemeStyles';
import useWorkspaceDocumentTitle from '@hooks/useWorkspaceDocumentTitle';

import {isConnectionInProgress, isConnectionUnverified} from '@libs/actions/connections';
import {turnOffMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import {renameCategoryInline} from '@libs/actions/Policy/InlineEdit';
import {getCategoryApproverRule, getDecodedCategoryName, getEnabledCategoriesCount, getMembersWithoutVisibleCategories} from '@libs/CategoryUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {WorkspaceSplitNavigatorParamList} from '@libs/Navigation/types';
import {hasEnabledOptions, isDisablingOrDeletingLastEnabledCategory} from '@libs/OptionsListUtils';
import {arePolicyRulesEnabled, getConnectedIntegration, hasAccountingConnections, hasTags, isControlPolicy, isPolicyAdmin, shouldShowSyncError} from '@libs/PolicyUtils';
import showInlineEditError from '@libs/showInlineEditError';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import {getCurrentAccountingIntegrationName} from '@pages/workspace/accounting/utils';

import {close} from '@userActions/Modal';
import {
    clearCategoryErrors,
    deleteWorkspaceCategories,
    downloadCategoriesCSV,
    openPolicyCategoriesPage,
    setPolicyAutoCategorizeNewExpenses,
    setPolicyShowCategoryGLCodes,
    setWorkspaceCategoriesSelectedForBulkEdit,
    setWorkspaceCategoryEnabled,
} from '@userActions/Policy/Category';
import {clearPolicyErrorField} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {PolicyCategories} from '@src/types/onyx';
import type DeepValueOf from '@src/types/utils/DeepValueOf';

import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

type WorkspaceCategoriesPageProps =
    | PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.CATEGORIES>
    | PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.SETTINGS_CATEGORIES.SETTINGS_CATEGORIES_ROOT>;

function WorkspaceCategoriesPage({route}: WorkspaceCategoriesPageProps) {
    // We need to use isSmallScreenWidth instead of shouldUseNarrowLayout to use the selection mode only on small screens
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {shouldUseNarrowLayout, isSmallScreenWidth} = useResponsiveLayout();
    const {pageGutter} = useLayoutSpacing();
    const styles = useThemeStyles();
    const {translate, formatPhoneNumber} = useLocalize();
    const {isBetaEnabledOrUnknown} = usePermissions();
    const {showConfirmModal} = useConfirmModal();
    const {showDownloadErrorModal} = useAlertModals();
    const {environmentURL} = useEnvironment();
    const {backTo, policyID: policyId} = route.params;
    const isMobileSelectionModeEnabled = useMobileSelectionMode();
    const policyData = usePolicyData(policyId);
    const {policyMemberAccountIDs, showMembersNeedCategoryModal} = useMembersNeedCategoryModal(policyId);
    const {policy, categories: policyCategories} = policyData;
    const employeePersonalDetails = usePersonalDetailsByLogins(Object.keys(policy?.employeeList ?? {}));
    useWorkspaceDocumentTitle(policy?.name, 'workspace.common.categories');
    const [connectionSyncProgress] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${policy?.id}`);
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const {canWrite: canWriteCategories, showReadOnlyModal} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.CATEGORIES);
    const buildDynamicRoute = useScreenBoundDynamicRoute();

    const [selectedCategoryKeys, setSelectedCategoryKeys] = useState<string[]>([]);
    const [categoriesSelectedForBulkEditCount = 0] = useOnyx(ONYXKEYS.RAM_ONLY_WORKSPACE_CATEGORIES_SELECTED_FOR_BULK_EDIT, {
        selector: (selection) => selection?.categoryNames.length,
    });
    useEndSelectionWhenBulkEditCleared(categoriesSelectedForBulkEditCount, () => setSelectedCategoryKeys([]));

    const canSelectMultiple = canWriteCategories && (isSmallScreenWidth ? isMobileSelectionModeEnabled : true);
    const icons = useMemoizedLazyExpensifyIcons(['Checkmark', 'Close', 'Download', 'Eye', 'Gear', 'Plus', 'Table', 'Trashcan']);

    const {
        taskReport: setupCategoryTaskReport,
        taskParentReport: setupCategoryTaskParentReport,
        isOnboardingTaskParentReportArchived: isSetupCategoryTaskParentReportArchived,
        hasOutstandingChildTask,
        parentReportAction,
    } = useOnboardingTaskInformation(CONST.ONBOARDING_TASK_TYPE.SETUP_CATEGORIES);

    const {
        taskReport: setupCategoriesAndTagsTaskReport,
        taskParentReport: setupCategoriesAndTagsTaskParentReport,
        isOnboardingTaskParentReportArchived: isSetupCategoriesAndTagsTaskParentReportArchived,
        hasOutstandingChildTask: setupCategoriesAndTagsHasOutstandingChildTask,
        parentReportAction: setupCategoriesAndTagsParentReportAction,
    } = useOnboardingTaskInformation(CONST.ONBOARDING_TASK_TYPE.SETUP_CATEGORIES_AND_TAGS);

    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyId}`);
    // A rename has to move the category's requirement rules with it.
    useRulesPrefetch(policyId);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);

    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();

    const fetchCategories = () => {
        openPolicyCategoriesPage(policyId);
    };

    const {isOffline} = useNetwork({onReconnect: fetchCategories});

    useEffect(() => {
        fetchCategories();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const clearTableSelection = () => {
        setSelectedCategoryKeys((prevSelectedCategoryKeys) => (prevSelectedCategoryKeys.length > 0 ? [] : prevSelectedCategoryKeys));
    };

    useCleanupSelectedOptions(clearTableSelection);

    useEffect(() => {
        if (selectedCategoryKeys.length === 0 || !canSelectMultiple) {
            return;
        }

        setSelectedCategoryKeys((prevSelectedCategories) => {
            const newSelectedCategories = [];

            // After a bulk delete every selected category can be missing, so index renamed categories by their previous name once.
            // The first category with a previous name wins, the same one Array.find would return.
            const renamedCategoryNameByPreviousName = new Map<string, string>();
            for (const [name, category] of Object.entries(policyCategories ?? {})) {
                if (category.previousCategoryName !== undefined && !renamedCategoryNameByPreviousName.has(category.previousCategoryName)) {
                    renamedCategoryNameByPreviousName.set(category.previousCategoryName, name);
                }
            }

            for (const categoryName of prevSelectedCategories) {
                const categoryExists = policyCategories?.[categoryName];
                if (!categoryExists) {
                    const renamedCategoryName = renamedCategoryNameByPreviousName.get(categoryName);
                    if (renamedCategoryName !== undefined) {
                        newSelectedCategories.push(renamedCategoryName);
                        continue;
                    }
                }

                if (categoryExists && categoryExists.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
                    newSelectedCategories.push(categoryName);
                }
            }

            return newSelectedCategories;
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [policyCategories]);

    useSearchBackPress({
        onClearSelection: clearTableSelection,
        onNavigationCallBack: () => Navigation.goBack(backTo),
    });

    const shouldDisplayButtonsInSeparateLine = useShouldDisplayButtonsInSeparateLine();

    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const isSyncInProgress = isConnectionInProgress(connectionSyncProgress, policy);
    const syncingAccountingIntegration = CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES.find((connectionName) => connectionName === connectionSyncProgress?.connectionName);
    const hasSyncError = shouldShowSyncError(policy, isSyncInProgress, CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES);
    const connectedIntegration = getConnectedIntegration(policy) ?? syncingAccountingIntegration;
    const isConnectionVerified = connectedIntegration && !isConnectionUnverified(policy, connectedIntegration);
    const currentConnectionName = getCurrentAccountingIntegrationName(policy, translate);
    const isQuickSettingsFlow = route.name === SCREENS.SETTINGS_CATEGORIES.SETTINGS_CATEGORIES_ROOT;
    const isControlPolicyWithWideLayout = !shouldUseNarrowLayout && isControlPolicy(policy);
    const policyHasTags = hasTags(policyTags);

    // eslint-disable-next-line rulesdir/no-negated-variables
    const showCannotDeleteOrDisableLastCategoryModal = () => {
        showConfirmModal({
            title: translate('workspace.categories.cannotDeleteOrDisableAllCategories.title'),
            prompt: translate('workspace.categories.cannotDeleteOrDisableAllCategories.description'),
            confirmText: translate('common.buttonConfirm'),
            shouldShowCancelButton: false,
        });
    };

    const updateWorkspaceCategoryEnabled = (value: boolean, categoryName: string) => {
        if (!canWriteCategories) {
            showReadOnlyModal();
            return;
        }
        setWorkspaceCategoryEnabled({
            isVendorMatchingBetaEnabled,
            policyData,
            categoriesToUpdate: {[categoryName]: {name: categoryName, enabled: value}},
            isSetupCategoriesTaskParentReportArchived: isSetupCategoryTaskParentReportArchived,
            setupCategoryTaskReport,
            setupCategoryTaskParentReport,
            currentUserAccountID: currentUserPersonalDetails.accountID,
            hasOutstandingChildTask,
            parentReportAction,
            setupCategoriesAndTagsTaskReport,
            setupCategoriesAndTagsTaskParentReport,
            isSetupCategoriesAndTagsTaskParentReportArchived,
            setupCategoriesAndTagsHasOutstandingChildTask,
            setupCategoriesAndTagsParentReportAction,
            policyHasTags,
            reviewWorkspaceSettingsTaskData: getReviewWorkspaceSettingsTaskCompletion(),
        });
    };

    const navigateToCategory = (category: PolicyCategories[string]) => {
        const path = isQuickSettingsFlow
            ? buildDynamicRoute(DYNAMIC_ROUTES.SETTINGS_CATEGORY_SETTINGS.getRoute(category.name))
            : buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_CATEGORY_SETTINGS.getRoute(category.name));

        Navigation.navigate(path);
    };

    const handleCategoryToggle = (enabled: boolean, category: PolicyCategories[string]) => {
        if (!canWriteCategories) {
            showReadOnlyModal();
            return;
        }

        if (isDisablingOrDeletingLastEnabledCategory(policy, policyCategories, [category])) {
            showCannotDeleteOrDisableLastCategoryModal();
            return;
        }

        // Only Control supports category visibility per member; Collect permits disabling all categories when categorization is optional.
        if (!enabled && isControlPolicy(policy)) {
            const membersWithoutVisibleCategories = getMembersWithoutVisibleCategories(policyCategories, [category.name], policyMemberAccountIDs);
            if (membersWithoutVisibleCategories.length > 0) {
                showMembersNeedCategoryModal(membersWithoutVisibleCategories, [category.name]);
                return;
            }
        }

        updateWorkspaceCategoryEnabled(enabled, category.name);
    };

    const categories = Object.values(policyCategories ?? {});

    const approverEmails: Record<string, string> = {};
    for (const category of categories) {
        const approverEmail = getCategoryApproverRule(policy?.rules?.approvalRules ?? [], category.name)?.approver;
        if (approverEmail) {
            approverEmails[category.name] = approverEmail;
        }
    }
    const categoryApproverEmails = approverEmails;

    const shouldShowGLCodeColumn = Object.values(policyCategories ?? {}).some((category) => !!category['GL Code']) && isControlPolicyWithWideLayout;
    const shouldShowApproverColumn = isControlPolicyWithWideLayout && arePolicyRulesEnabled(policy, policyCategories) && Object.keys(categoryApproverEmails).length > 0;

    const isSelectionModeActive = selectedCategoryKeys.length > 0 || isMobileSelectionModeEnabled;

    const enabledCategoriesCount = getEnabledCategoriesCount(policyCategories);

    const categoryRows: WorkspaceCategoryTableRowData[] = categories.reduce<WorkspaceCategoryTableRowData[]>((acc, value) => {
        const isDisabled = value.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;

        if (!isOffline && isDisabled) {
            return acc;
        }

        const approverEmail = shouldShowApproverColumn ? categoryApproverEmails[value.name] : undefined;
        const approverPersonalDetail = employeePersonalDetails[approverEmail ?? ''];
        const {avatar: approverAvatar, displayName = approverEmail, accountID: approverAccountID} = approverPersonalDetail ?? {};
        const approverDisplayName = displayName ? formatPhoneNumber(displayName) : '';

        acc.push({
            keyForList: value.name,
            name: getDecodedCategoryName(value.name),
            glCode: value['GL Code'],
            payrollCode: value['Payroll Code'],
            disabled: isDisabled,
            approverAvatar,
            approverAccountID,
            approverDisplayName,
            enabled: value.enabled,
            errors: value.errors ?? undefined,
            pendingAction: value.pendingAction,
            isLocked: isDisablingOrDeletingLastEnabledCategory(policy, policyCategories, [value], enabledCategoriesCount) || !canWriteCategories || isDisabled,
            canEditName: canWriteCategories && !isDisabled && !isSelectionModeActive,
            action: () => navigateToCategory(value),
            onToggleEnabled: (enabled: boolean) => handleCategoryToggle(enabled, value),
            onRenameName: (newName: string) =>
                showInlineEditError(renameCategoryInline(translate, policyData, value.name, newName, isVendorMatchingBetaEnabled, getReviewWorkspaceSettingsTaskCompletion(), rules)),
            dismissError: () => clearCategoryErrors(policyId, value.name, policyCategories),
        });

        return acc;
    }, []);

    const shouldShowPayrollCodeColumn = isControlPolicyWithWideLayout && categoryRows.some((category) => !!category.payrollCode);

    const navigateToCreateCategoryPage = () => {
        Navigation.navigate(buildDynamicRoute(isQuickSettingsFlow ? DYNAMIC_ROUTES.SETTINGS_CATEGORY_CREATE.path : DYNAMIC_ROUTES.WORKSPACE_CATEGORY_CREATE.path));
    };

    const handleDeleteCategories = () => {
        if (selectedCategoryKeys.length > 0) {
            deleteWorkspaceCategories(
                policyData,
                selectedCategoryKeys,
                isSetupCategoryTaskParentReportArchived,
                setupCategoryTaskReport,
                setupCategoryTaskParentReport,
                currentUserPersonalDetails.accountID,
                hasOutstandingChildTask,
                parentReportAction,
                isVendorMatchingBetaEnabled,
                getReviewWorkspaceSettingsTaskCompletion(),
            );
        }

        clearTableSelection();
    };

    const hasVisibleCategories = categoryRows.some((category) => category.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || isOffline);
    const hasEnabledCategories = hasEnabledOptions(policyCategories);

    const policyHasAccountingConnections = hasAccountingConnections(policy);

    const showOfflineModal = () => {
        close(() => {
            showConfirmModal({
                title: translate('common.youAppearToBeOffline'),
                prompt: translate('common.thisFeatureRequiresInternet'),
                confirmText: translate('common.buttonConfirm'),
                shouldShowCancelButton: false,
            });
        });
    };

    const navigateToImportSpreadsheet = () => {
        if (isOffline) {
            showOfflineModal();
            return;
        }
        Navigation.navigate(
            isQuickSettingsFlow
                ? ROUTES.SETTINGS_CATEGORIES_IMPORT.getRoute(policyId, ROUTES.SETTINGS_CATEGORIES_ROOT.getRoute(policyId, backTo))
                : buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_CATEGORIES_IMPORT.path),
        );
    };

    // Auto-categorizing can't do anything without an enabled category, so the toggle shows off + locked instead of on + locked.
    // Wait for the categories to load so a saved-on setting doesn't flash off.
    const isAutoCategorizeToggleLocked = !policy?.areCategoriesEnabled || (policyCategories !== undefined && !hasEnabledCategories);
    const autoCategorizeToggleTooltip = isAutoCategorizeToggleLocked && policy?.areCategoriesEnabled ? translate('workspace.categories.enableAtLeastOneCategory') : undefined;

    const menuItems = [];
    // The former Settings page's toggles are surfaced directly in this menu. Selecting a toggle row (click or Enter)
    // flips it; the Switch is a display-only indicator and the menu stays open on select.
    if (canWriteCategories) {
        menuItems.push({
            text: translate('workspace.categories.autoCategorizeNewExpenses'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.MORE_MENU_AUTO_CATEGORIZE,
            value: CONST.POLICY.SECONDARY_ACTIONS.SETTINGS,
            shouldCloseModalOnSelect: false,
            onSelected: () => setPolicyAutoCategorizeNewExpenses(policyId, !(policy?.autoCategorizeNewExpenses ?? true), getReviewWorkspaceSettingsTaskCompletion()),
            numberOfLinesTitle: 0,
            shouldIgnoreCompactStyle: true,
            innerContainerStyle: styles.alignItemsCenter,
            titleStyle: [styles.textLabel, styles.fontWeightNormal],
            pendingAction: policy?.pendingFields?.autoCategorizeNewExpenses,
            errors: policy?.errorFields?.autoCategorizeNewExpenses,
            onCloseError: () => clearPolicyErrorField(policyId, 'autoCategorizeNewExpenses'),
            switchTooltipText: autoCategorizeToggleTooltip,
            switchProps: {
                isOn: !isAutoCategorizeToggleLocked && (policy?.autoCategorizeNewExpenses ?? true),
                accessibilityLabel: translate('workspace.categories.autoCategorizeNewExpenses'),
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.AUTO_CATEGORIZE_SWITCH,
                onToggle: (value: boolean) => setPolicyAutoCategorizeNewExpenses(policyId, value, getReviewWorkspaceSettingsTaskCompletion()),
                disabled: isAutoCategorizeToggleLocked,
            },
        });
    }
    if (canWriteCategories && !!policy?.glCodes) {
        menuItems.push({
            text: translate('workspace.categories.showCategoryGLCodes'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.MORE_MENU_SHOW_GL_CODES,
            value: CONST.POLICY.SECONDARY_ACTIONS.SETTINGS,
            shouldCloseModalOnSelect: false,
            onSelected: () => setPolicyShowCategoryGLCodes(policyId, !(policy?.showCategoryGLCodes ?? false)),
            numberOfLinesTitle: 0,
            shouldIgnoreCompactStyle: true,
            innerContainerStyle: styles.alignItemsCenter,
            titleStyle: [styles.textLabel, styles.fontWeightNormal],
            pendingAction: policy?.pendingFields?.showCategoryGLCodes,
            errors: policy?.errorFields?.showCategoryGLCodes,
            onCloseError: () => clearPolicyErrorField(policyId, 'showCategoryGLCodes'),
            switchProps: {
                isOn: policy?.showCategoryGLCodes ?? false,
                accessibilityLabel: translate('workspace.categories.showCategoryGLCodes'),
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SHOW_GL_CODES_SWITCH,
                onToggle: (value: boolean) => setPolicyShowCategoryGLCodes(policyId, value),
                disabled: !policy?.areCategoriesEnabled,
            },
        });
    }
    if (canWriteCategories && !policyHasAccountingConnections) {
        menuItems.push({
            icon: icons.Table,
            text: translate('spreadsheet.importSpreadsheet'),
            onSelected: navigateToImportSpreadsheet,
            value: CONST.POLICY.SECONDARY_ACTIONS.IMPORT_SPREADSHEET,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.MORE_MENU_IMPORT_SPREADSHEET,
            // Group the toggle rows apart from the spreadsheet actions.
            addSeparatorBefore: true,
        });
    }
    if (hasVisibleCategories) {
        menuItems.push({
            icon: icons.Download,
            text: translate('spreadsheet.downloadCSV'),
            onSelected: () => {
                if (isOffline) {
                    showOfflineModal();
                    return;
                }
                close(() => {
                    downloadCategoriesCSV(policyId, showDownloadErrorModal, translate);
                });
            },
            value: CONST.POLICY.SECONDARY_ACTIONS.DOWNLOAD_CSV,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.MORE_MENU_DOWNLOAD_CSV,
        });
    }
    const secondaryActions = menuItems;

    const getBulkActionOptions = () => {
        const options: Array<DropdownOption<DeepValueOf<typeof CONST.POLICY.BULK_ACTION_TYPES>>> = [];
        const isThereAnyAccountingConnection = Object.keys(policy?.connections ?? {}).length !== 0;
        const selectedCategoriesObject = selectedCategoryKeys.map((key) => policyCategories?.[key]);

        if (canWriteCategories) {
            if (!isThereAnyAccountingConnection) {
                options.push({
                    icon: icons.Trashcan,
                    text: translate(selectedCategoryKeys.length === 1 ? 'workspace.categories.deleteCategory' : 'workspace.categories.deleteCategories'),
                    value: CONST.POLICY.BULK_ACTION_TYPES.DELETE,
                    sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.BULK_ACTIONS_DELETE,
                    shouldSkipFocusRestore: true,
                    onSelected: async () => {
                        if (isDisablingOrDeletingLastEnabledCategory(policy, policyCategories, selectedCategoriesObject)) {
                            showCannotDeleteOrDisableLastCategoryModal();
                            return;
                        }

                        const {action} = await showConfirmModal({
                            title: translate(selectedCategoryKeys.length === 1 ? 'workspace.categories.deleteCategory' : 'workspace.categories.deleteCategories'),
                            prompt: translate(selectedCategoryKeys.length === 1 ? 'workspace.categories.deleteCategoryPrompt' : 'workspace.categories.deleteCategoriesPrompt'),
                            confirmText: translate('common.delete'),
                            cancelText: translate('common.cancel'),
                            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                        });
                        if (action === ModalActions.CONFIRM) {
                            handleDeleteCategories();
                        }
                    },
                });
            }

            const enabledCategories = selectedCategoryKeys.filter((categoryName) => policyCategories?.[categoryName]?.enabled);
            if (enabledCategories.length > 0) {
                const categoriesToDisable = selectedCategoryKeys
                    .filter((categoryName) => policyCategories?.[categoryName]?.enabled)
                    .reduce<Record<string, {name: string; enabled: boolean}>>((acc, categoryName) => {
                        acc[categoryName] = {
                            name: categoryName,
                            enabled: false,
                        };
                        return acc;
                    }, {});
                const isDisablingLastEnabledCategory = isDisablingOrDeletingLastEnabledCategory(policy, policyCategories, selectedCategoriesObject);

                // Only Control supports category visibility per member; an empty list skips this guard and preserves normal focus restoration on Collect.
                const membersWithoutVisibleCategories = isControlPolicy(policy) ? getMembersWithoutVisibleCategories(policyCategories, enabledCategories, policyMemberAccountIDs) : [];
                options.push({
                    icon: icons.Close,
                    text: translate(enabledCategories.length === 1 ? 'workspace.categories.disableCategory' : 'workspace.categories.disableCategories'),
                    value: CONST.POLICY.BULK_ACTION_TYPES.DISABLE,
                    sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.BULK_ACTIONS.DISABLE,
                    shouldSkipFocusRestore: isDisablingLastEnabledCategory || membersWithoutVisibleCategories.length > 0,
                    onSelected: () => {
                        if (isDisablingLastEnabledCategory) {
                            showCannotDeleteOrDisableLastCategoryModal();
                            return;
                        }
                        if (membersWithoutVisibleCategories.length > 0) {
                            showMembersNeedCategoryModal(membersWithoutVisibleCategories, enabledCategories);
                            return;
                        }
                        clearTableSelection();
                        setWorkspaceCategoryEnabled({
                            isVendorMatchingBetaEnabled,
                            policyData,
                            categoriesToUpdate: categoriesToDisable,
                            isSetupCategoriesTaskParentReportArchived: isSetupCategoryTaskParentReportArchived,
                            setupCategoryTaskReport,
                            setupCategoryTaskParentReport,
                            currentUserAccountID: currentUserPersonalDetails.accountID,
                            hasOutstandingChildTask,
                            parentReportAction,
                            setupCategoriesAndTagsTaskReport,
                            setupCategoriesAndTagsTaskParentReport,
                            isSetupCategoriesAndTagsTaskParentReportArchived,
                            setupCategoriesAndTagsHasOutstandingChildTask,
                            setupCategoriesAndTagsParentReportAction,
                            policyHasTags,
                            reviewWorkspaceSettingsTaskData: getReviewWorkspaceSettingsTaskCompletion(),
                        });
                    },
                });
            }

            const disabledCategories = selectedCategoryKeys.filter((categoryName) => !policyCategories?.[categoryName]?.enabled);
            if (disabledCategories.length > 0) {
                const categoriesToEnable = selectedCategoryKeys
                    .filter((categoryName) => !policyCategories?.[categoryName]?.enabled)
                    .reduce<Record<string, {name: string; enabled: boolean}>>((acc, categoryName) => {
                        acc[categoryName] = {
                            name: categoryName,
                            enabled: true,
                        };
                        return acc;
                    }, {});
                options.push({
                    icon: icons.Checkmark,
                    text: translate(disabledCategories.length === 1 ? 'workspace.categories.enableCategory' : 'workspace.categories.enableCategories'),
                    value: CONST.POLICY.BULK_ACTION_TYPES.ENABLE,
                    sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.BULK_ACTIONS.ENABLE,
                    onSelected: () => {
                        clearTableSelection();
                        setWorkspaceCategoryEnabled({
                            isVendorMatchingBetaEnabled,
                            policyData,
                            categoriesToUpdate: categoriesToEnable,
                            isSetupCategoriesTaskParentReportArchived: isSetupCategoryTaskParentReportArchived,
                            setupCategoryTaskReport,
                            setupCategoryTaskParentReport,
                            currentUserAccountID: currentUserPersonalDetails.accountID,
                            hasOutstandingChildTask,
                            parentReportAction,
                            setupCategoriesAndTagsTaskReport,
                            setupCategoriesAndTagsTaskParentReport,
                            isSetupCategoriesAndTagsTaskParentReportArchived,
                            setupCategoriesAndTagsHasOutstandingChildTask,
                            setupCategoriesAndTagsParentReportAction,
                            policyHasTags,
                            reviewWorkspaceSettingsTaskData: getReviewWorkspaceSettingsTaskCompletion(),
                        });
                    },
                });
            }

            // The server rejects visibility changes on disabled categories, so only the enabled ones are edited
            if (isPolicyAdmin(policy) && isControlPolicy(policy) && enabledCategories.length > 0) {
                options.push({
                    icon: icons.Eye,
                    text: translate('workspace.categories.editVisibility'),
                    value: CONST.POLICY.BULK_ACTION_TYPES.EDIT_VISIBILITY,
                    sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.BULK_ACTIONS_EDIT_VISIBILITY,
                    onSelected: () => {
                        setWorkspaceCategoriesSelectedForBulkEdit(policyId, enabledCategories);
                        Navigation.navigate(buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_CATEGORIES_BULK_VISIBLE_TO.path));
                    },
                });
            }
        }

        return options;
    };

    const getHeaderButtons = () => {
        if (!canWriteCategories && secondaryActions.length === 0) {
            return null;
        }

        // The floating bar over the table takes these actions wherever it fits, which is the full-width page and not
        // the RHP. The header keeps offering them everywhere the bar cannot go.
        if (canWriteCategories && shouldUseNarrowLayout && (isSmallScreenWidth ? canSelectMultiple : selectedCategoryKeys.length > 0)) {
            return (
                <ButtonWithDropdownMenu
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    onPress={() => null}
                    shouldAlwaysShowDropdownMenu
                    size={CONST.BUTTON_SIZE.MEDIUM}
                    customText={translate('workspace.common.selected', {count: selectedCategoryKeys.length})}
                    options={getBulkActionOptions()}
                    isSplitButton={false}
                    style={shouldDisplayButtonsInSeparateLine && [styles.flexGrow1, styles.mb3]}
                    isDisabled={!selectedCategoryKeys.length}
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.BULK_ACTIONS_DROPDOWN}
                    testID="WorkspaceCategoriesPage-header-dropdown-menu-button"
                />
            );
        }
        const shouldShowAddCategory = canWriteCategories && !policyHasAccountingConnections && hasVisibleCategories;
        return (
            <View style={[styles.flexRow, styles.gap2, shouldDisplayButtonsInSeparateLine && styles.mb3]}>
                {shouldShowAddCategory && (
                    <Button
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        onPress={navigateToCreateCategoryPage}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.ADD_BUTTON}
                        style={[shouldDisplayButtonsInSeparateLine && styles.flex1]}
                    >
                        <Button.Icon src={icons.Plus} />
                        <Button.Text>{translate('workspace.categories.addCategory')}</Button.Text>
                    </Button>
                )}
                {secondaryActions.length > 0 && (
                    <ButtonWithDropdownMenu
                        onPress={() => {}}
                        shouldAlwaysShowDropdownMenu
                        customText={translate('common.more')}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.MORE_DROPDOWN}
                        options={secondaryActions}
                        isSplitButton={false}
                        wrapperStyle={shouldShowAddCategory || !shouldDisplayButtonsInSeparateLine ? styles.flexGrow0 : styles.flexGrow1}
                    />
                )}
            </View>
        );
    };

    const isLoading = !isOffline && policyCategories === undefined;

    const selectionModeHeader = isMobileSelectionModeEnabled && shouldUseNarrowLayout;

    const headerContent = (
        <View style={[styles.ph5, styles.pb5, styles.pt3, shouldUseNarrowLayout ? styles.workspaceSectionMobile : styles.workspaceSection]}>
            {!hasSyncError && isConnectionVerified && currentConnectionName ? (
                <ImportedFromAccountingSoftware
                    policyID={policyId}
                    currentConnectionName={currentConnectionName}
                    connectedIntegration={connectedIntegration}
                    translatedText={translate('workspace.categories.importedFromAccountingSoftware')}
                />
            ) : (
                <Text style={[styles.textNormal, styles.colorMuted]}>{translate('workspace.categories.subtitle')}</Text>
            )}
        </View>
    );

    const subtitleText = !policyHasAccountingConnections ? (
        <Text style={[styles.textAlignCenter, styles.textSupporting, styles.textNormal]}>{translate('workspace.categories.emptyCategories.subtitle')}</Text>
    ) : (
        <View style={[styles.renderHTML, styles.textAlignCenter, styles.alignItemsCenter]}>
            <RenderHTML
                html={translate(
                    'workspace.categories.emptyCategories.subtitleWithAccounting',
                    `${environmentURL}/${ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyId, undefined, undefined, undefined, undefined, CONST.TAB.CONNECTIONS.ACCOUNTING)}`,
                    canWriteCategories,
                )}
            />
        </View>
    );

    const emptyStateButtons: EmptyStateButton[] | undefined = !policyHasAccountingConnections
        ? [
              {
                  icon: icons.Table,
                  buttonText: translate('common.import'),
                  buttonAction: navigateToImportSpreadsheet,
                  sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.EMPTY_STATE.IMPORT,
              },
              {
                  icon: icons.Plus,
                  buttonText: translate('workspace.categories.addCategory'),
                  buttonAction: navigateToCreateCategoryPage,
                  sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.EMPTY_STATE.ADD_CATEGORY,
                  buttonVariant: CONST.BUTTON_VARIANT.SUCCESS,
              },
          ]
        : undefined;

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyId}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CATEGORIES_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.CATEGORIES}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldEnableMaxHeight
                style={[styles.defaultModalContainer]}
                testID="WorkspaceCategoriesPage"
                shouldShowOfflineIndicatorInWideScreen
                offlineIndicatorStyle={styles.mtAuto}
            >
                <HeaderCentralPane
                    title={selectionModeHeader ? translate('common.selectMultiple') : translate('workspace.common.categories')}
                    isHeadline={!selectionModeHeader}
                    onBackButtonPress={() => {
                        if (isMobileSelectionModeEnabled) {
                            clearTableSelection();
                            turnOffMobileSelectionMode();
                            return;
                        }

                        if (backTo) {
                            Navigation.goBack(backTo);
                            return;
                        }

                        Navigation.goBack();
                    }}
                >
                    {!shouldDisplayButtonsInSeparateLine && getHeaderButtons()}
                </HeaderCentralPane>
                {shouldDisplayButtonsInSeparateLine && !!getHeaderButtons() && <View style={pageGutter}>{getHeaderButtons()}</View>}

                {(!hasVisibleCategories || isLoading) && headerContent}

                {isLoading && (
                    <ActivityIndicator
                        size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE}
                        style={[styles.flex1]}
                    />
                )}

                {!isLoading && (
                    <WorkspaceCategoriesTable
                        categories={categoryRows}
                        selectionEnabled={canWriteCategories}
                        selectedKeys={selectedCategoryKeys}
                        emptyStateSubtitleText={subtitleText}
                        emptyStateButtons={emptyStateButtons}
                        shouldShowGLCodeColumn={shouldShowGLCodeColumn}
                        shouldShowPayrollCodeColumn={shouldShowPayrollCodeColumn}
                        shouldShowApproverColumn={shouldShowApproverColumn}
                        onRowSelectionChange={setSelectedCategoryKeys}
                        headerComponent={hasVisibleCategories ? headerContent : undefined}
                        bulkActionOptions={canWriteCategories ? getBulkActionOptions() : undefined}
                    />
                )}
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default WorkspaceCategoriesPage;
