/**
 * The Digits Export page, where an admin chooses who exports reports and how expenses land in Digits: reimbursable
 * expenses as vendor bills and company card expenses as transactions. Card expenses can also go to a different
 * account per card feed or per card.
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

import {clearDigitsErrorField, updateDigitsExportToMultipleAccounts} from '@libs/actions/connections/Digits';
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

import getDigitsCompanyCardAccount from './getDigitsCompanyCardAccount';

function DigitsExportPage({policy}: WithPolicyConnectionsProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const policyID = policy?.id;
    const digitsConfig = policy?.connections?.digits?.config;
    const digitsData = policy?.connections?.digits?.data;
    const exporter = digitsConfig?.export?.exporter ?? policy?.owner;
    const exportReimbursable = digitsConfig?.export?.reimbursable ?? CONST.DIGITS_EXPORT_REIMBURSABLE.VENDOR_BILL;
    const exportDate = digitsConfig?.export?.exportDate ?? CONST.DIGITS_EXPORT_DATE.LAST_EXPENSE;
    const exportNonReimbursable = digitsConfig?.export?.nonReimbursable ?? CONST.DIGITS_EXPORT_NON_REIMBURSABLE.TRANSACTION;
    const defaultCompanyCardVendor = digitsData?.vendors?.find((vendor) => vendor.id === digitsConfig?.export?.defaultVendorID);
    const companyCardAccount = getDigitsCompanyCardAccount(policy);
    const [cardFeeds] = useCardFeeds(policyID);
    const [cardLists] = useCardsLists();
    const exportToMultipleAccounts = digitsConfig?.export?.exportToMultipleAccounts ?? false;
    // A feed can be on several domains, so feeds are deduplicated before counting the ones with their own account
    const cardProgramsUsingCustomAccountsCount = new Set(
        Object.values(cardFeeds ?? {})
            .map((cardFeed) => cardFeed.feed)
            .filter((feed) => !!digitsConfig?.export?.cardProgramAccounts?.[feed] && findMatchingCards(cardFeeds ?? {}, cardLists, feed).length > 0),
    ).size;
    const cardProgramsOfflineFeedbackKeys = Object.values(cardFeeds ?? {}).map((program) => `${CONST.DIGITS_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${program.feed}`);
    const cardsUsingCustomAccountsCount = getCardsUsingCustomExportCount(cardFeeds ?? {}, cardLists, CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DIGITS_EXPORT_ACCOUNT);
    const hasActiveCards = findMatchingCards(cardFeeds ?? {}, cardLists).length > 0;

    const {isAccordionExpanded: isExportToMultipleAccountsAccordionExpanded, shouldAnimateAccordionSection: shouldAnimateExportToMultipleAccountsAccordionSection} =
        useAccordionAnimation(exportToMultipleAccounts);

    return (
        <ConnectionLayout
            onBackButtonPress={() => Navigation.goBack(ROUTES.WORKSPACE_CONNECTIONS_ACCOUNTING.getRoute(policyID))}
            displayName="DigitsExportPage"
            headerTitle="workspace.accounting.export"
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={styles.pb2}
            titleStyle={styles.ph5}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.DIGITS}
            shouldBeBlocked
        >
            <View>
                <Text style={[styles.ph5, styles.pb5]}>{translate('workspace.digits.exportDescription')}</Text>
            </View>
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.DIGITS_CONFIG.EXPORTER], digitsConfig?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.DIGITS.PREFERRED_EXPORTER}
                    name={translate('workspace.accounting.preferredExporter')}
                    onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_DIGITS_PREFERRED_EXPORTER.getRoute(policyID)) : undefined)}
                    value={exporter}
                >
                    {areSettingsInErrorFields([CONST.DIGITS_CONFIG.EXPORTER], digitsConfig?.errorFields) && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                </MenuItemField>
            </OfflineWithFeedback>
            <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
            {/* Digits only takes reimbursable expenses as vendor bills, so this row shows the method without opening a picker */}
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.DIGITS_CONFIG.REIMBURSABLE], digitsConfig?.pendingFields)}>
                <MenuItemField
                    name={translate('workspace.digits.exportReimbursable.label')}
                    value={translate(`workspace.digits.exportReimbursable.values.${exportReimbursable}.label`)}
                >
                    {areSettingsInErrorFields([CONST.DIGITS_CONFIG.REIMBURSABLE], digitsConfig?.errorFields) && (
                        <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                    )}
                </MenuItemField>
            </OfflineWithFeedback>
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.DIGITS_CONFIG.EXPORT_DATE], digitsConfig?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.DIGITS.EXPORT_DATE}
                    name={translate('workspace.digits.exportDate.label')}
                    onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_DIGITS_VENDOR_BILL_DATE.getRoute(policyID)) : undefined)}
                    value={translate(`workspace.digits.exportDate.values.${exportDate}.label`)}
                >
                    {areSettingsInErrorFields([CONST.DIGITS_CONFIG.EXPORT_DATE], digitsConfig?.errorFields) && (
                        <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                    )}
                </MenuItemField>
            </OfflineWithFeedback>
            <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
            {/* Digits only takes company card expenses as transactions, so this row shows the method without opening a picker */}
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.DIGITS_CONFIG.NON_REIMBURSABLE], digitsConfig?.pendingFields)}>
                <MenuItemField
                    name={translate('workspace.digits.exportNonReimbursable.label')}
                    value={translate(`workspace.digits.exportNonReimbursable.values.${exportNonReimbursable}.label`)}
                >
                    {areSettingsInErrorFields([CONST.DIGITS_CONFIG.NON_REIMBURSABLE], digitsConfig?.errorFields) && (
                        <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                    )}
                </MenuItemField>
            </OfflineWithFeedback>
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.DIGITS_CONFIG.DEFAULT_VENDORID], digitsConfig?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.DIGITS.DEFAULT_COMPANY_CARD_VENDOR}
                    name={translate('workspace.digits.defaultCompanyCardVendor.label')}
                    onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_DIGITS_DEFAULT_COMPANY_CARD_VENDOR.getRoute(policyID)) : undefined)}
                    value={defaultCompanyCardVendor?.name}
                >
                    {areSettingsInErrorFields([CONST.DIGITS_CONFIG.DEFAULT_VENDORID], digitsConfig?.errorFields) && (
                        <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                    )}
                </MenuItemField>
            </OfflineWithFeedback>
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.DIGITS_CONFIG.CREDIT_CARD_ACCOUNT_ID], digitsConfig?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.DIGITS.COMPANY_CARD_ACCOUNT}
                    name={translate('workspace.digits.companyCardAccount.label')}
                    onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_DIGITS_COMPANY_CARD_ACCOUNT.getRoute(policyID)) : undefined)}
                    value={companyCardAccount?.name}
                >
                    {areSettingsInErrorFields([CONST.DIGITS_CONFIG.CREDIT_CARD_ACCOUNT_ID], digitsConfig?.errorFields) && (
                        <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                    )}
                </MenuItemField>
            </OfflineWithFeedback>
            {hasActiveCards && (
                <>
                    <ToggleSettingOptionRow
                        title={translate('workspace.digits.exportToMultipleAccounts')}
                        switchAccessibilityLabel={translate('workspace.digits.exportToMultipleAccounts')}
                        switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.DIGITS.EXPORT_TO_MULTIPLE_ACCOUNTS_SWITCH}
                        shouldPlaceSubtitleBelowSwitch
                        wrapperStyle={[styles.mv3, styles.mh5]}
                        isActive={exportToMultipleAccounts}
                        onToggle={() => policyID && updateDigitsExportToMultipleAccounts(policyID, !exportToMultipleAccounts, exportToMultipleAccounts)}
                        pendingAction={settingsPendingAction([CONST.DIGITS_CONFIG.EXPORT_TO_MULTIPLE_ACCOUNTS], digitsConfig?.pendingFields)}
                        errors={getLatestErrorField(digitsConfig ?? {}, CONST.DIGITS_CONFIG.EXPORT_TO_MULTIPLE_ACCOUNTS)}
                        onCloseError={() => policyID && clearDigitsErrorField(policyID, CONST.DIGITS_CONFIG.EXPORT_TO_MULTIPLE_ACCOUNTS)}
                    />
                    <Accordion
                        isExpanded={isExportToMultipleAccountsAccordionExpanded}
                        isToggleTriggered={shouldAnimateExportToMultipleAccountsAccordionSection}
                    >
                        <OfflineWithFeedback pendingAction={settingsPendingAction(cardProgramsOfflineFeedbackKeys, digitsConfig?.pendingFields)}>
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.DIGITS.CARD_PROGRAM_ACCOUNT}
                                name={translate('workspace.digits.cardProgramAccount.label')}
                                onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_DIGITS_CARD_PROGRAM_ACCOUNT.getRoute(policyID)) : undefined)}
                                value={translate('workspace.digits.cardProgramAccount.countInfo', {count: cardProgramsUsingCustomAccountsCount})}
                            >
                                {areSettingsInErrorFields(cardProgramsOfflineFeedbackKeys, digitsConfig?.errorFields) && (
                                    <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                                )}
                            </MenuItemField>
                        </OfflineWithFeedback>
                        <OfflineWithFeedback pendingAction={getCardsCustomExportPendingAction(cardFeeds ?? {}, cardLists, CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DIGITS_EXPORT_ACCOUNT)}>
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.DIGITS.CARD_ACCOUNT}
                                name={translate('workspace.digits.cardAccount.label')}
                                onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_DIGITS_CARD_ACCOUNT.getRoute(policyID)) : undefined)}
                                value={translate('workspace.digits.cardAccount.countInfo', {count: cardsUsingCustomAccountsCount.totalCount})}
                            >
                                {areCardsCustomExportInErrorFields(cardFeeds ?? {}, cardLists, CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DIGITS_EXPORT_ACCOUNT) && (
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

export default withPolicyConnections(DigitsExportPage);
