import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePolicyData from '@hooks/usePolicyData';
import usePrivateSubscription from '@hooks/usePrivateSubscription';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useThemeStyles from '@hooks/useThemeStyles';

import {updateQuickbooksOnlineSyncClasses, updateQuickbooksOnlineSyncCustomers, updateQuickbooksOnlineSyncLocations} from '@libs/actions/connections/QuickbooksOnline';
import {updateXeroMappings} from '@libs/actions/connections/Xero';
import {enablePolicyTravel} from '@libs/actions/Policy/Travel';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {getAutoUpdateGovernmentRateCountry, isSharedGovernmentRateCurrency} from '@libs/PolicyDistanceRatesUtils';
import {
    canEditWorkspaceSettings,
    canModifyPlan,
    getDefaultApprover,
    getDistanceRateCustomUnit,
    getPerDiemCustomUnit,
    getUserFriendlyWorkspaceType,
    isAutoPayApprovedReportsAvailable,
    isControlPolicy,
    isPaidGroupPolicy,
    isSubmitPolicy,
} from '@libs/PolicyUtils';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';

import {setUKFuelVATReclaim, setWorkspaceDistanceAutoUpdate} from '@userActions/Policy/DistanceRate';
import {enablePerDiem} from '@userActions/Policy/PerDiem';

import CONST from '@src/CONST';
import {
    enableAutoApprovalOptions,
    enableCompanyCards,
    enableExpensifyCard,
    enablePolicyAutoReimbursementLimit,
    enablePolicyConnections,
    enablePolicyHR,
    enablePolicyInvoiceFields,
    enablePolicyInvoicing,
    enablePolicyRecruiting,
    enablePolicyReportFields,
    enablePolicyRules,
    isCurrencySupportedForDirectReimbursement,
    setPolicyPreventMemberCreatedTitle,
    setPolicyPreventSelfApproval,
    setPolicyReceiptVisibilityPublic,
    setWorkspaceApprovalMode,
    setWorkspaceReimbursement,
    upgradeSubmit,
    upgradeToCorporate,
} from '@src/libs/actions/Policy/Policy';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import {canEditAnyWorkspaceSettingsSelector, ownerPoliciesSelector} from '@src/selectors/Policy';
import type {Policy} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import React, {useEffect, useRef, useState} from 'react';

import UpgradeConfirmation from './UpgradeConfirmation';
import UpgradeIntro from './UpgradeIntro';
import useWorkspaceUpgradeConfirmation from './useWorkspaceUpgradeConfirmation';

type WorkspaceUpgradePageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.UPGRADE>;

function getFeatureNameAlias(featureName: string) {
    switch (featureName) {
        case CONST.REPORT_FIELDS_FEATURE.qbo.classes:
        case CONST.REPORT_FIELDS_FEATURE.qbo.customers:
        case CONST.REPORT_FIELDS_FEATURE.qbo.locations:
        case CONST.REPORT_FIELDS_FEATURE.xero.mapping:
            return CONST.UPGRADE_FEATURE_INTRO_MAPPING.reportFields.alias;
        default: {
            return featureName;
        }
    }
}

function WorkspaceUpgradePage({route}: WorkspaceUpgradePageProps) {
    const styles = useThemeStyles();
    const privateSubscription = usePrivateSubscription();
    const policyID = route.params?.policyID;
    const reportID = route.params?.reportID;
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const [governmentMileageRates] = useOnyx(ONYXKEYS.GOVERNMENT_MILEAGE_RATES);
    // A submit2026 policy can only be upgraded via the UpgradeSubmit command (the server rejects
    // UpgradeToCorporate for it with a 402), and its owner holds the editor role, so the upgrade
    // flow below must key off the policy type rather than admin checks.
    const isUpgradingFromSubmitPolicy = isSubmitPolicy(policy);
    const featureNameAlias = route.params?.featureName && getFeatureNameAlias(route.params.featureName);
    const upgradingFromSubmitLatchPolicyIDRef = useRef<string | undefined>(undefined);
    // upgradePlanType comes from the URL, so only honor the plans we explicitly support upgrading to.
    const rawUpgradePlanType = route.params?.upgradePlanType;
    const upgradePlanType = rawUpgradePlanType === CONST.POLICY.TYPE.TEAM || rawUpgradePlanType === CONST.POLICY.TYPE.CORPORATE ? rawUpgradePlanType : undefined;
    // The euro country picked in Add rate also comes from the URL, and wins over the one stored from an earlier time auto-update was on
    const pickedGovernmentRateCountry = CONST.CUSTOM_UNITS.GOVERNMENT_RATE_SUPPORTED_EUR_COUNTRIES.find((country) => country === route.params?.governmentRateCountry);
    const governmentRateCountry = pickedGovernmentRateCountry ?? getAutoUpdateGovernmentRateCountry(policy);
    const rawIsReclaimVATOnFuel = route.params?.isReclaimVATOnFuel;
    const isReclaimVATOnFuel = rawIsReclaimVATOnFuel === 'true' || rawIsReclaimVATOnFuel === 'false' ? rawIsReclaimVATOnFuel === 'true' : undefined;
    const [upgradingFromSubmit, setUpgradingFromSubmit] = useState<boolean | undefined>(undefined);

    useEffect(() => {
        if (upgradingFromSubmitLatchPolicyIDRef.current !== policyID) {
            upgradingFromSubmitLatchPolicyIDRef.current = policyID;
            setUpgradingFromSubmit(undefined);
        }

        if (!policy?.type) {
            return;
        }

        // eslint-disable-next-line react-hooks/set-state-in-effect -- latch submit-plan snapshot once when policy loads; sticky across upgrade
        setUpgradingFromSubmit((previous) => (previous !== undefined ? previous : isUpgradingFromSubmitPolicy));
    }, [policyID, policy?.type, isUpgradingFromSubmitPolicy]);

    const upgradeFeatureByAlias = featureNameAlias ? Object.values(CONST.UPGRADE_FEATURE_INTRO_MAPPING).find((mappingEntry) => mappingEntry.alias === featureNameAlias) : undefined;

    const feature = upgradeFeatureByAlias?.id === CONST.UPGRADE_FEATURE_INTRO_MAPPING.policyPreventMemberChangingTitle.id ? undefined : upgradeFeatureByAlias;

    const isUpgraded = !!policy?.type && upgradingFromSubmit !== undefined && (isControlPolicy(policy) || !!(upgradingFromSubmit && isPaidGroupPolicy(policy)));
    const {translate} = useLocalize();
    const {isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const {accountID, email = ''} = useCurrentUserPersonalDetails();
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();
    const [priorFirstDayFreeTrial] = useOnyx(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL);
    const [priorLastDayFreeTrial] = useOnyx(ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL);

    const ownerPoliciesSelectorWithAccountID = (policies: OnyxCollection<Policy>) => ownerPoliciesSelector(policies, accountID);
    const [ownerPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: ownerPoliciesSelectorWithAccountID});
    const canEditAnyWorkspaceSettingsSelectorWithLogin = (policies: OnyxCollection<Policy>) => canEditAnyWorkspaceSettingsSelector(policies, email);
    const [canEditAnyWorkspaceSettings] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: canEditAnyWorkspaceSettingsSelectorWithLogin});
    const qboConfig = policy?.connections?.quickbooksOnline?.config;
    const {isOffline} = useNetwork();
    const canPerformUpgrade = canModifyPlan(ownerPolicies, policy) || isUpgradingFromSubmitPolicy;
    const policyData = usePolicyData(policyID);
    const policyDataRef = useRef(policyData);
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);

    useEffect(() => {
        policyDataRef.current = policyData;
    });

    const perDiemCustomUnit = getPerDiemCustomUnit(policy);
    const distanceRateCustomUnit = getDistanceRateCustomUnit(policy);
    const categoryId = route.params?.categoryId;

    const defaultApprover = getDefaultApprover(policy);

    const goBack = () => {
        if ((!feature && featureNameAlias !== CONST.UPGRADE_FEATURE_INTRO_MAPPING.policyPreventMemberChangingTitle.alias) || !policyID) {
            Navigation.dismissModal();
            return;
        }
        switch (feature?.id) {
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvals.id:
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.multiApprovalLevels.id:
                Navigation.goBack();
                if (route.params.backTo) {
                    Navigation.navigate(route.params.backTo);
                }
                return;
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.reportFields.id:
                switch (route.params.featureName) {
                    case CONST.UPGRADE_FEATURE_INTRO_MAPPING.reportFields.alias:
                        return Navigation.goBack(ROUTES.WORKSPACE_REPORTS.getRoute(policyID));
                    default: {
                        Navigation.goBack();
                        if (route.params.backTo) {
                            Navigation.navigate(route.params.backTo);
                        }
                        return;
                    }
                }
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.invoiceFields.id:
                return Navigation.goBack(ROUTES.WORKSPACE_INVOICES.getRoute(policyID));
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.companyCards.id:
                return route.params.backTo ? Navigation.goBack(route.params.backTo) : Navigation.goBack();
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.rules.id:
                // The Rules backTo can carry a tab, and comparing params would replace the mounted route instead of popping.
                return Navigation.goBack(route.params.backTo ?? ROUTES.WORKSPACE_MORE_FEATURES.getRoute(policyID), {compareParams: false});
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.perDiem.id:
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.invoicing.id:
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.companyCardSubmit.id:
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.travelSubmit.id:
                return Navigation.goBack(ROUTES.WORKSPACE_MORE_FEATURES.getRoute(policyID));
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.hr.id:
                // Connections upgrades for HR and passes itself as the page to return to
                return Navigation.goBack(route.params.backTo ?? ROUTES.WORKSPACE_CONNECTIONS_HR.getRoute(policyID));
            default:
                return route.params.backTo ? Navigation.goBack(route.params.backTo) : Navigation.goBack();
        }
    };

    const afterUpgradeAcknowledged = () => {
        if (feature?.id === CONST.UPGRADE_FEATURE_INTRO_MAPPING.companyCards.id && policyID) {
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARDS_ADD_NEW.path, route.params.backTo ?? ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policyID)), {
                forceReplace: true,
            });
            return;
        }
        if (feature?.id === CONST.UPGRADE_FEATURE_INTRO_MAPPING.governmentDistanceRates.id && policyID && isSharedGovernmentRateCurrency(policy?.outputCurrency) && !governmentRateCountry) {
            Navigation.navigate(ROUTES.WORKSPACE_DISTANCE_RATES_GOVERNMENT_RATE_COUNTRY.getRoute(policyID), {forceReplace: true});
            return;
        }
        goBack();
    };

    const requiredPlan = upgradeFeatureByAlias && 'requiredPlan' in upgradeFeatureByAlias ? upgradeFeatureByAlias.requiredPlan : undefined;
    const upgradeTargetType = isUpgradingFromSubmitPolicy ? (upgradePlanType ?? requiredPlan ?? CONST.POLICY.TYPE.TEAM) : CONST.POLICY.TYPE.CORPORATE;

    const onUpgradeToCorporate = () => {
        if (!canPerformUpgrade || !policy) {
            return;
        }

        if (isUpgradingFromSubmitPolicy) {
            upgradeSubmit(policy, upgradeTargetType, email, accountID, priorFirstDayFreeTrial, priorLastDayFreeTrial, reportID, privateSubscription?.type);
            return;
        }

        upgradeToCorporate(policy, feature?.name, privateSubscription?.type);
    };

    const confirmUpgrade = () => {
        if (!policyID) {
            return;
        }
        if (!feature) {
            if (featureNameAlias === CONST.UPGRADE_FEATURE_INTRO_MAPPING.policyPreventMemberChangingTitle.alias) {
                setPolicyPreventMemberCreatedTitle(policyID, true, policy?.fieldList?.[CONST.POLICY.FIELDS.FIELD_LIST_TITLE], getReviewWorkspaceSettingsTaskCompletion());
            }
            return;
        }
        switch (feature.id) {
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.preventSelfApproval.id:
                setPolicyPreventSelfApproval(policyID, true, policy?.preventSelfApproval, getReviewWorkspaceSettingsTaskCompletion());
                break;
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.autoApproveCompliantReports.id:
                enableAutoApprovalOptions(
                    policyID,
                    true,
                    policy?.shouldShowAutoApprovalOptions,
                    policy?.autoApproval?.limit,
                    policy?.autoApproval?.auditRate,
                    getReviewWorkspaceSettingsTaskCompletion(),
                );
                break;
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.autoPayApprovedReports.id:
                // The upgrade is reachable before payments are set up; turning auto-pay on then would silently activate it once a bank account is connected.
                if (!isAutoPayApprovedReportsAvailable(policy)) {
                    break;
                }
                enablePolicyAutoReimbursementLimit(
                    policyID,
                    true,
                    policy?.shouldShowAutoReimbursementLimitOption,
                    policy?.autoReimbursement?.limit,
                    getReviewWorkspaceSettingsTaskCompletion(),
                );
                break;
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.reportFields.id:
                switch (route.params.featureName) {
                    case CONST.REPORT_FIELDS_FEATURE.qbo.classes:
                        updateQuickbooksOnlineSyncClasses(policyID, CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD, qboConfig?.syncClasses);
                        break;
                    case CONST.REPORT_FIELDS_FEATURE.qbo.customers:
                        updateQuickbooksOnlineSyncCustomers(policyID, CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD, qboConfig?.syncCustomers);
                        break;
                    case CONST.REPORT_FIELDS_FEATURE.qbo.locations:
                        updateQuickbooksOnlineSyncLocations(policyID, CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD, qboConfig?.syncLocations);
                        break;
                    case CONST.REPORT_FIELDS_FEATURE.xero.mapping: {
                        const {trackingCategories} = policy?.connections?.xero?.data ?? {};
                        const currentTrackingCategory = trackingCategories?.find((category) => category.id === categoryId);
                        const {mappings} = policy?.connections?.xero?.config ?? {};
                        const currentTrackingCategoryValue = currentTrackingCategory ? (mappings?.[`${CONST.XERO_CONFIG.TRACKING_CATEGORY_PREFIX}${currentTrackingCategory.id}`] ?? '') : '';
                        updateXeroMappings(
                            policyID,
                            categoryId ? {[`${CONST.XERO_CONFIG.TRACKING_CATEGORY_PREFIX}${categoryId}`]: CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.REPORT_FIELD} : {},
                            categoryId ? {[`${CONST.XERO_CONFIG.TRACKING_CATEGORY_PREFIX}${categoryId}`]: currentTrackingCategoryValue} : {},
                        );
                        break;
                    }
                    default: {
                        enablePolicyReportFields(policyID, true);
                    }
                }
                break;
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.invoiceFields.id:
                enablePolicyInvoiceFields(policyID, true);
                break;
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.rules.id:
                // Re-enabling would re-run the sidebar's "just enabled" highlight on a row that already shows.
                if (!policy?.areRulesEnabled) {
                    enablePolicyRules(policy, true, isVendorMatchingBetaEnabled, false, policyDataRef.current);
                }
                break;
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.governmentDistanceRates.id: {
                const isSharedCurrency = isSharedGovernmentRateCurrency(policy?.outputCurrency);
                if (!policy || !distanceRateCustomUnit || (isSharedCurrency && !governmentRateCountry)) {
                    break;
                }
                // Distance Track tax decides whether the fuel bands or the single government rate are copied, so Add rate's choice is set first
                const policyToUpdate =
                    isReclaimVATOnFuel === undefined
                        ? policy
                        : setUKFuelVATReclaim(policy, isReclaimVATOnFuel, true, {isVendorMatchingBetaEnabled, governmentMileageRates, policyData: policyDataRef.current});
                setWorkspaceDistanceAutoUpdate(policyToUpdate, true, governmentMileageRates ?? [], isSharedCurrency ? governmentRateCountry : undefined);
                break;
            }
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.publicReceiptVisibility.id:
                setPolicyReceiptVisibilityPublic(policyID, true, policy?.isReceiptVisibilityPublic);
                break;
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.companyCards.id:
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.companyCardSubmit.id:
                enableCompanyCards(policyID, true, false);
                break;
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.perDiem.id:
                enablePerDiem(policyID, true, perDiemCustomUnit?.customUnitID, false);
                break;
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.hr.id:
                enablePolicyHR(policyID, true);
                break;
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.recruiting.id:
                enablePolicyRecruiting(policyID, true);
                break;
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvals.id:
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvalSubmit.id:
                setWorkspaceApprovalMode(policy, defaultApprover, CONST.POLICY.APPROVAL_MODE.ADVANCED, accountID, email, isTrackIntentUser, rules);
                break;
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvalSubmitReport.id:
                break;
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.expensifyCard.id:
                enableExpensifyCard(policyID, true);
                break;
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.payments.id: {
                let newReimbursementChoice;
                const hasConnectedBank =
                    policy?.achAccount?.bankAccountID && (policy.achAccount.state === CONST.BANK_ACCOUNT.STATE.OPEN || policy.achAccount.state === CONST.BANK_ACCOUNT.STATE.LOCKED);
                if (!hasConnectedBank || !isCurrencySupportedForDirectReimbursement(policy?.outputCurrency ?? '')) {
                    newReimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL;
                } else {
                    newReimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES;
                }

                const newReimburserEmail = policy?.achAccount?.reimburser ?? policy?.owner;
                setWorkspaceReimbursement({
                    policyID,
                    currentAchAccount: policy?.achAccount,
                    currentReimbursementChoice: policy?.reimbursementChoice,
                    reimbursementChoice: newReimbursementChoice,
                    reimburserEmail: newReimburserEmail ?? '',
                    bankAccountID: policy?.achAccount?.bankAccountID,
                    accountNumber: policy?.achAccount?.accountNumber,
                    addressName: policy?.achAccount?.addressName,
                    bankName: policy?.achAccount?.bankName,
                    state: policy?.achAccount?.state,
                });
                break;
            }
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.accounting.id:
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.intuitEnterpriseSuite.id:
                enablePolicyConnections(policyID, true);
                break;
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.travelSubmit.id:
                enablePolicyTravel(policyID, true);
                break;
            case CONST.UPGRADE_FEATURE_INTRO_MAPPING.invoicing.id:
                enablePolicyInvoicing(policyID, true);
                break;
            default:
                break;
        }
    };

    useWorkspaceUpgradeConfirmation({
        policyID,
        isUpgraded,
        canPerformUpgrade,
        upgradingFromSubmit,
        featureID: feature?.id,
        isPendingUpgrade: policy?.isPendingUpgrade,
        confirmUpgrade,
    });

    // Editors can view the intro but only admins can upgrade, so we separate
    // access (canEditWorkspaceSettings) from the upgrade action (canPerformUpgrade).
    // Without a workspace in the route the page only pitches Control and links to the workspace list, so being able
    // to edit any workspace is enough to view it.
    const canViewUpgradePage = policy ? canEditWorkspaceSettings(policy) : canPerformUpgrade || !!canEditAnyWorkspaceSettings;
    if (!canViewUpgradePage) {
        return <NotFoundPage />;
    }

    return (
        <ScreenWrapper
            shouldShowOfflineIndicator
            testID="workspaceUpgradePage"
            offlineIndicatorStyle={styles.mtAuto}
            shouldShowOfflineIndicatorInWideScreen={!isUpgraded}
        >
            <HeaderWithBackButtonAndTitle
                title={translate('common.upgrade')}
                onBackButtonPress={() => {
                    if (isUpgraded) {
                        goBack();
                    } else {
                        Navigation.goBack();
                    }
                }}
            />
            <ScrollView contentContainerStyle={styles.flexGrow1}>
                {!!policy && isUpgraded && (
                    <UpgradeConfirmation
                        afterUpgradeAcknowledged={afterUpgradeAcknowledged}
                        confirmSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.UPGRADE.CONFIRMATION_GOT_IT}
                        policyName={policy.name}
                        planName={getUserFriendlyWorkspaceType(policy.type, translate)}
                    />
                )}
                {!isUpgraded && (
                    <UpgradeIntro
                        policyID={policyID}
                        feature={feature}
                        onUpgrade={onUpgradeToCorporate}
                        upgradeSentryLabel={
                            upgradeTargetType === CONST.POLICY.TYPE.TEAM
                                ? CONST.SENTRY_LABEL.WORKSPACE.UPGRADE.UPGRADE_PLAN.COLLECT
                                : CONST.SENTRY_LABEL.WORKSPACE.UPGRADE.UPGRADE_PLAN.CONTROL
                        }
                        buttonDisabled={isOffline || !canPerformUpgrade}
                        loading={policy?.isPendingUpgrade}
                        backTo={route.params.backTo}
                        upgradePlanType={upgradePlanType}
                    />
                )}
            </ScrollView>
        </ScreenWrapper>
    );
}

export default WorkspaceUpgradePage;
