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

type ViewAllMenu = {
    /** Search query the "View all" menu item opens */
    query: string;

    menuSentryLabel: SentryLabel;

    viewAllSentryLabel: SentryLabel;
};

type SpendSectionContainerProps = {
    title?: string;

    /** A custom header rendered in place of the title text */
    titleContent?: ReactNode;

    testID: string;

    /** The "View all" menu, shown only when some cards don't fit */
    viewAll?: ViewAllMenu;

    children: ReactNode;
};

function SpendSectionContainer({title, titleContent, testID, viewAll, children}: SpendSectionContainerProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {cardPaddingHorizontal} = useLayoutSpacing();
    const icons = useMemoizedLazyExpensifyIcons(['Receipt']);

    return (
        <View testID={testID}>
            <WidgetContainer
                title={title}
                titleContent={titleContent}
                titleRightContent={
                    !!viewAll && (
                        <WidgetHeaderMenu
                            testID={`${testID}-overflow-menu`}
                            sentryLabel={viewAll.menuSentryLabel}
                            menuItems={[
                                {
                                    text: translate('homePage.yourSpend.viewAll'),
                                    sentryLabel: viewAll.viewAllSentryLabel,
                                    icon: icons.Receipt,
                                    onSelected: () => Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query: viewAll.query, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES})),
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
