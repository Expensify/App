/**
 * The COUNT Export page, where an admin chooses who exports reports and how expenses land in COUNT. Reimbursable
 * expenses always export as one vendor bill per report, so that row has no picker. Company card expenses export as
 * expense receipts for feeds the admin marks as already having a bank feed in COUNT, and as transactions otherwise.
 * Card expenses can also go to a different account per card feed or per card.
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

import {clearCountErrorField, updateCountCardHasFeed, updateCountExportToMultipleAccounts} from '@libs/actions/connections/Count';
import {areCardsCustomExportInErrorFields, findMatchingCards, getCardsCustomExportPendingAction, getCardsUsingCustomExportCount} from '@libs/CardFeedUtils';
import {getCustomOrFormattedFeedName} from '@libs/CardUtils';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {areSettingsInErrorFields, getCountVendors, settingsPendingAction} from '@libs/PolicyUtils';

import withPolicyConnections from '@pages/workspace/withPolicyConnections';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {CombinedCardFeed} from '@src/types/onyx/CardFeeds';
import type {CountConnectionsConfig} from '@src/types/onyx/Policy';

import React from 'react';
import {View} from 'react-native';

import {getCountCompanyCardAccount} from './CountCardAccountUtils';

type CountCardFeedHasFeedRowProps = {
    policyID: string | undefined;
    cardFeed: CombinedCardFeed;
    countConfig: CountConnectionsConfig | undefined;
};

function CountCardFeedHasFeedRow({policyID, cardFeed, countConfig}: CountCardFeedHasFeedRowProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const feedName = getCustomOrFormattedFeedName(translate, cardFeed.feed, cardFeed.customFeedName, false) ?? cardFeed.feed;
    const savedHasFeed = countConfig?.export?.cardHasFeed?.[cardFeed.feed];
    const hasFeed = savedHasFeed ?? false;
    const offlineFeedbackKey = `${CONST.COUNT_CONFIG.CARD_HAS_FEED_PREFIX}${cardFeed.feed}`;

    return (
        <ToggleSettingOptionRow
            title={feedName}
            switchAccessibilityLabel={feedName}
            switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.CARD_HAS_FEED_SWITCH}
            shouldPlaceSubtitleBelowSwitch
            wrapperStyle={[styles.mv3, styles.mh5]}
            isActive={hasFeed}
            onToggle={() => policyID && updateCountCardHasFeed(policyID, cardFeed.feed, !hasFeed, savedHasFeed)}
            pendingAction={settingsPendingAction([offlineFeedbackKey], countConfig?.pendingFields)}
            errors={getLatestErrorField(countConfig ?? {}, offlineFeedbackKey)}
            onCloseError={() => policyID && clearCountErrorField(policyID, offlineFeedbackKey)}
        />
    );
}

function CountExportPage({policy}: WithPolicyConnectionsProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const policyID = policy?.id;
    const countConfig = policy?.connections?.count?.config;
    const exporter = countConfig?.export?.exporter ?? policy?.owner;
    const exportDate = countConfig?.export?.exportDate ?? CONST.COUNT_EXPORT_DATE.LAST_EXPENSE;
    const defaultCompanyCardVendor = getCountVendors(policy).find((vendor) => vendor.id === countConfig?.export?.defaultVendorID);
    const companyCardAccount = getCountCompanyCardAccount(policy);
    const [cardFeeds] = useCardFeeds(policyID);
    const [cardLists] = useCardsLists();
    // Matching the cards once and keeping their feeds avoids scanning every card again for each feed
    const feedsWithActiveCards = new Set(findMatchingCards(cardFeeds ?? {}, cardLists).map((card) => card.bank));
    // The toggle is saved per feed, so a feed that's on several domains shows once
    const cardFeedsWithActiveCards = [
        ...new Map(
            Object.values(cardFeeds ?? {})
                .filter((cardFeed) => feedsWithActiveCards.has(cardFeed.feed))
                .map((cardFeed) => [cardFeed.feed, cardFeed]),
        ).values(),
    ];
    const exportToMultipleAccounts = countConfig?.export?.exportToMultipleAccounts ?? false;
    const cardProgramsUsingCustomAccountsCount = cardFeedsWithActiveCards.filter((cardFeed) => !!countConfig?.export?.cardProgramAccounts?.[cardFeed.feed]).length;
    const cardProgramsOfflineFeedbackKeys = Object.values(cardFeeds ?? {}).map((cardFeed) => `${CONST.COUNT_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${cardFeed.feed}`);
    const cardsUsingCustomAccountsCount = getCardsUsingCustomExportCount(cardFeeds ?? {}, cardLists, CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_COUNT_EXPORT_ACCOUNT);

    const {isAccordionExpanded: isExportToMultipleAccountsAccordionExpanded, shouldAnimateAccordionSection: shouldAnimateExportToMultipleAccountsAccordionSection} =
        useAccordionAnimation(exportToMultipleAccounts);

    return (
        <ConnectionLayout
            onBackButtonPress={() => Navigation.goBack()}
            displayName="CountExportPage"
            headerTitle="workspace.accounting.export"
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={styles.pb2}
            titleStyle={styles.ph5}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.COUNT}
            shouldBeBlocked
        >
            <View>
                <Text style={[styles.ph5, styles.pb5]}>{translate('workspace.count.exportDescription')}</Text>
            </View>
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.EXPORTER], countConfig?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.PREFERRED_EXPORTER}
                    name={translate('workspace.accounting.preferredExporter')}
                    onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_COUNT_PREFERRED_EXPORTER.getRoute(policyID)) : undefined)}
                    value={exporter}
                >
                    {areSettingsInErrorFields([CONST.COUNT_CONFIG.EXPORTER], countConfig?.errorFields) && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                </MenuItemField>
            </OfflineWithFeedback>
            <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
            {/* COUNT only takes reimbursable expenses as one vendor bill per report, so this row shows the method without opening a picker */}
            <MenuItemField
                name={translate('workspace.count.exportReimbursable.label')}
                value={translate('workspace.count.exportReimbursable.value')}
            />
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.EXPORT_DATE], countConfig?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.EXPORT_DATE}
                    name={translate('workspace.count.exportDate.label')}
                    onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_COUNT_VENDOR_BILL_DATE.getRoute(policyID)) : undefined)}
                    value={translate(`workspace.count.exportDate.values.${exportDate}.label`)}
                >
                    {areSettingsInErrorFields([CONST.COUNT_CONFIG.EXPORT_DATE], countConfig?.errorFields) && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                </MenuItemField>
            </OfflineWithFeedback>
            <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.DEFAULT_VENDORID], countConfig?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.DEFAULT_COMPANY_CARD_VENDOR}
                    name={translate('workspace.count.defaultCompanyCardVendor.label')}
                    onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_COUNT_DEFAULT_COMPANY_CARD_VENDOR.getRoute(policyID)) : undefined)}
                    value={defaultCompanyCardVendor?.name}
                >
                    {areSettingsInErrorFields([CONST.COUNT_CONFIG.DEFAULT_VENDORID], countConfig?.errorFields) && (
                        <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                    )}
                </MenuItemField>
            </OfflineWithFeedback>
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.CREDIT_CARD_ACCOUNT_ID], countConfig?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.COMPANY_CARD_ACCOUNT}
                    name={translate('workspace.count.companyCardAccount.label')}
                    onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_COUNT_COMPANY_CARD_ACCOUNT.getRoute(policyID)) : undefined)}
                    value={companyCardAccount?.name}
                >
                    {areSettingsInErrorFields([CONST.COUNT_CONFIG.CREDIT_CARD_ACCOUNT_ID], countConfig?.errorFields) && (
                        <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                    )}
                </MenuItemField>
            </OfflineWithFeedback>
            {cardFeedsWithActiveCards.length > 0 && (
                <>
                    <ToggleSettingOptionRow
                        title={translate('workspace.count.exportToMultipleAccounts')}
                        switchAccessibilityLabel={translate('workspace.count.exportToMultipleAccounts')}
                        switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.EXPORT_TO_MULTIPLE_ACCOUNTS_SWITCH}
                        shouldPlaceSubtitleBelowSwitch
                        wrapperStyle={[styles.mv3, styles.mh5]}
                        isActive={exportToMultipleAccounts}
                        onToggle={() => policyID && updateCountExportToMultipleAccounts(policyID, !exportToMultipleAccounts, exportToMultipleAccounts)}
                        pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.EXPORT_TO_MULTIPLE_ACCOUNTS], countConfig?.pendingFields)}
                        errors={getLatestErrorField(countConfig ?? {}, CONST.COUNT_CONFIG.EXPORT_TO_MULTIPLE_ACCOUNTS)}
                        onCloseError={() => policyID && clearCountErrorField(policyID, CONST.COUNT_CONFIG.EXPORT_TO_MULTIPLE_ACCOUNTS)}
                    />
                    <Accordion
                        isExpanded={isExportToMultipleAccountsAccordionExpanded}
                        isToggleTriggered={shouldAnimateExportToMultipleAccountsAccordionSection}
                    >
                        <OfflineWithFeedback pendingAction={settingsPendingAction(cardProgramsOfflineFeedbackKeys, countConfig?.pendingFields)}>
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.CARD_PROGRAM_ACCOUNT}
                                name={translate('workspace.count.cardProgramAccount.label')}
                                onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_COUNT_CARD_PROGRAM_ACCOUNT.getRoute(policyID)) : undefined)}
                                value={translate('workspace.count.cardProgramAccount.countInfo', {count: cardProgramsUsingCustomAccountsCount})}
                            >
                                {areSettingsInErrorFields(cardProgramsOfflineFeedbackKeys, countConfig?.errorFields) && (
                                    <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                                )}
                            </MenuItemField>
                        </OfflineWithFeedback>
                        <OfflineWithFeedback pendingAction={getCardsCustomExportPendingAction(cardFeeds ?? {}, cardLists, CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_COUNT_EXPORT_ACCOUNT)}>
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.CARD_ACCOUNT}
                                name={translate('workspace.count.cardAccount.label')}
                                onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_COUNT_CARD_ACCOUNT.getRoute(policyID)) : undefined)}
                                value={translate('workspace.count.cardAccount.countInfo', {count: cardsUsingCustomAccountsCount.totalCount})}
                            >
                                {areCardsCustomExportInErrorFields(cardFeeds ?? {}, cardLists, CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_COUNT_EXPORT_ACCOUNT) && (
                                    <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                                )}
                            </MenuItemField>
                        </OfflineWithFeedback>
                    </Accordion>
                </>
            )}
            {cardFeedsWithActiveCards.length > 0 && (
                <>
                    <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
                    <View style={[styles.mv3, styles.mh5]}>
                        <Text>{translate('workspace.count.cardFeedsWithBankFeed')}</Text>
                    </View>
                    {cardFeedsWithActiveCards.map((cardFeed) => (
                        <CountCardFeedHasFeedRow
                            key={cardFeed.feed}
                            policyID={policyID}
                            cardFeed={cardFeed}
                            countConfig={countConfig}
                        />
                    ))}
                </>
            )}
        </ConnectionLayout>
    );
}

export default withPolicyConnections(CountExportPage);
