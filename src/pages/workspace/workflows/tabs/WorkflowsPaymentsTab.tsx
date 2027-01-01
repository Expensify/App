import ConnectionStatusBadge from '@components/ConnectionStatusBadge';
import ConnectionStatusMessage from '@components/ConnectionStatusMessage';
import Icon from '@components/Icon';
import getBankIcon from '@components/Icon/BankIcons';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import MenuItemSectionRoot from '@components/MenuItem/presets/MenuItemSectionRoot';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import RenderHTML from '@components/RenderHTML';
import Text from '@components/Text';

import useCanConfigureCurrencyConversionFees from '@hooks/useCanConfigureCurrencyConversionFees';
import useConfirmModal from '@hooks/useConfirmModal';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePersonalDetailByLogin from '@hooks/usePersonalDetailByLogin';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import usePolicy from '@hooks/usePolicy';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import usePrimaryContactMethod from '@hooks/usePrimaryContactMethod';
import useThemeStyles from '@hooks/useThemeStyles';

import {
    clearPolicyErrorField,
    isCurrencySupportedForDirectReimbursement,
    isCurrencySupportedForGlobalReimbursement,
    setWorkspaceReimbursement,
    toggleCollectDepositAccounts,
} from '@libs/actions/Policy/Policy';
import {getBankAccountConnectionStatus, isBankAccountPartiallySetup, showUnlockAlreadyRequestedModal} from '@libs/BankAccountUtils';
import {getLatestErrorField} from '@libs/ErrorUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {getPaymentMethodDescription} from '@libs/PaymentUtils';
import {temporaryGetDisplayNameOrDefault} from '@libs/PersonalDetailsUtils';
import {getReimbursementChoice, hasReimbursementCountries, isPolicyAdmin, isSubmitPolicy} from '@libs/PolicyUtils';
import {hasInProgressVBBA} from '@libs/ReimbursementAccountUtils';
import {getEligibleExistingBusinessBankAccounts} from '@libs/WorkflowUtils';

import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';
import WorkspaceWiseGlobalReimbursementsBanner from '@pages/workspace/workflows/WorkspaceWiseGlobalReimbursementsBanner';

import {pressLockedBankAccount} from '@userActions/BankAccounts';
import {navigateToBankAccountRoute} from '@userActions/ReimbursementAccount';
import {navigateToConciergeChat} from '@userActions/Report';
import {callIfAuthenticated, getLinkRouteIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import type {Country} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import {authTokenTypeSelector} from '@selectors/Session';
import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import WorkflowsSectionCard from './WorkflowsSectionCard';

type WorkflowsPaymentsTabProps = {
    policyID: string;
};

function WorkflowsPaymentsTab({policyID}: WorkflowsPaymentsTabProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {translate, formatPhoneNumber} = useLocalize();
    const styles = useThemeStyles();
    const policy = usePolicy(policyID);
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Plus']);
    const {showConfirmModal} = useConfirmModal();
    const {isOffline} = useNetwork();
    const canConfigureCurrencyConversionFees = useCanConfigureCurrencyConversionFees(policy);
    const {isBetaEnabled} = usePermissions();

    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [reimbursementAccount] = useOnyx(ONYXKEYS.REIMBURSEMENT_ACCOUNT);
    const primaryLogin = usePrimaryContactMethod();
    const [conciergePersonalDetails] = usePersonalDetailsByIDs([CONST.ACCOUNT_ID.CONCIERGE]);

    const delegateAccountID = useDelegateAccountID();
    const {accountID: currentUserAccountID, login: currentUserLogin = ''} = useCurrentUserPersonalDetails();
    const isUserReimburser = primaryLogin !== undefined && (policy?.achAccount?.reimburser ?? policy?.owner) === primaryLogin;
    const {
        canWrite: canWritePayments,
        showReadOnlyModal,
        withReadOnlyFallback: withPaymentsReadOnlyFallback,
    } = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.WORKFLOWS_PAYMENTS);
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();

    const isSubmitPolicyWorkspace = isSubmitPolicy(policy);
    const hasValidExistingAccounts =
        getEligibleExistingBusinessBankAccounts(bankAccountList, policy?.outputCurrency, true, undefined, isBetaEnabled(CONST.BETAS.MISMATCHED_REIMBURSEMENT_CURRENCY)).length > 0;

    const policyReimburserEmail = policy?.achAccount?.reimburser ?? policy?.owner;
    const displayNameForAuthorizedPayer = usePersonalDetailByLogin(policyReimburserEmail, (details) =>
        temporaryGetDisplayNameOrDefault({
            passedPersonalDetails: details,
            defaultValue: policyReimburserEmail,
            translate,
            formatPhoneNumber,
        }),
    );

    const isNonUSDWorkspace = policy?.outputCurrency !== CONST.CURRENCY.USD;
    const achData = reimbursementAccount?.achData;
    const shouldShowContinueModal = hasInProgressVBBA(achData, isNonUSDWorkspace, policy?.id);

    const showAddBankAccountPermissionModal = () => {
        showConfirmModal({
            title: translate('workspace.bankAccount.workspaceCurrencyNotSupported'),
            prompt: translate('workspace.bankAccount.notAllowedToAddBankAccount'),
            confirmText: translate('common.buttonConfirm'),
            shouldShowCancelButton: false,
        });
    };

    const confirmCurrencyChangeAndHideModal = () => {
        if (!policy) {
            return;
        }
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_CURRENCY.getRoute({isForcedToChangeCurrency: true})));
    };

    const workflowsBackTo = ROUTES.WORKSPACE_WORKFLOWS.getRoute(policyID);

    const isBankAccountFullySetup = policy?.achAccount && (policy?.achAccount.state === CONST.BANK_ACCOUNT.STATE.OPEN || policy?.achAccount.state === CONST.BANK_ACCOUNT.STATE.LOCKED);
    const bankAccountConnectedToWorkspace = Object.values(bankAccountList ?? {}).find(
        (bankAccount) =>
            bankAccount?.accountData?.additionalData?.policyID === policy?.id || (!!policy?.achAccount?.bankAccountID && bankAccount?.methodID === policy.achAccount.bankAccountID),
    );
    const bankName = isBankAccountFullySetup ? (policy?.achAccount?.bankName ?? '') : (bankAccountConnectedToWorkspace?.accountData?.additionalData?.bankName ?? '');
    const addressName = isBankAccountFullySetup ? (policy?.achAccount?.addressName ?? '') : (bankAccountConnectedToWorkspace?.accountData?.addressName ?? '');
    const accountData = isBankAccountFullySetup ? policy?.achAccount : bankAccountConnectedToWorkspace?.accountData;
    const bankTitle = addressName.includes(CONST.MASKED_PAN_PREFIX) ? bankName : addressName;
    const bankAccountID = isBankAccountFullySetup ? policy?.achAccount?.bankAccountID : bankAccountConnectedToWorkspace?.methodID;
    const state = isBankAccountFullySetup ? (policy?.achAccount?.state ?? '') : (bankAccountConnectedToWorkspace?.accountData?.state ?? '');
    const isAccountInSetupState = isBankAccountPartiallySetup(state);
    const isBusinessBankAccountLocked = state === CONST.BANK_ACCOUNT.STATE.LOCKED;
    const canChangePayer = canWritePayments && !isAccountInSetupState;

    const shouldShowBankAccount = (!!isBankAccountFullySetup || !!bankAccountConnectedToWorkspace) && getReimbursementChoice(policy) !== CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO;
    const shouldShowPayer = shouldShowBankAccount || getReimbursementChoice(policy) !== CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO;
    const bankAccountPendingAction = bankAccountConnectedToWorkspace?.pendingAction;
    const isBankAccountPendingDelete = bankAccountPendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;

    const bankIcon = getBankIcon({
        bankName,
        isCard: false,
        styles,
    });

    const hasReimburserError = !!policy?.errorFields?.reimburser;
    // `||` not `??`: bankCurrency can be an empty string, which should fall through to additionalData.
    const bankAccountCurrency = bankAccountConnectedToWorkspace?.bankCurrency || bankAccountConnectedToWorkspace?.accountData?.additionalData?.currency;
    const bankConnectionStatus = getBankAccountConnectionStatus(accountData, bankAccountCurrency);
    const bankConnectionBrickRoadIndicator = bankConnectionStatus?.brickRoadIndicator ?? (hasReimburserError ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined);
    const bankConnectionStatusAddon = bankConnectionStatus ? (
        <ConnectionStatusBadge
            text={translate(bankConnectionStatus.labelKey)}
            tone={bankConnectionStatus.tone}
            tooltipText={bankConnectionStatus.tooltipKey ? translate(bankConnectionStatus.tooltipKey) : undefined}
        />
    ) : undefined;
    const bankConnectionMessage = bankConnectionStatus?.messageKey ? translate(bankConnectionStatus.messageKey) : undefined;
    const bankConnectionActionText = bankConnectionStatus?.actionKey ? translate(bankConnectionStatus.actionKey) : undefined;
    // The reimburser's unlock request on a locked account is queued optimistically, so it works offline. Every other press
    // opens the bank account flow, which needs a connection.
    const isBankAccountRowBlockedOffline = isOffline && !(isBusinessBankAccountLocked && isUserReimburser);
    const canInteractWithBankAccountRow = canWritePayments && !isBankAccountRowBlockedOffline && !isBankAccountPendingDelete;
    const isAddBankAccountInert = isOffline || !canWritePayments;

    // Only the reimburser can send the unlock request, so a locked account offers no action to anyone else rather than
    // an Unlock button that would instead start connecting a different bank account.
    const canPerformBankAccountAction = !isBusinessBankAccountLocked || isUserReimburser;

    const updateWorkspaceCurrencyPrompt = (
        <View style={[styles.renderHTML, styles.flexRow]}>
            <RenderHTML html={translate('workspace.bankAccount.yourWorkspace')} />
        </View>
    );

    const addBankAccount = () => {
        if (isAccountLocked) {
            showLockedAccountModal();
            return;
        }
        if (!isCurrencySupportedForGlobalReimbursement(policy?.outputCurrency)) {
            if (!isPolicyAdmin(policy, currentUserLogin)) {
                showAddBankAccountPermissionModal();
                return;
            }
            if (isBetaEnabled(CONST.BETAS.MISMATCHED_REIMBURSEMENT_CURRENCY) && hasValidExistingAccounts) {
                Navigation.navigate(ROUTES.BANK_ACCOUNT_CONNECT_EXISTING_BUSINESS_BANK_ACCOUNT.getRoute(policyID, workflowsBackTo));
                return;
            }
            showConfirmModal({
                title: translate('workspace.bankAccount.workspaceCurrencyNotSupported'),
                prompt: updateWorkspaceCurrencyPrompt,
                confirmText: translate('workspace.bankAccount.updateWorkspaceCurrency'),
                cancelText: translate('common.cancel'),
            }).then((result) => {
                if (result.action !== ModalActions.CONFIRM) {
                    return;
                }
                confirmCurrencyChangeAndHideModal();
            });

            return;
        }
        if (!shouldShowBankAccount && hasValidExistingAccounts && !shouldShowContinueModal) {
            Navigation.navigate(ROUTES.BANK_ACCOUNT_CONNECT_EXISTING_BUSINESS_BANK_ACCOUNT.getRoute(policyID, workflowsBackTo));
            return;
        }
        navigateToBankAccountRoute({
            policyID,
            backTo: workflowsBackTo,
        });
    };

    const pressBankAccount = async () => {
        if (bankConnectionStatus?.requiresFixHandler && bankAccountID) {
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.FIX_BANK_ACCOUNT.getRoute(bankAccountID.toString())));
            return;
        }
        if (isAccountLocked) {
            showLockedAccountModal();
            return;
        }
        // User who is reimburser can initiate unlocking process
        if (state === CONST.BANK_ACCOUNT.STATE.LOCKED && bankAccountID && isUserReimburser) {
            const [unlockRequestedAt, conciergeReportID, initiatingBankAccountUnlock, introSelected, onboarding] = await Onyx.multiGet([
                `${ONYXKEYS.COLLECTION.NVP_LOCKED_VBA_UNLOCK_REQUESTED}${bankAccountID}`,
                ONYXKEYS.CONCIERGE_REPORT_ID,
                ONYXKEYS.INITIATING_BANK_ACCOUNT_UNLOCK,
                ONYXKEYS.NVP_INTRO_SELECTED,
                ONYXKEYS.NVP_ONBOARDING,
            ]);
            if (unlockRequestedAt) {
                showUnlockAlreadyRequestedModal(showConfirmModal, translate);
                return;
            }
            pressLockedBankAccount(bankAccountID, translate, conciergeReportID ?? undefined, delegateAccountID, initiatingBankAccountUnlock);
            const {isSelfTourViewed, hasCompletedGuidedSetupFlow} = guidedSetupAndTourStatusSelector(onboarding);
            navigateToConciergeChat({
                conciergeReportID: conciergeReportID ?? undefined,
                introSelected,
                currentUserAccountID,
                isSelfTourViewed,
                hasCompletedGuidedSetupFlow,
                conciergePersonalDetails,
            });
            return;
        }

        const hasOtherEligibleExistingAccounts =
            getEligibleExistingBusinessBankAccounts(bankAccountList, policy?.outputCurrency, true, bankAccountID, isBetaEnabled(CONST.BETAS.MISMATCHED_REIMBURSEMENT_CURRENCY)).length > 0;
        // A non-reimburser can't edit or unlock the workspace's connected account, so if they have another
        // eligible existing account and no setup in progress, let them link it (change the workspace's account).
        if (!isUserReimburser && hasOtherEligibleExistingAccounts && !shouldShowContinueModal) {
            Navigation.navigate(ROUTES.BANK_ACCOUNT_CONNECT_EXISTING_BUSINESS_BANK_ACCOUNT.getRoute(policyID));
            return;
        }

        navigateToBankAccountRoute({
            policyID,
            backTo: workflowsBackTo,
        });
    };

    const updateReimbursementChoice = (isEnabled: boolean) => {
        let newReimbursementChoice;
        if (!isEnabled) {
            newReimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO;
        } else if ((!isBankAccountFullySetup && !bankAccountConnectedToWorkspace) || !isCurrencySupportedForDirectReimbursement(policy?.outputCurrency ?? '')) {
            newReimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL;
        } else {
            newReimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES;
        }

        const newReimburserEmail = policy?.achAccount?.reimburser ?? policy?.owner;
        setWorkspaceReimbursement({
            policyID,
            currentAchAccount: policy?.achAccount,
            currentReimbursementChoice: policy?.reimbursementChoice,
            currentIsCollectDepositAccountsEnabled: policy?.isCollectDepositAccountsEnabled,
            currentReimbursementCountries: policy?.reimbursement?.countries,
            reimbursementChoice: newReimbursementChoice,
            reimburserEmail: newReimburserEmail ?? '',
            bankAccountID: policy?.achAccount?.bankAccountID,
            accountNumber: policy?.achAccount?.accountNumber,
            addressName: policy?.achAccount?.addressName,
            bankName: policy?.achAccount?.bankName,
            state: policy?.achAccount?.state,
            bankAccountList,
        });
    };

    const reimbursementCountries = Object.keys(policy?.reimbursement?.countries ?? {})
        .filter((countryISO): countryISO is Country => countryISO in CONST.ALL_COUNTRIES)
        .map((countryISO) => ({
            countryISO,
            name: translate(`allCountries.${countryISO}`),
            pendingAction: policy?.reimbursement?.countries?.[countryISO]?.pendingAction,
        }))
        .filter((country) => isOffline || country.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
    const reimbursementCountryNames = reimbursementCountries.map((country) => country.name).join(', ');
    const reimbursementCountriesErrors = getLatestErrorField(policy ?? {}, CONST.POLICY.COLLECTION_KEYS.REIMBURSEMENT_COUNTRIES);

    return (
        <WorkflowsSectionCard
            title={translate('workflowsPage.makeOrTrackPaymentsTitle')}
            subtitle={translate('workflowsPage.makeOrTrackPaymentsDescription')}
            switchAccessibilityLabel={translate('workflowsPage.makeOrTrackPaymentsDescription')}
            switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.MAKE_OR_TRACK_PAYMENTS_SWITCH}
            onToggle={(isEnabled: boolean) => {
                if (!canWritePayments) {
                    showReadOnlyModal();
                    return;
                }
                if (isEnabled && isSubmitPolicyWorkspace) {
                    Navigation.navigate(ROUTES.WORKSPACE_UPGRADE.getRoute(policyID, CONST.UPGRADE_FEATURE_INTRO_MAPPING.payments.alias, workflowsBackTo));
                    return;
                }
                if (!isEnabled && (!!bankAccountID || hasReimbursementCountries(policy))) {
                    showConfirmModal({
                        title: translate('workflowsPage.disablePaymentsTitle'),
                        prompt: translate('workflowsPage.disablePaymentsPrompt'),
                        confirmText: translate('common.confirm'),
                        cancelText: translate('common.cancel'),
                        buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                    }).then((result) => {
                        if (result.action !== ModalActions.CONFIRM) {
                            return;
                        }
                        updateReimbursementChoice(false);
                    });
                    return;
                }
                updateReimbursementChoice(isEnabled);
            }}
            subMenuItems={
                <>
                    {shouldShowBankAccount ? (
                        <OfflineWithFeedback pendingAction={bankAccountPendingAction}>
                            <View style={[styles.sectionMenuItemTopDescription, styles.mt5, styles.pb1, styles.pt1]}>
                                <Text style={[styles.textLabelSupportingNormal, styles.colorMuted]}>{translate('workflowsPayerPage.paymentAccount')}</Text>
                            </View>
                            <MenuItem.Group style={[styles.sectionMenuItemTopDescription, styles.mt3, styles.mbn3]}>
                                <MenuItem.Root
                                    onPress={canInteractWithBankAccountRow ? callIfAuthenticated(pressBankAccount, session) : undefined}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.BANK_ACCOUNT}
                                    isDisabled={(!canWritePayments || isBankAccountPendingDelete) && !policy?.pendingFields?.reimbursementChoice}
                                    style={styles.ph0}
                                    forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                                >
                                    <MenuItem.Row>
                                        <MenuItem.Leading>
                                            <View style={[styles.popoverMenuIcon, bankIcon.iconStyles]}>
                                                <Icon
                                                    src={bankIcon.icon}
                                                    height={bankIcon.iconHeight ?? bankIcon.iconSize}
                                                    width={bankIcon.iconWidth ?? bankIcon.iconSize}
                                                />
                                            </View>
                                        </MenuItem.Leading>
                                        <MenuItem.Content>
                                            <MenuItem.Title style={isBankAccountPendingDelete && styles.offlineFeedbackDeleted}>{bankTitle}</MenuItem.Title>
                                            <View style={[styles.flexRow, styles.alignItemsCenter]}>
                                                {bankConnectionStatusAddon}
                                                <Text style={[styles.flex1, !!bankConnectionStatusAddon && styles.ml2, isBankAccountPendingDelete && styles.offlineFeedbackDeleted]}>
                                                    <MenuItem.Description>
                                                        {getPaymentMethodDescription(CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT, accountData, translate)}
                                                    </MenuItem.Description>
                                                </Text>
                                            </View>
                                        </MenuItem.Content>
                                        <MenuItem.Trailing>
                                            {!bankConnectionMessage && !!bankConnectionBrickRoadIndicator && <MenuItem.BrickRoadIndicator status={bankConnectionBrickRoadIndicator} />}
                                            {canWritePayments && !isBankAccountPendingDelete && <MenuItem.Chevron />}
                                        </MenuItem.Trailing>
                                    </MenuItem.Row>
                                </MenuItem.Root>
                                {!!bankConnectionMessage && (
                                    <View style={styles.mb2}>
                                        <ConnectionStatusMessage
                                            message={bankConnectionMessage}
                                            actionText={bankConnectionActionText}
                                            onActionPress={canWritePayments && canPerformBankAccountAction ? pressBankAccount : undefined}
                                            actionSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.BANK_ACCOUNT_CONNECTION_ACTION}
                                            isActionDisabled={!canInteractWithBankAccountRow}
                                            statusTone="danger"
                                            shouldIncludeHorizontalPadding={false}
                                        />
                                    </View>
                                )}
                            </MenuItem.Group>
                        </OfflineWithFeedback>
                    ) : (
                        canWritePayments && (
                            <View style={[styles.mt3, styles.mbn3]}>
                                <MenuItemSectionRoot
                                    isDisabled={isAddBankAccountInert && !policy?.pendingFields?.reimbursementChoice}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.ADD_BANK_ACCOUNT}
                                    onPress={isAddBankAccountInert ? undefined : addBankAccount}
                                >
                                    <MenuItem.Row>
                                        <MenuItem.Leading>
                                            <MenuItem.Icon src={expensifyIcons.Plus} />
                                        </MenuItem.Leading>
                                        <MenuItem.Content>
                                            <MenuItem.Title>{translate('bankAccount.addBankAccount')}</MenuItem.Title>
                                        </MenuItem.Content>
                                        <MenuItem.Trailing>
                                            {hasReimburserError && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                                            <MenuItem.Chevron />
                                        </MenuItem.Trailing>
                                    </MenuItem.Row>
                                </MenuItemSectionRoot>
                            </View>
                        )
                    )}
                    {shouldShowPayer && (
                        <OfflineWithFeedback
                            pendingAction={policy?.pendingFields?.reimburser}
                            shouldDisableOpacity={isOffline && !!policy?.pendingFields?.reimbursementChoice && !!policy?.pendingFields?.reimburser}
                            errors={getLatestErrorField(policy ?? {}, CONST.POLICY.COLLECTION_KEYS.REIMBURSER)}
                            onClose={() => clearPolicyErrorField(policy?.id, CONST.POLICY.COLLECTION_KEYS.REIMBURSER)}
                            errorRowStyles={[styles.ml7]}
                        >
                            <View style={[styles.mt3, styles.mbn3]}>
                                <MenuItemSectionRoot
                                    onPress={canChangePayer ? callIfAuthenticated(() => Navigation.navigate(ROUTES.WORKSPACE_WORKFLOWS_PAYER.getRoute(policyID)), session) : undefined}
                                    linkRoute={getLinkRouteIfAuthenticated(ROUTES.WORKSPACE_WORKFLOWS_PAYER.getRoute(policyID), session)}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.AUTHORIZED_PAYER}
                                >
                                    <MenuItemField.Row
                                        name={translate('workflowsPayerPage.payer')}
                                        value={displayNameForAuthorizedPayer}
                                    >
                                        <>
                                            {hasReimburserError && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                                            {canChangePayer && <MenuItem.Chevron />}
                                        </>
                                    </MenuItemField.Row>
                                </MenuItemSectionRoot>
                            </View>
                        </OfflineWithFeedback>
                    )}
                    {canWritePayments && canConfigureCurrencyConversionFees && (
                        <OfflineWithFeedback
                            pendingAction={policy?.pendingFields?.globalReimbursementFXPreferCompany}
                            errors={getLatestErrorField(policy ?? {}, CONST.POLICY.COLLECTION_KEYS.GLOBAL_REIMBURSEMENT_FX_PREFER_COMPANY)}
                            onClose={() => clearPolicyErrorField(policy?.id, CONST.POLICY.COLLECTION_KEYS.GLOBAL_REIMBURSEMENT_FX_PREFER_COMPANY)}
                            errorRowStyles={[styles.mt3]}
                        >
                            <View style={[styles.mt3, styles.mbn3]}>
                                <MenuItemSectionRoot
                                    onPress={callIfAuthenticated(() => Navigation.navigate(ROUTES.WORKSPACE_WORKFLOWS_CURRENCY_CONVERSION_FEES.getRoute(policyID)), session)}
                                    linkRoute={getLinkRouteIfAuthenticated(ROUTES.WORKSPACE_WORKFLOWS_CURRENCY_CONVERSION_FEES.getRoute(policyID), session)}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.CURRENCY_CONVERSION_FEES}
                                >
                                    <MenuItemField.Row
                                        name={translate('workflowsCurrencyConversionFeesPage.title')}
                                        value={
                                            policy?.globalReimbursementFXPreferCompany
                                                ? translate('workflowsCurrencyConversionFeesPage.companyPays')
                                                : translate('workflowsCurrencyConversionFeesPage.employeePays')
                                        }
                                    >
                                        <MenuItem.Chevron />
                                    </MenuItemField.Row>
                                </MenuItemSectionRoot>
                            </View>
                        </OfflineWithFeedback>
                    )}
                    <WorkspaceWiseGlobalReimbursementsBanner policyID={policyID} />
                    <ToggleSettingOptionRow
                        title={translate('workflowsPage.collectEmployeeBankDetails')}
                        subtitle={translate('workflowsPage.collectEmployeeBankDetailsDescription')}
                        switchAccessibilityLabel={translate('workflowsPage.collectEmployeeBankDetails')}
                        switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.COLLECT_EMPLOYEE_BANK_DETAILS_SWITCH}
                        wrapperStyle={[styles.mt6, styles.pt6, styles.borderTop]}
                        shouldPlaceSubtitleBelowSwitch
                        titleStyle={styles.pv2}
                        isActive={!!policy?.isCollectDepositAccountsEnabled}
                        onToggle={(isEnabled: boolean) => toggleCollectDepositAccounts(policyID, isEnabled, policy?.isCollectDepositAccountsEnabled)}
                        pendingAction={policy?.pendingFields?.isCollectDepositAccountsEnabled}
                        // The section card already dims this row via reimbursementChoice, so skip its own dim to avoid stacking opacity
                        shouldDisableOpacity={!!policy?.pendingFields?.reimbursementChoice}
                        errors={getLatestErrorField(policy ?? {}, CONST.POLICY.COLLECTION_KEYS.IS_COLLECT_DEPOSIT_ACCOUNTS_ENABLED)}
                        onCloseError={() => clearPolicyErrorField(policyID, CONST.POLICY.COLLECTION_KEYS.IS_COLLECT_DEPOSIT_ACCOUNTS_ENABLED)}
                        disabled={!canWritePayments}
                        disabledAction={withPaymentsReadOnlyFallback()}
                        showLockIcon={!canWritePayments}
                        subMenuItems={
                            <OfflineWithFeedback
                                errors={reimbursementCountriesErrors}
                                onClose={() => clearPolicyErrorField(policyID, CONST.POLICY.COLLECTION_KEYS.REIMBURSEMENT_COUNTRIES)}
                            >
                                <MenuItemSectionRoot
                                    onPress={
                                        canWritePayments
                                            ? callIfAuthenticated(() => Navigation.navigate(ROUTES.WORKSPACE_WORKFLOWS_REIMBURSEMENT_COUNTRIES.getRoute(policyID)), session)
                                            : undefined
                                    }
                                    linkRoute={getLinkRouteIfAuthenticated(ROUTES.WORKSPACE_WORKFLOWS_REIMBURSEMENT_COUNTRIES.getRoute(policyID), session)}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.BUSINESS_BANK_ACCOUNT_COUNTRIES}
                                    style={styles.mt3}
                                >
                                    <MenuItem.Row>
                                        <MenuItemField.Content name={translate('workflowsPage.businessBankAccountCountries')}>
                                            {!!reimbursementCountryNames && (
                                                <MenuItem.FieldValue
                                                    numberOfLines={0}
                                                    accessibilityLabel={reimbursementCountryNames}
                                                >
                                                    <Text>
                                                        {reimbursementCountries.map((country, index) => (
                                                            <Text key={country.countryISO}>
                                                                {index > 0 ? ', ' : ''}
                                                                <Text
                                                                    style={[
                                                                        isOffline && !!country.pendingAction && styles.colorMuted,
                                                                        isOffline && country.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE && styles.offlineFeedbackDeleted,
                                                                    ]}
                                                                >
                                                                    {country.name}
                                                                </Text>
                                                            </Text>
                                                        ))}
                                                    </Text>
                                                </MenuItem.FieldValue>
                                            )}
                                        </MenuItemField.Content>
                                        <MenuItem.Trailing>
                                            {!isEmptyObject(reimbursementCountriesErrors) && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                                            {canWritePayments && <MenuItem.Chevron />}
                                        </MenuItem.Trailing>
                                    </MenuItem.Row>
                                    <MenuItem.HelpText message={translate('workflowsPage.businessBankAccountCountriesDescription')} />
                                </MenuItemSectionRoot>
                            </OfflineWithFeedback>
                        }
                    />
                </>
            }
            isActive={getReimbursementChoice(policy) !== CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO}
            pendingAction={policy?.pendingFields?.reimbursementChoice}
            errors={getLatestErrorField(policy ?? {}, CONST.POLICY.COLLECTION_KEYS.REIMBURSEMENT_CHOICE)}
            onCloseError={() => clearPolicyErrorField(policyID, CONST.POLICY.COLLECTION_KEYS.REIMBURSEMENT_CHOICE)}
            disabled={!canWritePayments}
            disabledAction={withPaymentsReadOnlyFallback()}
            showLockIcon={!canWritePayments}
        />
    );
}

export default WorkflowsPaymentsTab;
