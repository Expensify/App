import ActivityIndicator from '@components/ActivityIndicator';
import Button from '@components/Button';
import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import EmployeesSeeTagsAsText from '@components/EmployeesSeeTagsAsText';
import HeaderCentralPane from '@components/Header/composed/HeaderCentralPane';
import ImportedFromAccountingSoftware from '@components/ImportedFromAccountingSoftware';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import RenderHTML from '@components/RenderHTML';
import ScreenWrapper from '@components/ScreenWrapper';
import type {WorkspaceTagTableRowData} from '@components/Tables/WorkspaceTagsTable';
import WorkspaceTagsTable from '@components/Tables/WorkspaceTagsTable';
import Text from '@components/Text';

import useAlertModals from '@hooks/useAlertModals';
import useCleanupSelectedOptions from '@hooks/useCleanupSelectedOptions';
import useConfirmModal from '@hooks/useConfirmModal';
import useEnvironment from '@hooks/useEnvironment';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useMembersNeedTagModal from '@hooks/useMembersNeedTagModal';
import useMobileSelectionMode from '@hooks/useMobileSelectionMode';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {usePersonalDetailsByLogins} from '@hooks/usePersonalDetailByLogin';
import usePolicyData from '@hooks/usePolicyData';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useScreenBoundDynamicRoute from '@hooks/useScreenBoundDynamicRoute';
import useSearchBackPress from '@hooks/useSearchBackPress';
import useShouldDisplayButtonsInSeparateLine from '@hooks/useShouldDisplayButtonsInSeparateLine';
import useThemeStyles from '@hooks/useThemeStyles';
import useWorkspaceDocumentTitle from '@hooks/useWorkspaceDocumentTitle';

import {isConnectionInProgress, isConnectionUnverified} from '@libs/actions/connections';
import {turnOffMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import {renameTagInline} from '@libs/actions/Policy/InlineEdit';
import {
    clearPolicyTagErrors,
    clearPolicyTagListErrors,
    deletePolicyTags,
    downloadMultiLevelTagsCSV,
    downloadTagsCSV,
    openPolicyTagsPage,
    setImportedSpreadsheetIsAppendingToExistingLists,
    setImportedSpreadsheetIsImportingMultiLevelTags,
    setPolicyShowTagGLCodes,
    setPolicyTagsRequired,
    setWorkspaceTagEnabled,
} from '@libs/actions/Policy/Tag';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {WorkspaceSplitNavigatorParamList} from '@libs/Navigation/types';
import {isDisablingOrDeletingLastEnabledTag, isMakingLastRequiredTagListOptional} from '@libs/OptionsListUtils';
import {
    arePolicyRulesEnabled,
    getCleanedTagName,
    getConnectedIntegration,
    getCountOfEnabledTagsOfList,
    getMembersWithoutVisibleTags,
    getTagApproverRule,
    getTagLists,
    hasAccountingConnections as hasAccountingConnectionsPolicyUtils,
    hasDependentTags as hasDependentTagsPolicyUtils,
    hasIndependentTags as hasIndependentTagsPolicyUtils,
    isControlPolicy,
    isMultiLevelTags as isMultiLevelTagsPolicyUtils,
    shouldShowSyncError,
} from '@libs/PolicyUtils';
import showInlineEditError from '@libs/showInlineEditError';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import {getCurrentAccountingIntegrationName} from '@pages/workspace/accounting/utils';

import {close} from '@userActions/Modal';
import {clearPolicyErrorField} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';
import type DeepValueOf from '@src/types/utils/DeepValueOf';

import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

import type {PolicyTag, PolicyTagList} from './types';

type WorkspaceTagsPageProps =
    | PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.TAGS>
    | PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.SETTINGS_TAGS.SETTINGS_TAGS_ROOT>;

// The pending-switch spinner exists to give feedback while a toggle's optimistic update blocks the JS thread,
// which is only noticeable on very large single-level tag lists. Below this size the toggle is effectively
// instant, so the spinner would just add visual noise — only show it once the list is large enough to lag.
const PENDING_SWITCH_TAG_COUNT_THRESHOLD = 5000;

function getPendingAction(policyTagList: PolicyTagList): PendingAction | undefined {
    if (!policyTagList) {
        return undefined;
    }
    return (policyTagList.pendingAction ?? Object.values(policyTagList.tags ?? {}).some((tag: PolicyTag) => tag.pendingAction)) ? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE : undefined;
}

/** Tag list names can repeat, so add the unique orderWeight to make each multi-level row key unique. */
function getTagListRowKey(policyTagList: PolicyTagList): string {
    return `${policyTagList.name}-${policyTagList.orderWeight}`;
}

function WorkspaceTagsPage({route}: WorkspaceTagsPageProps) {
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {pageGutter} = useLayoutSpacing();
    const styles = useThemeStyles();
    const {translate, formatPhoneNumber} = useLocalize();
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const {showConfirmModal} = useConfirmModal();
    const {showDownloadErrorModal} = useAlertModals();
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();
    const {backTo, policyID} = route.params;
    const policyData = usePolicyData(policyID);
    const {policy, tags: policyTags} = policyData;
    useWorkspaceDocumentTitle(policy?.name, 'workspace.common.tags');
    const isMobileSelectionModeEnabled = useMobileSelectionMode();
    const {environmentURL} = useEnvironment();
    const [connectionSyncProgress] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${policy?.id}`);
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policy?.id}`);
    // Only the approvers of the approval rules are read, so writes to other members' profiles skip this page
    const employeePersonalDetails = usePersonalDetailsByLogins((policy?.rules?.approvalRules ?? []).map((rule) => rule.approver).filter((email) => !!policy?.employeeList?.[email]));
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Gear', 'Table', 'Download', 'Plus', 'Trashcan', 'Close', 'Trashcan', 'Checkmark']);
    const buildDynamicRoute = useScreenBoundDynamicRoute();
    const {canWrite: canWriteTags, showReadOnlyModal} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.TAGS);
    const {policyMemberAccountIDs, showMembersNeedTagModal} = useMembersNeedTagModal(policyID);
    const fetchTags = () => {
        openPolicyTagsPage(policyID);
    };

    const [selectedTagKeys, setSelectedTagKeys] = useState<string[]>([]);

    const {isOffline} = useNetwork({onReconnect: fetchTags});

    useEffect(() => {
        fetchTags();
        // Fetch only on mount, useNetwork fetches again on reconnect
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const clearTableSelection = () => {
        setSelectedTagKeys((prevSelectedTagKeys) => (prevSelectedTagKeys.length > 0 ? [] : prevSelectedTagKeys));
    };

    useCleanupSelectedOptions(clearTableSelection);

    useSearchBackPress({
        onClearSelection: clearTableSelection,
        onNavigationCallBack: () => Navigation.goBack(backTo),
    });

    const shouldDisplayButtonsInSeparateLine = useShouldDisplayButtonsInSeparateLine();

    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const isIndirectTagUploadsBetaEnabled = isBetaEnabled(CONST.BETAS.INDIRECT_TAG_UPLOADS);
    const isSyncInProgress = isConnectionInProgress(connectionSyncProgress, policy);
    const syncingAccountingIntegration = CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES.find((connectionName) => connectionName === connectionSyncProgress?.connectionName);
    const hasSyncError = shouldShowSyncError(policy, isSyncInProgress, CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES);
    const connectedIntegration = getConnectedIntegration(policy) ?? syncingAccountingIntegration;
    const isConnectionVerified = connectedIntegration && !isConnectionUnverified(policy, connectedIntegration);
    const currentConnectionName = getCurrentAccountingIntegrationName(policy, translate);

    const [policyTagLists, isMultiLevelTags, hasDependentTags, hasIndependentTags] = [
        getTagLists(policyTags),
        isMultiLevelTagsPolicyUtils(policyTags),
        hasDependentTagsPolicyUtils(policy, policyTags),
        hasIndependentTagsPolicyUtils(policy, policyTags),
    ];

    // Multi-level tag rows only ever offered the Required bulk actions, and those moved to Rules, so selecting them
    // would open a dropdown with nothing in it.
    const isSelectionEnabled = canWriteTags && !hasDependentTags && !isMultiLevelTags;
    const canSelectMultiple = isSelectionEnabled && (shouldUseNarrowLayout ? isMobileSelectionModeEnabled : true);
    const isQuickSettingsFlow = route.name === SCREENS.SETTINGS_TAGS.SETTINGS_TAGS_ROOT;

    // Only single-level tags can be selected (see `isSelectionEnabled`), so only their tags are needed to update the selection.
    const singleLevelTags = policyTagLists.at(0)?.tags;

    const updateWorkspaceRequiresTag = (value: boolean, orderWeight: number) => {
        if (!canWriteTags) {
            showReadOnlyModal();
            return;
        }

        setPolicyTagsRequired(policyData, value, orderWeight, isVendorMatchingBetaEnabled);
    };

    useEffect(() => {
        if (selectedTagKeys.length === 0 || !canSelectMultiple) {
            return;
        }

        setSelectedTagKeys((prevSelectedTags) => {
            const newSelectedTags = [];

            // After a bulk delete every selected tag can be missing, so index renamed tags by their previous name once.
            // The first tag with a previous name wins, the same one Array.find would return.
            const renamedTagNameByPreviousName = new Map<string, string>();
            for (const [name, tag] of Object.entries(singleLevelTags ?? {})) {
                if (tag.previousTagName !== undefined && !renamedTagNameByPreviousName.has(tag.previousTagName)) {
                    renamedTagNameByPreviousName.set(tag.previousTagName, name);
                }
            }

            for (const tagName of prevSelectedTags) {
                const tagExists = singleLevelTags?.[tagName];
                if (!tagExists) {
                    const renamedTagName = renamedTagNameByPreviousName.get(tagName);
                    if (renamedTagName !== undefined) {
                        newSelectedTags.push(renamedTagName);
                        continue;
                    }
                }

                if (tagExists && tagExists.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
                    newSelectedTags.push(tagName);
                }
            }

            return newSelectedTags;
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [singleLevelTags]);

    useEffect(() => {
        if (!canWriteTags || !isMultiLevelTags || hasDependentTags) {
            return;
        }

        for (const policyTagList of policyTagLists) {
            const areTagsEnabled = !!Object.values(policyTagList?.tags ?? {}).some((tag) => tag.enabled);
            if (policyTagList.required && !areTagsEnabled) {
                updateWorkspaceRequiresTag(false, policyTagList.orderWeight);
            }
        }
    }, [canWriteTags, hasDependentTags, isMultiLevelTags, policyTagLists, updateWorkspaceRequiresTag]);

    const isControlPolicyWithWideLayout = !shouldUseNarrowLayout && isControlPolicy(policy);
    let tagApproverEmails;
    const approverEmails: Record<string, string> = {};
    if (isMultiLevelTags) {
        tagApproverEmails = approverEmails;
    } else {
        for (const tag of Object.values(policyTagLists?.at(0)?.tags ?? {})) {
            const approverEmail = getTagApproverRule(policy, tag.name)?.approver;
            if (approverEmail) {
                approverEmails[tag.name] = approverEmail;
            }
        }
        tagApproverEmails = approverEmails;
    }

    const shouldShowApproverColumn = isControlPolicyWithWideLayout && !isMultiLevelTags && arePolicyRulesEnabled(policy, policyCategories) && Object.keys(tagApproverEmails).length > 0;
    const updateWorkspaceTagEnabled = (value: boolean, tagName: string) => {
        if (!canWriteTags) {
            showReadOnlyModal();
            return;
        }

        setWorkspaceTagEnabled(policyData, {[tagName]: {name: tagName, enabled: value}}, 0, isVendorMatchingBetaEnabled, getReviewWorkspaceSettingsTaskCompletion());
    };

    const shouldShowGLCodeColumn = isControlPolicyWithWideLayout && !isMultiLevelTags && Object.values(policyTagLists?.at(0)?.tags ?? {}).some((tag) => !!tag['GL Code']);

    const showAllTagsDisabledWarning = () => {
        showConfirmModal({
            title: translate('workspace.tags.cannotDeleteOrDisableAllTags.title'),
            prompt: translate('workspace.tags.cannotDeleteOrDisableAllTags.description'),
            confirmText: translate('common.buttonConfirm'),
            shouldShowCancelButton: false,
        });
    };

    const handleTagEnabledToggle = (enabled: boolean, tag: PolicyTag) => {
        if (!canWriteTags) {
            showReadOnlyModal();
            return;
        }

        if (isDisablingOrDeletingLastEnabledTag(policyTagLists.at(0), [tag])) {
            showAllTagsDisabledWarning();
            return;
        }

        // Only Control supports tag visibility per member, and enabling a tag never leaves anyone without one.
        if (!enabled && isControlPolicy(policy)) {
            const tagList = policyTagLists.at(0);
            const membersWithoutVisibleTags = getMembersWithoutVisibleTags(tagList, [tag.name], policyMemberAccountIDs);
            if (membersWithoutVisibleTags.length > 0) {
                showMembersNeedTagModal(membersWithoutVisibleTags, [tag.name], tagList?.name ?? '');
                return;
            }
        }

        updateWorkspaceTagEnabled(enabled, tag.name);
    };

    const navigateToTagSettings = (tagValue: string, orderWeight?: number) => {
        if (orderWeight !== undefined) {
            Navigation.navigate(
                buildDynamicRoute(isQuickSettingsFlow ? DYNAMIC_ROUTES.SETTINGS_TAG_LIST_VIEW.getRoute(orderWeight) : DYNAMIC_ROUTES.WORKSPACE_TAG_LIST_VIEW.getRoute(orderWeight)),
            );
        } else {
            Navigation.navigate(
                isQuickSettingsFlow
                    ? buildDynamicRoute(DYNAMIC_ROUTES.SETTINGS_TAG_SETTINGS.getRoute(0, tagValue))
                    : buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_TAG_SETTINGS.getRoute(0, tagValue)),
            );
        }
    };

    const isSelectionModeActive = selectedTagKeys.length > 0 || isMobileSelectionModeEnabled;

    let tagRows: WorkspaceTagTableRowData[];
    if (isMultiLevelTags) {
        tagRows = policyTagLists.reduce<WorkspaceTagTableRowData[]>((acc, policyTagList) => {
            const isDisabled = policyTagList.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
            if (!isOffline && isDisabled) {
                return acc;
            }
            const areTagsEnabled = !!Object.values(policyTagList?.tags ?? {}).some((tag) => tag.enabled);
            const isSwitchDisabled = !policyTagList.required && !areTagsEnabled;
            const isSwitchEnabled = policyTagList.required && areTagsEnabled;
            const tagCount = Object.keys(policyTagList?.tags ?? {}).length;
            acc.push({
                keyForList: getTagListRowKey(policyTagList),
                value: policyTagList.name,
                name: getCleanedTagName(policyTagList.name),
                orderWeight: policyTagList.orderWeight,
                enabled: true,
                required: isSwitchEnabled,
                tagCount,
                disabled: isDisabled,
                isSelectionDisabled: isSwitchDisabled,
                isSwitchDisabled,
                pendingAction: getPendingAction(policyTagList),
                isLocked: !canWriteTags || isMakingLastRequiredTagListOptional(policy, policyTags, [policyTagList]),
                showEnabledSwitch: false,
                // Inline renaming targets single-level tags only; tag lists are renamed from their settings page.
                action: () => navigateToTagSettings(policyTagList.name, policyTagList.orderWeight),
                onClose: () => {},
            });
            return acc;
        }, []);
    } else {
        const firstTagList = policyTagLists.at(0);
        const enabledTagsCount = getCountOfEnabledTagsOfList(firstTagList?.tags);
        const isLastEnabledTagLocked = !!firstTagList?.required && enabledTagsCount === 1;
        const shouldShowPendingSwitch = Object.keys(firstTagList?.tags ?? {}).length > PENDING_SWITCH_TAG_COUNT_THRESHOLD;
        tagRows = Object.values(firstTagList?.tags ?? {}).reduce<WorkspaceTagTableRowData[]>((acc, tag) => {
            const isDisabled = tag.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
            if (!isOffline && isDisabled) {
                return acc;
            }
            const approverEmail = shouldShowApproverColumn ? tagApproverEmails[tag.name] : undefined;
            const approverPersonalDetail = employeePersonalDetails[approverEmail ?? ''];
            const {avatar: approverAvatar, displayName = approverEmail, accountID: approverAccountID} = approverPersonalDetail ?? {};
            const approverDisplayName = displayName ? formatPhoneNumber(displayName) : '';
            const isLastEnabledTagAndEnabled = isLastEnabledTagLocked && tag.enabled;
            acc.push({
                keyForList: tag.name,
                value: tag.name,
                name: getCleanedTagName(tag.name),
                enabled: tag.enabled,
                glCode: tag['GL Code'],
                approverAvatar,
                approverAccountID,
                approverDisplayName,
                disabled: isDisabled,
                errors: tag.errors ?? undefined,
                pendingAction: tag.pendingAction,
                pending: shouldShowPendingSwitch && tag.pendingFields?.enabled === CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                isLocked: !canWriteTags || isLastEnabledTagAndEnabled,
                showEnabledSwitch: true,
                canEditName: canWriteTags && !isSelectionModeActive,
                action: () => navigateToTagSettings(tag.name),
                onToggleEnabled: (enabled: boolean) => handleTagEnabledToggle(enabled, tag),
                onRenameName: (newName: string) =>
                    showInlineEditError(renameTagInline(translate, policyData, tag.name, newName, isVendorMatchingBetaEnabled, getReviewWorkspaceSettingsTaskCompletion())),
                onClose: () =>
                    clearPolicyTagErrors({
                        policyID,
                        tagName: tag.name,
                        tagListIndex: 0,
                        policyTags,
                    }),
            });
            return acc;
        }, []);
    }

    const tagRowsKeyedByName = tagRows.reduce<Record<string, WorkspaceTagTableRowData>>((acc, tag) => {
        acc[tag.value] = tag;
        return acc;
    }, {});

    const navigateToCustomTagName = () => {
        const orderWeight = policyTagLists.at(0)?.orderWeight ?? 0;
        Navigation.navigate(buildDynamicRoute(isQuickSettingsFlow ? DYNAMIC_ROUTES.SETTINGS_TAGS_EDIT.getRoute(orderWeight) : DYNAMIC_ROUTES.WORKSPACE_EDIT_TAGS.getRoute(orderWeight)));
    };

    const navigateToCreateTagPage = () => {
        Navigation.navigate(isQuickSettingsFlow ? buildDynamicRoute(DYNAMIC_ROUTES.SETTINGS_TAG_CREATE.path) : buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_TAG_CREATE.path));
    };

    const deleteTags = () => {
        deletePolicyTags(policyData, selectedTagKeys, isVendorMatchingBetaEnabled, getReviewWorkspaceSettingsTaskCompletion());

        clearTableSelection();
        if (isMobileSelectionModeEnabled && selectedTagKeys.length === Object.keys(policyTagLists.at(0)?.tags ?? {}).length) {
            turnOffMobileSelectionMode();
        }
    };

    const isLoading = !isOffline && policyTags === undefined;
    const hasVisibleTags = tagRows.some((tag) => tag.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || isOffline);

    const navigateToImportSpreadsheet = () => {
        if (isOffline) {
            showConfirmModal({
                title: translate('common.youAppearToBeOffline'),
                prompt: translate('common.thisFeatureRequiresInternet'),
                confirmText: translate('common.buttonConfirm'),
                shouldShowCancelButton: false,
                shouldHandleNavigationBack: true,
            });
            return;
        }
        Navigation.navigate(
            isQuickSettingsFlow
                ? ROUTES.SETTINGS_TAGS_IMPORT.getRoute(policyID, ROUTES.SETTINGS_TAGS_ROOT.getRoute(policyID, backTo))
                : ROUTES.WORKSPACE_TAGS_IMPORT_OPTIONS.getRoute(policyID),
        );
    };

    const navigateToAppendCustomTagList = () => {
        if (isOffline) {
            showConfirmModal({
                title: translate('common.youAppearToBeOffline'),
                prompt: translate('common.thisFeatureRequiresInternet'),
                confirmText: translate('common.buttonConfirm'),
                shouldShowCancelButton: false,
                shouldHandleNavigationBack: true,
            });
            return;
        }
        // Appending keeps the accounting connection tag lists, so we skip the import options page and its override warnings
        setImportedSpreadsheetIsImportingMultiLevelTags(true);
        setImportedSpreadsheetIsAppendingToExistingLists(true);
        Navigation.navigate(buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_TAGS_IMPORT.path));
    };

    const hasAccountingConnections = hasAccountingConnectionsPolicyUtils(policy);
    // Same as Classic, a custom tag list can only be appended to single-level or independent multi-level tags
    const shouldShowAppendCustomTagList = canWriteTags && hasAccountingConnections && isIndirectTagUploadsBetaEnabled && !isQuickSettingsFlow && (!isMultiLevelTags || hasIndependentTags);
    const menuItems = [];
    // The former Settings page's rows are surfaced directly in this menu (the dedicated Settings page was removed).
    if (canWriteTags && !isMultiLevelTags) {
        menuItems.push({
            // Match the design: the "Custom tag name" label is the small gray description on top, the tag list name is the regular-weight title below.
            text: policyTagLists.at(0)?.name ?? '',
            description: translate('workspace.tags.customTagName'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.TAGS.MORE_MENU_CUSTOM_TAG_NAME,
            shouldShowDescriptionOnTop: true,
            titleStyle: styles.fontWeightNormal,
            onSelected: navigateToCustomTagName,
            shouldShowRightIcon: true,
            shouldIgnoreCompactStyle: true,
            value: CONST.POLICY.SECONDARY_ACTIONS.SETTINGS,
            pendingAction: policyTags?.[policyTagLists.at(0)?.name ?? '']?.pendingAction,
            errors: policyTags?.[policyTagLists.at(0)?.name ?? '']?.errors,
            onCloseError: () =>
                clearPolicyTagListErrors({
                    policyID,
                    tagListIndex: policyTagLists.at(0)?.orderWeight ?? 0,
                    policyTags,
                }),
        });
    }
    if (canWriteTags && !!policy?.glCodes) {
        menuItems.push({
            text: translate('workspace.tags.showTagGLCodes'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.TAGS.MORE_MENU_SHOW_GL_CODES,
            value: CONST.POLICY.SECONDARY_ACTIONS.SETTINGS,
            // Selecting the row (click or Enter) toggles it; the Switch is a display-only indicator. Keep the menu open on select.
            shouldCloseModalOnSelect: false,
            onSelected: () => setPolicyShowTagGLCodes(policyID, !(policy?.showTagGLCodes ?? false), policy?.showTagGLCodes),
            shouldIgnoreCompactStyle: true,
            // Let the label wrap fully and keep the Switch centered against it on narrow screens.
            numberOfLinesTitle: 0,
            innerContainerStyle: styles.alignItemsCenter,
            titleStyle: [styles.textLabel, styles.fontWeightNormal],
            pendingAction: policy?.pendingFields?.showTagGLCodes,
            errors: policy?.errorFields?.showTagGLCodes,
            onCloseError: () => clearPolicyErrorField(policyID, 'showTagGLCodes'),
            switchProps: {
                isOn: policy?.showTagGLCodes ?? false,
                accessibilityLabel: translate('workspace.tags.showTagGLCodes'),
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.TAGS.SHOW_GL_CODES_SWITCH,
                onToggle: (value: boolean) => setPolicyShowTagGLCodes(policyID, value, policy?.showTagGLCodes),
                disabled: !policy?.areTagsEnabled,
            },
        });
    }
    if (canWriteTags && !hasAccountingConnections) {
        menuItems.push({
            icon: expensifyIcons.Table,
            text: translate('spreadsheet.importSpreadsheet'),
            onSelected: navigateToImportSpreadsheet,
            value: CONST.POLICY.SECONDARY_ACTIONS.IMPORT_SPREADSHEET,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.TAGS.MORE_MENU_IMPORT_SPREADSHEET,
            // Group the settings rows apart from the spreadsheet actions.
            addSeparatorBefore: true,
        });
    }
    if (shouldShowAppendCustomTagList) {
        menuItems.push({
            icon: expensifyIcons.Table,
            text: translate('workspace.tags.appendCustomTagList'),
            onSelected: navigateToAppendCustomTagList,
            value: CONST.POLICY.SECONDARY_ACTIONS.APPEND_CUSTOM_TAG_LIST,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.TAGS.MORE_MENU_APPEND_CUSTOM_TAG_LIST,
        });
    }
    if (hasVisibleTags) {
        menuItems.push({
            icon: expensifyIcons.Download,
            text: translate('spreadsheet.downloadCSV'),
            onSelected: () => {
                if (isOffline) {
                    showConfirmModal({
                        title: translate('common.youAppearToBeOffline'),
                        prompt: translate('common.thisFeatureRequiresInternet'),
                        confirmText: translate('common.buttonConfirm'),
                        shouldShowCancelButton: false,
                        shouldHandleNavigationBack: true,
                    });
                    return;
                }
                close(() => {
                    if (isMultiLevelTags) {
                        downloadMultiLevelTagsCSV(policyID, showDownloadErrorModal, hasDependentTags, translate);
                    } else {
                        downloadTagsCSV(policyID, showDownloadErrorModal, translate);
                    }
                });
            },
            value: CONST.POLICY.SECONDARY_ACTIONS.DOWNLOAD_CSV,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.TAGS.MORE_MENU_DOWNLOAD_CSV,
        });
    }
    const secondaryActions = menuItems;

    const getBulkActionOptions = () => {
        const selectedTagsObject = selectedTagKeys.map((key) => policyTagLists.at(0)?.tags?.[key]);

        const options: Array<DropdownOption<DeepValueOf<typeof CONST.POLICY.BULK_ACTION_TYPES>>> = [];

        if (!hasAccountingConnections && !isMultiLevelTags) {
            options.push({
                icon: expensifyIcons.Trashcan,
                text: translate(selectedTagKeys.length === 1 ? 'workspace.tags.deleteTag' : 'workspace.tags.deleteTags'),
                value: CONST.POLICY.BULK_ACTION_TYPES.DELETE,
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.TAGS.BULK_ACTIONS_DELETE,
                shouldSkipFocusRestore: true,
                onSelected: async () => {
                    if (isDisablingOrDeletingLastEnabledTag(policyTagLists.at(0), selectedTagsObject)) {
                        showConfirmModal({
                            title: translate('workspace.tags.cannotDeleteOrDisableAllTags.title'),
                            prompt: translate('workspace.tags.cannotDeleteOrDisableAllTags.description'),
                            confirmText: translate('common.buttonConfirm'),
                            shouldShowCancelButton: false,
                        });
                        return;
                    }

                    const {action} = await showConfirmModal({
                        title: translate(selectedTagKeys.length === 1 ? 'workspace.tags.deleteTag' : 'workspace.tags.deleteTags'),
                        prompt: translate(selectedTagKeys.length === 1 ? 'workspace.tags.deleteTagConfirmation' : 'workspace.tags.deleteTagsConfirmation'),
                        confirmText: translate('common.delete'),
                        cancelText: translate('common.cancel'),
                        buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                    });
                    if (action === ModalActions.CONFIRM) {
                        deleteTags();
                    }
                },
            });
        }

        let enabledTagCount = 0;
        const tagsToDisable: Record<string, {name: string; enabled: boolean}> = {};
        let disabledTagCount = 0;
        const tagsToEnable: Record<string, {name: string; enabled: boolean}> = {};
        for (const tagName of selectedTagKeys) {
            if (tagRowsKeyedByName[tagName]?.enabled) {
                enabledTagCount++;
                tagsToDisable[tagName] = {
                    name: tagName,
                    enabled: false,
                };
            } else {
                disabledTagCount++;
                tagsToEnable[tagName] = {
                    name: tagName,
                    enabled: true,
                };
            }
        }

        if (enabledTagCount > 0 && !isMultiLevelTags) {
            const isDisablingLastEnabledTag = isDisablingOrDeletingLastEnabledTag(policyTagLists.at(0), selectedTagsObject);
            const tagNamesToDisable = Object.keys(tagsToDisable);
            // Only Control supports tag visibility per member; an empty list skips this guard and keeps the normal focus restoration.
            const membersWithoutVisibleTags = isControlPolicy(policy) ? getMembersWithoutVisibleTags(policyTagLists.at(0), tagNamesToDisable, policyMemberAccountIDs) : [];
            options.push({
                icon: expensifyIcons.Close,
                text: translate(enabledTagCount === 1 ? 'workspace.tags.disableTag' : 'workspace.tags.disableTags'),
                value: CONST.POLICY.BULK_ACTION_TYPES.DISABLE,
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.TAGS.BULK_ACTIONS.DISABLE,
                shouldSkipFocusRestore: isDisablingLastEnabledTag || membersWithoutVisibleTags.length > 0,
                onSelected: () => {
                    if (isDisablingLastEnabledTag) {
                        showConfirmModal({
                            title: translate('workspace.tags.cannotDeleteOrDisableAllTags.title'),
                            prompt: translate('workspace.tags.cannotDeleteOrDisableAllTags.description'),
                            confirmText: translate('common.buttonConfirm'),
                            shouldShowCancelButton: false,
                        });
                        return;
                    }
                    if (membersWithoutVisibleTags.length > 0) {
                        showMembersNeedTagModal(membersWithoutVisibleTags, tagNamesToDisable, policyTagLists.at(0)?.name ?? '');
                        return;
                    }
                    clearTableSelection();

                    // Disable the selected tags
                    setWorkspaceTagEnabled(policyData, tagsToDisable, 0, isVendorMatchingBetaEnabled, getReviewWorkspaceSettingsTaskCompletion());
                },
            });
        }

        if (disabledTagCount > 0 && !isMultiLevelTags) {
            options.push({
                icon: expensifyIcons.Checkmark,
                text: translate(disabledTagCount === 1 ? 'workspace.tags.enableTag' : 'workspace.tags.enableTags'),
                value: CONST.POLICY.BULK_ACTION_TYPES.ENABLE,
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.TAGS.BULK_ACTIONS.ENABLE,
                onSelected: () => {
                    clearTableSelection();
                    setWorkspaceTagEnabled(policyData, tagsToEnable, 0, isVendorMatchingBetaEnabled, getReviewWorkspaceSettingsTaskCompletion());
                },
            });
        }

        return options;
    };

    const getHeaderButtons = () => {
        if (!canWriteTags && secondaryActions.length === 0) {
            return null;
        }

        // The wide layout offers these actions in the floating bar over the table instead, so its header keeps the
        // page's own buttons no matter what is selected.
        if (!canWriteTags || !isSelectionEnabled || !shouldUseNarrowLayout || !isMobileSelectionModeEnabled) {
            const hasPrimaryActions = canWriteTags && !hasAccountingConnections && !isMultiLevelTags && hasVisibleTags;
            return (
                <View style={[styles.flexRow, styles.gap2, shouldDisplayButtonsInSeparateLine && styles.mb3]}>
                    {hasPrimaryActions && (
                        <Button
                            variant={CONST.BUTTON_VARIANT.SUCCESS}
                            onPress={navigateToCreateTagPage}
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAGS.ADD_BUTTON}
                            style={[shouldDisplayButtonsInSeparateLine && styles.flex1]}
                        >
                            <Button.Icon src={expensifyIcons.Plus} />
                            <Button.Text>{translate('workspace.tags.addTag')}</Button.Text>
                        </Button>
                    )}
                    {secondaryActions.length > 0 && (
                        <ButtonWithDropdownMenu
                            onPress={() => {}}
                            shouldAlwaysShowDropdownMenu
                            customText={translate('common.more')}
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAGS.MORE_DROPDOWN}
                            options={secondaryActions}
                            isSplitButton={false}
                            wrapperStyle={hasPrimaryActions || !shouldDisplayButtonsInSeparateLine ? styles.flexGrow0 : styles.flexGrow1}
                        />
                    )}
                </View>
            );
        }

        return (
            <ButtonWithDropdownMenu
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                onPress={() => null}
                shouldAlwaysShowDropdownMenu
                isSplitButton={false}
                size={CONST.BUTTON_SIZE.MEDIUM}
                customText={translate('workspace.common.selected', {count: selectedTagKeys.length})}
                options={getBulkActionOptions()}
                style={shouldDisplayButtonsInSeparateLine && [styles.flexGrow1, styles.mb3]}
                isDisabled={!selectedTagKeys.length}
                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAGS.BULK_ACTIONS_DROPDOWN}
                testID="WorkspaceTagsPage-header-dropdown-menu-button"
            />
        );
    };

    const selectionModeHeader = isMobileSelectionModeEnabled && shouldUseNarrowLayout;

    const getHeaderSubtitle = () => {
        if (!hasSyncError && isConnectionVerified && currentConnectionName) {
            return (
                <ImportedFromAccountingSoftware
                    policyID={policyID}
                    currentConnectionName={currentConnectionName}
                    connectedIntegration={connectedIntegration}
                    translatedText={translate('workspace.tags.importedFromAccountingSoftware')}
                    customTagName={policyTagLists.at(0)?.name ?? ''}
                    shouldShow={!hasDependentTags && !hasIndependentTags}
                />
            );
        }

        if (!hasDependentTags && !hasIndependentTags && !!policyTagLists.at(0)?.name) {
            return (
                <Text style={[styles.textNormal, styles.colorMuted]}>
                    <EmployeesSeeTagsAsText customTagName={policyTagLists.at(0)?.name ?? ''} />
                </Text>
            );
        }

        const importSpreadsheetURL = isQuickSettingsFlow
            ? `${environmentURL}/${ROUTES.SETTINGS_TAGS_IMPORT.getRoute(policyID, ROUTES.SETTINGS_TAGS_ROOT.getRoute(policyID, backTo))}`
            : `${environmentURL}/${ROUTES.WORKSPACE_TAGS_IMPORT_OPTIONS.getRoute(policyID)}`;
        let subtitleHTML = `<muted-text>${translate('workspace.tags.subtitle')}</muted-text>`;
        if (hasDependentTags) {
            subtitleHTML = translate('workspace.tags.subtitleWithDependentTags', importSpreadsheetURL, canWriteTags);
        }

        return (
            <View style={[styles.flexRow, styles.renderHTML]}>
                <RenderHTML html={subtitleHTML} />
            </View>
        );
    };

    const headerContent = <View style={[styles.ph5, styles.pb5, styles.pt3, shouldUseNarrowLayout && styles.workspaceSectionMobile]}>{getHeaderSubtitle()}</View>;

    const emptyTagsSubtitle = hasAccountingConnections
        ? translate(
              'workspace.tags.emptyTags.subtitleWithAccounting',
              `${environmentURL}/${ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID, undefined, undefined, undefined, undefined, CONST.TAB.CONNECTIONS.ACCOUNTING)}`,
              canWriteTags,
          )
        : translate('workspace.tags.emptyTags.subtitleHTML');
    const subtitleText = (
        <View style={[styles.renderHTML, styles.textAlignCenter, styles.alignItemsCenter]}>
            <RenderHTML html={emptyTagsSubtitle} />
        </View>
    );

    const tagsTableEmptyState = {
        title: translate('workspace.tags.emptyTags.title'),
        subtitleText,
        headerStyles: styles.emptyStateCardIllustrationContainer,
        buttons:
            canWriteTags && !hasAccountingConnections
                ? [
                      {
                          icon: expensifyIcons.Table,
                          buttonText: translate('common.import'),
                          buttonAction: navigateToImportSpreadsheet,
                          sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.TAGS.EMPTY_STATE.IMPORT,
                      },
                      {
                          buttonVariant: CONST.BUTTON_VARIANT.SUCCESS,
                          buttonAction: navigateToCreateTagPage,
                          sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.TAGS.EMPTY_STATE.ADD_TAG,
                          icon: expensifyIcons.Plus,
                          buttonText: translate('workspace.tags.addTag'),
                      },
                  ]
                : undefined,
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_TAGS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.TAGS}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldEnableMaxHeight
                style={[styles.defaultModalContainer]}
                testID="WorkspaceTagsPage"
                shouldShowOfflineIndicatorInWideScreen
                offlineIndicatorStyle={styles.mtAuto}
            >
                <HeaderCentralPane
                    title={translate(selectionModeHeader ? 'common.selectMultiple' : 'workspace.common.tags')}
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
                {(!hasVisibleTags || isLoading) && headerContent}
                {isLoading && (
                    <ActivityIndicator
                        size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE}
                        style={[styles.flex1]}
                    />
                )}
                {!isLoading && (
                    <WorkspaceTagsTable
                        tags={tagRows}
                        selectionEnabled={isSelectionEnabled}
                        selectedKeys={selectedTagKeys}
                        isMultiLevelTags={isMultiLevelTags}
                        hasDependentTags={hasDependentTags}
                        shouldShowApproverColumn={shouldShowApproverColumn}
                        shouldShowGLCodeColumn={shouldShowGLCodeColumn}
                        emptyState={tagsTableEmptyState}
                        onRowSelectionChange={setSelectedTagKeys}
                        headerComponent={hasVisibleTags ? headerContent : undefined}
                        bulkActionOptions={canWriteTags && isSelectionEnabled ? getBulkActionOptions() : undefined}
                    />
                )}
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default WorkspaceTagsPage;
