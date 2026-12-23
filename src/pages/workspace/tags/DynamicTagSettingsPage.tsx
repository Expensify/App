import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import Icon from '@components/Icon';
import MenuItem from '@components/MenuItem';
import MenuItemAction from '@components/MenuItem/presets/MenuItemAction';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Switch from '@components/Switch';
import Text from '@components/Text';

import useConfirmModal from '@hooks/useConfirmModal';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useEnvironment from '@hooks/useEnvironment';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useMembersNeedTagModal from '@hooks/useMembersNeedTagModal';
import usePermissions from '@hooks/usePermissions';
import usePersonalDetailByLogin from '@hooks/usePersonalDetailByLogin';
import usePolicyData from '@hooks/usePolicyData';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useScreenBoundDynamicRoute from '@hooks/useScreenBoundDynamicRoute';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {getLatestErrorMessageField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {isDisablingOrDeletingLastEnabledTag} from '@libs/OptionsListUtils';
import Parser from '@libs/Parser';
import {
    arePolicyRulesEnabled,
    findPolicyTagEntryByParentFilter,
    getCleanedTagName,
    getMembersWithoutVisibleTags,
    getTagApproverRule,
    getTagListByOrderWeight,
    getWorkflowApprovalsUnavailable,
    hasAccountingConnections as hasAccountingConnectionsPolicyUtils,
    hasDependentTags as hasDependentTagsPolicyUtils,
    isControlPolicy,
    isMultiLevelTags as isMultiLevelTagsPolicyUtils,
    tryNavigateToControlPolicyUpgrade,
} from '@libs/PolicyUtils';

import type {SettingsNavigatorParamList} from '@navigation/types';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import variables from '@styles/variables';

import {clearPolicyTagErrors, deletePolicyTags, setWorkspaceTagEnabled} from '@userActions/Policy/Tag';

import CONST from '@src/CONST';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import React, {useEffect} from 'react';
import {View} from 'react-native';

type DynamicTagSettingsPageProps =
    | PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DYNAMIC_TAG_SETTINGS>
    | PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS_TAGS.DYNAMIC_SETTINGS_TAG_SETTINGS>;

function DynamicTagSettingsPage({route, navigation}: DynamicTagSettingsPageProps) {
    const {policyID, tagName, parentTagsFilter} = route.params;
    const orderWeight = Number(route.params.orderWeight);
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate, formatPhoneNumber} = useLocalize();
    const {isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const {showConfirmModal} = useConfirmModal();
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();
    const policyData = usePolicyData(policyID);
    const {policy, tags: policyTags} = policyData;
    const {canWrite: canWriteTags, withReadOnlyFallback} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.TAGS);
    const {policyMemberAccountIDs, showMembersNeedTagModal} = useMembersNeedTagModal(policyID);
    const policyTag = getTagListByOrderWeight(policyTags, orderWeight);
    const {environmentURL} = useEnvironment();
    const hasAccountingConnections = hasAccountingConnectionsPolicyUtils(policy);
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Lock', 'Trashcan']);
    const isQuickSettingsFlow = route.name === SCREENS.SETTINGS_TAGS.DYNAMIC_SETTINGS_TAG_SETTINGS;
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.SETTINGS_TAG_SETTINGS.path);
    const buildDynamicRoute = useScreenBoundDynamicRoute();
    const tagApprover = getTagApproverRule(policy, route.params?.tagName)?.approver ?? '';
    const approverText = usePersonalDetailByLogin(tagApprover, (personalDetails) => formatPhoneNumber(personalDetails?.displayName ?? tagApprover));
    const hasDependentTags = hasDependentTagsPolicyUtils(policy, policyTags);
    const currentPolicyTagEntry = findPolicyTagEntryByParentFilter(policyTag.tags, tagName, parentTagsFilter);
    const currentPolicyTag = currentPolicyTagEntry?.tag;

    const shouldPreventDisableOrDelete = isDisablingOrDeletingLastEnabledTag(policyTag, [currentPolicyTag]);

    useEffect(() => {
        if (currentPolicyTag?.name === tagName || !currentPolicyTag) {
            return;
        }
        navigation.setParams({tagName: currentPolicyTag?.name});
    }, [tagName, currentPolicyTag, navigation]);

    if (!currentPolicyTag) {
        return <NotFoundPage />;
    }

    const cleanedTagName = getCleanedTagName(currentPolicyTag.name);

    const updateWorkspaceTagEnabled = (value: boolean) => {
        if (shouldPreventDisableOrDelete) {
            showConfirmModal({
                title: translate('workspace.tags.cannotDeleteOrDisableAllTags.title'),
                prompt: translate('workspace.tags.cannotDeleteOrDisableAllTags.description'),
                confirmText: translate('common.buttonConfirm'),
                shouldShowCancelButton: false,
            });
            return;
        }

        // Only Control supports tag visibility per member, and enabling a tag never leaves anyone without one.
        if (!value && isControlPolicy(policy)) {
            const membersWithoutVisibleTags = getMembersWithoutVisibleTags(policyTag, [currentPolicyTag.name], policyMemberAccountIDs);
            if (membersWithoutVisibleTags.length > 0) {
                showMembersNeedTagModal(membersWithoutVisibleTags, [currentPolicyTag.name], policyTag.name);
                return;
            }
        }

        setWorkspaceTagEnabled(
            policyData,
            {[currentPolicyTag.name]: {name: currentPolicyTag.name, enabled: value}},
            policyTag.orderWeight,
            isVendorMatchingBetaEnabled,
            getReviewWorkspaceSettingsTaskCompletion(),
        );
    };

    const editTagRoute = isQuickSettingsFlow
        ? buildDynamicRoute(DYNAMIC_ROUTES.SETTINGS_TAG_EDIT.getRoute(orderWeight, currentPolicyTag.name))
        : buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_TAG_EDIT.path);
    const glCodeRoute = isQuickSettingsFlow
        ? buildDynamicRoute(DYNAMIC_ROUTES.SETTINGS_TAG_GL_CODE.getRoute(orderWeight, currentPolicyTag.name))
        : buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_TAG_GL_CODE.path);
    const approverRoute = isQuickSettingsFlow ? buildDynamicRoute(DYNAMIC_ROUTES.SETTINGS_TAG_APPROVER.path) : buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_TAG_APPROVER.path);

    const navigateToEditTag = () => {
        Navigation.navigate(editTagRoute);
    };

    const navigateToEditGlCode = () => {
        if (!isControlPolicy(policy)) {
            Navigation.navigate(
                ROUTES.WORKSPACE_UPGRADE.getRoute(
                    policyID,
                    CONST.UPGRADE_FEATURE_INTRO_MAPPING.glCodes.alias,
                    isQuickSettingsFlow
                        ? buildDynamicRoute(DYNAMIC_ROUTES.SETTINGS_TAG_GL_CODE.getRoute(orderWeight, tagName))
                        : buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_TAG_GL_CODE.path),
                ),
            );
            return;
        }
        Navigation.navigate(glCodeRoute);
    };

    const navigateToEditTagApprover = () => {
        // Collect sees this section but the approver page is Control-only, so upgrade instead of hitting Not Found.
        if (tryNavigateToControlPolicyUpgrade(policy, CONST.UPGRADE_FEATURE_INTRO_MAPPING.rules.alias, approverRoute)) {
            return;
        }
        Navigation.navigate(approverRoute);
    };

    const isThereAnyAccountingConnection = Object.keys(policy?.connections ?? {}).length !== 0;
    const isMultiLevelTags = isMultiLevelTagsPolicyUtils(policyTags);

    const shouldShowDeleteMenuItem = !isThereAnyAccountingConnection && !isMultiLevelTags;
    const workflowApprovalsUnavailable = getWorkflowApprovalsUnavailable(policy);
    const approverDisabled = !policy?.areWorkflowsEnabled || workflowApprovalsUnavailable;

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_TAGS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.TAGS}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                style={[styles.defaultModalContainer]}
                testID="DynamicTagSettingsPage"
            >
                <HeaderWithBackButtonAndTitle
                    title={getCleanedTagName(tagName)}
                    onBackButtonPress={() => Navigation.goBack(isQuickSettingsFlow ? backPath : undefined)}
                />

                <ScrollView>
                    {!hasDependentTags && (
                        <OfflineWithFeedback
                            errors={getLatestErrorMessageField(currentPolicyTag)}
                            pendingAction={currentPolicyTag.pendingFields?.enabled}
                            errorRowStyles={styles.mh5}
                            onClose={() => clearPolicyTagErrors({policyID, tagName, tagListIndex: orderWeight, policyTags})}
                        >
                            <View style={[styles.mt2, styles.mh5]}>
                                <View style={[styles.flexRow, styles.mb5, styles.mr2, styles.alignItemsCenter, styles.justifyContentBetween]}>
                                    <Text
                                        accessible={false}
                                        aria-hidden
                                    >
                                        {translate('workspace.tags.enableTag')}
                                    </Text>
                                    <Switch
                                        isOn={currentPolicyTag.enabled}
                                        accessibilityLabel={translate('workspace.tags.enableTag')}
                                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAGS.SETTINGS_ENABLE_SWITCH}
                                        onToggle={updateWorkspaceTagEnabled}
                                        disabled={!canWriteTags}
                                        disabledAction={withReadOnlyFallback()}
                                        showLockIcon={!canWriteTags || shouldPreventDisableOrDelete}
                                    />
                                </View>
                            </View>
                        </OfflineWithFeedback>
                    )}
                    <OfflineWithFeedback pendingAction={currentPolicyTag.pendingFields?.name}>
                        <MenuItemField
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAGS.SETTINGS_NAME}
                            name={translate(`common.name`)}
                            onPress={canWriteTags && !hasDependentTags ? navigateToEditTag : undefined}
                            linkRoute={editTagRoute}
                            value={cleanedTagName}
                        />
                    </OfflineWithFeedback>
                    <OfflineWithFeedback pendingAction={currentPolicyTag.pendingFields?.['GL Code']}>
                        <MenuItemField
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAGS.SETTINGS_GL_CODE}
                            name={translate(`workspace.tags.glCode`)}
                            value={currentPolicyTag?.['GL Code']}
                            onPress={canWriteTags && !hasAccountingConnections ? navigateToEditGlCode : undefined}
                            linkRoute={isControlPolicy(policy) ? glCodeRoute : undefined}
                        >
                            {canWriteTags && hasAccountingConnections && (
                                <Icon
                                    src={expensifyIcons.Lock}
                                    fill={theme.icon}
                                    width={variables.iconSizeNormal}
                                    height={variables.iconSizeNormal}
                                />
                            )}
                        </MenuItemField>
                    </OfflineWithFeedback>

                    {arePolicyRulesEnabled(policy, policyData.categories) && !isMultiLevelTags && (
                        <>
                            <View style={[styles.mh5, styles.mv3, styles.pt3, styles.borderTop]}>
                                <Text style={[styles.textNormal, styles.textStrong, styles.mv3]}>{translate('workspace.tags.tagRules')}</Text>
                            </View>
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAGS.SETTINGS_APPROVER}
                                name={translate(`workspace.tags.approverDescription`)}
                                value={approverText}
                                onPress={canWriteTags ? navigateToEditTagApprover : undefined}
                                linkRoute={isControlPolicy(policy) ? approverRoute : undefined}
                                isDisabled={approverDisabled}
                            />
                            {approverDisabled && (
                                <MenuItem.HelpTextHTML>
                                    {Parser.replace(translate('workspace.rules.categoryRules.enableWorkflows', `${environmentURL}/${ROUTES.WORKSPACE_MORE_FEATURES.getRoute(policyID)}`))}
                                </MenuItem.HelpTextHTML>
                            )}
                        </>
                    )}

                    {canWriteTags && shouldShowDeleteMenuItem && (
                        <MenuItemAction
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAGS.SETTINGS_DELETE}
                            icon={expensifyIcons.Trashcan}
                            title={translate('common.delete')}
                            onPress={async () => {
                                if (shouldPreventDisableOrDelete) {
                                    showConfirmModal({
                                        title: translate('workspace.tags.cannotDeleteOrDisableAllTags.title'),
                                        prompt: translate('workspace.tags.cannotDeleteOrDisableAllTags.description'),
                                        confirmText: translate('common.buttonConfirm'),
                                        shouldShowCancelButton: false,
                                    });
                                    return;
                                }
                                const {action} = await showConfirmModal({
                                    title: translate('workspace.tags.deleteTag'),
                                    prompt: translate('workspace.tags.deleteTagConfirmation'),
                                    confirmText: translate('common.delete'),
                                    cancelText: translate('common.cancel'),
                                    buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                                });
                                if (action === ModalActions.CONFIRM) {
                                    if (!currentPolicyTag?.name) {
                                        return;
                                    }
                                    deletePolicyTags(policyData, [currentPolicyTag.name], isVendorMatchingBetaEnabled, getReviewWorkspaceSettingsTaskCompletion());
                                    Navigation.goBack(isQuickSettingsFlow ? backPath : undefined);
                                }
                            }}
                        />
                    )}
                </ScrollView>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default DynamicTagSettingsPage;
