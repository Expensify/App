/**
 * Lists each company card feed that has active cards, with the Digits account its expenses export to.
 * A feed without its own account falls back to the workspace company card account, shown as the default.
 */
import ConnectionLayout from '@components/ConnectionLayout';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import Text from '@components/Text';

import useCardFeeds from '@hooks/useCardFeeds';
import useCardsLists from '@hooks/useCardsLists';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {findMatchingCards, getCardsUsingCustomExportCount} from '@libs/CardFeedUtils';
import {getCardFeedWithDomainID, getCustomOrFormattedFeedName} from '@libs/CardUtils';
import Navigation from '@libs/Navigation/Navigation';
import {areSettingsInErrorFields, settingsPendingAction} from '@libs/PolicyUtils';

import withPolicyConnections from '@pages/workspace/withPolicyConnections';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {CardFeedWithDomainID, CombinedCardFeed} from '@src/types/onyx/CardFeeds';

import {authTokenTypeSelector} from '@selectors/Session';
import React from 'react';
import {View} from 'react-native';

import getDigitsCardProgramAccount from './getDigitsCardProgramAccount';

type DigitsCardProgramAccountFeedRowProps = Pick<WithPolicyConnectionsProps, 'policy'> & {
    cardFeed: CombinedCardFeed;
    feedWithDomainID: CardFeedWithDomainID;

    /** How many of the feed's cards export to an account of their own */
    customCardsCount: number | undefined;
};

function DigitsCardProgramAccountFeedRow({policy, cardFeed, feedWithDomainID, customCardsCount}: DigitsCardProgramAccountFeedRowProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {translate} = useLocalize();
    const policyID = policy?.id;
    const digitsConfig = policy?.connections?.digits?.config;
    const feedKey = cardFeed.feed;
    const feedName = getCustomOrFormattedFeedName(translate, feedKey, cardFeed.customFeedName, false);
    const offlineFeedbackKey = `${CONST.DIGITS_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${feedKey}`;
    const isUsingCustomAccount = !!digitsConfig?.export?.cardProgramAccounts?.[feedKey];
    const cardProgramAccount = getDigitsCardProgramAccount(policy, feedKey);
    const cardProgramAccountDisplayName = cardProgramAccount ? `${cardProgramAccount.name}${isUsingCustomAccount ? '' : ` (${translate('common.default').toLocaleLowerCase()})`}` : '';

    return (
        <OfflineWithFeedback pendingAction={settingsPendingAction([offlineFeedbackKey], digitsConfig?.pendingFields)}>
            <MenuItem.Root
                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.DIGITS.CARD_PROGRAM_ACCOUNT_FEED_ROW}
                onPress={callIfAuthenticated(
                    () => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_DIGITS_CARD_PROGRAM_ACCOUNT_SELECTOR.getRoute(policyID, feedWithDomainID)) : undefined),
                    session,
                )}
            >
                <MenuItemField.Row
                    name={feedName ?? ''}
                    value={cardProgramAccountDisplayName}
                >
                    {areSettingsInErrorFields([offlineFeedbackKey], digitsConfig?.errorFields) && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                    <MenuItem.Chevron />
                </MenuItemField.Row>
                {!!customCardsCount && <MenuItem.HelpText message={translate('workspace.digits.cardAccount.countInfo', {count: customCardsCount})} />}
            </MenuItem.Root>
        </OfflineWithFeedback>
    );
}

function DigitsCardProgramAccountPage({policy}: WithPolicyConnectionsProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const policyID = policy?.id;
    const [cardFeeds] = useCardFeeds(policyID);
    const [cardLists] = useCardsLists();
    const cardsUsingCustomAccountsCount = getCardsUsingCustomExportCount(cardFeeds ?? {}, cardLists, CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DIGITS_EXPORT_ACCOUNT);
    const backPath = policyID ? ROUTES.POLICY_ACCOUNTING_DIGITS_EXPORT.getRoute(policyID) : undefined;

    return (
        <ConnectionLayout
            displayName="DigitsCardProgramAccountPage"
            headerTitle="workspace.digits.cardProgramAccount.label"
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={styles.pb2}
            titleStyle={styles.ph5}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.DIGITS}
            onBackButtonPress={() => Navigation.goBack(backPath)}
            shouldBeBlocked
        >
            <View>
                <Text style={[styles.ph5, styles.pb5]}>{translate('workspace.digits.cardProgramAccount.description')}</Text>
            </View>
            {Object.values(cardFeeds ?? {})
                .filter((cardFeed) => findMatchingCards(cardFeeds ?? {}, cardLists, cardFeed.feed).length > 0)
                .map((cardFeed) => {
                    const feedWithDomainID = getCardFeedWithDomainID(cardFeed.feed, cardFeed.domainID ?? CONST.DEFAULT_MISSING_ID);
                    return (
                        <DigitsCardProgramAccountFeedRow
                            key={feedWithDomainID}
                            policy={policy}
                            cardFeed={cardFeed}
                            feedWithDomainID={feedWithDomainID}
                            customCardsCount={cardsUsingCustomAccountsCount.perFeedCount[cardFeed.feed]}
                        />
                    );
                })}
        </ConnectionLayout>
    );
}

export default withPolicyConnections(DigitsCardProgramAccountPage);
