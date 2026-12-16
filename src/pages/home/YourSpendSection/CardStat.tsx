/**
 * A card's stat in a Home spend section: its last-30-days spend, labelled with the card image and last four digits.
 */
import CardFeedIcon from '@components/CardFeedIcon';
import {getTooltipCoordinates} from '@components/Tooltip/EducationalTooltip/measureTooltipCoordinate';
import GenericTooltip from '@components/Tooltip/GenericTooltip';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import {getCardFeedWithDomainID} from '@libs/CardUtils';
import getHadTabNavigation from '@libs/hadTabNavigation';
import Navigation from '@libs/Navigation/Navigation';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {CardFeedWithDomainID, CardFeedWithNumber} from '@src/types/onyx/CardFeeds';

import type {HostInstance} from 'react-native';

import React, {useRef} from 'react';

import type {YourSpendCardRow} from './useYourSpendData';

import RemainingLimitBar from './RemainingLimitBar';
import SpendStat from './SpendStat';
import {YOUR_SPEND_CARD_KIND} from './useYourSpendData';

type CardStatProps = {
    cardRow: YourSpendCardRow;
};

function CardStat({cardRow}: CardStatProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const limitBarRef = useRef<HostInstance>(null);

    const isExpensifyCard = cardRow.kind === YOUR_SPEND_CARD_KIND.EXPENSIFY;

    const iconProps = {
        width: variables.homeSpendCardImageWidth,
        height: variables.homeSpendCardImageHeight,
        additionalStyles: styles.cardMiniature,
    };

    // The card image is picked from the feed as follows:
    // - Expensify Card: no feed, `CardFeedIcon` draws the Expensify Card illustration.
    // - Personal Plaid/CSV card, or a card without a `fundID`: the bare `bank` (`plaid.ins_…` for Plaid), which
    //   `CardFeedIcon` resolves to the institution icon.
    // - Employer-feed company card: the icon keyed by `feed|domainID`.
    let selectedFeed: CardFeedWithDomainID | CardFeedWithNumber | undefined;
    if (!isExpensifyCard) {
        selectedFeed = cardRow.isPersonal || cardRow.fundID === undefined ? cardRow.bank : getCardFeedWithDomainID(cardRow.bank, cardRow.fundID);
    }

    const amount = cardRow.total !== undefined ? convertToDisplayString(cardRow.total, cardRow.currency) : undefined;
    // Narrow layouts drop "Expensify" from the label to leave room for the digits in a half-width column.
    const label =
        isExpensifyCard && !shouldUseNarrowLayout
            ? translate('homePage.yourSpend.expensifyCard', {lastFour: cardRow.lastFour})
            : translate('homePage.yourSpend.card', {lastFour: cardRow.lastFour});
    const remainingLimitText =
        cardRow.remainingLimit !== undefined ? translate('homePage.yourSpend.remainingLimit', {amount: convertToDisplayString(cardRow.remainingLimit, cardRow.limitCurrency)}) : undefined;

    // The bar's own tooltip opens on hover only, so keyboard focus on the stat opens the same text over the bar.
    return (
        <GenericTooltip text={remainingLimitText}>
            {({showTooltip, hideTooltip, updateTargetBounds}) => (
                <SpendStat.Root
                    testID={`your-spend-card-row-${cardRow.cardID}`}
                    sentryLabel={CONST.SENTRY_LABEL.HOME_PAGE.SPEND_CARD_ROW}
                    accessibilityLabel={[label, amount, remainingLimitText].filter(Boolean).join(', ')}
                    onPress={() => Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query: cardRow.query, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES}))}
                    onFocus={() => {
                        if (!getHadTabNavigation() || !limitBarRef.current) {
                            return;
                        }
                        getTooltipCoordinates(limitBarRef.current, (bounds) => {
                            updateTargetBounds(bounds);
                            showTooltip();
                        });
                    }}
                    onBlur={hideTooltip}
                >
                    <SpendStat.Label text={label}>
                        <CardFeedIcon
                            isExpensifyCardFeed={isExpensifyCard}
                            selectedFeed={selectedFeed}
                            iconProps={iconProps}
                            isSmall
                        />
                    </SpendStat.Label>
                    {amount !== undefined && (
                        <SpendStat.Amount text={amount}>
                            {cardRow.spentFraction !== undefined && !!remainingLimitText && (
                                <RemainingLimitBar
                                    ref={limitBarRef}
                                    spentFraction={cardRow.spentFraction}
                                    tooltipText={remainingLimitText}
                                />
                            )}
                        </SpendStat.Amount>
                    )}
                </SpendStat.Root>
            )}
        </GenericTooltip>
    );
}

export default CardStat;
