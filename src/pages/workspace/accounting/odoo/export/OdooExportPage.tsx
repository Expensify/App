/**
 * Odoo export settings: the preferred exporter, vendor bill date, and the vendor and account company card expenses export with.
 * Reimbursable and company card export types are shown read-only because Odoo supports one type each.
 * When the workspace has active company cards, admins can also override the company card account per card feed and per card.
 */
import Accordion from '@components/Accordion';
import ConnectionLayout from '@components/ConnectionLayout';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import Text from '@components/Text';

import useAccordionAnimation from '@hooks/useAccordionAnimation';
import useCardFeeds from '@hooks/useCardFeeds';
import useCardsLists from '@hooks/useCardsLists';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearOdooErrorField, updateOdooExportToMultipleAccounts} from '@libs/actions/connections/Odoo';
import {areCardsCustomExportInErrorFields, findMatchingCards, getCardsCustomExportPendingAction, getCardsUsingCustomExportCount} from '@libs/CardFeedUtils';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {areSettingsInErrorFields, settingsPendingAction} from '@libs/PolicyUtils';

import withPolicyConnections from '@pages/workspace/withPolicyConnections';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';
import {View} from 'react-native';

function OdooExportPage({policy}: WithPolicyConnectionsProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const policyID = policy?.id;
    const [cardFeeds] = useCardFeeds(policyID);
    const [cardLists] = useCardsLists();
    const odooConfig = policy?.connections?.odoo?.config;
    const odooData = policy?.connections?.odoo?.data;
    const exporter = odooConfig?.export?.exporter || policy?.owner;
    const exportReimbursable = odooConfig?.export?.reimbursable ?? CONST.ODOO_EXPORT_REIMBURSABLE.VENDOR_BILL;
    const exportDate = odooConfig?.export?.exportDate ?? CONST.ODOO_EXPORT_DATE.LAST_EXPENSE;
    const exportNonReimbursable = odooConfig?.export?.nonReimbursable ?? CONST.ODOO_EXPORT_NON_REIMBURSABLE.JOURNAL_ENTRY;
    const defaultCompanyCardVendor = odooData?.vendors?.find((vendor) => vendor.id === odooConfig?.export?.defaultVendorID);
    const companyCardAccount = odooData?.accounts?.find((account) => account.id === odooConfig?.export?.creditCardAccountID);
    const exportToMultipleAccounts = odooConfig?.export?.exportToMultipleAccounts ?? false;
    // A feed can be connected under more than one domain, so count each feed once
    const cardProgramsUsingCustomAccountsCount = new Set(
        Object.values(cardFeeds ?? {})
            .map((cardFeed) => cardFeed.feed)
            .filter((feed) => !!odooConfig?.export?.cardProgramAccounts?.[feed] && findMatchingCards(cardFeeds ?? {}, cardLists, feed).length > 0),
    ).size;
    const cardProgramsOfflineFeedbackKeys = Object.values(cardFeeds ?? {}).map((program) => `${CONST.ODOO_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${program.feed}`);
    const cardsUsingCustomAccountsCount = getCardsUsingCustomExportCount(cardFeeds ?? {}, cardLists, CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_ODOO_EXPORT_ACCOUNT);
    const hasActiveCards = findMatchingCards(cardFeeds ?? {}, cardLists).length > 0;

    const {isAccordionExpanded: isExportToMultipleAccountsAccordionExpanded, shouldAnimateAccordionSection: shouldAnimateExportToMultipleAccountsAccordionSection} =
        useAccordionAnimation(exportToMultipleAccounts);

    return (
        <ConnectionLayout
            onBackButtonPress={() => Navigation.goBack(ROUTES.WORKSPACE_CONNECTIONS_ACCOUNTING.getRoute(policyID))}
            displayName="OdooExportPage"
            headerTitle="workspace.accounting.export"
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={styles.pb2}
            titleStyle={styles.ph5}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.ODOO}
            shouldBeBlocked
        >
            <View>
                <Text style={[styles.ph5, styles.pb5]}>{translate('workspace.odoo.exportDescription')}</Text>
            </View>
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.EXPORTER], odooConfig?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.ODOO.PREFERRED_EXPORTER}
                    name={translate('workspace.accounting.preferredExporter')}
                    value={exporter}
                    onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ODOO_PREFERRED_EXPORTER.getRoute(policyID)) : undefined)}
                >
                    {areSettingsInErrorFields([CONST.ODOO_CONFIG.EXPORTER], odooConfig?.errorFields) && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                </MenuItemField>
            </OfflineWithFeedback>
            <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.REIMBURSABLE], odooConfig?.pendingFields)}>
                <MenuItemField
                    name={translate('workspace.odoo.exportReimbursable.label')}
                    value={translate(`workspace.odoo.exportReimbursable.values.${exportReimbursable}.label`)}
                >
                    {areSettingsInErrorFields([CONST.ODOO_CONFIG.REIMBURSABLE], odooConfig?.errorFields) && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                </MenuItemField>
            </OfflineWithFeedback>
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.EXPORT_DATE], odooConfig?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.ODOO.EXPORT_DATE}
                    name={translate('workspace.odoo.exportDate.label')}
                    value={translate(`workspace.odoo.exportDate.values.${exportDate}.label`)}
                    onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ODOO_VENDOR_BILL_DATE.getRoute(policyID)) : undefined)}
                >
                    {areSettingsInErrorFields([CONST.ODOO_CONFIG.EXPORT_DATE], odooConfig?.errorFields) && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                </MenuItemField>
            </OfflineWithFeedback>
            <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.NON_REIMBURSABLE], odooConfig?.pendingFields)}>
                <MenuItemField
                    name={translate('workspace.odoo.exportNonReimbursable.label')}
                    value={translate(`workspace.odoo.exportNonReimbursable.values.${exportNonReimbursable}.label`)}
                >
                    {areSettingsInErrorFields([CONST.ODOO_CONFIG.NON_REIMBURSABLE], odooConfig?.errorFields) && (
                        <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                    )}
                </MenuItemField>
            </OfflineWithFeedback>
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.DEFAULT_VENDOR_ID], odooConfig?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.ODOO.DEFAULT_COMPANY_CARD_VENDOR}
                    name={translate('workspace.odoo.defaultCompanyCardVendor.label')}
                    value={defaultCompanyCardVendor?.displayName}
                    onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ODOO_DEFAULT_COMPANY_CARD_VENDOR.getRoute(policyID)) : undefined)}
                >
                    {areSettingsInErrorFields([CONST.ODOO_CONFIG.DEFAULT_VENDOR_ID], odooConfig?.errorFields) && (
                        <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                    )}
                </MenuItemField>
            </OfflineWithFeedback>
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.CREDIT_CARD_ACCOUNT_ID], odooConfig?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.ODOO.COMPANY_CARD_ACCOUNT}
                    name={translate('workspace.odoo.companyCardAccount.label')}
                    value={companyCardAccount?.displayName}
                    onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ODOO_COMPANY_CARD_ACCOUNT.getRoute(policyID)) : undefined)}
                >
                    {areSettingsInErrorFields([CONST.ODOO_CONFIG.CREDIT_CARD_ACCOUNT_ID], odooConfig?.errorFields) && (
                        <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                    )}
                </MenuItemField>
            </OfflineWithFeedback>
            {hasActiveCards && (
                <>
                    <ToggleSettingOptionRow
                        title={translate('workspace.odoo.exportToMultipleAccounts')}
                        switchAccessibilityLabel={translate('workspace.odoo.exportToMultipleAccounts')}
                        switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.ODOO.EXPORT_TO_MULTIPLE_ACCOUNTS_SWITCH}
                        shouldPlaceSubtitleBelowSwitch
                        wrapperStyle={[styles.mv3, styles.mh5]}
                        isActive={exportToMultipleAccounts}
                        onToggle={() => policyID && updateOdooExportToMultipleAccounts(policyID, !exportToMultipleAccounts, exportToMultipleAccounts)}
                        pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.EXPORT_TO_MULTIPLE_ACCOUNTS], odooConfig?.pendingFields)}
                        errors={getLatestErrorField(odooConfig ?? {}, CONST.ODOO_CONFIG.EXPORT_TO_MULTIPLE_ACCOUNTS)}
                        onCloseError={() => policyID && clearOdooErrorField(policyID, CONST.ODOO_CONFIG.EXPORT_TO_MULTIPLE_ACCOUNTS)}
                    />
                    <Accordion
                        isExpanded={isExportToMultipleAccountsAccordionExpanded}
                        isToggleTriggered={shouldAnimateExportToMultipleAccountsAccordionSection}
                    >
                        <OfflineWithFeedback pendingAction={settingsPendingAction(cardProgramsOfflineFeedbackKeys, odooConfig?.pendingFields)}>
                            <MenuItemField
                                name={translate('workspace.odoo.cardProgramAccount.label')}
                                onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ODOO_CARD_PROGRAM_ACCOUNT.getRoute(policyID)) : undefined)}
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ODOO.CARD_PROGRAM_ACCOUNT}
                                value={translate('workspace.odoo.cardProgramAccount.countInfo', {count: cardProgramsUsingCustomAccountsCount})}
                            >
                                {areSettingsInErrorFields(cardProgramsOfflineFeedbackKeys, odooConfig?.errorFields) && (
                                    <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                                )}
                            </MenuItemField>
                        </OfflineWithFeedback>
                        <OfflineWithFeedback pendingAction={getCardsCustomExportPendingAction(cardFeeds ?? {}, cardLists, CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_ODOO_EXPORT_ACCOUNT)}>
                            <MenuItemField
                                name={translate('workspace.odoo.cardAccount.label')}
                                onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ODOO_CARD_ACCOUNT.getRoute(policyID)) : undefined)}
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ODOO.CARD_ACCOUNT}
                                value={translate('workspace.odoo.cardAccount.countInfo', {count: cardsUsingCustomAccountsCount.totalCount})}
                            >
                                {areCardsCustomExportInErrorFields(cardFeeds ?? {}, cardLists, CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_ODOO_EXPORT_ACCOUNT) && (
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

export default withPolicyConnections(OdooExportPage);
