import BlockingView from '@components/BlockingViews/BlockingView';
import Icon from '@components/Icon';
import Text from '@components/Text';
import TextBlock from '@components/TextBlock';
import TextLink from '@components/TextLink';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import {useSidebarOrderedReportsActions} from '@hooks/useSidebarOrderedReports';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

import React from 'react';
import {View} from 'react-native';

import useEmptyLHNIllustration from './useEmptyLHNIllustration';

type LHNEmptyStateProps = {
    /** The Inbox tab the list belongs to. It is not always the active one, because a swipe shows the tab next to it too. */
    tab: ValueOf<typeof CONST.INBOX_TAB>;
};

function LHNEmptyState({tab}: LHNEmptyStateProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['MagnifyingGlass', 'Plus']);
    const emptyLHNIllustration = useEmptyLHNIllustration();
    const {setActiveTab} = useSidebarOrderedReportsActions();

    if (tab === CONST.INBOX_TAB.UNREAD || tab === CONST.INBOX_TAB.TODO) {
        const title = tab === CONST.INBOX_TAB.UNREAD ? translate('common.emptyLHN.noUnreadChats') : translate('common.emptyLHN.noTodos');
        const caughtUpSubtitle = (
            <View style={[styles.alignItemsCenter, styles.justifyContentCenter]}>
                <Text style={[styles.textAlignCenter, styles.textSupporting]}>{translate('common.emptyLHN.caughtUp')}</Text>
                <TextLink
                    onPress={() => setActiveTab(CONST.INBOX_TAB.ALL)}
                    sentryLabel={CONST.SENTRY_LABEL.LHN.EMPTY_STATE_SEE_ALL_CHATS_LINK}
                    style={[styles.textStrong, styles.mt5, styles.ph4, styles.textAlignCenter]}
                >
                    {translate('common.emptyLHN.seeAllChats')}
                </TextLink>
            </View>
        );

        return (
            <BlockingView
                {...emptyLHNIllustration}
                title={title}
                titleStyles={styles.mb2}
                CustomSubtitle={caughtUpSubtitle}
                accessibilityLabel={title}
            />
        );
    }

    const subtitle = (
        <View style={[styles.alignItemsCenter, styles.flexRow, styles.justifyContentCenter, styles.flexWrap, styles.textAlignCenter]}>
            <TextBlock
                color={theme.textSupporting}
                textStyles={[styles.textAlignCenter, styles.textNormal]}
                text={translate('common.emptyLHN.subtitleText1')}
            />
            <Icon
                src={expensifyIcons.MagnifyingGlass}
                width={variables.emptyLHNIconWidth}
                height={variables.emptyLHNIconHeight}
                fill={theme.icon}
                size={CONST.ICON_SIZE.SMALL}
                additionalStyles={styles.mh1}
            />
            <TextBlock
                color={theme.textSupporting}
                textStyles={[styles.textAlignCenter, styles.textNormal]}
                text={translate('common.emptyLHN.subtitleText2')}
            />
            <Icon
                src={expensifyIcons.Plus}
                width={variables.emptyLHNIconWidth}
                height={variables.emptyLHNIconHeight}
                fill={theme.icon}
                size={CONST.ICON_SIZE.SMALL}
                additionalStyles={styles.mh1}
            />
            <TextBlock
                color={theme.textSupporting}
                textStyles={[styles.textAlignCenter, styles.textNormal]}
                text={translate('common.emptyLHN.subtitleText3')}
            />
        </View>
    );

    return (
        <BlockingView
            {...emptyLHNIllustration}
            title={translate('common.emptyLHN.title')}
            CustomSubtitle={subtitle}
            accessibilityLabel={translate('common.emptyLHN.title')}
        />
    );
}

export default LHNEmptyState;
