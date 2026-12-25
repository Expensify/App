/**
 * Odoo advanced settings: auto sync with its export method, reimbursed report sync with the bill payment journal,
 * and Expensify Card and Consolidated Travel Billing settlement sync with their bank journals.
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
    clearOdooErrorField,
    updateOdooAutoSync,
    updateOdooSyncExpensifyCardSettlements,
    updateOdooSyncReimbursedReports,
    updateOdooSyncTravelInvoicingSettlements,
} from '@libs/actions/connections/Odoo';
import {getCardSettings, isExpensifyCardFullySetUp} from '@libs/CardUtils';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {areSettingsInErrorFields, settingsPendingAction} from '@libs/PolicyUtils';
import {getIsTravelBillingEnabled, getTravelBillingCardSettingsKey} from '@libs/TravelBillingUtils';

import withPolicyConnections from '@pages/workspace/withPolicyConnections';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import {authTokenTypeSelector} from '@selectors/Session';
import {CONST as COMMON_CONST} from 'expensify-common';
import React from 'react';
import {View} from 'react-native';

function OdooAdvancedPage({policy}: WithPolicyConnectionsProps) {
    const {translate} = useLocalize();
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const styles = useThemeStyles();
    const policyID = policy?.id;
    const odooConfig = policy?.connections?.odoo?.config;
    const odooData = policy?.connections?.odoo?.data;
    const autoSync = odooConfig?.autoSync?.enabled ?? false;
    const accountingMethod = odooConfig?.export?.accountingMethod ?? COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL;
    const syncReimbursedReports = odooConfig?.sync?.syncReimbursedReports ?? true;
    const billPaymentJournal = odooData?.journals?.find((journal) => journal.id === odooConfig?.sync?.billPaymentJournalID);
    const syncExpensifyCardSettlements = odooConfig?.sync?.syncExpensifyCardSettlements ?? false;
    const settlementsJournal = odooData?.journals?.find((journal) => journal.id === odooConfig?.sync?.settlementsJournalID);
    const syncTravelInvoicingSettlements = odooConfig?.sync?.syncTravelInvoicingSettlements ?? false;
    const travelBillingSettlementsJournal = odooData?.journals?.find((journal) => journal.id === odooConfig?.sync?.travelInvoicingSettlementsJournalID);
    const travelBillingPayableAccount = odooData?.accounts?.find((account) => account.id === odooConfig?.export?.travelInvoicingPayableAccountID);
    const allCardSettings = useExpensifyCardProgramFeeds(policyID);
    const isExpensifyCardsEnabled = Object.values(allCardSettings ?? {})?.some((cardSetting) => isExpensifyCardFullySetUp(policy, cardSetting));

    // Without a card program, the switch only shows so admins can turn off a sync that was saved as on
    const shouldShowCardSettlementToggle = isExpensifyCardsEnabled || odooConfig?.sync?.syncExpensifyCardSettlements === true;
    const travelBillingFundID = useTravelBillingFundID(policyID);
    const [cardSettings] = useOnyx(getTravelBillingCardSettingsKey(travelBillingFundID));
    const travelSettings = getCardSettings(cardSettings, CONST.TRAVEL.PROGRAM_TRAVEL_US);
    const isTravelBillingEnabled = getIsTravelBillingEnabled(travelSettings);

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
            displayName="OdooAdvancedPage"
            headerTitle="workspace.accounting.advanced"
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={styles.pb2}
            titleStyle={styles.ph5}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.ODOO}
            shouldBeBlocked
        >
            <ToggleSettingOptionRow
                title={translate('workspace.accounting.autoSync')}
                subtitle={translate('workspace.odoo.autoSyncDescription')}
                switchAccessibilityLabel={translate('workspace.accounting.autoSync')}
                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.ODOO.AUTO_SYNC_SWITCH}
                shouldPlaceSubtitleBelowSwitch
                wrapperStyle={[styles.mv3, styles.mh5]}
                isActive={autoSync}
                onToggle={() => policyID && updateOdooAutoSync(policyID, !autoSync, autoSync)}
                pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.AUTO_SYNC], odooConfig?.pendingFields)}
                errors={getLatestErrorField(odooConfig ?? {}, CONST.ODOO_CONFIG.AUTO_SYNC)}
                onCloseError={() => policyID && clearOdooErrorField(policyID, CONST.ODOO_CONFIG.AUTO_SYNC)}
            />
            <Accordion
                isExpanded={isAutoSyncAccordionExpanded}
                isToggleTriggered={shouldAnimateAutoSyncAccordionSection}
            >
                <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.ACCOUNTING_METHOD], odooConfig?.pendingFields)}>
                    <MenuItem.Root
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.ODOO.ACCOUNTING_METHOD}
                        onPress={callIfAuthenticated(() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ODOO_EXPORT_METHOD.getRoute(policyID)) : undefined), session)}
                    >
                        <MenuItemField.Row
                            name={translate('workspace.odoo.accountingMethods.label')}
                            value={translate(`workspace.odoo.accountingMethods.values.${accountingMethod}`)}
                        >
                            {areSettingsInErrorFields([CONST.ODOO_CONFIG.ACCOUNTING_METHOD], odooConfig?.errorFields) && (
                                <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                            )}
                            <MenuItem.Chevron />
                        </MenuItemField.Row>
                        <MenuItem.HelpText message={translate(`workspace.odoo.accountingMethods.alternateText.${accountingMethod}`)} />
                    </MenuItem.Root>
                </OfflineWithFeedback>
            </Accordion>
            <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
            <ToggleSettingOptionRow
                title={translate('workspace.odoo.syncReimbursedReports')}
                subtitle={translate('workspace.odoo.syncReimbursedReportsDescription')}
                switchAccessibilityLabel={translate('workspace.odoo.syncReimbursedReports')}
                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.ODOO.SYNC_REIMBURSED_REPORTS_SWITCH}
                shouldPlaceSubtitleBelowSwitch
                wrapperStyle={[styles.mv3, styles.mh5]}
                isActive={syncReimbursedReports}
                onToggle={() => policyID && updateOdooSyncReimbursedReports(policyID, !syncReimbursedReports, syncReimbursedReports)}
                pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.SYNC_REIMBURSED_REPORTS], odooConfig?.pendingFields)}
                errors={getLatestErrorField(odooConfig ?? {}, CONST.ODOO_CONFIG.SYNC_REIMBURSED_REPORTS)}
                onCloseError={() => policyID && clearOdooErrorField(policyID, CONST.ODOO_CONFIG.SYNC_REIMBURSED_REPORTS)}
            />
            <Accordion
                isExpanded={isSyncReimbursedReportsAccordionExpanded}
                isToggleTriggered={shouldAnimateSyncReimbursedReportsAccordionSection}
            >
                <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.BILL_PAYMENT_JOURNAL_ID], odooConfig?.pendingFields)}>
                    <MenuItemField
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.ODOO.BILL_PAYMENT_JOURNAL}
                        name={translate('workspace.odoo.billPaymentJournal.label')}
                        onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ODOO_BILL_PAYMENT_JOURNAL.getRoute(policyID)) : undefined)}
                        value={billPaymentJournal?.name}
                    >
                        {areSettingsInErrorFields([CONST.ODOO_CONFIG.BILL_PAYMENT_JOURNAL_ID], odooConfig?.errorFields) && (
                            <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                        )}
                    </MenuItemField>
                </OfflineWithFeedback>
            </Accordion>
            {shouldShowCardSettlementToggle && (
                <>
                    <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
                    <ToggleSettingOptionRow
                        title={translate('workspace.odoo.syncExpensifyCardSettlements')}
                        switchAccessibilityLabel={translate('workspace.odoo.syncExpensifyCardSettlements')}
                        switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.ODOO.SYNC_EXPENSIFY_CARD_SETTLEMENTS_SWITCH}
                        shouldPlaceSubtitleBelowSwitch
                        wrapperStyle={[styles.mv3, styles.mh5]}
                        isActive={syncExpensifyCardSettlements}
                        onToggle={() => policyID && updateOdooSyncExpensifyCardSettlements(policyID, !syncExpensifyCardSettlements, syncExpensifyCardSettlements)}
                        pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS], odooConfig?.pendingFields)}
                        errors={getLatestErrorField(odooConfig ?? {}, CONST.ODOO_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS)}
                        onCloseError={() => policyID && clearOdooErrorField(policyID, CONST.ODOO_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS)}
                    />
                </>
            )}
            {isExpensifyCardsEnabled && (
                <Accordion
                    isExpanded={isSyncExpensifyCardSettlementsAccordionExpanded}
                    isToggleTriggered={shouldAnimateSyncExpensifyCardSettlementsAccordionSection}
                >
                    <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.SETTLEMENTS_JOURNAL_ID], odooConfig?.pendingFields)}>
                        <MenuItemField
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.ODOO.SETTLEMENT_JOURNAL}
                            name={translate('workspace.odoo.settlementJournal.label')}
                            onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ODOO_EXPENSIFY_CARD_SETTLEMENT_JOURNAL.getRoute(policyID)) : undefined)}
                            value={settlementsJournal?.name}
                        >
                            {areSettingsInErrorFields([CONST.ODOO_CONFIG.SETTLEMENTS_JOURNAL_ID], odooConfig?.errorFields) && (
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
                        title={translate('workspace.odoo.syncTravelBillingSettlements')}
                        switchAccessibilityLabel={translate('workspace.odoo.syncTravelBillingSettlements')}
                        switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.ODOO.SYNC_TRAVEL_BILLING_SETTLEMENTS_SWITCH}
                        shouldPlaceSubtitleBelowSwitch
                        wrapperStyle={[styles.mv3, styles.mh5]}
                        isActive={syncTravelInvoicingSettlements}
                        onToggle={() => policyID && updateOdooSyncTravelInvoicingSettlements(policyID, !syncTravelInvoicingSettlements, syncTravelInvoicingSettlements)}
                        pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.SYNC_TRAVEL_INVOICING_SETTLEMENTS], odooConfig?.pendingFields)}
                        errors={getLatestErrorField(odooConfig ?? {}, CONST.ODOO_CONFIG.SYNC_TRAVEL_INVOICING_SETTLEMENTS)}
                        onCloseError={() => policyID && clearOdooErrorField(policyID, CONST.ODOO_CONFIG.SYNC_TRAVEL_INVOICING_SETTLEMENTS)}
                    />
                    <Accordion
                        isExpanded={isSyncTravelBillingSettlementsAccordionExpanded}
                        isToggleTriggered={shouldAnimateSyncTravelBillingSettlementsAccordionSection}
                    >
                        <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.TRAVEL_INVOICING_SETTLEMENTS_JOURNAL_ID], odooConfig?.pendingFields)}>
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.ODOO.TRAVEL_BILLING_SETTLEMENT_JOURNAL}
                                name={translate('workspace.odoo.travelBillingSettlementJournal.label')}
                                onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ODOO_TRAVEL_BILLING_SETTLEMENT_JOURNAL.getRoute(policyID)) : undefined)}
                                value={travelBillingSettlementsJournal?.name}
                            >
                                {areSettingsInErrorFields([CONST.ODOO_CONFIG.TRAVEL_INVOICING_SETTLEMENTS_JOURNAL_ID], odooConfig?.errorFields) && (
                                    <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                                )}
                            </MenuItemField>
                        </OfflineWithFeedback>
                        <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.TRAVEL_INVOICING_PAYABLE_ACCOUNT_ID], odooConfig?.pendingFields)}>
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.ODOO.TRAVEL_BILLING_PAYABLE_ACCOUNT}
                                name={translate('workspace.odoo.travelBillingPayableAccount.label')}
                                onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ODOO_TRAVEL_BILLING_PAYABLE_ACCOUNT.getRoute(policyID)) : undefined)}
                                value={travelBillingPayableAccount?.displayName}
                            >
                                {areSettingsInErrorFields([CONST.ODOO_CONFIG.TRAVEL_INVOICING_PAYABLE_ACCOUNT_ID], odooConfig?.errorFields) && (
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

export default withPolicyConnections(OdooAdvancedPage);
