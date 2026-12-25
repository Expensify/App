/**
 * Lets an admin pick the Odoo account one company card feed exports to.
 * Picking the workspace company card account clears the feed's own account, so the feed follows the default again.
 */
import BlockingView from '@components/BlockingViews/BlockingView';
import type {ListItem} from '@components/SelectionList/types';
import SelectionScreen from '@components/SelectionScreen';
import Text from '@components/Text';

import useCardFeeds from '@hooks/useCardFeeds';
import useCardsLists from '@hooks/useCardsLists';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useSelectionListSearch from '@hooks/useSelectionListSearch';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearOdooErrorField, updateOdooCardProgramAccount} from '@libs/actions/connections/Odoo';
import {findMatchingCards} from '@libs/CardFeedUtils';
import {getCustomOrFormattedFeedName} from '@libs/CardUtils';
import {getLatestErrorField} from '@libs/ErrorUtils';
import {clearTrailingDefaultSeparator, sortDefaultToTop} from '@libs/ListUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {settingsPendingAction} from '@libs/PolicyUtils';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {OdooAccount} from '@src/types/onyx/Policy';

import React from 'react';
import {View} from 'react-native';

import isOdooCompanyCardAccount from './isOdooCompanyCardAccount';

type AccountListItem = ListItem & {
    value: OdooAccount['id'];
};

type OdooCardProgramAccountSelectorPageProps = WithPolicyConnectionsProps &
    PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.ODOO_CARD_PROGRAM_ACCOUNT_SELECTOR>;

function OdooCardProgramAccountSelectorPage({
    policy,
    route: {
        params: {feed: feedWithDomainID},
    },
}: OdooCardProgramAccountSelectorPageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['Telescope']);
    const policyID = policy?.id;
    const [cardFeeds] = useCardFeeds(policyID);
    const cardFeed = cardFeeds?.[feedWithDomainID];
    const [cardLists] = useCardsLists();
    const feedKey = cardFeed?.feed;
    const odooConfig = policy?.connections?.odoo?.config;
    const odooData = policy?.connections?.odoo?.data;
    const creditCardAccountID = odooConfig?.export?.creditCardAccountID;
    const cardProgramsUsingCustomAccounts = odooConfig?.export?.cardProgramAccounts;
    const cardProgramAccountID = (feedKey ? cardProgramsUsingCustomAccounts?.[feedKey] : undefined) ?? creditCardAccountID;
    const cardProgramAccountOfflineFeedbackKey = `${CONST.ODOO_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${feedKey}`;
    const hasActiveCards = feedKey && findMatchingCards(cardFeeds ?? {}, cardLists, feedKey).length > 0;
    const title = getCustomOrFormattedFeedName(translate, feedKey, cardFeed?.customFeedName, false);
    const backPath = policyID ? ROUTES.POLICY_ACCOUNTING_ODOO_CARD_PROGRAM_ACCOUNT.getRoute(policyID) : undefined;

    const data: AccountListItem[] = (odooData?.accounts ?? []).filter(isOdooCompanyCardAccount).map((accountItem) => ({
        value: accountItem.id,
        text: `${creditCardAccountID === accountItem.id ? `${translate('common.default')} - ` : ''}${accountItem.displayName}`,
        keyForList: accountItem.id,
        isSelected: cardProgramAccountID === accountItem.id,
    }));
    // Sort the default account to the top first, then let useSelectionListSearch pin the selected account above it,
    // so the currently selected account stays at the very top.
    const sortedData = sortDefaultToTop(data, (accountItem) => creditCardAccountID === accountItem.keyForList, styles);
    const {filteredData: pinnedData, textInputOptions} = useSelectionListSearch(sortedData);
    const filteredData = clearTrailingDefaultSeparator(pinnedData, (accountItem) => creditCardAccountID === accountItem.keyForList);

    const headerContent = (
        <View>
            <Text style={[styles.ph5, styles.pb5]}>{translate('workspace.odoo.cardProgramAccount.descriptionLevel2')}</Text>
        </View>
    );

    const listEmptyContent = (
        <BlockingView
            icon={illustrations.Telescope}
            iconWidth={variables.emptyListIconWidth}
            iconHeight={variables.emptyListIconHeight}
            title={translate('workspace.odoo.noAccountsFound')}
            subtitle={translate('workspace.odoo.noAccountsFoundDescription')}
            containerStyle={styles.pb10}
        />
    );

    const selectCardProgramAccount = (item: AccountListItem) => {
        if (item.value !== cardProgramAccountID && policyID && feedKey) {
            // Choosing the default account clears the custom account
            const value = item.value === creditCardAccountID ? '' : item.value;
            const oldValue = cardProgramAccountID === creditCardAccountID ? undefined : cardProgramAccountID;
            updateOdooCardProgramAccount(policyID, feedKey, value, oldValue);
        }
        Navigation.goBack(backPath);
    };

    return (
        <SelectionScreen
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            displayName="OdooCardProgramAccountSelectorPage"
            headerTitleAlreadyTranslated={title}
            data={filteredData}
            textInputOptions={textInputOptions}
            shouldBeBlocked={!hasActiveCards}
            headerContent={headerContent}
            listEmptyContent={listEmptyContent}
            shouldShowListEmptyContent={!textInputOptions.value}
            onSelectRow={selectCardProgramAccount}
            shouldSingleExecuteRowSelect
            initiallyFocusedOptionKey={cardProgramAccountID}
            onBackButtonPress={() => Navigation.goBack(backPath)}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.ODOO}
            pendingAction={settingsPendingAction([cardProgramAccountOfflineFeedbackKey], odooConfig?.pendingFields)}
            errors={getLatestErrorField(odooConfig, cardProgramAccountOfflineFeedbackKey)}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={() => policyID && clearOdooErrorField(policyID, cardProgramAccountOfflineFeedbackKey)}
        />
    );
}

export default withPolicyConnections(OdooCardProgramAccountSelectorPage);
