import Button from '@components/Button';
import Icon from '@components/Icon';
import Text from '@components/Text';

import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import React from 'react';
import {View} from 'react-native';

import type {SuggestedItem, SuggestedItemKey} from './useSuggestedItems';

import {trackSuggestionUsed} from './trackSuggestedEvents';

const SENTRY_LABELS: Record<SuggestedItemKey, SentryLabel> = {
    addToWallet: CONST.SENTRY_LABEL.HOME_PAGE.SUGGESTED_ITEM_BUTTON.ADD_TO_WALLET,
    downloadApp: CONST.SENTRY_LABEL.HOME_PAGE.SUGGESTED_ITEM_BUTTON.DOWNLOAD_APP,
    addDisplayName: CONST.SENTRY_LABEL.HOME_PAGE.SUGGESTED_ITEM_BUTTON.ADD_DISPLAY_NAME,
    addCard: CONST.SENTRY_LABEL.HOME_PAGE.SUGGESTED_ITEM_BUTTON.ADD_CARD,
    addCompanyCards: CONST.SENTRY_LABEL.HOME_PAGE.SUGGESTED_ITEM_BUTTON.ADD_COMPANY_CARDS,
};

type SuggestedRowProps = {
    item: SuggestedItem;
    onDismiss: () => void;
};

function SuggestedRow({item, onDismiss}: SuggestedRowProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const theme = useTheme();
    const {cardPaddingHorizontal} = useLayoutSpacing();

    return (
        <View style={[styles.flexRow, styles.alignItemsStart, styles.gap3, styles.pv3, cardPaddingHorizontal]}>
            <View style={styles.widgetItemIconContainer}>
                <Icon
                    src={item.icon}
                    width={variables.iconSizeNormal}
                    height={variables.iconSizeNormal}
                    fill={theme.icon}
                />
            </View>
            <View style={[styles.flex1, styles.flexColumn]}>
                <Text style={styles.widgetItemTitle}>{item.title}</Text>
                <Text style={styles.widgetItemSubtitle}>{item.subtitle}</Text>
                <View style={[styles.flexRow, styles.gap2, styles.mt3]}>
                    <Button
                        sentryLabel={SENTRY_LABELS[item.key]}
                        onPress={() => {
                            trackSuggestionUsed(item.key);
                            item.onPress();
                        }}
                        size={CONST.BUTTON_SIZE.SMALL}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        style={styles.widgetItemButton}
                    >
                        <Button.Text>{item.ctaText}</Button.Text>
                    </Button>
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.HOME_PAGE.SUGGESTED_ITEM_DISMISS_BUTTON}
                        onPress={onDismiss}
                        size={CONST.BUTTON_SIZE.SMALL}
                        style={styles.widgetItemButton}
                    >
                        <Button.Text>{translate('common.dismiss')}</Button.Text>
                    </Button>
                </View>
            </View>
        </View>
    );
}

export default SuggestedRow;
