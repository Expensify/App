/**
 * Lists the cards of one company card feed with the Digits account each exports to.
 * A card without its own account falls back to the feed's account, shown as the default. Each card opens the shared card export page.
 */
import ConnectionLayout from '@components/ConnectionLayout';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import Text from '@components/Text';

import useCardFeeds from '@hooks/useCardFeeds';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {filterInactiveCards, getCardDescription, getCustomOrFormattedFeedName, isCard, splitCardFeedWithDomainID} from '@libs/CardUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import withPolicyConnections from '@pages/workspace/withPolicyConnections';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {WorkspaceCardsList} from '@src/types/onyx';
import type {CardFeedWithDomainID} from '@src/types/onyx/CardFeeds';
import type {DigitsAccount} from '@src/types/onyx/Policy';

import type {OnyxEntry} from 'react-native-onyx';

import {cardByIdSelector} from '@selectors/Card';
import React from 'react';
import {View} from 'react-native';

import getDigitsCardProgramAccount from './getDigitsCardProgramAccount';

/** Builds the Onyx key that holds every card of one company card feed */
function getCardsListKey(feedWithDomainID: CardFeedWithDomainID) {
    const splitFeedName = splitCardFeedWithDomainID(feedWithDomainID);
    return `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${splitFeedName?.domainID}_${splitFeedName?.feedName}` as const;
}

/** Picks the IDs of the feed's active cards, so the page re-renders only when a card is added or removed */
function activeCardIDsSelector(cardsList: OnyxEntry<WorkspaceCardsList>) {
    return Object.values(filterInactiveCards(cardsList) ?? {})
        .filter(isCard)
        .map((card) => String(card.cardID));
}

type DigitsCardAccountCardRowProps = {
    cardID: string;
    feedWithDomainID: CardFeedWithDomainID;
    accountsByID: Map<DigitsAccount['id'], DigitsAccount>;

    /** The account the card's feed exports to, which a card without its own account uses */
    cardProgramAccount: DigitsAccount | undefined;
};

function DigitsCardAccountCardRow({cardID, feedWithDomainID, accountsByID, cardProgramAccount}: DigitsCardAccountCardRowProps) {
    const {translate} = useLocalize();
    const [card] = useOnyx(getCardsListKey(feedWithDomainID), {selector: cardByIdSelector(cardID)});
    if (!card) {
        return null;
    }

    const nvpKey = CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DIGITS_EXPORT_ACCOUNT;
    const isUsingCustomAccount = !!card.nameValuePairs && nvpKey in card.nameValuePairs;
    const cardAccountID = card.nameValuePairs?.[nvpKey] ?? cardProgramAccount?.id;
    const cardAccount = cardAccountID ? accountsByID.get(cardAccountID) : undefined;
    const cardAccountDisplayName = cardAccount ? `${cardAccount.name}${isUsingCustomAccount ? '' : ` (${translate('common.default').toLocaleLowerCase()})`}` : '';

    // The card carries its own save state, so the row reads it directly instead of searching the feed's cards for it
    return (
        <OfflineWithFeedback pendingAction={card.nameValuePairs?.pendingFields?.[nvpKey]}>
            <MenuItemField
                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.DIGITS.CARD_ACCOUNT_CARD_ROW}
                name={getCardDescription(card, translate)}
                onPress={() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARD_EXPORT.getRoute(feedWithDomainID, String(card.cardID))))}
                value={cardAccountDisplayName}
            >
                {!!card.nameValuePairs?.errorFields?.[nvpKey] && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
            </MenuItemField>
        </OfflineWithFeedback>
    );
}

type DigitsCardAccountCardListPageProps = WithPolicyConnectionsProps &
    PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.DIGITS_CARD_ACCOUNT_CARD_LIST>;

function DigitsCardAccountCardListPage({
    policy,
    route: {
        params: {feed: feedWithDomainID},
    },
}: DigitsCardAccountCardListPageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const policyID = policy?.id;
    const [cardIDs] = useOnyx(getCardsListKey(feedWithDomainID), {selector: activeCardIDsSelector});
    const [cardFeeds] = useCardFeeds(policyID);
    const cardFeed = cardFeeds?.[feedWithDomainID];
    const feedKey = cardFeed?.feed;
    const accountsByID = new Map(policy?.connections?.digits?.data?.accounts?.map((account) => [account.id, account]));
    const cardProgramAccount = getDigitsCardProgramAccount(policy, feedKey);
    const hasActiveCards = !!feedKey && !!cardIDs?.length;
    const title = getCustomOrFormattedFeedName(translate, feedKey, cardFeed?.customFeedName, false);
    const backPath = policyID ? ROUTES.POLICY_ACCOUNTING_DIGITS_CARD_ACCOUNT.getRoute(policyID) : undefined;

    return (
        <ConnectionLayout
            displayName="DigitsCardAccountCardListPage"
            headerTitleAlreadyTranslated={title}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={styles.pb2}
            titleStyle={styles.ph5}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.DIGITS}
            onBackButtonPress={() => Navigation.goBack(backPath)}
            shouldBeBlocked
            shouldBeForceBlocked={!hasActiveCards}
        >
            <View>
                <Text style={[styles.ph5, styles.pb5]}>{translate('workspace.digits.cardAccount.descriptionLevel2')}</Text>
            </View>
            {cardIDs?.map((cardID) => (
                <DigitsCardAccountCardRow
                    key={cardID}
                    cardID={cardID}
                    feedWithDomainID={feedWithDomainID}
                    accountsByID={accountsByID}
                    cardProgramAccount={cardProgramAccount}
                />
            ))}
        </ConnectionLayout>
    );
}

export default withPolicyConnections(DigitsCardAccountCardListPage);
