/**
 * The COUNT Advanced settings: auto-sync and its export method, Sync reimbursed reports with its bill payment account and
 * whether that account has a bank feed in COUNT, and the Expensify Card and Consolidated Travel Billing settlement syncs with their accounts. Each settlement sync only
 * shows when the workspace has that feature.
 */
import Accordion from '@components/Accordion';
import ConnectionLayout from '@components/ConnectionLayout';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';

import useAccordionAnimation from '@hooks/useAccordionAnimation';
import useExpensifyCardProgramFeeds from '@hooks/useExpensifyCardProgramFeeds';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';
import useTravelBillingFundID from '@hooks/useTravelBillingFundID';

import {
    clearCountErrorField,
    updateCountAutoSync,
    updateCountBillPaymentAccountHasFeed,
    updateCountSyncExpensifyCardSettlements,
    updateCountSyncReimbursedReports,
    updateCountSyncTravelBillingSettlements,
} from '@libs/actions/connections/Count';
import {isExpensifyCardFullySetUp} from '@libs/CardUtils';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {areSettingsInErrorFields, settingsPendingAction} from '@libs/PolicyUtils';
import {getTravelBillingCardSettingsKey} from '@libs/TravelBillingUtils';

import withPolicyConnections from '@pages/workspace/withPolicyConnections';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import {isTravelBillingEnabledSelector} from '@selectors/Card';
import {authTokenTypeSelector} from '@selectors/Session';
import {CONST as COMMON_CONST} from 'expensify-common';
import React from 'react';
import {View} from 'react-native';

import {getCountAccount} from './CountAdvancedAccountUtils';

function CountAdvancedPage({policy}: WithPolicyConnectionsProps) {
    const {translate} = useLocalize();
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const styles = useThemeStyles();
    const policyID = policy?.id;
    const countConfig = policy?.connections?.count?.config;
    const autoSync = countConfig?.autoSync?.enabled ?? false;
    const accountingMethod = countConfig?.export?.accountingMethod ?? COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL;
    const syncReimbursedReports = countConfig?.sync?.syncReimbursedReports ?? true;
    const billPaymentAccount = getCountAccount(policy, countConfig?.sync?.billPaymentAccountID);
    const billPaymentAccountHasFeed = countConfig?.sync?.billPaymentAccountHasFeed ?? false;
    const syncExpensifyCardSettlements = countConfig?.sync?.syncExpensifyCardSettlements ?? false;
    const settlementsBankAccount = getCountAccount(policy, countConfig?.sync?.settlementsBankAccountID);
    const syncTravelInvoicingSettlements = countConfig?.sync?.syncTravelInvoicingSettlements ?? false;
    const travelBillingSettlementsBankAccount = getCountAccount(policy, countConfig?.sync?.travelInvoicingSettlementsBankAccountID);
    const travelBillingPayableAccount = getCountAccount(policy, countConfig?.export?.travelInvoicingPayableAccountID);
    const allCardSettings = useExpensifyCardProgramFeeds(policyID);
    const isExpensifyCardsEnabled = Object.values(allCardSettings ?? {})?.some((cardSetting) => isExpensifyCardFullySetUp(policy, cardSetting));

    // Without a card program, the switch only shows so admins can turn off a sync that was saved as on
    const shouldShowCardSettlementToggle = isExpensifyCardsEnabled || countConfig?.sync?.syncExpensifyCardSettlements === true;
    const travelBillingFundID = useTravelBillingFundID(policyID);
    const [isTravelBillingEnabled = false] = useOnyx(getTravelBillingCardSettingsKey(travelBillingFundID), {selector: isTravelBillingEnabledSelector});

    const {isAccordionExpanded: isAutoSyncAccordionExpanded, shouldAnimateAccordionSection: shouldAnimateAutoSyncAccordionSection} = useAccordionAnimation(autoSync);
    const {isAccordionExpanded: isSyncReimbursedReportsAccordionExpanded, shouldAnimateAccordionSection: shouldAnimateSyncReimbursedReportsAccordionSection} =
        useAccordionAnimation(syncReimbursedReports);
    const {isAccordionExpanded: isSyncExpensifyCardSettlementsAccordionExpanded, shouldAnimateAccordionSection: shouldAnimateSyncExpensifyCardSettlementsAccordionSection} =
        useAccordionAnimation(syncExpensifyCardSettlements);
    const {isAccordionExpanded: isSyncTravelBillingSettlementsAccordionExpanded, shouldAnimateAccordionSection: shouldAnimateSyncTravelBillingSettlementsAccordionSection} =
        useAccordionAnimation(syncTravelInvoicingSettlements);

    return (
        <ConnectionLayout
            onBackButtonPress={() => Navigation.goBack(ROUTES.WORKSPACE_CONNECTIONS_ACCOUNTING.getRoute(policyID))}
            displayName="CountAdvancedPage"
            headerTitle="workspace.accounting.advanced"
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={styles.pb2}
            titleStyle={styles.ph5}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.COUNT}
            shouldBeBlocked
        >
            <ToggleSettingOptionRow
                title={translate('workspace.accounting.autoSync')}
                subtitle={translate('workspace.count.autoSyncDescription')}
                switchAccessibilityLabel={translate('workspace.accounting.autoSync')}
                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.AUTO_SYNC_SWITCH}
                shouldPlaceSubtitleBelowSwitch
                wrapperStyle={[styles.mv3, styles.mh5]}
                isActive={autoSync}
                onToggle={() => policyID && updateCountAutoSync(policyID, !autoSync, autoSync)}
                pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.AUTO_SYNC], countConfig?.pendingFields)}
                errors={getLatestErrorField(countConfig ?? {}, CONST.COUNT_CONFIG.AUTO_SYNC)}
                onCloseError={() => policyID && clearCountErrorField(policyID, CONST.COUNT_CONFIG.AUTO_SYNC)}
            />
            <Accordion
                isExpanded={isAutoSyncAccordionExpanded}
                isToggleTriggered={shouldAnimateAutoSyncAccordionSection}
            >
                <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.ACCOUNTING_METHOD], countConfig?.pendingFields)}>
                    <MenuItem.Root
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.ACCOUNTING_METHOD}
                        onPress={callIfAuthenticated(() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_COUNT_EXPORT_METHOD.getRoute(policyID)) : undefined), session)}
                    >
                        <MenuItemField.Row
                            name={translate('workspace.count.accountingMethods.label')}
                            value={translate(`workspace.count.accountingMethods.values.${accountingMethod}`)}
                        >
                            {areSettingsInErrorFields([CONST.COUNT_CONFIG.ACCOUNTING_METHOD], countConfig?.errorFields) && (
                                <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                            )}
                            <MenuItem.Chevron />
                        </MenuItemField.Row>
                        <MenuItem.HelpText message={translate(`workspace.count.accountingMethods.alternateText.${accountingMethod}`)} />
                    </MenuItem.Root>
                </OfflineWithFeedback>
            </Accordion>
            <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
            <ToggleSettingOptionRow
                title={translate('workspace.count.syncReimbursedReports')}
                subtitle={translate('workspace.count.syncReimbursedReportsDescription')}
                switchAccessibilityLabel={translate('workspace.count.syncReimbursedReports')}
                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.SYNC_REIMBURSED_REPORTS_SWITCH}
                shouldPlaceSubtitleBelowSwitch
                wrapperStyle={[styles.mv3, styles.mh5]}
                isActive={syncReimbursedReports}
                onToggle={() => policyID && updateCountSyncReimbursedReports(policyID, !syncReimbursedReports, syncReimbursedReports)}
                pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.SYNC_REIMBURSED_REPORTS], countConfig?.pendingFields)}
                errors={getLatestErrorField(countConfig ?? {}, CONST.COUNT_CONFIG.SYNC_REIMBURSED_REPORTS)}
                onCloseError={() => policyID && clearCountErrorField(policyID, CONST.COUNT_CONFIG.SYNC_REIMBURSED_REPORTS)}
            />
            <Accordion
                isExpanded={isSyncReimbursedReportsAccordionExpanded}
                isToggleTriggered={shouldAnimateSyncReimbursedReportsAccordionSection}
            >
                <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.BILL_PAYMENT_ACCOUNT_ID], countConfig?.pendingFields)}>
                    <MenuItemField
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.BILL_PAYMENT_ACCOUNT}
                        name={translate('workspace.count.billPaymentAccount.label')}
                        onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_COUNT_BILL_PAYMENT_ACCOUNT.getRoute(policyID)) : undefined)}
                        value={billPaymentAccount?.name}
                    >
                        {areSettingsInErrorFields([CONST.COUNT_CONFIG.BILL_PAYMENT_ACCOUNT_ID], countConfig?.errorFields) && (
                            <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                        )}
                    </MenuItemField>
                </OfflineWithFeedback>
                <ToggleSettingOptionRow
                    title={translate('workspace.count.billPaymentAccountHasFeed.label')}
                    subtitle={translate('workspace.count.billPaymentAccountHasFeed.description')}
                    switchAccessibilityLabel={translate('workspace.count.billPaymentAccountHasFeed.label')}
                    switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.BILL_PAYMENT_ACCOUNT_HAS_FEED_SWITCH}
                    shouldPlaceSubtitleBelowSwitch
                    wrapperStyle={[styles.mv3, styles.mh5]}
                    isActive={billPaymentAccountHasFeed}
                    onToggle={() => policyID && updateCountBillPaymentAccountHasFeed(policyID, !billPaymentAccountHasFeed, billPaymentAccountHasFeed)}
                    pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.BILL_PAYMENT_ACCOUNT_HAS_FEED], countConfig?.pendingFields)}
                    errors={getLatestErrorField(countConfig ?? {}, CONST.COUNT_CONFIG.BILL_PAYMENT_ACCOUNT_HAS_FEED)}
                    onCloseError={() => policyID && clearCountErrorField(policyID, CONST.COUNT_CONFIG.BILL_PAYMENT_ACCOUNT_HAS_FEED)}
                />
            </Accordion>
            {shouldShowCardSettlementToggle && (
                <>
                    <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
                    <ToggleSettingOptionRow
                        title={translate('workspace.count.syncExpensifyCardSettlements')}
                        switchAccessibilityLabel={translate('workspace.count.syncExpensifyCardSettlements')}
                        switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.SYNC_EXPENSIFY_CARD_SETTLEMENTS_SWITCH}
                        shouldPlaceSubtitleBelowSwitch
                        wrapperStyle={[styles.mv3, styles.mh5]}
                        isActive={syncExpensifyCardSettlements}
                        onToggle={() => policyID && updateCountSyncExpensifyCardSettlements(policyID, !syncExpensifyCardSettlements, syncExpensifyCardSettlements)}
                        pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS], countConfig?.pendingFields)}
                        errors={getLatestErrorField(countConfig ?? {}, CONST.COUNT_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS)}
                        onCloseError={() => policyID && clearCountErrorField(policyID, CONST.COUNT_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS)}
                    />
                </>
            )}
            {isExpensifyCardsEnabled && (
                <Accordion
                    isExpanded={isSyncExpensifyCardSettlementsAccordionExpanded}
                    isToggleTriggered={shouldAnimateSyncExpensifyCardSettlementsAccordionSection}
                >
                    <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID], countConfig?.pendingFields)}>
                        <MenuItemField
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.SETTLEMENT_ACCOUNT}
                            name={translate('workspace.count.settlementAccount.label')}
                            onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_COUNT_EXPENSIFY_CARD_SETTLEMENT_ACCOUNT.getRoute(policyID)) : undefined)}
                            value={settlementsBankAccount?.name}
                        >
                            {areSettingsInErrorFields([CONST.COUNT_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID], countConfig?.errorFields) && (
                                <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                            )}
                        </MenuItemField>
                    </OfflineWithFeedback>
                </Accordion>
            )}
            {isTravelBillingEnabled && (
                <>
                    <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
                    <ToggleSettingOptionRow
                        title={translate('workspace.count.syncTravelBillingSettlements')}
                        switchAccessibilityLabel={translate('workspace.count.syncTravelBillingSettlements')}
                        switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.SYNC_TRAVEL_BILLING_SETTLEMENTS_SWITCH}
                        shouldPlaceSubtitleBelowSwitch
                        wrapperStyle={[styles.mv3, styles.mh5]}
                        isActive={syncTravelInvoicingSettlements}
                        onToggle={() => policyID && updateCountSyncTravelBillingSettlements(policyID, !syncTravelInvoicingSettlements, syncTravelInvoicingSettlements)}
                        pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.SYNC_TRAVEL_BILLING_SETTLEMENTS], countConfig?.pendingFields)}
                        errors={getLatestErrorField(countConfig ?? {}, CONST.COUNT_CONFIG.SYNC_TRAVEL_BILLING_SETTLEMENTS)}
                        onCloseError={() => policyID && clearCountErrorField(policyID, CONST.COUNT_CONFIG.SYNC_TRAVEL_BILLING_SETTLEMENTS)}
                    />
                    <Accordion
                        isExpanded={isSyncTravelBillingSettlementsAccordionExpanded}
                        isToggleTriggered={shouldAnimateSyncTravelBillingSettlementsAccordionSection}
                    >
                        <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID], countConfig?.pendingFields)}>
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.TRAVEL_BILLING_SETTLEMENT_ACCOUNT}
                                name={translate('workspace.count.travelBillingSettlementAccount.label')}
                                onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_COUNT_TRAVEL_BILLING_SETTLEMENT_ACCOUNT.getRoute(policyID)) : undefined)}
                                value={travelBillingSettlementsBankAccount?.name}
                            >
                                {areSettingsInErrorFields([CONST.COUNT_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID], countConfig?.errorFields) && (
                                    <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                                )}
                            </MenuItemField>
                        </OfflineWithFeedback>
                        <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT_ID], countConfig?.pendingFields)}>
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.TRAVEL_BILLING_PAYABLE_ACCOUNT}
                                name={translate('workspace.count.travelBillingPayableAccount.label')}
                                onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_COUNT_TRAVEL_BILLING_PAYABLE_ACCOUNT.getRoute(policyID)) : undefined)}
                                value={travelBillingPayableAccount?.name}
                            >
                                {areSettingsInErrorFields([CONST.COUNT_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT_ID], countConfig?.errorFields) && (
                                    <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                                )}
                            </MenuItemField>
                        </OfflineWithFeedback>
                    </Accordion>
                </>
            )}
        </ConnectionLayout>
    );
}

export default withPolicyConnections(CountAdvancedPage);
