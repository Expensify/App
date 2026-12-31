import Accordion from '@components/Accordion';
import ConnectionLayout from '@components/ConnectionLayout';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';

import useAccordionAnimation from '@hooks/useAccordionAnimation';
import useCanConfigureCurrencyConversionFees from '@hooks/useCanConfigureCurrencyConversionFees';
import useExpensifyCardProgramFeeds from '@hooks/useExpensifyCardProgramFeeds';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';
import useTravelBillingFundID from '@hooks/useTravelBillingFundID';

import {hasUSExpensifyCardProgram} from '@libs/AccountingSettlementStreamUtils';
import {
    clearRilletErrorField,
    updateRilletAutoCreateVendor,
    updateRilletAutoSync,
    updateRilletSyncExpensifyCardSettlements,
    updateRilletSyncReimbursedReports,
    updateRilletSyncTravelBillingSettlements,
} from '@libs/actions/connections/Rillet';
import {getCardSettings} from '@libs/CardUtils';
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

import RilletSettlementStreamSection from './RilletSettlementStreamSection';

function RilletAdvancedPage({policy}: WithPolicyConnectionsProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const policyID = policy?.id;
    const rilletConfig = policy?.connections?.rillet?.config;
    const rilletData = policy?.connections?.rillet?.data;
    const autoSync = rilletConfig?.autoSync?.enabled ?? true;
    const accountingMethod = rilletConfig?.export?.accountingMethod ?? COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL;
    const autoCreateVendor = rilletConfig?.export?.autoCreateVendor ?? false;
    const syncReimbursedReports = rilletConfig?.sync?.syncReimbursedReports ?? true;
    const achPaymentAccount = rilletData?.accounts?.find((account) => account.code === rilletConfig?.sync?.billPaymentAccountCode);
    const canConfigureCurrencyConversionFees = useCanConfigureCurrencyConversionFees(policy);
    const fxExpenseAccount = rilletData?.accounts?.find((account) => account.code === rilletConfig?.sync?.fxExpenseAccountCode);
    const syncExpensifyCardSettlements = rilletConfig?.sync?.syncExpensifyCardSettlements ?? true;
    const settlementsBankAccount = rilletData?.bankAccounts?.find((bankAccount) => bankAccount.id === rilletConfig?.sync?.settlementsBankAccountID);
    const syncTravelInvoicingSettlements = rilletConfig?.sync?.syncTravelInvoicingSettlements ?? true;
    const travelBillingSettlementsBankAccount = rilletData?.bankAccounts?.find((bankAccount) => bankAccount.id === rilletConfig?.sync?.travelInvoicingSettlementsBankAccountID);
    const allCardSettings = useExpensifyCardProgramFeeds(policyID);
    const hasUSCardProgram = hasUSExpensifyCardProgram(policy?.areExpensifyCardsEnabled, allCardSettings);

    // Rillet still validates an enabled US sync without a US program, so admins need to be able to turn it off.
    const shouldShowUSSettlementToggle = hasUSCardProgram || rilletConfig?.sync?.syncExpensifyCardSettlements === true;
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
            displayName="RilletAdvancedPage"
            headerTitle="workspace.accounting.advanced"
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={styles.pb2}
            titleStyle={styles.ph5}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.RILLET}
            shouldBeBlocked
        >
            <ToggleSettingOptionRow
                title={translate('workspace.accounting.autoSync')}
                subtitle={translate('workspace.rillet.autoSyncDescription')}
                switchAccessibilityLabel={translate('workspace.accounting.autoSync')}
                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.RILLET.AUTO_SYNC_SWITCH}
                shouldPlaceSubtitleBelowSwitch
                wrapperStyle={[styles.mv3, styles.mh5]}
                isActive={autoSync}
                onToggle={() => policyID && updateRilletAutoSync(policyID, !autoSync, autoSync)}
                pendingAction={settingsPendingAction([CONST.RILLET_CONFIG.AUTO_SYNC], rilletConfig?.pendingFields)}
                errors={getLatestErrorField(rilletConfig ?? {}, CONST.RILLET_CONFIG.AUTO_SYNC)}
                onCloseError={() => policyID && clearRilletErrorField(policyID, CONST.RILLET_CONFIG.AUTO_SYNC)}
            />
            <Accordion
                isExpanded={isAutoSyncAccordionExpanded}
                isToggleTriggered={shouldAnimateAutoSyncAccordionSection}
            >
                <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.RILLET_CONFIG.ACCOUNTING_METHOD], rilletConfig?.pendingFields)}>
                    <MenuItem.Root
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.RILLET.ACCOUNTING_METHOD}
                        onPress={callIfAuthenticated(() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_RILLET_EXPORT_METHOD.getRoute(policyID)) : undefined), session)}
                    >
                        <MenuItemField.Row
                            name={translate('workspace.rillet.accountingMethods.label')}
                            value={translate(`workspace.rillet.accountingMethods.values.${accountingMethod}`)}
                        >
                            {areSettingsInErrorFields([CONST.RILLET_CONFIG.ACCOUNTING_METHOD], rilletConfig?.errorFields) && (
                                <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                            )}
                            <MenuItem.Chevron />
                        </MenuItemField.Row>
                        <MenuItem.HelpText message={translate(`workspace.rillet.accountingMethods.alternateText.${accountingMethod}`)} />
                    </MenuItem.Root>
                </OfflineWithFeedback>
            </Accordion>
            <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
            <ToggleSettingOptionRow
                title={translate('workspace.rillet.autoCreateVendor')}
                subtitle={translate('workspace.rillet.autoCreateVendorDescription')}
                switchAccessibilityLabel={translate('workspace.rillet.autoCreateVendor')}
                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.RILLET.AUTO_CREATE_VENDOR_SWITCH}
                shouldPlaceSubtitleBelowSwitch
                wrapperStyle={[styles.mv3, styles.mh5]}
                isActive={autoCreateVendor}
                onToggle={() => policyID && updateRilletAutoCreateVendor(policyID, !autoCreateVendor, autoCreateVendor)}
                pendingAction={settingsPendingAction([CONST.RILLET_CONFIG.AUTO_CREATE_VENDOR], rilletConfig?.pendingFields)}
                errors={getLatestErrorField(rilletConfig ?? {}, CONST.RILLET_CONFIG.AUTO_CREATE_VENDOR)}
                onCloseError={() => policyID && clearRilletErrorField(policyID, CONST.RILLET_CONFIG.AUTO_CREATE_VENDOR)}
            />
            <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
            <ToggleSettingOptionRow
                title={translate('workspace.rillet.syncReimbursedReports')}
                subtitle={translate('workspace.rillet.syncReimbursedReportsDescription')}
                switchAccessibilityLabel={translate('workspace.rillet.syncReimbursedReports')}
                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.RILLET.SYNC_REIMBURSED_REPORTS_SWITCH}
                shouldPlaceSubtitleBelowSwitch
                wrapperStyle={[styles.mv3, styles.mh5]}
                isActive={syncReimbursedReports}
                onToggle={() => policyID && updateRilletSyncReimbursedReports(policyID, !syncReimbursedReports, syncReimbursedReports)}
                pendingAction={settingsPendingAction([CONST.RILLET_CONFIG.SYNC_REIMBURSED_REPORTS], rilletConfig?.pendingFields)}
                errors={getLatestErrorField(rilletConfig ?? {}, CONST.RILLET_CONFIG.SYNC_REIMBURSED_REPORTS)}
                onCloseError={() => policyID && clearRilletErrorField(policyID, CONST.RILLET_CONFIG.SYNC_REIMBURSED_REPORTS)}
            />
            <Accordion
                isExpanded={isSyncReimbursedReportsAccordionExpanded}
                isToggleTriggered={shouldAnimateSyncReimbursedReportsAccordionSection}
            >
                <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.RILLET_CONFIG.BILL_PAYMENT_ACCOUNT_CODE], rilletConfig?.pendingFields)}>
                    <MenuItemField
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.RILLET.ACH_PAYMENT_ACCOUNT}
                        name={translate('workspace.rillet.achPaymentAccount.label')}
                        onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_RILLET_ACH_PAYMENT_ACCOUNT.getRoute(policyID)) : undefined)}
                        value={achPaymentAccount ? `${achPaymentAccount?.code} ${achPaymentAccount?.name}` : undefined}
                    >
                        {areSettingsInErrorFields([CONST.RILLET_CONFIG.BILL_PAYMENT_ACCOUNT_CODE], rilletConfig?.errorFields) && (
                            <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                        )}
                    </MenuItemField>
                </OfflineWithFeedback>
                {canConfigureCurrencyConversionFees && (
                    <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.RILLET_CONFIG.FX_EXPENSE_ACCOUNT_CODE], rilletConfig?.pendingFields)}>
                        <MenuItemField
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.RILLET.FX_EXPENSE_ACCOUNT}
                            name={translate('workspace.rillet.fxExpenseAccount.label')}
                            onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_RILLET_FX_EXPENSE_ACCOUNT.getRoute(policyID)) : undefined)}
                            value={fxExpenseAccount ? `${fxExpenseAccount.code} ${fxExpenseAccount.name}` : undefined}
                        >
                            {areSettingsInErrorFields([CONST.RILLET_CONFIG.FX_EXPENSE_ACCOUNT_CODE], rilletConfig?.errorFields) && (
                                <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                            )}
                        </MenuItemField>
                    </OfflineWithFeedback>
                )}
            </Accordion>
            {shouldShowUSSettlementToggle && (
                <>
                    <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
                    <ToggleSettingOptionRow
                        title={translate('workspace.rillet.syncExpensifyCardSettlements')}
                        switchAccessibilityLabel={translate('workspace.rillet.syncExpensifyCardSettlements')}
                        switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.RILLET.SYNC_EXPENSIFY_CARD_SETTLEMENTS_SWITCH}
                        shouldPlaceSubtitleBelowSwitch
                        wrapperStyle={[styles.mv3, styles.mh5]}
                        isActive={syncExpensifyCardSettlements}
                        onToggle={() => policyID && updateRilletSyncExpensifyCardSettlements(policyID, !syncExpensifyCardSettlements, syncExpensifyCardSettlements)}
                        pendingAction={settingsPendingAction([CONST.RILLET_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS], rilletConfig?.pendingFields)}
                        errors={getLatestErrorField(rilletConfig ?? {}, CONST.RILLET_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS)}
                        onCloseError={() => policyID && clearRilletErrorField(policyID, CONST.RILLET_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS)}
                    />
                </>
            )}
            {hasUSCardProgram && (
                <Accordion
                    isExpanded={isSyncExpensifyCardSettlementsAccordionExpanded}
                    isToggleTriggered={shouldAnimateSyncExpensifyCardSettlementsAccordionSection}
                >
                    <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.RILLET_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID], rilletConfig?.pendingFields)}>
                        <MenuItemField
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.RILLET.SETTLEMENT_ACCOUNT}
                            name={translate('workspace.rillet.settlementAccount.label')}
                            onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_RILLET_EXPENSIFY_CARD_SETTLEMENT_ACCOUNT.getRoute(policyID)) : undefined)}
                            value={settlementsBankAccount ? `${settlementsBankAccount?.accountCode} ${settlementsBankAccount?.name}` : undefined}
                        >
                            {areSettingsInErrorFields([CONST.RILLET_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID], rilletConfig?.errorFields) && (
                                <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                            )}
                        </MenuItemField>
                    </OfflineWithFeedback>
                </Accordion>
            )}
            {!!policyID && (
                <>
                    <RilletSettlementStreamSection
                        policyID={policyID}
                        currency={CONST.CURRENCY.GBP}
                    />
                    <RilletSettlementStreamSection
                        policyID={policyID}
                        currency={CONST.CURRENCY.EUR}
                    />
                </>
            )}
            {isTravelBillingEnabled && (
                <>
                    <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
                    <ToggleSettingOptionRow
                        title={translate('workspace.rillet.syncTravelBillingSettlements')}
                        switchAccessibilityLabel={translate('workspace.rillet.syncTravelBillingSettlements')}
                        switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.RILLET.SYNC_TRAVEL_BILLING_SETTLEMENTS_SWITCH}
                        shouldPlaceSubtitleBelowSwitch
                        wrapperStyle={[styles.mv3, styles.mh5]}
                        isActive={syncTravelInvoicingSettlements}
                        onToggle={() => policyID && updateRilletSyncTravelBillingSettlements(policyID, !syncTravelInvoicingSettlements, syncTravelInvoicingSettlements)}
                        pendingAction={settingsPendingAction([CONST.RILLET_CONFIG.SYNC_TRAVEL_BILLING_SETTLEMENTS], rilletConfig?.pendingFields)}
                        errors={getLatestErrorField(rilletConfig ?? {}, CONST.RILLET_CONFIG.SYNC_TRAVEL_BILLING_SETTLEMENTS)}
                        onCloseError={() => policyID && clearRilletErrorField(policyID, CONST.RILLET_CONFIG.SYNC_TRAVEL_BILLING_SETTLEMENTS)}
                    />
                    <Accordion
                        isExpanded={isSyncTravelBillingSettlementsAccordionExpanded}
                        isToggleTriggered={shouldAnimateSyncTravelBillingSettlementsAccordionSection}
                    >
                        <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.RILLET_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID], rilletConfig?.pendingFields)}>
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.RILLET.TRAVEL_BILLING_SETTLEMENT_ACCOUNT}
                                name={translate('workspace.rillet.travelBillingSettlementAccount.label')}
                                onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_RILLET_TRAVEL_BILLING_SETTLEMENT_ACCOUNT.getRoute(policyID)) : undefined)}
                                value={travelBillingSettlementsBankAccount ? `${travelBillingSettlementsBankAccount?.accountCode} ${travelBillingSettlementsBankAccount?.name}` : undefined}
                            >
                                {areSettingsInErrorFields([CONST.RILLET_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID], rilletConfig?.errorFields) && (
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

export default withPolicyConnections(RilletAdvancedPage);
