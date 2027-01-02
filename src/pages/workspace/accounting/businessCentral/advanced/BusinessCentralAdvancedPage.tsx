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
    clearBusinessCentralErrorField,
    updateBusinessCentralAutoCreateEntities,
    updateBusinessCentralAutoSync,
    updateBusinessCentralExportToNextOpenPeriod,
    updateBusinessCentralSyncExpensifyCardSettlements,
    updateBusinessCentralSyncReimbursedReports,
    updateBusinessCentralSyncTravelBillingSettlements,
} from '@libs/actions/connections/BusinessCentral';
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

function BusinessCentralAdvancedPage({policy}: WithPolicyConnectionsProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const policyID = policy?.id;
    const businessCentralConfig = policy?.connections?.businessCentral?.config;
    const bankAccounts = policy?.connections?.businessCentral?.data?.bankAccounts;
    const autoSync = businessCentralConfig?.autoSync?.enabled ?? false;
    const accountingMethod = businessCentralConfig?.export?.accountingMethod ?? COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL;
    const postingMode = businessCentralConfig?.export?.postingMode ?? CONST.BUSINESS_CENTRAL_POSTING_MODE.CREATE_AND_POST;
    const autoCreateEntities = businessCentralConfig?.export?.autoCreateEntities ?? true;
    const exportToNextOpenPeriod = businessCentralConfig?.export?.exportToNextOpenPeriod ?? false;
    const syncReimbursedReports = businessCentralConfig?.sync?.syncReimbursedReports ?? true;
    const reimbursementBankAccount = bankAccounts?.find((bankAccount) => bankAccount.id === businessCentralConfig?.sync?.reimbursementBankAccountID);
    const syncExpensifyCardSettlements = businessCentralConfig?.sync?.syncExpensifyCardSettlements ?? false;
    const settlementsBankAccount = bankAccounts?.find((bankAccount) => bankAccount.id === businessCentralConfig?.sync?.settlementsBankAccountID);
    const syncTravelInvoicingSettlements = businessCentralConfig?.sync?.syncTravelInvoicingSettlements ?? false;
    const travelBillingSettlementsBankAccount = bankAccounts?.find((bankAccount) => bankAccount.id === businessCentralConfig?.sync?.travelInvoicingSettlementsBankAccountID);
    const travelBillingPayableAccount = bankAccounts?.find((bankAccount) => bankAccount.id === businessCentralConfig?.export?.travelInvoicingPayableAccountID);
    const allCardSettings = useExpensifyCardProgramFeeds(policyID);
    const isExpensifyCardsEnabled = Object.values(allCardSettings ?? {}).some((cardSetting) => isExpensifyCardFullySetUp(policy, cardSetting));
    const travelBillingFundID = useTravelBillingFundID(policyID);
    const [cardSettings] = useOnyx(getTravelBillingCardSettingsKey(travelBillingFundID));
    const travelSettings = getCardSettings(cardSettings, CONST.TRAVEL.PROGRAM_TRAVEL_US);
    const isTravelBillingEnabled = getIsTravelBillingEnabled(travelSettings);

    // Without a card program, the switch only shows so admins can turn off a sync that was saved as on
    const shouldShowCardSettlementToggle = isExpensifyCardsEnabled || businessCentralConfig?.sync?.syncExpensifyCardSettlements === true;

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
            displayName="BusinessCentralAdvancedPage"
            headerTitle="workspace.accounting.advanced"
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={styles.pb2}
            titleStyle={styles.ph5}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL}
            shouldBeBlocked
        >
            <ToggleSettingOptionRow
                title={translate('workspace.accounting.autoSync')}
                subtitle={translate('workspace.businessCentral.advanced.autoSyncDescription')}
                switchAccessibilityLabel={translate('workspace.accounting.autoSync')}
                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL.AUTO_SYNC_SWITCH}
                shouldPlaceSubtitleBelowSwitch
                wrapperStyle={[styles.mv3, styles.mh5]}
                isActive={autoSync}
                onToggle={() => policyID && updateBusinessCentralAutoSync(policyID, !autoSync, autoSync)}
                pendingAction={settingsPendingAction([CONST.BUSINESS_CENTRAL_CONFIG.AUTO_SYNC], businessCentralConfig?.pendingFields)}
                errors={getLatestErrorField(businessCentralConfig ?? {}, CONST.BUSINESS_CENTRAL_CONFIG.AUTO_SYNC)}
                onCloseError={() => policyID && clearBusinessCentralErrorField(policyID, CONST.BUSINESS_CENTRAL_CONFIG.AUTO_SYNC)}
            />
            <Accordion
                isExpanded={isAutoSyncAccordionExpanded}
                isToggleTriggered={shouldAnimateAutoSyncAccordionSection}
            >
                <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.BUSINESS_CENTRAL_CONFIG.ACCOUNTING_METHOD], businessCentralConfig?.pendingFields)}>
                    <MenuItem.Root
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL.ACCOUNTING_METHOD}
                        onPress={callIfAuthenticated(
                            () => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_BUSINESS_CENTRAL_ACCOUNTING_METHOD.getRoute(policyID)) : undefined),
                            session,
                        )}
                    >
                        <MenuItemField.Row
                            name={translate('workspace.businessCentral.advanced.accountingMethods.label')}
                            value={translate(`workspace.businessCentral.advanced.accountingMethods.values.${accountingMethod}`)}
                        >
                            {areSettingsInErrorFields([CONST.BUSINESS_CENTRAL_CONFIG.ACCOUNTING_METHOD], businessCentralConfig?.errorFields) && (
                                <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                            )}
                            <MenuItem.Chevron />
                        </MenuItemField.Row>
                        <MenuItem.HelpText message={translate(`workspace.businessCentral.advanced.accountingMethods.alternateText.${accountingMethod}`)} />
                    </MenuItem.Root>
                </OfflineWithFeedback>
            </Accordion>
            <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.BUSINESS_CENTRAL_CONFIG.POSTING_MODE], businessCentralConfig?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL.POSTING_MODE}
                    name={translate('workspace.businessCentral.advanced.postingMode.label')}
                    onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_BUSINESS_CENTRAL_ADVANCED_POSTING_MODE.getRoute(policyID)) : undefined)}
                    value={translate(`workspace.businessCentral.advanced.postingMode.values.${postingMode}.label`)}
                >
                    {areSettingsInErrorFields([CONST.BUSINESS_CENTRAL_CONFIG.POSTING_MODE], businessCentralConfig?.errorFields) && (
                        <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                    )}
                </MenuItemField>
            </OfflineWithFeedback>
            <ToggleSettingOptionRow
                title={translate('workspace.businessCentral.advanced.autoCreateEntities')}
                switchAccessibilityLabel={translate('workspace.businessCentral.advanced.autoCreateEntities')}
                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL.AUTO_CREATE_ENTITIES_SWITCH}
                wrapperStyle={[styles.mv3, styles.mh5]}
                isActive={autoCreateEntities}
                onToggle={() => policyID && updateBusinessCentralAutoCreateEntities(policyID, !autoCreateEntities, autoCreateEntities)}
                pendingAction={settingsPendingAction([CONST.BUSINESS_CENTRAL_CONFIG.AUTO_CREATE_ENTITIES], businessCentralConfig?.pendingFields)}
                errors={getLatestErrorField(businessCentralConfig ?? {}, CONST.BUSINESS_CENTRAL_CONFIG.AUTO_CREATE_ENTITIES)}
                onCloseError={() => policyID && clearBusinessCentralErrorField(policyID, CONST.BUSINESS_CENTRAL_CONFIG.AUTO_CREATE_ENTITIES)}
            />
            <ToggleSettingOptionRow
                title={translate('workspace.businessCentral.advanced.exportToNextOpenPeriod')}
                subtitle={translate('workspace.businessCentral.advanced.exportToNextOpenPeriodDescription')}
                switchAccessibilityLabel={translate('workspace.businessCentral.advanced.exportToNextOpenPeriod')}
                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL.EXPORT_TO_NEXT_OPEN_PERIOD_SWITCH}
                shouldPlaceSubtitleBelowSwitch
                wrapperStyle={[styles.mv3, styles.mh5]}
                isActive={exportToNextOpenPeriod}
                onToggle={() => policyID && updateBusinessCentralExportToNextOpenPeriod(policyID, !exportToNextOpenPeriod, exportToNextOpenPeriod)}
                pendingAction={settingsPendingAction([CONST.BUSINESS_CENTRAL_CONFIG.EXPORT_TO_NEXT_OPEN_PERIOD], businessCentralConfig?.pendingFields)}
                errors={getLatestErrorField(businessCentralConfig ?? {}, CONST.BUSINESS_CENTRAL_CONFIG.EXPORT_TO_NEXT_OPEN_PERIOD)}
                onCloseError={() => policyID && clearBusinessCentralErrorField(policyID, CONST.BUSINESS_CENTRAL_CONFIG.EXPORT_TO_NEXT_OPEN_PERIOD)}
            />
            <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
            <ToggleSettingOptionRow
                title={translate('workspace.businessCentral.advanced.syncReimbursedReports')}
                subtitle={translate('workspace.businessCentral.advanced.syncReimbursedReportsDescription')}
                switchAccessibilityLabel={translate('workspace.businessCentral.advanced.syncReimbursedReports')}
                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL.SYNC_REIMBURSED_REPORTS_SWITCH}
                shouldPlaceSubtitleBelowSwitch
                wrapperStyle={[styles.mv3, styles.mh5]}
                isActive={syncReimbursedReports}
                onToggle={() => policyID && updateBusinessCentralSyncReimbursedReports(policyID, !syncReimbursedReports, syncReimbursedReports)}
                pendingAction={settingsPendingAction([CONST.BUSINESS_CENTRAL_CONFIG.SYNC_REIMBURSED_REPORTS], businessCentralConfig?.pendingFields)}
                errors={getLatestErrorField(businessCentralConfig ?? {}, CONST.BUSINESS_CENTRAL_CONFIG.SYNC_REIMBURSED_REPORTS)}
                onCloseError={() => policyID && clearBusinessCentralErrorField(policyID, CONST.BUSINESS_CENTRAL_CONFIG.SYNC_REIMBURSED_REPORTS)}
            />
            <Accordion
                isExpanded={isSyncReimbursedReportsAccordionExpanded}
                isToggleTriggered={shouldAnimateSyncReimbursedReportsAccordionSection}
            >
                <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.BUSINESS_CENTRAL_CONFIG.REIMBURSEMENT_BANK_ACCOUNT_ID], businessCentralConfig?.pendingFields)}>
                    <MenuItemField
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL.REIMBURSEMENT_BANK_ACCOUNT}
                        name={translate('workspace.businessCentral.advanced.reimbursementBankAccount.label')}
                        onPress={() =>
                            policyID
                                ? Navigation.navigate(
                                      ROUTES.POLICY_ACCOUNTING_BUSINESS_CENTRAL_BANK_ACCOUNT_SELECTOR.getRoute(policyID, CONST.BUSINESS_CENTRAL_CONFIG.REIMBURSEMENT_BANK_ACCOUNT_ID),
                                  )
                                : undefined
                        }
                        value={reimbursementBankAccount ? `${reimbursementBankAccount.number} ${reimbursementBankAccount.name}` : undefined}
                    >
                        {areSettingsInErrorFields([CONST.BUSINESS_CENTRAL_CONFIG.REIMBURSEMENT_BANK_ACCOUNT_ID], businessCentralConfig?.errorFields) && (
                            <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                        )}
                    </MenuItemField>
                </OfflineWithFeedback>
            </Accordion>
            {shouldShowCardSettlementToggle && (
                <>
                    <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
                    <ToggleSettingOptionRow
                        title={translate('workspace.businessCentral.advanced.syncExpensifyCardSettlements')}
                        switchAccessibilityLabel={translate('workspace.businessCentral.advanced.syncExpensifyCardSettlements')}
                        switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL.SYNC_EXPENSIFY_CARD_SETTLEMENTS_SWITCH}
                        wrapperStyle={[styles.mv3, styles.mh5]}
                        isActive={syncExpensifyCardSettlements}
                        onToggle={() => policyID && updateBusinessCentralSyncExpensifyCardSettlements(policyID, !syncExpensifyCardSettlements, syncExpensifyCardSettlements)}
                        pendingAction={settingsPendingAction([CONST.BUSINESS_CENTRAL_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS], businessCentralConfig?.pendingFields)}
                        errors={getLatestErrorField(businessCentralConfig ?? {}, CONST.BUSINESS_CENTRAL_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS)}
                        onCloseError={() => policyID && clearBusinessCentralErrorField(policyID, CONST.BUSINESS_CENTRAL_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS)}
                    />
                </>
            )}
            {isExpensifyCardsEnabled && (
                <Accordion
                    isExpanded={isSyncExpensifyCardSettlementsAccordionExpanded}
                    isToggleTriggered={shouldAnimateSyncExpensifyCardSettlementsAccordionSection}
                >
                    <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.BUSINESS_CENTRAL_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID], businessCentralConfig?.pendingFields)}>
                        <MenuItemField
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL.SETTLEMENTS_BANK_ACCOUNT}
                            name={translate('workspace.businessCentral.advanced.settlementsBankAccount.label')}
                            onPress={() =>
                                policyID
                                    ? Navigation.navigate(
                                          ROUTES.POLICY_ACCOUNTING_BUSINESS_CENTRAL_BANK_ACCOUNT_SELECTOR.getRoute(policyID, CONST.BUSINESS_CENTRAL_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID),
                                      )
                                    : undefined
                            }
                            value={settlementsBankAccount ? `${settlementsBankAccount.number} ${settlementsBankAccount.name}` : undefined}
                        >
                            {areSettingsInErrorFields([CONST.BUSINESS_CENTRAL_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID], businessCentralConfig?.errorFields) && (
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
                        title={translate('workspace.businessCentral.advanced.syncTravelBillingSettlements')}
                        switchAccessibilityLabel={translate('workspace.businessCentral.advanced.syncTravelBillingSettlements')}
                        switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL.SYNC_TRAVEL_BILLING_SETTLEMENTS_SWITCH}
                        wrapperStyle={[styles.mv3, styles.mh5]}
                        isActive={syncTravelInvoicingSettlements}
                        onToggle={() => policyID && updateBusinessCentralSyncTravelBillingSettlements(policyID, !syncTravelInvoicingSettlements, syncTravelInvoicingSettlements)}
                        pendingAction={settingsPendingAction([CONST.BUSINESS_CENTRAL_CONFIG.SYNC_TRAVEL_BILLING_SETTLEMENTS], businessCentralConfig?.pendingFields)}
                        errors={getLatestErrorField(businessCentralConfig ?? {}, CONST.BUSINESS_CENTRAL_CONFIG.SYNC_TRAVEL_BILLING_SETTLEMENTS)}
                        onCloseError={() => policyID && clearBusinessCentralErrorField(policyID, CONST.BUSINESS_CENTRAL_CONFIG.SYNC_TRAVEL_BILLING_SETTLEMENTS)}
                    />
                    <Accordion
                        isExpanded={isSyncTravelBillingSettlementsAccordionExpanded}
                        isToggleTriggered={shouldAnimateSyncTravelBillingSettlementsAccordionSection}
                    >
                        <OfflineWithFeedback
                            pendingAction={settingsPendingAction([CONST.BUSINESS_CENTRAL_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID], businessCentralConfig?.pendingFields)}
                        >
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT}
                                name={translate('workspace.businessCentral.advanced.travelBillingSettlementsBankAccount.label')}
                                onPress={() =>
                                    policyID
                                        ? Navigation.navigate(
                                              ROUTES.POLICY_ACCOUNTING_BUSINESS_CENTRAL_BANK_ACCOUNT_SELECTOR.getRoute(
                                                  policyID,
                                                  CONST.BUSINESS_CENTRAL_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID,
                                              ),
                                          )
                                        : undefined
                                }
                                value={travelBillingSettlementsBankAccount ? `${travelBillingSettlementsBankAccount.number} ${travelBillingSettlementsBankAccount.name}` : undefined}
                            >
                                {areSettingsInErrorFields([CONST.BUSINESS_CENTRAL_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID], businessCentralConfig?.errorFields) && (
                                    <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                                )}
                            </MenuItemField>
                        </OfflineWithFeedback>
                        <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.BUSINESS_CENTRAL_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT_ID], businessCentralConfig?.pendingFields)}>
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL.TRAVEL_BILLING_PAYABLE_ACCOUNT}
                                name={translate('workspace.businessCentral.advanced.travelBillingPayableAccount.label')}
                                onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_BUSINESS_CENTRAL_TRAVEL_BILLING_PAYABLE_ACCOUNT.getRoute(policyID)) : undefined)}
                                value={travelBillingPayableAccount ? `${travelBillingPayableAccount.number} ${travelBillingPayableAccount.name}` : undefined}
                            >
                                {areSettingsInErrorFields([CONST.BUSINESS_CENTRAL_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT_ID], businessCentralConfig?.errorFields) && (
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

export default withPolicyConnections(BusinessCentralAdvancedPage);
