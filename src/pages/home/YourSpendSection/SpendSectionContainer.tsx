/**
 * The card a Home spend section sits in: its title, a "View all" menu that opens the matching search when some cards
 * don't fit, and the stats.
 */
import WidgetContainer from '@components/WidgetContainer';
import WidgetHeaderMenu from '@components/WidgetHeaderMenu';

import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {ReactNode} from 'react';

import React from 'react';
import {View} from 'react-native';

type SpendSectionContainerProps = {
    title: string;

    testID: string;

    /** Search query the "View all" menu item opens. The menu shows only when this is set. */
    viewAllQuery?: string;

    menuSentryLabel: SentryLabel;

    viewAllSentryLabel: SentryLabel;

    children: ReactNode;
};

function SpendSectionContainer({title, testID, viewAllQuery, menuSentryLabel, viewAllSentryLabel, children}: SpendSectionContainerProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {cardPaddingHorizontal} = useLayoutSpacing();
    const icons = useMemoizedLazyExpensifyIcons(['Receipt']);

    return (
        <View testID={testID}>
            <WidgetContainer
                title={title}
                titleRightContent={
                    !!viewAllQuery && (
                        <WidgetHeaderMenu
                            testID={`${testID}-overflow-menu`}
                            sentryLabel={menuSentryLabel}
                            menuItems={[
                                {
                                    text: translate('homePage.yourSpend.viewAll'),
                                    sentryLabel: viewAllSentryLabel,
                                    icon: icons.Receipt,
                                    onSelected: () => Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query: viewAllQuery, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES})),
                                    shouldCallAfterModalHide: true,
                                },
                            ]}
                        />
                    )
                }
                containerStyles={styles.getWidgetContainerBottomPaddingStyle(shouldUseNarrowLayout)}
            >
                <View style={cardPaddingHorizontal}>{children}</View>
            </WidgetContainer>
        </View>
    );
}

export default SpendSectionContainer;
