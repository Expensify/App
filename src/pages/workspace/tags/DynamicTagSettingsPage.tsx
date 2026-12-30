import DropdownField from '@components/DropdownField';
import FormFields from '@components/Form/FormFields';
import FormHelpMessage from '@components/FormHelpMessage';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import Icon from '@components/Icon';
import MenuItem from '@components/MenuItem';
import MenuItemAction from '@components/MenuItem/presets/MenuItemAction';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import SaveOnBlurTextInput from '@components/SaveOnBlurTextInput';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import {SELECTION_LIST_POPOVER_HEADER_HEIGHT} from '@components/SelectionListPopoverHeader';
import Switch from '@components/Switch';
import Text from '@components/Text';

import useConfirmModal from '@hooks/useConfirmModal';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useEnvironment from '@hooks/useEnvironment';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import usePermissions from '@hooks/usePermissions';
import usePersonalDetailByLogin from '@hooks/usePersonalDetailByLogin';
import usePolicyData from '@hooks/usePolicyData';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useScreenBoundDynamicRoute from '@hooks/useScreenBoundDynamicRoute';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import ComposerFocusManager from '@libs/ComposerFocusManager';
import {getLatestErrorMessageField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {isDisablingOrDeletingLastEnabledTag} from '@libs/OptionsListUtils';
import Parser from '@libs/Parser';
import {
    arePolicyRulesEnabled,
    findPolicyTagEntryByParentFilter,
    getCleanedTagName,
    getTagApproverRule,
    getTagListByOrderWeight,
    getWorkflowApprovalsUnavailable,
    hasAccountingConnections as hasAccountingConnectionsPolicyUtils,
    hasDependentTags as hasDependentTagsPolicyUtils,
    isControlPolicy,
    isMultiLevelTags as isMultiLevelTagsPolicyUtils,
    tryNavigateToControlPolicyUpgrade,
} from '@libs/PolicyUtils';
import StringUtils from '@libs/StringUtils';
import {getTagNameError, getTagNameErrorMessage} from '@libs/TagUtils';

import type {SettingsNavigatorParamList} from '@navigation/types';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import formSpacingStyles from '@styles/formSpacingStyles';
import variables from '@styles/variables';

import {clearPolicyTagErrors, deletePolicyTags, renamePolicyTag, setPolicyTagGLCode, setWorkspaceTagEnabled} from '@userActions/Policy/Tag';

import CONST from '@src/CONST';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import React, {useEffect, useRef} from 'react';
import {Keyboard, View} from 'react-native';

import TagApproverDropdown from './TagApproverDropdown';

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

    // The delete confirmation blurs a name input that is still being edited, which renames the tag after the Delete
    // press has already run. So the delete is read from the latest render once the user confirms, not from that press.
    const deleteCurrentTagRef = useRef(() => {});
    useEffect(() => {
        deleteCurrentTagRef.current = () => {
            if (!currentPolicyTag?.name) {
                return;
            }
            deletePolicyTags(policyData, [currentPolicyTag.name], isVendorMatchingBetaEnabled, getReviewWorkspaceSettingsTaskCompletion());
            Navigation.goBack(isQuickSettingsFlow ? backPath : undefined);
        };
    });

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
        setWorkspaceTagEnabled(
            policyData,
            {[currentPolicyTag.name]: {name: currentPolicyTag.name, enabled: value}},
            policyTag.orderWeight,
            isVendorMatchingBetaEnabled,
            getReviewWorkspaceSettingsTaskCompletion(),
        );
    };

    const isControl = isControlPolicy(policy);
    const approverRoute = isQuickSettingsFlow ? buildDynamicRoute(DYNAMIC_ROUTES.SETTINGS_TAG_APPROVER.path) : buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_TAG_APPROVER.path);

    // The tag name is a single-line value, so it is validated and saved with any pasted line breaks turned into spaces.
    const getTagNameToSave = (typedName: string) => StringUtils.sanitizeName(StringUtils.lineBreaksToSpaces(typedName));

    const getTagNameErrorText = (newName: string) => {
        const nameError = getTagNameError(policyTag.tags, newName, cleanedTagName);
        return nameError ? getTagNameErrorMessage(translate, nameError, newName) : undefined;
    };

    const renameTag = (newName: string) => {
        renamePolicyTag(policyData, {oldName: currentPolicyTag.name, newName}, orderWeight, isVendorMatchingBetaEnabled, getReviewWorkspaceSettingsTaskCompletion());
    };

    const getGLCodeErrorText = (glCode: string) =>
        glCode.length > CONST.MAX_LENGTH_256 ? translate('common.error.characterLimitExceedCounter', glCode.length, CONST.MAX_LENGTH_256) : undefined;

    const saveGLCode = (glCode: string) => {
        setPolicyTagGLCode({policyID, tagName: currentPolicyTag.name, tagListIndex: orderWeight, glCode, policyTags, parentTagsFilter});
    };

    // After the upgrade the GL code is edited on these settings, so the upgrade page comes back here instead of opening the code's page.
    const navigateToGLCodeUpgrade = () => {
        Navigation.navigate(ROUTES.WORKSPACE_UPGRADE.getRoute(policyID, CONST.UPGRADE_FEATURE_INTRO_MAPPING.glCodes.alias, Navigation.getActiveRoute()));
    };

    // Collect sees the approver but picking one is Control-only, so the row upgrades, and comes back here where the
    // approver is then picked in place.
    const navigateToApproverUpgrade = () => {
        if (tryNavigateToControlPolicyUpgrade(policy, CONST.UPGRADE_FEATURE_INTRO_MAPPING.rules.alias, Navigation.getActiveRoute())) {
            return;
        }
        Navigation.navigate(approverRoute);
    };

    // Blurring saves the input being typed in before the list opens. Otherwise its keyboard stays over the list and comes
    // back once the list closes.
    const saveFocusedInput = () => {
        ComposerFocusManager.blurActiveInput();
        Keyboard.dismiss();
    };

    const isThereAnyAccountingConnection = Object.keys(policy?.connections ?? {}).length !== 0;
    const isMultiLevelTags = isMultiLevelTagsPolicyUtils(policyTags);

    const shouldShowDeleteMenuItem = !isThereAnyAccountingConnection && !isMultiLevelTags;
    const workflowApprovalsUnavailable = getWorkflowApprovalsUnavailable(policy);
    const approverDisabled = !policy?.areWorkflowsEnabled || workflowApprovalsUnavailable;
    const enableWorkflowsHelpHTML = Parser.replace(translate('workspace.rules.categoryRules.enableWorkflows', `${environmentURL}/${ROUTES.WORKSPACE_MORE_FEATURES.getRoute(policyID)}`));
    // The accounting connection owns the GL code, so it is shown locked rather than hidden.
    const isGLCodeLockedByConnection = canWriteTags && hasAccountingConnections;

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

                <ScrollView
                    // Without this, the first tap outside a focused input only closes the keyboard.
                    keyboardShouldPersistTaps="handled"
                >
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
                    <View style={[styles.mh5, styles.mb3]}>
                        <FormFields>
                            <OfflineWithFeedback pendingAction={currentPolicyTag.pendingFields?.name}>
                                <SaveOnBlurTextInput
                                    label={translate('common.name')}
                                    accessibilityLabel={translate('common.name')}
                                    value={cleanedTagName}
                                    onSave={renameTag}
                                    getValueToSave={getTagNameToSave}
                                    getErrorMessage={getTagNameErrorText}
                                    disabled={!canWriteTags || hasDependentTags}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAGS.SETTINGS_NAME}
                                />
                            </OfflineWithFeedback>
                            {isControl && (
                                <OfflineWithFeedback pendingAction={currentPolicyTag.pendingFields?.['GL Code']}>
                                    <SaveOnBlurTextInput
                                        label={translate('workspace.tags.glCode')}
                                        accessibilityLabel={translate('workspace.tags.glCode')}
                                        value={currentPolicyTag['GL Code'] ?? ''}
                                        onSave={saveGLCode}
                                        getErrorMessage={getGLCodeErrorText}
                                        disabled={!canWriteTags || hasAccountingConnections}
                                        icon={isGLCodeLockedByConnection ? expensifyIcons.Lock : undefined}
                                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAGS.SETTINGS_GL_CODE}
                                    />
                                </OfflineWithFeedback>
                            )}
                        </FormFields>
                    </View>
                    {/* The GL code needs the Control plan, so on Collect it stays a row that opens the upgrade page. */}
                    {!isControl && (
                        <OfflineWithFeedback pendingAction={currentPolicyTag.pendingFields?.['GL Code']}>
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAGS.SETTINGS_GL_CODE}
                                name={translate('workspace.tags.glCode')}
                                value={currentPolicyTag['GL Code']}
                                onPress={canWriteTags && !hasAccountingConnections ? navigateToGLCodeUpgrade : undefined}
                            >
                                {isGLCodeLockedByConnection && (
                                    <Icon
                                        src={expensifyIcons.Lock}
                                        fill={theme.icon}
                                        width={variables.iconSizeNormal}
                                        height={variables.iconSizeNormal}
                                    />
                                )}
                            </MenuItemField>
                        </OfflineWithFeedback>
                    )}

                    {arePolicyRulesEnabled(policy, policyData.categories) && !isMultiLevelTags && (
                        <>
                            <View style={[styles.mh5, styles.mv3, styles.pt3, styles.borderTop]}>
                                <Text style={[styles.textNormal, styles.textStrong, styles.mv3]}>{translate('workspace.tags.tagRules')}</Text>
                            </View>
                            {isControl ? (
                                <View style={[styles.mh5, styles.mb3]}>
                                    <DropdownField
                                        name={translate('workspace.tags.approverDescription')}
                                        value={approverText}
                                        isInteractive={canWriteTags && !approverDisabled}
                                        shouldOpenInDropdown
                                        onOpen={saveFocusedInput}
                                        onPress={() => Navigation.navigate(approverRoute)}
                                        listHeaderHeight={SELECTION_LIST_POPOVER_HEADER_HEIGHT}
                                        renderDropdown={(dropdownProps) => (
                                            <TagApproverDropdown
                                                {...dropdownProps}
                                                policyID={policyID}
                                                tagName={currentPolicyTag.name}
                                            />
                                        )}
                                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAGS.SETTINGS_APPROVER}
                                    />
                                    {approverDisabled && (
                                        <FormHelpMessage
                                            message={enableWorkflowsHelpHTML}
                                            isError={false}
                                            shouldShowRedDotIndicator={false}
                                            shouldRenderMessageAsHTML
                                            style={formSpacingStyles.fieldMessage}
                                        />
                                    )}
                                </View>
                            ) : (
                                <>
                                    <MenuItemField
                                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAGS.SETTINGS_APPROVER}
                                        name={translate('workspace.tags.approverDescription')}
                                        value={approverText}
                                        onPress={canWriteTags ? navigateToApproverUpgrade : undefined}
                                        isDisabled={approverDisabled}
                                    />
                                    {approverDisabled && <MenuItem.HelpTextHTML>{enableWorkflowsHelpHTML}</MenuItem.HelpTextHTML>}
                                </>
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
                                saveFocusedInput();
                                const {action} = await showConfirmModal({
                                    title: translate('workspace.tags.deleteTag'),
                                    prompt: translate('workspace.tags.deleteTagConfirmation'),
                                    confirmText: translate('common.delete'),
                                    cancelText: translate('common.cancel'),
                                    buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                                });
                                if (action === ModalActions.CONFIRM) {
                                    deleteCurrentTagRef.current();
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
