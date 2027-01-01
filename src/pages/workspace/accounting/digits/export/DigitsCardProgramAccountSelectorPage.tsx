/**
 * Lets an admin pick the Digits account one company card feed exports to.
 * Picking the workspace company card account clears the feed's own account, so the feed follows the default again.
 */
import BlockingView from '@components/BlockingViews/BlockingView';
import type {ListItem} from '@components/SelectionList/types';
import SelectionScreen from '@components/SelectionScreen';
import Text from '@components/Text';

import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import useCardFeeds from '@hooks/useCardFeeds';
import useCardsLists from '@hooks/useCardsLists';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useSelectionListSearch from '@hooks/useSelectionListSearch';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearDigitsErrorField, updateDigitsCardProgramAccount} from '@libs/actions/connections/Digits';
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
import type {DigitsAccount} from '@src/types/onyx/Policy';

import React from 'react';
import {View} from 'react-native';

import getDigitsCardProgramAccount from './getDigitsCardProgramAccount';
import getDigitsCompanyCardAccount from './getDigitsCompanyCardAccount';

type AccountListItem = ListItem & {
    value: DigitsAccount['id'];
};

type DigitsCardProgramAccountSelectorPageProps = WithPolicyConnectionsProps &
    PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.DIGITS_CARD_PROGRAM_ACCOUNT_SELECTOR>;

function DigitsCardProgramAccountSelectorPage({
    policy,
    route: {
        params: {feed: feedWithDomainID},
    },
}: DigitsCardProgramAccountSelectorPageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['Telescope']);
    const policyID = policy?.id;
    const [cardFeeds] = useCardFeeds(policyID);
    const cardFeed = cardFeeds?.[feedWithDomainID];
    const [cardLists] = useCardsLists();
    const feedKey = cardFeed?.feed;
    const digitsConfig = policy?.connections?.digits?.config;
    const digitsData = policy?.connections?.digits?.data;
    const defaultAccountID = getDigitsCompanyCardAccount(policy)?.id;
    const cardProgramAccountID = getDigitsCardProgramAccount(policy, feedKey)?.id;
    const hasActiveCards = feedKey && findMatchingCards(cardFeeds ?? {}, cardLists, feedKey).length > 0;
    const title = getCustomOrFormattedFeedName(translate, feedKey, cardFeed?.customFeedName, false);
    const backPath = policyID ? ROUTES.POLICY_ACCOUNTING_DIGITS_CARD_PROGRAM_ACCOUNT.getRoute(policyID) : undefined;

    // Inactive accounts are listed too, because Digits marks a category inactive until it has ledger activity, so a new
    // company's bank and credit card accounts all arrive inactive
    const data: AccountListItem[] =
        digitsData?.accounts
            ?.filter((accountItem) => accountItem.subtype === CONST.DIGITS_ACCOUNT_SUBTYPE.CREDIT_CARDS || accountItem.subtype === CONST.DIGITS_ACCOUNT_SUBTYPE.BANK_ACCOUNTS)
            .map((accountItem) => ({
                value: accountItem.id,
                text: `${defaultAccountID === accountItem.id ? `${translate('common.default')} - ` : ''}${accountItem.name}`,
                keyForList: accountItem.id,
                isSelected: cardProgramAccountID === accountItem.id,
            })) ?? [];
    // Sort the default account to the top first, then let useSelectionListSearch pin the selected account above it,
    // so the currently selected account stays at the very top.
    const sortedData = sortDefaultToTop(data, (accountItem) => defaultAccountID === accountItem.keyForList, styles);
    const {filteredData: pinnedData, textInputOptions} = useSelectionListSearch(sortedData);
    const filteredData = clearTrailingDefaultSeparator(pinnedData, (accountItem) => defaultAccountID === accountItem.keyForList);

    const headerContent = (
        <View>
            <Text style={[styles.ph5, styles.pb5]}>{translate('workspace.digits.cardProgramAccount.descriptionLevel2')}</Text>
        </View>
    );

    const listEmptyContent = (
        <BlockingView
            icon={illustrations.Telescope}
            iconWidth={variables.emptyListIconWidth}
            iconHeight={variables.emptyListIconHeight}
            title={translate('workspace.digits.noAccountsFound')}
            subtitle={translate('workspace.digits.noAccountsFoundDescription')}
            containerStyle={styles.pb10}
        />
    );

    const isSelectionChanged = (row: AccountListItem) => {
        const savedAccountID = feedKey ? digitsConfig?.export?.cardProgramAccounts?.[feedKey] : undefined;
        return row.value === defaultAccountID ? !!savedAccountID : row.value !== savedAccountID;
    };

    const selectCardProgramAccount = (item: AccountListItem) => {
        if (policyID && feedKey) {
            // Choosing the default stores no account for the feed, so the backend removes the feed's entry and the feed
            // follows the company card account when it changes. The check compares with the saved account rather than
            // the one shown, so it also clears a feed account that happens to equal the default.
            const savedAccountID = digitsConfig?.export?.cardProgramAccounts?.[feedKey];
            const isChoosingDefault = item.value === defaultAccountID;
            if (isSelectionChanged(item)) {
                updateDigitsCardProgramAccount(policyID, feedKey, isChoosingDefault ? '' : item.value, savedAccountID);
            }
        }
        Navigation.goBack(backPath);
    };

    const draft = useAccountingSelectionDraft(filteredData, selectCardProgramAccount, sortedData, isSelectionChanged);

    return (
        <SelectionScreen
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            displayName="DigitsCardProgramAccountSelectorPage"
            headerTitleAlreadyTranslated={title}
            data={draft.data}
            textInputOptions={textInputOptions}
            shouldBeBlocked={!hasActiveCards}
            headerContent={headerContent}
            listEmptyContent={listEmptyContent}
            shouldShowListEmptyContent={!textInputOptions.value}
            onSelectRow={draft.selectRow}
            confirmButtonOptions={draft.confirmButtonOptions}
            initiallyFocusedOptionKey={cardProgramAccountID}
            onBackButtonPress={() => Navigation.goBack(backPath)}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.DIGITS}
            pendingAction={settingsPendingAction([`${CONST.DIGITS_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${feedKey}`], digitsConfig?.pendingFields)}
            errors={getLatestErrorField(digitsConfig, `${CONST.DIGITS_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${feedKey}`)}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={() => policyID && clearDigitsErrorField(policyID, `${CONST.DIGITS_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${feedKey}`)}
        />
    );
}

export default withPolicyConnections(DigitsCardProgramAccountSelectorPage);
