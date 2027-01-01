import Button from '@components/Button';
import ButtonDisabledWhenOffline from '@components/Button/composed/ButtonDisabledWhenOffline';
import FormHelpMessageRowWithRetryButton from '@components/Domain/FormHelpMessageRowWithRetryButton';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import MenuItemSectionRoot from '@components/MenuItem/presets/MenuItemSectionRoot';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import Section from '@components/Section';
import Text from '@components/Text';

import useConfirmModal from '@hooks/useConfirmModal';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useExpensifyCardFeedsForFeedSelector from '@hooks/useExpensifyCardFeedsForFeedSelector';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';
import useTravelBillingFundID from '@hooks/useTravelBillingFundID';

import {
    clearTravelBillingErrors,
    clearTravelBillingMonthlyLimitErrors,
    clearTravelBillingSettlementAccountErrors,
    clearTravelBillingSettlementFrequencyErrors,
    configureTravelBillingForPolicy,
    deactivateTravelBilling,
    getUpcomingHotelStaysForTravelBillingDeactivation,
    payTravelBillingSpend,
    retryTravelCardsProvisioning,
} from '@libs/actions/TravelBilling';
import {getLastFourDigits} from '@libs/BankAccountUtils';
import {getCardSettings, getEligibleBankAccountsForCard} from '@libs/CardUtils';
import {getLatestErrorField} from '@libs/ErrorUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {rand64} from '@libs/NumberUtils';
import {areTravelPersonalDetailsMissing} from '@libs/PersonalDetailsUtils';
import {hasInProgressUSDVBBA} from '@libs/ReimbursementAccountUtils';
import {buildQueryStringFromFilterFormValues} from '@libs/SearchQueryUtils';
import {
    getIsTravelBillingPayByInvoice,
    getIsTravelBillingEnabled,
    getPendingTravelBillingAmount,
    getTravelBillingCardSettingsKey,
    getTravelBillingFeedID,
    getTravelLimit,
    getTravelSettlementAccount,
    getTravelSettlementFrequency,
    getTravelSpend,
    hasOutstandingTravelBalance,
    hasTravelBillingSettlementAccount,
} from '@libs/TravelBillingUtils';
import {getSearchParamFromPath} from '@libs/Url';

import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import {updateGeneralSettings as updatePolicyGeneralSettings} from '@userActions/Policy/Policy';
import {callIfAuthenticated, getLinkRouteIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import {authTokenTypeSelector} from '@selectors/Session';
import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import TravelBillingLearnHow from './TravelBillingLearnHow';
import TravelBillingSubtitleWrapper from './TravelBillingSubtitleWrapper';

type WorkspaceTravelBillingSectionProps = {
    policyID: string;
};

/**
 * Displays the Travel Billing section within the Workspace Travel page.
 * Shows a setup CTA if Travel Billing is not configured, otherwise shows the settings.
 */
function WorkspaceTravelBillingSection({policyID}: WorkspaceTravelBillingSectionProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const styles = useThemeStyles();
    const {isLargeScreenWidth} = useResponsiveLayout();
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const {convertToDisplayString} = useCurrencyListActions();
    const travelBillingFundID = useTravelBillingFundID(policyID);
    const {allFeeds: accessibleTravelFeeds} = useExpensifyCardFeedsForFeedSelector(policyID, [CONST.TRAVEL.PROGRAM_TRAVEL_US]);

    const {showConfirmModal, closeModal} = useConfirmModal();

    // Ref to track if the "Update to USD" modal is open
    const isCurrencyModalOpen = useRef(false);
    // Ref to track if we should auto-resume the toggle flow after returning from TravelLegalNamePage
    const shouldResumeToggleRef = useRef(false);

    // Read the travel feed from the resolved fund so a shared domain feed shows feed-wide spend and limit.
    const [cardSettings] = useOnyx(getTravelBillingCardSettingsKey(travelBillingFundID));
    const [cardOnWaitlist] = useOnyx(`${ONYXKEYS.COLLECTION.NVP_EXPENSIFY_ON_CARD_WAITLIST}${policyID}`);
    const [account] = useOnyx(ONYXKEYS.ACCOUNT);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const {canWrite: canWriteMoreFeatures, showReadOnlyModal} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.MORE_FEATURES);
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [reimbursementAccount] = useOnyx(ONYXKEYS.REIMBURSEMENT_ACCOUNT);
    const [privatePersonalDetails] = useOnyx(ONYXKEYS.PRIVATE_PERSONAL_DETAILS);
    const [domainMemberData] = useOnyx(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${travelBillingFundID}`);

    // Resolve travel-specific settings from the shared card settings key
    const travelSettings = getCardSettings(cardSettings, CONST.TRAVEL.PROGRAM_TRAVEL_US);

    // Use pure selectors to derive state
    const hasSettlementAccount = hasTravelBillingSettlementAccount(travelSettings);
    const travelSpend = getTravelSpend(travelSettings);

    const pendingSettlementAmount = travelSettings?.pendingSettlementAmount ?? 0;
    const hasPendingSettlement = pendingSettlementAmount > 0;

    // Pay-by-invoice customers owe the sent invoice by wire, so it's surfaced separately from a queued ACH settlement
    const pendingInvoiceAmount = getPendingTravelBillingAmount(travelSettings);
    const hasPendingInvoice = pendingInvoiceAmount > 0;
    const travelLimit = getTravelLimit(travelSettings);
    const settlementAccount = getTravelSettlementAccount(travelSettings, bankAccountList);
    const settlementFrequency = getTravelSettlementFrequency(travelSettings);
    const isMonthlySettlementFrequency = settlementFrequency === CONST.EXPENSIFY_CARD.FREQUENCY_SETTING.MONTHLY;
    const localizedFrequency = isMonthlySettlementFrequency ? translate('workspace.expensifyCard.frequency.monthly') : translate('workspace.expensifyCard.frequency.daily');

    const shouldShowPayButton = travelSpend > 0 && travelSpend > pendingInvoiceAmount && isMonthlySettlementFrequency && !hasPendingSettlement;
    const formattedSpend = convertToDisplayString(travelSpend, CONST.CURRENCY.USD);

    // Mirror the spend so the pay-balance confirmation settles the balance as it stands when the user confirms.
    // The awaited handler would otherwise keep the value captured when the modal was opened.
    const travelSpendRef = useRef(travelSpend);
    useEffect(() => {
        travelSpendRef.current = travelSpend;
    }, [travelSpend]);

    // Pay-by-invoice customers settle by wire against an invoice, so the pay CTA and modal use invoice copy
    const isPayByInvoice = getIsTravelBillingPayByInvoice(travelSettings);
    const payBalanceCtaText = translate(
        isPayByInvoice
            ? 'workspace.moreFeatures.travel.travelBilling.travelBillingSection.subsections.sendInvoiceNowCta'
            : 'workspace.moreFeatures.travel.travelBilling.travelBillingSection.subsections.currentTravelSpendCta',
    );
    const payBalanceModalTitle = isPayByInvoice
        ? translate('workspace.moreFeatures.travel.travelBilling.sendInvoiceModal.title', formattedSpend)
        : translate('workspace.moreFeatures.travel.travelBilling.payBalanceModal.title', formattedSpend);
    const payBalanceModalBody = translate(
        isPayByInvoice ? 'workspace.moreFeatures.travel.travelBilling.sendInvoiceModal.body' : 'workspace.moreFeatures.travel.travelBilling.payBalanceModal.body',
    );

    // The spend label and its buttons only fit on one row on large screens; stack them below otherwise
    const shouldStackButtons = !isLargeScreenWidth;

    // The pending settlement amount for the "payment queued" subtitle
    const formattedQueuedAmount = convertToDisplayString(pendingSettlementAmount, CONST.CURRENCY.USD);
    // The outstanding invoice amount for the "awaiting payment" subtitle
    const formattedPendingInvoiceAmount = convertToDisplayString(pendingInvoiceAmount, CONST.CURRENCY.USD);
    const formattedLimit = convertToDisplayString(travelLimit, CONST.CURRENCY.USD);

    // Settlement account display - show empty if no account is selected
    const settlementAccountNumber = hasSettlementAccount && settlementAccount?.last4 ? `${CONST.MASKED_PAN_PREFIX}${getLastFourDigits(settlementAccount?.last4 ?? '')}` : '';

    // Differentiate toggle errors from settlement account errors based on pendingAction
    // Toggle actions use root pendingAction (UPDATE), settlement account uses pendingFields
    const isTogglePendingAction =
        cardSettings?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE ||
        cardSettings?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD ||
        cardSettings?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
    const isSettlementAccountPendingAction = cardSettings?.pendingFields?.paymentBankAccountID === CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE;

    // Only show errors/pending under the toggle if it's a toggle action
    const toggleErrors = cardSettings?.errors;
    const togglePendingAction = isTogglePendingAction ? cardSettings?.pendingAction : undefined;

    // Only show errors/pending under the settlement account if it's a settlement account action.
    // Only the highest-keyed error is shown, so the backend's specific message takes precedence over the client fallback.
    const latestSettlementAccountError = getLatestErrorField(cardSettings, 'paymentBankAccountID');
    const settlementAccountErrors = isSettlementAccountPendingAction && !isEmptyObject(latestSettlementAccountError) ? latestSettlementAccountError : undefined;
    const settlementAccountPendingAction = isSettlementAccountPendingAction ? cardSettings?.pendingFields?.paymentBankAccountID : undefined;

    // Only show error indicator if we have settlement account errors
    const hasSettlementAccountError = !!settlementAccountErrors;
    // Only the latest error is shown, so the server's specific message replaces the generic one
    const settlementFrequencyErrors = getLatestErrorField(cardSettings, CONST.TRAVEL.MONTHLY_SETTLEMENT_DATE);
    const hasSettlementFrequencyError = !isEmptyObject(settlementFrequencyErrors);
    const hasMonthlyLimitError = !!cardSettings?.errorFields?.monthlySpendLimitPerUser;
    const monthlyLimitErrors = hasMonthlyLimitError ? cardSettings?.errorFields?.monthlySpendLimitPerUser : null;
    const formattedMonthlyLimit = convertToDisplayString(travelSettings?.monthlySpendLimitPerUser ?? 0, CONST.CURRENCY.USD);

    // Bank account eligibility for toggle handler
    const isSetupUnfinished = hasInProgressUSDVBBA(reimbursementAccount?.achData);
    const eligibleBankAccounts = getEligibleBankAccountsForCard(bankAccountList);

    // Determine if Travel Billing is enabled based on isEnabled field
    const isTravelBillingEnabled = getIsTravelBillingEnabled(travelSettings);
    const isOnWaitlist = !!cardOnWaitlist;
    const isLoading = !!cardSettings?.isLoading;
    const hasOutstandingBalance = hasOutstandingTravelBalance(travelSettings);
    const travelProvisioningErrors = domainMemberData?.settings?.travelInvoicing?.errors;
    const hasTravelProvisioningErrors = isTravelBillingEnabled && !!travelProvisioningErrors && Object.keys(travelProvisioningErrors).length > 0;

    /**
     * Opens the pay balance confirmation modal and, once confirmed, triggers the API call with optimistic Onyx update.
     */
    const handlePayBalance = async () => {
        const result = await showConfirmModal({
            title: payBalanceModalTitle,
            prompt: payBalanceModalBody,
            confirmText: payBalanceCtaText,
            cancelText: translate('common.cancel'),
            buttonVariant: CONST.BUTTON_VARIANT.SUCCESS,
        });
        if (result.action !== ModalActions.CONFIRM) {
            return;
        }
        payTravelBillingSpend(policyID, travelBillingFundID, travelSpendRef.current);
    };

    /**
     * Navigates to the Spend page pre-filtered on the Consolidated Travel Billing feed so admins
     * can reconcile their travel spend.
     */
    const handleViewOnSpend = () => {
        const travelFeedID = getTravelBillingFeedID(travelBillingFundID);
        const query = buildQueryStringFromFilterFormValues({
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            feed: [travelFeedID],
        });
        Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES}));
    };

    const continueToggleFlow = () => {
        if (areTravelPersonalDetailsMissing(privatePersonalDetails)) {
            shouldResumeToggleRef.current = true;
            Navigation.navigate(ROUTES.WORKSPACE_TRAVEL_MISSING_PERSONAL_DETAILS.getRoute(policyID));
            return;
        }

        // The domain already runs a travel feed this workspace can join, so let the admin pick one instead of provisioning another.
        if (accessibleTravelFeeds.length > 0) {
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_TRAVEL_BILLING_SELECT_FEED.path, ROUTES.WORKSPACE_TRAVEL.getRoute(policyID)));
            return;
        }

        // Turning ON - check if bank account setup is needed first
        if (!eligibleBankAccounts.length || isSetupUnfinished) {
            // No bank accounts - start add bank account flow
            Navigation.navigate(
                ROUTES.BANK_ACCOUNT_WITH_STEP_TO_OPEN.getRoute({
                    policyID,
                    backTo: ROUTES.WORKSPACE_TRAVEL.getRoute(policyID),
                }),
            );
            return;
        }

        // If no settlement account configured, navigate to settlement account setup
        // The toggle will be enabled after settlement account is selected
        if (!hasSettlementAccount) {
            Navigation.navigate(ROUTES.WORKSPACE_TRAVEL_SETTINGS_ACCOUNT.getRoute(policyID));
            return;
        }

        // Has settlement account - enable Travel Billing and navigate to settlement page to show verification state
        if (settlementAccount?.bankAccountID) {
            configureTravelBillingForPolicy(policyID, travelBillingFundID, settlementAccount.bankAccountID);
        }
        Navigation.navigate(ROUTES.WORKSPACE_TRAVEL_SETTINGS_ACCOUNT.getRoute(policyID));
    };

    const promptCurrencyChangeAndStartFlow = async () => {
        isCurrencyModalOpen.current = true;
        const result = await showConfirmModal({
            title: translate('workspace.moreFeatures.travel.travelBilling.travelBillingSection.title'),
            prompt: translate('workspace.bankAccount.updateCurrencyPrompt'),
            confirmText: translate('workspace.bankAccount.updateToUSD'),
            cancelText: translate('common.cancel'),
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        });
        isCurrencyModalOpen.current = false;
        if (result.action !== ModalActions.CONFIRM || !policy) {
            return;
        }
        updatePolicyGeneralSettings(policy, policy.name, CONST.CURRENCY.USD);
        continueToggleFlow();
    };

    // The upcoming hotel stays check a turn-off is waiting on, so a second tap can't start another.
    const [upcomingHotelStaysCheckID, setUpcomingHotelStaysCheckID] = useState<string>();
    const [upcomingHotelStays] = useOnyx(`${ONYXKEYS.COLLECTION.TRAVEL_BILLING_UPCOMING_HOTEL_STAYS}${policyID}`);
    const isUpcomingHotelStaysAnswered = !!upcomingHotelStaysCheckID && upcomingHotelStays?.checkID === upcomingHotelStaysCheckID && !upcomingHotelStays.isLoading;
    const promptedCheckIDRef = useRef<string | undefined>(undefined);

    const confirmDisableAndDeactivate = async (upcomingHotelStayCount: number | undefined) => {
        // Without a count, travelers may still have reservations on the cards, so the confirmation says so.
        let prompt = translate('workspace.moreFeatures.travel.travelBilling.disableModal.bodyWithReservations');
        if (upcomingHotelStayCount === 0) {
            prompt = translate('workspace.moreFeatures.travel.travelBilling.disableModal.body');
        } else if (upcomingHotelStayCount !== undefined) {
            prompt = translate('workspace.moreFeatures.travel.travelBilling.disableModal.upcomingHotelStays', {count: upcomingHotelStayCount});
        }
        const result = await showConfirmModal({
            title: translate('workspace.moreFeatures.travel.travelBilling.disableModal.title'),
            prompt,
            shouldEnablePromptScroll: true,
            confirmText: translate('workspace.moreFeatures.travel.travelBilling.disableModal.confirm'),
            cancelText: translate('common.cancel'),
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        });
        setUpcomingHotelStaysCheckID(undefined);
        if (result.action !== ModalActions.CONFIRM) {
            return;
        }
        deactivateTravelBilling(policyID, travelBillingFundID);
    };

    const promptDisableAndDeactivate = () => {
        if (upcomingHotelStaysCheckID) {
            return;
        }
        const checkID = rand64();
        setUpcomingHotelStaysCheckID(checkID);

        // Offline, the count can't be fetched.
        if (isOffline) {
            confirmDisableAndDeactivate(undefined);
            return;
        }
        getUpcomingHotelStaysForTravelBillingDeactivation(policyID, checkID);
    };

    useEffect(() => {
        if (!isUpcomingHotelStaysAnswered || promptedCheckIDRef.current === upcomingHotelStaysCheckID) {
            return;
        }
        promptedCheckIDRef.current = upcomingHotelStaysCheckID;
        confirmDisableAndDeactivate(upcomingHotelStays?.upcomingHotelStayCount);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- run once, when this turn-off's own count lands
    }, [isUpcomingHotelStaysAnswered]);

    /**
     * Handle toggle change for Travel Billing.
     * When turning ON:
     *   - If has settlement account: call configureTravelBillingForPolicy
     *   - If no settlement account: navigate to selection (enable happens after selection)
     * When turning OFF: show confirmation modal, then call deactivateTravelBilling.
     */
    const handleToggle = (isEnabled: boolean) => {
        // Block toggling while a card-settings request is in flight here rather than through `disabled`, which would flash the lock icon on the toggle.
        if (isLoading) {
            return;
        }

        // Check if user is on a public domain - Travel Billing requires a private domain
        if (account?.isFromPublicDomain) {
            const hasPolicyIDInActiveRoute = getSearchParamFromPath(Navigation.getActiveRoute(), CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID) !== null;
            const dynamicSuffix = hasPolicyIDInActiveRoute ? DYNAMIC_ROUTES.TRAVEL_PUBLIC_DOMAIN_ERROR.path : DYNAMIC_ROUTES.TRAVEL_PUBLIC_DOMAIN_ERROR.getRoute(policyID);
            Navigation.navigate(createDynamicRoute(dynamicSuffix));
            return;
        }

        if (!isEnabled) {
            // Trying to disable - check for outstanding balance first
            if (hasOutstandingBalance) {
                // Show blocker modal with error message. It is acknowledgement-only, so the result is ignored.
                showConfirmModal({
                    title: translate('workspace.moreFeatures.travel.travelBilling.outstandingBalanceModal.title'),
                    prompt: translate('workspace.moreFeatures.travel.travelBilling.outstandingBalanceModal.body'),
                    confirmText: translate('workspace.moreFeatures.travel.travelBilling.outstandingBalanceModal.confirm'),
                    shouldShowCancelButton: false,
                });
                return;
            }
            // Show confirmation modal before disabling
            promptDisableAndDeactivate();
            return;
        }

        if (policy?.outputCurrency !== CONST.CURRENCY.USD) {
            promptCurrencyChangeAndStartFlow();
            return;
        }

        continueToggleFlow();
    };

    // Dismiss the "Update to USD" modal check if the currency changes to USD externally (e.g. from another device)
    useEffect(() => {
        if (policy?.outputCurrency !== CONST.CURRENCY.USD || !isCurrencyModalOpen.current) {
            return;
        }
        closeModal();
        isCurrencyModalOpen.current = false;
    }, [policy?.outputCurrency, closeModal]);

    // Auto-resume the toggle flow after returning from TravelLegalNamePage
    // When the user saves their legal name and navigates back, privatePersonalDetails updates
    // and this effect re-triggers handleToggle(true) to continue the enabling flow
    useEffect(() => {
        if (!shouldResumeToggleRef.current || areTravelPersonalDetailsMissing(privatePersonalDetails)) {
            return;
        }

        shouldResumeToggleRef.current = false;
        handleToggle(true);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- we only want to trigger this effect when privatePersonalDetails changes
    }, [privatePersonalDetails]);

    const getTravelBillingSubtitle = () => {
        if (!isTravelBillingEnabled) {
            return <TravelBillingSubtitleWrapper htmlComponent={<TravelBillingLearnHow />} />;
        }
        return <TravelBillingSubtitleWrapper />;
    };

    const getToggleDisabledAction = () => {
        if (!canWriteMoreFeatures) {
            return showReadOnlyModal;
        }
        if (isOnWaitlist) {
            return () => Navigation.navigate(ROUTES.WORKSPACE_TRAVEL_SETTINGS_ACCOUNT.getRoute(policyID));
        }
        return undefined;
    };

    const travelBillingSubMenuItems = (
        <>
            {hasTravelProvisioningErrors && (
                <View style={styles.mt4}>
                    <FormHelpMessageRowWithRetryButton
                        message={translate('workspace.moreFeatures.travel.travelBilling.travelBillingSection.subsections.provisioningError')}
                        size={CONST.BUTTON_SIZE.SMALL}
                        onRetry={() => retryTravelCardsProvisioning(policyID, travelBillingFundID, travelProvisioningErrors ?? {})}
                        variant={CONST.BUTTON_VARIANT.DANGER}
                        shouldAlignButtonToMessage
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TRAVEL.RETRY_CARDS_PROVISIONING}
                    />
                </View>
            )}
            <View style={[styles.dFlex, styles.mt6, shouldStackButtons ? [styles.flexColumn, styles.gap3, styles.mb2] : [styles.flexRow, styles.gap4, styles.alignItemsCenter]]}>
                <View style={styles.flex1}>
                    <MenuItemSectionRoot style={(hasPendingSettlement || hasPendingInvoice) && styles.pb1}>
                        <MenuItem.Row>
                            <MenuItemField.Content name={translate('workspace.moreFeatures.travel.travelBilling.travelBillingSection.subsections.currentTravelSpendLabel')}>
                                <MenuItem.FieldValue style={[styles.textNormalThemeText, styles.headerAnonymousFooter]}>{formattedSpend}</MenuItem.FieldValue>
                            </MenuItemField.Content>
                        </MenuItem.Row>
                    </MenuItemSectionRoot>
                    {hasPendingSettlement && (
                        <Text style={[styles.textLabelSupporting, styles.pb3]}>
                            {isPayByInvoice
                                ? translate('workspace.moreFeatures.travel.travelBilling.travelBillingSection.subsections.currentTravelSpendInvoiceQueued')
                                : translate('workspace.moreFeatures.travel.travelBilling.travelBillingSection.subsections.currentTravelSpendPaymentQueued', formattedQueuedAmount)}
                        </Text>
                    )}
                    {hasPendingInvoice && (
                        <Text style={[styles.textLabelSupporting, styles.pb3]}>
                            {translate('workspace.moreFeatures.travel.travelBilling.travelBillingSection.subsections.currentTravelSpendInvoicePending', formattedPendingInvoiceAmount)}
                        </Text>
                    )}
                </View>
                <View style={[styles.dFlex, styles.flexRow, styles.gap2, styles.alignItemsCenter]}>
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TRAVEL.BILLING_VIEW_ON_SPEND}
                        onPress={handleViewOnSpend}
                        style={shouldStackButtons ? styles.flex1 : undefined}
                    >
                        <Button.Text>{translate('workspace.moreFeatures.travel.travelBilling.travelBillingSection.subsections.viewOnSpend')}</Button.Text>
                    </Button>
                    {shouldShowPayButton && canWriteMoreFeatures && (
                        <ButtonDisabledWhenOffline
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TRAVEL.BILLING_PAY_BALANCE}
                            onPress={handlePayBalance}
                            variant={CONST.BUTTON_VARIANT.SUCCESS}
                            style={shouldStackButtons ? styles.flex1 : undefined}
                        >
                            <Button.Text>{payBalanceCtaText}</Button.Text>
                        </ButtonDisabledWhenOffline>
                    )}
                </View>
            </View>
            <MenuItemSectionRoot>
                <MenuItemField.Row
                    name={translate('workspace.moreFeatures.travel.travelBilling.travelBillingSection.subsections.currentTravelLimitLabel')}
                    value={formattedLimit}
                />
            </MenuItemSectionRoot>
            <OfflineWithFeedback
                errors={settlementAccountErrors}
                pendingAction={settlementAccountPendingAction}
                onClose={() => clearTravelBillingSettlementAccountErrors(travelBillingFundID, travelSettings?.previousPaymentBankAccountID ?? null)}
                errorRowStyles={styles.mh2half}
                errorRowTextStyles={styles.mr3}
            >
                <MenuItemSectionRoot
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TRAVEL.BILLING_SETTLEMENT_ACCOUNT}
                    onPress={canWriteMoreFeatures ? callIfAuthenticated(() => Navigation.navigate(ROUTES.WORKSPACE_TRAVEL_SETTINGS_ACCOUNT.getRoute(policyID)), session) : undefined}
                    linkRoute={getLinkRouteIfAuthenticated(ROUTES.WORKSPACE_TRAVEL_SETTINGS_ACCOUNT.getRoute(policyID), session)}
                >
                    <MenuItem.Row>
                        <MenuItem.Content>
                            <MenuItem.FieldName>{translate('workspace.moreFeatures.travel.travelBilling.travelBillingSection.subsections.settlementAccountLabel')}</MenuItem.FieldName>
                            {!!settlementAccountNumber && <MenuItem.FieldValue>{settlementAccountNumber}</MenuItem.FieldValue>}
                        </MenuItem.Content>
                        {(hasSettlementAccountError || canWriteMoreFeatures) && (
                            <MenuItem.Trailing>
                                {hasSettlementAccountError && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                                {canWriteMoreFeatures && <MenuItem.Chevron />}
                            </MenuItem.Trailing>
                        )}
                    </MenuItem.Row>
                </MenuItemSectionRoot>
            </OfflineWithFeedback>
            <OfflineWithFeedback
                errors={settlementFrequencyErrors}
                pendingAction={cardSettings?.pendingFields?.monthlySettlementDate}
                onClose={() => clearTravelBillingSettlementFrequencyErrors(travelBillingFundID, travelSettings?.previousMonthlySettlementDate)}
                errorRowStyles={styles.mh2half}
                errorRowTextStyles={styles.mr3}
            >
                <MenuItemSectionRoot
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TRAVEL.BILLING_SETTLEMENT_FREQUENCY}
                    onPress={canWriteMoreFeatures ? callIfAuthenticated(() => Navigation.navigate(ROUTES.WORKSPACE_TRAVEL_SETTINGS_FREQUENCY.getRoute(policyID)), session) : undefined}
                    linkRoute={getLinkRouteIfAuthenticated(ROUTES.WORKSPACE_TRAVEL_SETTINGS_FREQUENCY.getRoute(policyID), session)}
                >
                    <MenuItemField.Row
                        name={translate('workspace.moreFeatures.travel.travelBilling.travelBillingSection.subsections.settlementFrequencyLabel')}
                        value={localizedFrequency}
                    >
                        {hasSettlementFrequencyError && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                        {canWriteMoreFeatures && <MenuItem.Chevron />}
                    </MenuItemField.Row>
                </MenuItemSectionRoot>
            </OfflineWithFeedback>
            <OfflineWithFeedback
                errors={monthlyLimitErrors}
                pendingAction={cardSettings?.pendingFields?.monthlySpendLimitPerUser}
                onClose={() => clearTravelBillingMonthlyLimitErrors(travelBillingFundID)}
                errorRowStyles={styles.mh2half}
                errorRowTextStyles={styles.mr3}
            >
                <MenuItemSectionRoot
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TRAVEL.BILLING_MONTHLY_LIMIT}
                    onPress={canWriteMoreFeatures ? callIfAuthenticated(() => Navigation.navigate(ROUTES.WORKSPACE_TRAVEL_SETTINGS_MONTHLY_LIMIT.getRoute(policyID)), session) : undefined}
                    linkRoute={getLinkRouteIfAuthenticated(ROUTES.WORKSPACE_TRAVEL_SETTINGS_MONTHLY_LIMIT.getRoute(policyID), session)}
                >
                    <MenuItemField.Row
                        name={translate('workspace.moreFeatures.travel.travelBilling.travelBillingSection.subsections.monthlySpendLimitLabel')}
                        value={formattedMonthlyLimit}
                    >
                        {hasMonthlyLimitError && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                        {canWriteMoreFeatures && <MenuItem.Chevron />}
                    </MenuItemField.Row>
                </MenuItemSectionRoot>
            </OfflineWithFeedback>
        </>
    );

    return (
        <Section isCentralPane>
            <ToggleSettingOptionRow
                title={translate('workspace.moreFeatures.travel.travelBilling.travelBillingSection.title')}
                titleStyle={[styles.textHeadline, styles.cardSectionTitle, styles.accountSettingsSectionTitle]}
                subtitle={getTravelBillingSubtitle()}
                switchAccessibilityLabel={translate('workspace.moreFeatures.travel.travelBilling.travelBillingSection.subtitle')}
                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TRAVEL.TRAVEL_BILLING_SWITCH}
                onToggle={handleToggle}
                isActive={isTravelBillingEnabled}
                disabled={!canWriteMoreFeatures || isOnWaitlist}
                disabledAction={getToggleDisabledAction()}
                showLockIcon={!canWriteMoreFeatures || isOnWaitlist || hasOutstandingBalance}
                pendingAction={togglePendingAction}
                errors={toggleErrors}
                onCloseError={() => clearTravelBillingErrors(travelBillingFundID)}
                subMenuItems={travelBillingSubMenuItems}
            />
        </Section>
    );
}

export default WorkspaceTravelBillingSection;
