import CardFeedIcon from '@components/CardFeedIcon';
import MenuItem from '@components/MenuItem';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useThemeStyles from '@hooks/useThemeStyles';

import {getCardFeedWithDomainID} from '@libs/CardUtils';
import Navigation from '@libs/Navigation/Navigation';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import type {useYourSpendData} from './useYourSpendData';

import RemainingLimitCircle from './RemainingLimitCircle';
import {YOUR_SPEND_CARD_KIND} from './useYourSpendData';

type CardRowProps = {
    cardRow: ReturnType<typeof useYourSpendData>['cardRows'][number];
    wrapperStyle: StyleProp<ViewStyle>;
};

function CardRow({cardRow, wrapperStyle}: CardRowProps) {
    const styles = useThemeStyles();
    const {convertToDisplayString} = useCurrencyListActions();

    const cardTotal = cardRow.total !== undefined ? convertToDisplayString(cardRow.total, cardRow.currency) : undefined;

    // Pick the artwork branch up front so the JSX below stays readable.
    // - Expensify Card: keep the existing illustrated feed icon.
    // - Personal Plaid/CSV card (`isPersonal`): pass the bare `bank` (`plaid.ins_…`)
    //   directly. `CardFeedIcon` resolves the Plaid institution icon internally via
    //   `getPlaidInstitutionId(selectedFeed)`.
    // - Employer-feed company card: key the icon by `feed|domainID`.
    const iconProps = {
        width: variables.cardIconWidth,
        height: variables.cardIconHeight,
        additionalStyles: [styles.overflowHidden, styles.br1],
    };
    let leftIcon: React.ReactElement;
    if (cardRow.kind === YOUR_SPEND_CARD_KIND.EXPENSIFY) {
        leftIcon = (
            <CardFeedIcon
                isExpensifyCardFeed
                iconProps={iconProps}
            />
        );
    } else if (cardRow.isPersonal || cardRow.fundID === undefined) {
        leftIcon = (
            <CardFeedIcon
                selectedFeed={cardRow.bank}
                iconProps={iconProps}
            />
        );
    } else {
        leftIcon = (
            <CardFeedIcon
                selectedFeed={getCardFeedWithDomainID(cardRow.bank, cardRow.fundID)}
                iconProps={iconProps}
            />
        );
    }

    return (
        <View testID={`your-spend-card-row-${cardRow.cardID}`}>
            <MenuItem.Root
                sentryLabel={CONST.SENTRY_LABEL.HOME_PAGE.SPEND_CARD_ROW}
                onPress={() => Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query: cardRow.query, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES}))}
                style={wrapperStyle}
                forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
            >
                <MenuItem.Row>
                    <MenuItem.Leading>
                        <View style={[styles.justifyContentCenter, styles.h10]}>{leftIcon}</View>
                    </MenuItem.Leading>
                    <MenuItem.Content>
                        <MenuItem.FieldName forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>{cardRow.lastFour}</MenuItem.FieldName>
                        {cardTotal !== undefined && (
                            <MenuItem.FieldValue
                                style={styles.textBold}
                                forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                            >
                                {cardTotal}
                            </MenuItem.FieldValue>
                        )}
                    </MenuItem.Content>
                    <MenuItem.Trailing>
                        <View style={[styles.flexRow, styles.alignItemsCenter, styles.justifyContentCenter, styles.gap3]}>
                            {cardRow.spentFraction !== undefined && <RemainingLimitCircle spentFraction={cardRow.spentFraction} />}
                            <MenuItem.Chevron />
                        </View>
                    </MenuItem.Trailing>
                </MenuItem.Row>
            </MenuItem.Root>
        </View>
    );
}

export default CardRow;
