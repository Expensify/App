/** View all link in a Details panel section's header, opening the section's expenses on the Spend page. */
import Icon from '@components/Icon';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import type {SearchQueryString} from '@components/Search/types';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import React from 'react';

type InsightsDetailsViewAllLinkProps = {
    /** Spend page query the link opens */
    query: SearchQueryString;

    accessibilityLabel: string;
    sentryLabel: SentryLabel;
};

function InsightsDetailsViewAllLink({query, accessibilityLabel, sentryLabel}: InsightsDetailsViewAllLinkProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['ArrowUpRight']);

    return (
        <PressableWithoutFeedback
            onPress={() => Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query}))}
            accessibilityRole={CONST.ROLE.LINK}
            accessibilityLabel={accessibilityLabel}
            sentryLabel={sentryLabel}
            style={[styles.flexRow, styles.alignItemsCenter, styles.gap1]}
        >
            <Text
                variant="label"
                style={styles.link}
            >
                {translate('insightsPage.viewAll')}
            </Text>
            <Icon
                src={icons.ArrowUpRight}
                fill={theme.link}
                width={variables.iconSizeExtraSmall}
                height={variables.iconSizeExtraSmall}
            />
        </PressableWithoutFeedback>
    );
}

export default InsightsDetailsViewAllLink;
