import Button from '@components/Button';
import Icon from '@components/Icon';
import {PressableWithoutFeedback} from '@components/Pressable';
import Text from '@components/Text';

import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import React from 'react';
import {View} from 'react-native';

import type {SuggestedItem, SuggestedItemKey} from './useSuggestedItems';

const SENTRY_LABELS: Record<SuggestedItemKey, {row: SentryLabel; button: SentryLabel}> = {
    addToWallet: {row: CONST.SENTRY_LABEL.HOME_PAGE.SUGGESTED_ITEM.ADD_TO_WALLET, button: CONST.SENTRY_LABEL.HOME_PAGE.SUGGESTED_ITEM_BUTTON.ADD_TO_WALLET},
    downloadApp: {row: CONST.SENTRY_LABEL.HOME_PAGE.SUGGESTED_ITEM.DOWNLOAD_APP, button: CONST.SENTRY_LABEL.HOME_PAGE.SUGGESTED_ITEM_BUTTON.DOWNLOAD_APP},
    addDisplayName: {row: CONST.SENTRY_LABEL.HOME_PAGE.SUGGESTED_ITEM.ADD_DISPLAY_NAME, button: CONST.SENTRY_LABEL.HOME_PAGE.SUGGESTED_ITEM_BUTTON.ADD_DISPLAY_NAME},
    addCard: {row: CONST.SENTRY_LABEL.HOME_PAGE.SUGGESTED_ITEM.ADD_CARD, button: CONST.SENTRY_LABEL.HOME_PAGE.SUGGESTED_ITEM_BUTTON.ADD_CARD},
    addCompanyCards: {row: CONST.SENTRY_LABEL.HOME_PAGE.SUGGESTED_ITEM.ADD_COMPANY_CARDS, button: CONST.SENTRY_LABEL.HOME_PAGE.SUGGESTED_ITEM_BUTTON.ADD_COMPANY_CARDS},
};

type SuggestedRowProps = {
    item: SuggestedItem;
    onDismiss: () => void;
};

function SuggestedRow({item, onDismiss}: SuggestedRowProps) {
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Close']);
    const styles = useThemeStyles();
    const theme = useTheme();
    const {cardPaddingHorizontal} = useLayoutSpacing();
    const sentryLabels = SENTRY_LABELS[item.key];

    return (
        <PressableWithoutFeedback
            accessibilityLabel={item.title}
            onPress={item.onPress}
            role={CONST.ROLE.BUTTON}
            sentryLabel={sentryLabels.row}
        >
            {({hovered}) => (
                <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap3, styles.pv3, cardPaddingHorizontal, hovered && styles.hoveredComponentBG]}>
                    <View style={styles.widgetItemIconContainer}>
                        <Icon
                            src={item.icon}
                            width={variables.iconSizeNormal}
                            height={variables.iconSizeNormal}
                            fill={theme.icon}
                        />
                    </View>
                    <View style={[styles.flex1, styles.flexColumn, styles.justifyContentCenter]}>
                        <Text style={styles.widgetItemTitle}>{item.title}</Text>
                        <Text style={styles.widgetItemSubtitle}>{item.subtitle}</Text>
                    </View>
                    <Button
                        sentryLabel={sentryLabels.button}
                        onPress={item.onPress}
                        size={CONST.BUTTON_SIZE.SMALL}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        style={styles.widgetItemButton}
                    >
                        <Button.Text>{item.ctaText}</Button.Text>
                    </Button>
                    <Button
                        accessibilityLabel={translate('common.dismiss')}
                        sentryLabel={CONST.SENTRY_LABEL.HOME_PAGE.SUGGESTED_ITEM_DISMISS_BUTTON}
                        onPress={onDismiss}
                        size={CONST.BUTTON_SIZE.SMALL}
                        innerStyles={[styles.ph0, {width: variables.componentSizeSmall}]}
                    >
                        <Button.Icon src={icons.Close} />
                    </Button>
                </View>
            )}
        </PressableWithoutFeedback>
    );
}

export default SuggestedRow;
