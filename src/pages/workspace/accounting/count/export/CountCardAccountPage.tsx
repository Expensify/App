/**
 * Lists each company card feed that has active cards, with the COUNT account its cards export to by default.
 * Opening a feed lists its cards so an admin can override the account per card.
 */
import ConnectionLayout from '@components/ConnectionLayout';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import {useSession} from '@components/OnyxListItemProvider';
import Text from '@components/Text';

import useCardFeeds from '@hooks/useCardFeeds';
import useCardsLists from '@hooks/useCardsLists';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {areCardsCustomExportInErrorFields, findMatchingCards, getCardsCustomExportPendingAction, getCardsUsingCustomExportCount} from '@libs/CardFeedUtils';
import {getCardFeedWithDomainID, getCustomOrFormattedFeedName} from '@libs/CardUtils';
import Navigation from '@libs/Navigation/Navigation';

import withPolicyConnections from '@pages/workspace/withPolicyConnections';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {WorkspaceCardsList} from '@src/types/onyx';
import type {CardFeedWithDomainID, CombinedCardFeed, CombinedCardFeeds} from '@src/types/onyx/CardFeeds';

import type {OnyxCollection} from 'react-native-onyx';

import React from 'react';
import {View} from 'react-native';

import {getCountCardProgramAccount, getCountCompanyCardAccount} from './CountCardAccountUtils';

type CountCardAccountFeedRowProps = Pick<WithPolicyConnectionsProps, 'policy'> & {
    cardFeed: CombinedCardFeed;
    feedWithDomainID: CardFeedWithDomainID;

    /** Every card feed and card list, to find this feed's cards whose own account is saving or failed to save */
    cardFeeds: CombinedCardFeeds;
    cardLists: OnyxCollection<WorkspaceCardsList>;

    /** How many of the feed's cards export to an account of their own */
    customCardsCount: number | undefined;
};

function CountCardAccountFeedRow({policy, cardFeed, feedWithDomainID, cardFeeds, cardLists, customCardsCount}: CountCardAccountFeedRowProps) {
    const session = useSession();
    const {translate} = useLocalize();
    const policyID = policy?.id;
    const feedKey = cardFeed.feed;
    const feedName = getCustomOrFormattedFeedName(translate, feedKey, cardFeed.customFeedName, false);
    const cardProgramAccount = getCountCardProgramAccount(policy, feedKey);
    const isUsingDefaultAccount = cardProgramAccount?.id === getCountCompanyCardAccount(policy)?.id;
    const cardProgramAccountDisplayName = cardProgramAccount ? `${cardProgramAccount.name}${isUsingDefaultAccount ? ` (${translate('common.default').toLocaleLowerCase()})` : ''}` : '';

    return (
        <OfflineWithFeedback pendingAction={getCardsCustomExportPendingAction(cardFeeds, cardLists, CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_COUNT_EXPORT_ACCOUNT, feedKey)}>
            <MenuItem.Root
                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.CARD_ACCOUNT_FEED_ROW}
                onPress={callIfAuthenticated(
                    () => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_COUNT_CARD_ACCOUNT_CARD_LIST.getRoute(policyID, feedWithDomainID)) : undefined),
                    session,
                )}
            >
                <MenuItemField.Row
                    name={feedName ?? ''}
                    value={cardProgramAccountDisplayName}
                >
                    {areCardsCustomExportInErrorFields(cardFeeds, cardLists, CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_COUNT_EXPORT_ACCOUNT, feedKey) && (
                        <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                    )}
                    <MenuItem.Chevron />
                </MenuItemField.Row>
                {!!customCardsCount && <MenuItem.HelpText message={translate('workspace.count.cardAccount.countInfo', {count: customCardsCount})} />}
            </MenuItem.Root>
        </OfflineWithFeedback>
    );
}

function CountCardAccountPage({policy}: WithPolicyConnectionsProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const policyID = policy?.id;
    const [cardFeeds] = useCardFeeds(policyID);
    const [cardLists] = useCardsLists();
    const cardsUsingCustomAccountsCount = getCardsUsingCustomExportCount(cardFeeds ?? {}, cardLists, CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_COUNT_EXPORT_ACCOUNT);
    const backPath = policyID ? ROUTES.POLICY_ACCOUNTING_COUNT_EXPORT.getRoute(policyID) : undefined;

    return (
        <ConnectionLayout
            displayName="CountCardAccountPage"
            headerTitle="workspace.count.cardAccount.label"
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={styles.pb2}
            titleStyle={styles.ph5}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.COUNT}
            onBackButtonPress={() => Navigation.goBack(backPath)}
            shouldBeBlocked
        >
            <View>
                <Text style={[styles.ph5, styles.pb5]}>{translate('workspace.count.cardAccount.description')}</Text>
            </View>
            {Object.values(cardFeeds ?? {})
                .map((cardFeed) => ({cardFeed, feedWithDomainID: getCardFeedWithDomainID(cardFeed.feed, cardFeed.domainID ?? CONST.DEFAULT_MISSING_ID)}))
                // Only this feed's entry is passed, so only cards from its own domain count. The same bank feed can be
                // connected in another domain, and the card list this row opens shows only this domain's cards.
                .filter(({cardFeed, feedWithDomainID}) => findMatchingCards({[feedWithDomainID]: cardFeed}, cardLists, cardFeed.feed).length > 0)
                .map(({cardFeed, feedWithDomainID}) => (
                    <CountCardAccountFeedRow
                        key={feedWithDomainID}
                        policy={policy}
                        cardFeed={cardFeed}
                        feedWithDomainID={feedWithDomainID}
                        cardFeeds={cardFeeds ?? {}}
                        cardLists={cardLists}
                        customCardsCount={cardsUsingCustomAccountsCount.perFeedCount[cardFeed.feed]}
                    />
                ))}
        </ConnectionLayout>
    );
}

export default withPolicyConnections(CountCardAccountPage);
