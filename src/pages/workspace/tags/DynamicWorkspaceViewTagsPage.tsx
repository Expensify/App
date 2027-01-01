import ActivityIndicator from '@components/ActivityIndicator';
import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ScreenWrapper from '@components/ScreenWrapper';
import type {WorkspaceTagTableRowData} from '@components/Tables/WorkspaceTagsTable';
import WorkspaceViewTagsTable from '@components/Tables/WorkspaceViewTagsTable';

import useConfirmModal from '@hooks/useConfirmModal';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useFilteredSelection from '@hooks/useFilteredSelection';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useMembersNeedTagModal from '@hooks/useMembersNeedTagModal';
import useMobileSelectionMode from '@hooks/useMobileSelectionMode';
import useNetwork from '@hooks/useNetwork';
import usePermissions from '@hooks/usePermissions';
import usePolicyData from '@hooks/usePolicyData';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useScreenBoundDynamicRoute from '@hooks/useScreenBoundDynamicRoute';
import useSearchBackPress from '@hooks/useSearchBackPress';
import useShouldDisplayButtonsInSeparateLine from '@hooks/useShouldDisplayButtonsInSeparateLine';
import useThemeStyles from '@hooks/useThemeStyles';

import {turnOffMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import {clearPolicyTagErrors, clearPolicyTagListErrors, deletePolicyTags, openPolicyTagsPage, setPolicyTagsRequired, setWorkspaceTagEnabled} from '@libs/actions/Policy/Tag';
import appendParentTagsFilter from '@libs/Navigation/helpers/dynamicRoutesUtils/appendParentTagsFilter';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {isDisablingOrDeletingLastEnabledTag} from '@libs/OptionsListUtils';
import {
    getCleanedTagName,
    getCountOfEnabledTagsOfList,
    getMembersWithoutVisibleTags,
    getTagListEntryByOrderWeight,
    hasDependentTags as hasDependentTagsPolicyUtils,
    isControlPolicy,
    isMultiLevelTags as isMultiLevelTagsPolicyUtils,
} from '@libs/PolicyUtils';

import type {SettingsNavigatorParamList} from '@navigation/types';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {PolicyTag} from '@src/types/onyx';
import type DeepValueOf from '@src/types/utils/DeepValueOf';

import type {ComponentRef} from 'react';

import {useIsFocused} from '@react-navigation/native';
import React, {useEffect, useRef} from 'react';
import {View} from 'react-native';

type DynamicWorkspaceViewTagsProps =
    | PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DYNAMIC_TAG_LIST_VIEW>
    | PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS_TAGS.DYNAMIC_SETTINGS_TAG_LIST_VIEW>;

function DynamicWorkspaceViewTagsPage({route}: DynamicWorkspaceViewTagsProps) {
    const {policyID, orderWeight: orderWeightParam} = route.params;
    const orderWeight = Number(orderWeightParam);

    // We need to use isSmallScreenWidth instead of shouldUseNarrowLayout for the small screen selection mode
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth} = useResponsiveLayout();
    const shouldDisplayButtonsInSeparateLine = useShouldDisplayButtonsInSeparateLine();
    const styles = useThemeStyles();
    const buildDynamicRoute = useScreenBoundDynamicRoute();
    const {pageGutter} = useLayoutSpacing();
    const icons = useMemoizedLazyExpensifyIcons(['Close', 'Checkmark', 'Trashcan']);
    const {translate} = useLocalize();
    const {isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const {showConfirmModal} = useConfirmModal();
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();
    const dropdownButtonRef = useRef<ComponentRef<typeof View>>(null);
    const isFocused = useIsFocused();
    const policyData = usePolicyData(policyID);
    const {policy, tags: policyTags} = policyData;
    const isMobileSelectionModeEnabled = useMobileSelectionMode();
    const currentPolicyTag = getTagListEntryByOrderWeight(policyTags, orderWeight)?.[1];
    const currentTagListName = currentPolicyTag?.name ?? '';
    const hasDependentTags = hasDependentTagsPolicyUtils(policy, policyTags);
    const isMultiLevelTags = isMultiLevelTagsPolicyUtils(policyTags);
    const {canWrite: canWriteTags, showReadOnlyModal} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.TAGS);
    const {policyMemberAccountIDs, showMembersNeedTagModal} = useMembersNeedTagModal(policyID);
    const isQuickSettingsFlow = route.name === SCREENS.SETTINGS_TAGS.DYNAMIC_SETTINGS_TAG_LIST_VIEW;
    const backPath = useDynamicBackPath(isQuickSettingsFlow ? DYNAMIC_ROUTES.SETTINGS_TAG_LIST_VIEW.path : DYNAMIC_ROUTES.WORKSPACE_TAG_LIST_VIEW.path);
    const fetchTags = () => {
        openPolicyTagsPage(policyID);
    };

    const filterFunction = (tag: PolicyTag | undefined) => !!tag && tag.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;

    const [selectedTags, setSelectedTags] = useFilteredSelection(currentPolicyTag?.tags, filterFunction);

    const {isOffline} = useNetwork({onReconnect: fetchTags});

    useEffect(() => {
        if (isFocused) {
            return;
        }

        return () => {
            turnOffMobileSelectionMode();
        };
    }, [isFocused]);

    useSearchBackPress({
        onClearSelection: () => {
            setSelectedTags([]);
        },
        onNavigationCallBack: () => Navigation.goBack(backPath),
    });

    const updateWorkspaceTagEnabled = (value: boolean, tagName: string) => {
        if (!canWriteTags) {
            showReadOnlyModal();
            return;
        }

        setWorkspaceTagEnabled(policyData, {[tagName]: {name: tagName, enabled: value}}, orderWeight, isVendorMatchingBetaEnabled, getReviewWorkspaceSettingsTaskCompletion());
    };

    const navigateToTagSettings = (tag: PolicyTag) => {
        if (!canWriteTags) {
            return;
        }

        const parentTagsFilter = tag?.rules?.parentTagsFilter ?? tag?.parentTagsFilter;
        const tagSettingsSuffix = appendParentTagsFilter(DYNAMIC_ROUTES.WORKSPACE_TAG_SETTINGS.getRoute(orderWeight, tag.name), parentTagsFilter);
        const settingsTagSettingsSuffix = appendParentTagsFilter(DYNAMIC_ROUTES.SETTINGS_TAG_SETTINGS.getRoute(orderWeight, tag.name), parentTagsFilter);

        Navigation.navigate(isQuickSettingsFlow ? createDynamicRoute(settingsTagSettingsSuffix) : createDynamicRoute(tagSettingsSuffix));
    };

    const enabledTagsCount = getCountOfEnabledTagsOfList(currentPolicyTag?.tags);
    const tagRows: WorkspaceTagTableRowData[] = Object.values(currentPolicyTag?.tags ?? {}).reduce<WorkspaceTagTableRowData[]>((acc, tag) => {
        const isDisabled = tag.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
        if (!isOffline && isDisabled) {
            return acc;
        }
        const isDisablingLastEnabledTag = isDisablingOrDeletingLastEnabledTag(currentPolicyTag, [tag], enabledTagsCount);
        acc.push({
            keyForList: hasDependentTags ? `${tag.name}-${tag.rules?.parentTagsFilter ?? ''}` : tag.name,
            value: tag.name,
            name: hasDependentTags ? tag.name : getCleanedTagName(tag.name),
            enabled: tag.enabled,
            disabled: isDisabled,
            errors: tag.errors ?? undefined,
            pendingAction: tag.pendingAction,
            isLocked: !canWriteTags || isDisablingLastEnabledTag,
            showEnabledSwitch: !hasDependentTags,
            action: () => navigateToTagSettings(tag),
            onToggleEnabled: (enabled: boolean) => {
                if (isDisablingLastEnabledTag) {
                    showConfirmModal({
                        title: translate('workspace.tags.cannotDeleteOrDisableAllTags.title'),
                        prompt: translate('workspace.tags.cannotDeleteOrDisableAllTags.description'),
                        confirmText: translate('common.buttonConfirm'),
                        shouldShowCancelButton: false,
                    });
                    return;
                }
                // Only Control supports tag visibility per member, and enabling a tag never leaves anyone without one.
                if (!enabled && isControlPolicy(policy)) {
                    const membersWithoutVisibleTags = getMembersWithoutVisibleTags(currentPolicyTag, [tag.name], policyMemberAccountIDs);
                    if (membersWithoutVisibleTags.length > 0) {
                        showMembersNeedTagModal(membersWithoutVisibleTags, [tag.name], currentTagListName);
                        return;
                    }
                }
                updateWorkspaceTagEnabled(enabled, tag.name);
            },
            onClose: () =>
                clearPolicyTagErrors({
                    policyID,
                    tagName: tag.name,
                    tagListIndex: orderWeight,
                    policyTags,
                }),
        });
        return acc;
    }, []);

    const tagListKeyedByName = tagRows.reduce<Record<string, WorkspaceTagTableRowData>>((acc, tag) => {
        acc[tag.value] = tag;
        return acc;
    }, {});

    if (!currentPolicyTag) {
        return <NotFoundPage />;
    }

    const isLoading = !isOffline && policyTags === undefined;

    const getHeaderButtons = () => {
        if (!canWriteTags || (!isSmallScreenWidth && selectedTags.length === 0) || (isSmallScreenWidth && !isMobileSelectionModeEnabled)) {
            return null;
        }

        const options: Array<DropdownOption<DeepValueOf<typeof CONST.POLICY.BULK_ACTION_TYPES>>> = [];
        const isThereAnyAccountingConnection = Object.keys(policy?.connections ?? {}).length !== 0;

        if (!isThereAnyAccountingConnection && !isMultiLevelTags && selectedTags.length > 0) {
            options.push({
                icon: icons.Trashcan,
                text: translate(selectedTags.length === 1 ? 'workspace.tags.deleteTag' : 'workspace.tags.deleteTags'),
                value: CONST.POLICY.BULK_ACTION_TYPES.DELETE,
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.TAGS.VIEW_TAGS_BULK_ACTIONS_DELETE,
                shouldSkipFocusRestore: true,
                onSelected: async () => {
                    const {action} = await showConfirmModal({
                        title: translate(selectedTags.length === 1 ? 'workspace.tags.deleteTag' : 'workspace.tags.deleteTags'),
                        prompt: translate(selectedTags.length === 1 ? 'workspace.tags.deleteTagConfirmation' : 'workspace.tags.deleteTagsConfirmation'),
                        confirmText: translate('common.delete'),
                        cancelText: translate('common.cancel'),
                        buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                    });
                    if (action === ModalActions.CONFIRM) {
                        deletePolicyTags(policyData, selectedTags, isVendorMatchingBetaEnabled, getReviewWorkspaceSettingsTaskCompletion());
                        setSelectedTags([]);
                    }
                },
            });
        }

        let enabledTagCount = 0;
        const tagsToDisable: Record<string, {name: string; enabled: boolean}> = {};
        let disabledTagCount = 0;
        const tagsToEnable: Record<string, {name: string; enabled: boolean}> = {};
        for (const tagName of selectedTags) {
            if (tagListKeyedByName[tagName]?.enabled) {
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

        if (enabledTagCount > 0) {
            const selectedTagsObject = selectedTags.map((key) => currentPolicyTag?.tags[key]);
            const isDisablingLastEnabledTag = isDisablingOrDeletingLastEnabledTag(currentPolicyTag, selectedTagsObject);
            const tagNamesToDisable = Object.keys(tagsToDisable);
            // Only Control supports tag visibility per member; an empty list skips this guard and keeps the normal focus restoration.
            const membersWithoutVisibleTags = isControlPolicy(policy) ? getMembersWithoutVisibleTags(currentPolicyTag, tagNamesToDisable, policyMemberAccountIDs) : [];
            options.push({
                icon: icons.Close,
                text: translate(enabledTagCount === 1 ? 'workspace.tags.disableTag' : 'workspace.tags.disableTags'),
                value: CONST.POLICY.BULK_ACTION_TYPES.DISABLE,
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.TAGS.VIEW_TAGS_BULK_ACTIONS.DISABLE,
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
                        showMembersNeedTagModal(membersWithoutVisibleTags, tagNamesToDisable, currentTagListName);
                        return;
                    }
                    setSelectedTags([]);
                    setWorkspaceTagEnabled(policyData, tagsToDisable, orderWeight, isVendorMatchingBetaEnabled, getReviewWorkspaceSettingsTaskCompletion());
                },
            });
        }

        if (disabledTagCount > 0) {
            options.push({
                icon: icons.Checkmark,
                text: translate(disabledTagCount === 1 ? 'workspace.tags.enableTag' : 'workspace.tags.enableTags'),
                value: CONST.POLICY.BULK_ACTION_TYPES.ENABLE,
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.TAGS.VIEW_TAGS_BULK_ACTIONS.ENABLE,
                onSelected: () => {
                    setSelectedTags([]);
                    setWorkspaceTagEnabled(policyData, tagsToEnable, orderWeight, isVendorMatchingBetaEnabled, getReviewWorkspaceSettingsTaskCompletion());
                },
            });
        }

        return (
            <ButtonWithDropdownMenu
                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAGS.VIEW_TAGS_BULK_ACTIONS_DROPDOWN}
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                buttonRef={dropdownButtonRef}
                onPress={() => null}
                shouldAlwaysShowDropdownMenu
                isSplitButton={false}
                size={CONST.BUTTON_SIZE.MEDIUM}
                customText={translate('workspace.common.selected', {count: selectedTags.length})}
                options={options}
                style={shouldDisplayButtonsInSeparateLine ? [styles.flexGrow1, styles.mb3] : styles.pr2}
                isDisabled={!selectedTags.length}
            />
        );
    };

    if (canWriteTags && !!currentPolicyTag?.required && !Object.values(currentPolicyTag?.tags ?? {}).some((tag) => tag.enabled)) {
        setPolicyTagsRequired(policyData, false, orderWeight, isVendorMatchingBetaEnabled);
    }

    const editTagRoute = isQuickSettingsFlow
        ? buildDynamicRoute(DYNAMIC_ROUTES.SETTINGS_TAGS_EDIT.getRoute(currentPolicyTag?.orderWeight ?? 0))
        : buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_EDIT_TAGS.getRoute(currentPolicyTag?.orderWeight ?? 0));

    const navigateToEditTag = () => {
        if (!canWriteTags) {
            return;
        }

        Navigation.navigate(editTagRoute);
    };

    const selectionModeHeader = isMobileSelectionModeEnabled && isSmallScreenWidth;

    const headerButtons = getHeaderButtons();
    const tableHeaderComponent = (
        <>
            {shouldDisplayButtonsInSeparateLine && !!headerButtons && <View style={pageGutter}>{headerButtons}</View>}
            <OfflineWithFeedback
                errors={currentPolicyTag.errors}
                onClose={() =>
                    clearPolicyTagListErrors({
                        policyID,
                        tagListIndex: currentPolicyTag.orderWeight,
                        policyTags,
                    })
                }
                pendingAction={currentPolicyTag.pendingAction}
                errorRowStyles={styles.mh5}
            >
                <View style={styles.mb5}>
                    <MenuItemField
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAGS.VIEW_TAGS_LIST_NAME}
                        name={translate(`workspace.tags.customTagName`)}
                        value={getCleanedTagName(currentPolicyTag.name)}
                        onPress={canWriteTags ? navigateToEditTag : undefined}
                        linkRoute={editTagRoute}
                    />
                </View>
            </OfflineWithFeedback>
        </>
    );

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
                testID="DynamicWorkspaceViewTagsPage"
            >
                <HeaderWithBackButtonAndTitle
                    title={selectionModeHeader ? translate('common.selectMultiple') : currentTagListName}
                    onBackButtonPress={() => {
                        if (isMobileSelectionModeEnabled) {
                            setSelectedTags([]);
                            turnOffMobileSelectionMode();
                            return;
                        }
                        Navigation.goBack(backPath);
                    }}
                >
                    {!shouldDisplayButtonsInSeparateLine && headerButtons}
                </HeaderWithBackButtonAndTitle>
                {(tagRows.length === 0 || isLoading) && tableHeaderComponent}
                {isLoading && (
                    <ActivityIndicator
                        size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE}
                        style={[styles.flex1]}
                    />
                )}
                {tagRows.length > 0 && !isLoading && (
                    <WorkspaceViewTagsTable
                        tags={tagRows}
                        hasDependentTags={hasDependentTags}
                        selectionEnabled={canWriteTags && !hasDependentTags}
                        selectedKeys={selectedTags}
                        headerComponent={tableHeaderComponent}
                        onRowSelectionChange={setSelectedTags}
                    />
                )}
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default DynamicWorkspaceViewTagsPage;
