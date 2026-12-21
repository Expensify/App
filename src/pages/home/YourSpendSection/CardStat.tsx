/**
 * A card's stat in a Home spend section: its last-30-days spend, labelled with the card image and last four digits.
 */
import CardFeedIcon from '@components/CardFeedIcon';
import {getTooltipCoordinates} from '@components/Tooltip/EducationalTooltip/measureTooltipCoordinate';
import GenericTooltip from '@components/Tooltip/GenericTooltip';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {getCardFeedWithDomainID} from '@libs/CardUtils';
import getHadTabNavigation from '@libs/hadTabNavigation';
import Navigation from '@libs/Navigation/Navigation';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {CardFeedWithDomainID, CardFeedWithNumber} from '@src/types/onyx/CardFeeds';

import type {HostInstance} from 'react-native';

import {useFocusEffect} from '@react-navigation/native';
import React, {useContext, useRef, useState} from 'react';

import type {YourSpendCardRow} from './useYourSpendData';

import {MIN_LIMIT_BAR_TOOLTIP_ANCHOR_WIDTH} from './const';
import RemainingLimitBar from './RemainingLimitBar';
import SpendStat from './SpendStat';
import SpendStatGridContext from './SpendStatGridContext';
import {YOUR_SPEND_CARD_KIND} from './useYourSpendData';

type CardStatProps = {
    cardRow: YourSpendCardRow;
};

type FocusTooltipScreenBlurHandlerProps = {
    hideTooltip: () => void;
};

/**
 * Opening a stat hides Home before the stat's blur is handled, so the tooltip opened by keyboard focus would stay
 * open after navigating back. This hides it when Home loses focus.
 */
function FocusTooltipScreenBlurHandler({hideTooltip}: FocusTooltipScreenBlurHandlerProps) {
    useFocusEffect(() => hideTooltip);
    return null;
}

function CardStat({cardRow}: CardStatProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const {hasNarrowColumns} = useContext(SpendStatGridContext);
    const limitBarRef = useRef<HostInstance>(null);
    const statRef = useRef<HostInstance>(null);
    const [isTextTooltipHovered, setIsTextTooltipHovered] = useState(false);

    // Pressing a stat leaves Home without a mouseleave, which would keep the limit tooltip suppressed after navigating back.
    useFocusEffect(() => () => setIsTextTooltipHovered(false));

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
    // Narrow columns drop "Expensify" from the label to leave room for the digits.
    const label =
        isExpensifyCard && !hasNarrowColumns
            ? translate('homePage.yourSpend.expensifyCard', {lastFour: cardRow.lastFour})
            : translate('homePage.yourSpend.card', {lastFour: cardRow.lastFour});
    const remainingLimitText =
        cardRow.remainingLimit !== undefined ? translate('homePage.yourSpend.remainingLimit', {amount: convertToDisplayString(cardRow.remainingLimit, cardRow.limitCurrency)}) : undefined;

    // The bar is too small to hover reliably, so hovering or keyboard-focusing anywhere on the stat opens its tooltip over the bar.
    // A long amount squeezes the bar down to nothing at the edge of the stat, and then the tooltip opens over the whole stat instead.
    // A truncated label or amount shows its full text in a tooltip of its own while hovered, and the limit tooltip gives way
    // to it so the two never overlap.
    return (
        <GenericTooltip
            text={remainingLimitText}
            shouldRender={!isTextTooltipHovered}
        >
            {({showTooltip, hideTooltip, updateTargetBounds}) => {
                const showLimitTooltip = () => {
                    if (!limitBarRef.current) {
                        return;
                    }
                    getTooltipCoordinates(limitBarRef.current, (barBounds) => {
                        if (barBounds.width >= MIN_LIMIT_BAR_TOOLTIP_ANCHOR_WIDTH || !statRef.current) {
                            updateTargetBounds(barBounds);
                            showTooltip();
                            return;
                        }
                        getTooltipCoordinates(statRef.current, (statBounds) => {
                            updateTargetBounds(statBounds);
                            showTooltip();
                        });
                    });
                };

                return (
                    <>
                        <FocusTooltipScreenBlurHandler hideTooltip={hideTooltip} />
                        <SpendStat.Root
                            ref={statRef}
                            testID={`your-spend-card-row-${cardRow.cardID}`}
                            sentryLabel={CONST.SENTRY_LABEL.HOME_PAGE.SPEND_CARD_ROW}
                            accessibilityLabel={[label, amount, remainingLimitText].filter(Boolean).join(', ')}
                            onPress={() => Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query: cardRow.query, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES}))}
                            onFocus={() => {
                                if (!getHadTabNavigation()) {
                                    return;
                                }
                                showLimitTooltip();
                            }}
                            onBlur={hideTooltip}
                            onHoverIn={showLimitTooltip}
                            onHoverOut={hideTooltip}
                        >
                            <SpendStat.Label
                                text={label}
                                onTooltipHoverChange={setIsTextTooltipHovered}
                            >
                                <CardFeedIcon
                                    isExpensifyCardFeed={isExpensifyCard}
                                    selectedFeed={selectedFeed}
                                    iconProps={iconProps}
                                    isSmall
                                />
                            </SpendStat.Label>
                            <SpendStat.Amount
                                text={amount}
                                onTooltipHoverChange={setIsTextTooltipHovered}
                            >
                                {cardRow.spentFraction !== undefined && !!remainingLimitText && (
                                    <RemainingLimitBar
                                        ref={limitBarRef}
                                        spentFraction={cardRow.spentFraction}
                                    />
                                )}
                            </SpendStat.Amount>
                        </SpendStat.Root>
                    </>
                );
            }}
        </GenericTooltip>
    );
}

export default CardStat;
