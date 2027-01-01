import FormFields from '@components/Form/FormFields';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItem from '@components/MenuItem';
import MenuItemAction from '@components/MenuItem/presets/MenuItemAction';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import MenuItemFieldHTML from '@components/MenuItem/presets/MenuItemFieldHTML';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import SaveOnBlurTextInput from '@components/SaveOnBlurTextInput';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Switch from '@components/Switch';
import Text from '@components/Text';

import useConfirmModal from '@hooks/useConfirmModal';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useEnvironment from '@hooks/useEnvironment';
import useExpenseDefaultConditionNames from '@hooks/useExpenseDefaultConditionNames';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useMembersNeedCategoryModal from '@hooks/useMembersNeedCategoryModal';
import useNavigationAfterInlineSave from '@hooks/useNavigationAfterInlineSave';
import useNetwork from '@hooks/useNetwork';
import useOnboardingTaskInformation from '@hooks/useOnboardingTaskInformation';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePersonalDetailByLogin from '@hooks/usePersonalDetailByLogin';
import usePolicyData from '@hooks/usePolicyData';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useRevealFocusedInputInScrollView from '@hooks/useRevealFocusedInputInScrollView';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useRulesPrefetch from '@hooks/useRulesPrefetch';
import useScreenBoundDynamicRoute from '@hooks/useScreenBoundDynamicRoute';
import useThemeStyles from '@hooks/useThemeStyles';

import getCategoryContextualRules from '@libs/CategoryContextualRulesUtils';
import {
    getCategoryApproverRule,
    getCategoryNameError,
    getCategoryNameErrorMessage,
    getDecodedCategoryName,
    getMembersWithoutVisibleCategories,
    isCategoryVisibleToMember,
} from '@libs/CategoryUtils';
import ComposerFocusManager from '@libs/ComposerFocusManager';
import {getLatestErrorMessageField} from '@libs/ErrorUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {isDisablingOrDeletingLastEnabledCategory} from '@libs/OptionsListUtils';
import Parser from '@libs/Parser';
import {arePolicyRulesEnabled, getWorkflowApprovalsUnavailable, hasTags, isControlPolicy, tryNavigateToControlPolicyUpgrade} from '@libs/PolicyUtils';
import StringUtils from '@libs/StringUtils';
import {startSpan} from '@libs/telemetry/activeSpans';

import type {SettingsNavigatorParamList} from '@navigation/types';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import FontUtils from '@styles/utils/FontUtils';

import {
    clearCategoryErrors,
    deleteWorkspaceCategories,
    renamePolicyCategory,
    setPolicyCategoryGLCode,
    setPolicyCategoryPayrollCode,
    setWorkspaceCategoryEnabled,
} from '@userActions/Policy/Category';
import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import {authTokenTypeSelector} from '@src/selectors/Session';

import type {ComponentRef} from 'react';

import {useIsFocused} from '@react-navigation/native';
import React, {useEffect, useRef} from 'react';
import {Keyboard, View} from 'react-native';

type CategorySettingsPageProps =
    | PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DYNAMIC_CATEGORY_SETTINGS>
    | PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS_CATEGORIES.DYNAMIC_SETTINGS_CATEGORY_SETTINGS>;

function CategorySettingsPage({route: {params, name}, navigation}: CategorySettingsPageProps) {
    const {policyID, categoryName} = params;
    const backTo = 'backTo' in params && typeof params.backTo === 'string' ? params.backTo : undefined;
    const styles = useThemeStyles();
    const {translate, formatPhoneNumber} = useLocalize();
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isInlineEditEnabled = isBetaEnabled(CONST.BETAS.INLINE_SETTINGS_FIELDS);
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const {convertToDisplayString, convertToDisplayStringWithoutCurrency} = useCurrencyListActions();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Trashcan', 'Plus', 'Bolt']);
    const {showConfirmModal} = useConfirmModal();
    const {policyMemberAccountIDs, showMembersNeedCategoryModal} = useMembersNeedCategoryModal(policyID);
    const policyData = usePolicyData(policyID);
    const {policy, categories: policyCategories} = policyData;
    const {canWrite: canWriteCategories, withReadOnlyFallback} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.CATEGORIES);
    const {canWrite: canWriteRules} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.RULES);
    const {environmentURL} = useEnvironment();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const {isOffline} = useNetwork();
    // This page can be reached directly before the workspace's rules have loaded.
    useRulesPrefetch(policyID);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);

    const policyCategory = policyCategories?.[categoryName] ?? Object.values(policyCategories).find((category) => category.previousCategoryName === categoryName);
    const decodedCategoryName = getDecodedCategoryName(policyCategory?.name ?? '');
    const categoryRulesEnabled = arePolicyRulesEnabled(policy, policyCategories);
    const conditionNames = useExpenseDefaultConditionNames(policy);

    const contextualRules = !policyCategory
        ? []
        : getCategoryContextualRules({
              policy,
              policyRules: rules,
              category: policyCategory,
              categoryName: policyCategory.name,
              translate,
              convertToDisplayString,
              convertToDisplayStringWithoutCurrency,
              isOffline,
              conditionNames,
          });

    const shouldPreventDisableOrDelete = isDisablingOrDeletingLastEnabledCategory(policy, policyData.categories, [policyCategory]);
    const isQuickSettingsFlow = name === SCREENS.SETTINGS_CATEGORIES.DYNAMIC_SETTINGS_CATEGORY_SETTINGS;
    const settingsBackPath = useDynamicBackPath(DYNAMIC_ROUTES.SETTINGS_CATEGORY_SETTINGS.path);
    const buildDynamicRoute = useScreenBoundDynamicRoute();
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

    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`);
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});

    const policyHasTags = hasTags(policyTags);
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();

    const navigateBack = () => {
        Navigation.goBack(isQuickSettingsFlow ? settingsBackPath : undefined);
    };

    const isFocused = useIsFocused();
    const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
    useRevealFocusedInputInScrollView(scrollViewRef);

    // Blurring saves the input being typed in. A press on a row leaves the input focused in the native apps, and leaving
    // the page with an unsaved edit in a focused input asks to discard it.
    const saveFocusedInput = () => {
        ComposerFocusManager.blurActiveInput();
        Keyboard.dismiss();
    };
    const {navigateAfterSave, trackInputEditing, holdNavigationForRename, releaseNavigationAfterRename} = useNavigationAfterInlineSave(saveFocusedInput);

    useEffect(() => {
        if (!isFocused) {
            return;
        }
        if (policyCategory?.name !== categoryName) {
            navigation.setParams({categoryName: policyCategory?.name});
            return;
        }
        releaseNavigationAfterRename();
    }, [categoryName, navigation, policyCategory?.name, isFocused, releaseNavigationAfterRename]);

    const categoryApprover = getCategoryApproverRule(policy?.rules?.approvalRules ?? [], categoryName)?.approver ?? '';
    const approverText = usePersonalDetailByLogin(categoryApprover, (personalDetails) => formatPhoneNumber(personalDetails?.displayName ?? categoryApprover));

    // eslint-disable-next-line rulesdir/no-negated-variables
    const showCannotDeleteOrDisableLastCategoryModal = () => {
        showConfirmModal({
            title: translate('workspace.categories.cannotDeleteOrDisableAllCategories.title'),
            prompt: translate('workspace.categories.cannotDeleteOrDisableAllCategories.description'),
            confirmText: translate('common.buttonConfirm'),
            shouldShowCancelButton: false,
        });
    };

    const updateWorkspaceCategoryEnabled = (value: boolean) => {
        saveFocusedInput();
        if (shouldPreventDisableOrDelete) {
            showCannotDeleteOrDisableLastCategoryModal();
            return;
        }

        // Only Control supports category visibility per member; Collect permits disabling all categories when categorization is optional.
        if (!value && isControlPolicy(policy)) {
            const membersWithoutVisibleCategories = getMembersWithoutVisibleCategories(policyCategories, [policyCategory.name], policyMemberAccountIDs);
            if (membersWithoutVisibleCategories.length > 0) {
                showMembersNeedCategoryModal(membersWithoutVisibleCategories, [policyCategory.name]);
                return;
            }
        }
        setWorkspaceCategoryEnabled({
            isVendorMatchingBetaEnabled,
            policyData,
            categoriesToUpdate: {[policyCategory.name]: {name: policyCategory.name, enabled: value}},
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

    const navigateToVisibleTo = () => {
        startSpan(CONST.TELEMETRY.SPAN_OPEN_CATEGORY_VISIBLE_TO, {
            name: CONST.TELEMETRY.SPAN_OPEN_CATEGORY_VISIBLE_TO,
            op: CONST.TELEMETRY.SPAN_OPEN_CATEGORY_VISIBLE_TO,
        });
        navigateAfterSave(() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_CATEGORY_VISIBLE_TO.path)));
    };

    const deleteCategory = () => {
        deleteWorkspaceCategories(
            policyData,
            [policyCategory?.name ?? categoryName],
            isSetupCategoryTaskParentReportArchived,
            setupCategoryTaskReport,
            setupCategoryTaskParentReport,
            currentUserPersonalDetails.accountID,
            hasOutstandingChildTask,
            parentReportAction,
            isVendorMatchingBetaEnabled,
            getReviewWorkspaceSettingsTaskCompletion(),
        );
        navigateBack();
    };

    // The delete prompt stays open across renders, and saving a new name while it does changes which category to delete.
    const deleteCategoryRef = useRef(deleteCategory);
    useEffect(() => {
        deleteCategoryRef.current = deleteCategory;
    });

    const isThereAnyAccountingConnection = Object.keys(policy?.connections ?? {}).length !== 0;
    const workflowApprovalsUnavailable = getWorkflowApprovalsUnavailable(policy);
    const approverDisabled = !policy?.areWorkflowsEnabled || workflowApprovalsUnavailable;

    /** Collect sees this section but every destination is Control-only, so upgrade instead of hitting Not Found. */
    const navigateToCategoryRule = (dynamicRouteSuffix: string) => {
        navigateAfterSave(() => {
            const ruleRoute = createDynamicRoute(dynamicRouteSuffix);
            if (tryNavigateToControlPolicyUpgrade(policy, CONST.UPGRADE_FEATURE_INTRO_MAPPING.rules.alias, ruleRoute)) {
                return;
            }
            Navigation.navigate(ruleRoute);
        });
    };

    const openCategoryRule = (dynamicRouteSuffix: string) => {
        callIfAuthenticated(() => navigateToCategoryRule(dynamicRouteSuffix), session)();
    };

    if (!policyCategory) {
        return <NotFoundPage />;
    }

    // Without the beta, each field is still edited on a page of its own.
    const editCategoryRoute = buildDynamicRoute(isQuickSettingsFlow ? DYNAMIC_ROUTES.SETTINGS_CATEGORY_EDIT.path : DYNAMIC_ROUTES.WORKSPACE_CATEGORY_EDIT.path);
    const glCodeRoute = isQuickSettingsFlow
        ? ROUTES.SETTINGS_CATEGORY_GL_CODE.getRoute(policyID, policyCategory.name, backTo)
        : buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_CATEGORY_GL_CODE.path);
    const payrollCodeRoute = isQuickSettingsFlow
        ? ROUTES.SETTINGS_CATEGORY_PAYROLL_CODE.getRoute(policyID, policyCategory.name, backTo)
        : buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_CATEGORY_PAYROLL_CODE.path);

    const isControl = isControlPolicy(policy);
    const canEditNameInline = isInlineEditEnabled && canWriteCategories;
    const canEditCodesInline = canEditNameInline && isControl;

    /**
     * The codes need the Control plan, so Collect upgrades first. With the beta the codes are then edited on these settings,
     * so the upgrade page comes back here. Without it, the upgrade page goes on to the code's own page.
     */
    const navigateToCode = (codeRoute: Route) => {
        if (!isControl) {
            navigateAfterSave(() =>
                Navigation.navigate(
                    ROUTES.WORKSPACE_UPGRADE.getRoute(policyID, CONST.UPGRADE_FEATURE_INTRO_MAPPING.glAndPayrollCodes.alias, isInlineEditEnabled ? Navigation.getActiveRoute() : codeRoute),
                ),
            );
            return;
        }
        Navigation.navigate(codeRoute);
    };

    // The category name is a single-line value, so it is validated and saved with any pasted line breaks turned into spaces.
    const getCategoryNameToSave = (typedName: string) => StringUtils.sanitizeName(StringUtils.lineBreaksToSpaces(typedName));

    const getCategoryNameErrorText = (newName: string) => {
        const nameError = getCategoryNameError(policyCategories, newName, decodedCategoryName);
        return nameError ? getCategoryNameErrorMessage(translate, nameError, newName) : undefined;
    };

    const renameCategory = (newName: string) => {
        holdNavigationForRename();
        renamePolicyCategory(policyData, {oldName: policyCategory.name, newName}, isVendorMatchingBetaEnabled, getReviewWorkspaceSettingsTaskCompletion());
    };

    const getCodeErrorText = (code: string) => (code.length > CONST.MAX_LENGTH_256 ? translate('common.error.characterLimitExceedCounter', code.length, CONST.MAX_LENGTH_256) : undefined);

    // A missing visibleTo means every member can use the category. visibleTo can still hold removed members, members pending
    // removal and optimistic invite IDs, so only current members are counted, which matches the checked rows on the Visible to page.
    const visibleToMemberCount = policyMemberAccountIDs.filter((accountID) => isCategoryVisibleToMember(policyCategory, accountID)).length;
    const visibleToText = policyCategory.visibleTo ? translate('workspace.categories.membersCount', {count: visibleToMemberCount}) : translate('workspace.common.everyone');

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CATEGORIES_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.CATEGORIES}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                style={[styles.defaultModalContainer]}
                testID="CategorySettingsPage"
            >
                <HeaderWithBackButtonAndTitle
                    title={decodedCategoryName}
                    onBackButtonPress={navigateBack}
                />
                <ScrollView
                    ref={scrollViewRef}
                    contentContainerStyle={[styles.flexGrow1]}
                    addBottomSafeAreaPadding
                    // Without this, the first tap outside a focused input only closes the keyboard.
                    keyboardShouldPersistTaps="handled"
                >
                    <OfflineWithFeedback
                        errors={getLatestErrorMessageField(policyCategory)}
                        pendingAction={policyCategory?.pendingFields?.enabled}
                        errorRowStyles={styles.mh5}
                        onClose={() => clearCategoryErrors(policyID, categoryName, policyCategories)}
                    >
                        <View style={[styles.mt2, styles.mh5]}>
                            <View style={[styles.flexRow, styles.mb5, styles.mr2, styles.alignItemsCenter, styles.justifyContentBetween]}>
                                <Text
                                    style={[styles.flexShrink1, styles.mr2]}
                                    accessible={false}
                                    aria-hidden
                                >
                                    {translate('workspace.categories.enableCategory')}
                                </Text>
                                <Switch
                                    isOn={policyCategory.enabled}
                                    accessibilityLabel={translate('workspace.categories.enableCategory')}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_ENABLE_SWITCH}
                                    onToggle={updateWorkspaceCategoryEnabled}
                                    disabled={!canWriteCategories}
                                    disabledAction={withReadOnlyFallback()}
                                    showLockIcon={!canWriteCategories || shouldPreventDisableOrDelete}
                                />
                            </View>
                        </View>
                    </OfflineWithFeedback>
                    {/* Without the beta the fields stay rows. Members who can't edit the category keep rows too, so every value on the page looks the same to them. */}
                    <OfflineWithFeedback pendingAction={policyCategory.pendingFields?.name}>
                        {canEditNameInline ? (
                            <View style={[styles.mh5, styles.mb3]}>
                                <SaveOnBlurTextInput
                                    label={translate('common.name')}
                                    accessibilityLabel={translate('common.name')}
                                    value={decodedCategoryName}
                                    onSave={renameCategory}
                                    getValueToSave={getCategoryNameToSave}
                                    getErrorMessage={getCategoryNameErrorText}
                                    onEditingChange={trackInputEditing}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_NAME}
                                />
                            </View>
                        ) : (
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_NAME}
                                name={translate('common.name')}
                                onPress={canWriteCategories ? () => Navigation.navigate(editCategoryRoute) : undefined}
                                linkRoute={editCategoryRoute}
                                value={decodedCategoryName}
                            />
                        )}
                    </OfflineWithFeedback>
                    {isControl && (
                        <OfflineWithFeedback pendingAction={policyCategory.pendingFields?.visibleTo}>
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_VISIBLE_TO}
                                name={translate('workspace.categories.visibleTo')}
                                // The server rejects visibility changes on a disabled category, so the row is read-only until it's enabled again.
                                onPress={canWriteCategories && policyCategory.enabled ? navigateToVisibleTo : undefined}
                                linkRoute={buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_CATEGORY_VISIBLE_TO.path)}
                                value={visibleToText}
                            />
                        </OfflineWithFeedback>
                    )}
                    {canEditCodesInline ? (
                        <View style={[styles.mh5, styles.mv3]}>
                            <FormFields>
                                <OfflineWithFeedback pendingAction={policyCategory.pendingFields?.['GL Code']}>
                                    <SaveOnBlurTextInput
                                        label={translate('workspace.categories.glCode')}
                                        accessibilityLabel={translate('workspace.categories.glCode')}
                                        value={policyCategory['GL Code'] ?? ''}
                                        onSave={(glCode) => setPolicyCategoryGLCode(policyID, policyCategory.name, glCode, policyCategories)}
                                        getErrorMessage={getCodeErrorText}
                                        onEditingChange={trackInputEditing}
                                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_GL_CODE}
                                    />
                                </OfflineWithFeedback>
                                <OfflineWithFeedback pendingAction={policyCategory.pendingFields?.['Payroll Code']}>
                                    <SaveOnBlurTextInput
                                        label={translate('workspace.categories.payrollCode')}
                                        accessibilityLabel={translate('workspace.categories.payrollCode')}
                                        value={policyCategory['Payroll Code'] ?? ''}
                                        onSave={(payrollCode) => setPolicyCategoryPayrollCode(policyID, policyCategory.name, payrollCode, policyCategories)}
                                        getErrorMessage={getCodeErrorText}
                                        onEditingChange={trackInputEditing}
                                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_PAYROLL_CODE}
                                    />
                                </OfflineWithFeedback>
                            </FormFields>
                        </View>
                    ) : (
                        <>
                            <OfflineWithFeedback pendingAction={policyCategory.pendingFields?.['GL Code']}>
                                <MenuItemField
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_GL_CODE}
                                    name={translate('workspace.categories.glCode')}
                                    onPress={canWriteCategories ? () => navigateToCode(glCodeRoute) : undefined}
                                    linkRoute={isControl ? glCodeRoute : undefined}
                                    value={policyCategory['GL Code']}
                                />
                            </OfflineWithFeedback>
                            <OfflineWithFeedback pendingAction={policyCategory.pendingFields?.['Payroll Code']}>
                                <MenuItemField
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_PAYROLL_CODE}
                                    name={translate('workspace.categories.payrollCode')}
                                    onPress={canWriteCategories ? () => navigateToCode(payrollCodeRoute) : undefined}
                                    linkRoute={isControl ? payrollCodeRoute : undefined}
                                    value={policyCategory['Payroll Code']}
                                />
                            </OfflineWithFeedback>
                        </>
                    )}
                    {categoryRulesEnabled && (
                        <>
                            <OfflineWithFeedback pendingAction={policyCategory.pendingFields?.commentHint}>
                                <MenuItemFieldHTML
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_DESCRIPTION_HINT}
                                    name={translate('workspace.rules.categoryRules.descriptionHint')}
                                    value={policyCategory?.commentHint}
                                    onPress={
                                        canWriteCategories
                                            ? () => {
                                                  navigateToCategoryRule(DYNAMIC_ROUTES.WORKSPACE_CATEGORY_DESCRIPTION_HINT.path);
                                              }
                                            : undefined
                                    }
                                />
                            </OfflineWithFeedback>
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_APPROVER}
                                name={translate('workspace.rules.categoryRules.approver')}
                                value={approverText}
                                onPress={
                                    canWriteCategories
                                        ? () => {
                                              navigateToCategoryRule(DYNAMIC_ROUTES.WORKSPACE_CATEGORY_APPROVER.path);
                                          }
                                        : undefined
                                }
                                linkRoute={isControlPolicy(policy) ? buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_CATEGORY_APPROVER.path) : undefined}
                                isDisabled={approverDisabled}
                            />
                            {approverDisabled && (
                                <MenuItem.HelpTextHTML>
                                    {Parser.replace(translate('workspace.rules.categoryRules.enableWorkflows', `${environmentURL}/${ROUTES.WORKSPACE_MORE_FEATURES.getRoute(policyID)}`))}
                                </MenuItem.HelpTextHTML>
                            )}
                        </>
                    )}
                    {canWriteCategories && !isThereAnyAccountingConnection && (
                        <MenuItemAction
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_DELETE}
                            icon={expensifyIcons.Trashcan}
                            title={translate('workspace.categories.deleteCategory')}
                            onPress={async () => {
                                // Saved before the prompt, so the input holds no unsaved edit that would ask to discard it when the page closes.
                                saveFocusedInput();
                                if (shouldPreventDisableOrDelete) {
                                    showCannotDeleteOrDisableLastCategoryModal();
                                    return;
                                }
                                const {action} = await showConfirmModal({
                                    title: translate('workspace.categories.deleteCategory'),
                                    prompt: translate('workspace.categories.deleteCategoryPrompt'),
                                    confirmText: translate('common.delete'),
                                    cancelText: translate('common.cancel'),
                                    buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                                });
                                if (action === ModalActions.CONFIRM) {
                                    deleteCategoryRef.current();
                                }
                            }}
                        />
                    )}

                    {categoryRulesEnabled && (contextualRules.length > 0 || canWriteRules) && (
                        <>
                            <View style={[styles.mh5, styles.pt3, styles.borderTop]}>
                                <Text style={[styles.textNormal, styles.textStrong, styles.mv3]}>{translate('workspace.rules.categoryRules.title')}</Text>
                            </View>
                            {contextualRules.map((rule) => (
                                <OfflineWithFeedback
                                    key={rule.key}
                                    pendingAction={rule.pendingAction}
                                >
                                    <MenuItem.Root
                                        sentryLabel={rule.sentryLabel}
                                        onPress={rule.isDisabled ? undefined : () => openCategoryRule(rule.dynamicRoutePath)}
                                        isDisabled={rule.isDisabled}
                                    >
                                        <MenuItem.Row>
                                            <MenuItem.Leading>
                                                <MenuItem.Icon src={expensifyIcons.Bolt} />
                                            </MenuItem.Leading>
                                            <MenuItem.Content>
                                                <MenuItem.Title
                                                    numberOfLines={3}
                                                    style={FontUtils.fontFamily.platform.EXP_NEUE}
                                                >
                                                    {rule.summary}
                                                </MenuItem.Title>
                                                {!!rule.conditionSummary && <MenuItem.Description>{rule.conditionSummary}</MenuItem.Description>}
                                            </MenuItem.Content>
                                            {!rule.isDisabled && (
                                                <MenuItem.Trailing>
                                                    <MenuItem.Chevron />
                                                </MenuItem.Trailing>
                                            )}
                                        </MenuItem.Row>
                                    </MenuItem.Root>
                                </OfflineWithFeedback>
                            ))}
                            {canWriteRules && (
                                <MenuItemAction
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_CREATE_RULE}
                                    icon={expensifyIcons.Plus}
                                    title={translate('workspace.rules.categoryRules.createNewRule')}
                                    onPress={() => navigateToCategoryRule(DYNAMIC_ROUTES.WORKSPACE_CATEGORY_RULES_NEW.path)}
                                />
                            )}
                        </>
                    )}
                </ScrollView>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default CategorySettingsPage;
