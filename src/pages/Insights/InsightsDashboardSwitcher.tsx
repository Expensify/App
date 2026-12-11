/** The title of the Insights dashboard on mobile, which opens a sheet to switch to another dashboard. */
import Icon from '@components/Icon';
import TopBar from '@components/Navigation/TopBar';
import PopoverMenu from '@components/PopoverMenu';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import {PressableWithFeedback} from '@components/Pressable';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import {startInsightsDashboardContentLoadSpan} from '@libs/telemetry/insightsDashboardSpans';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {AnchorPosition} from '@src/styles';
import type {InsightsDashboardID} from '@src/types/onyx';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {ComponentRef} from 'react';

import React, {useRef, useState} from 'react';
import {View} from 'react-native';

import INSIGHTS_DASHBOARD_SPECS from './dashboardSpecs';

type InsightsDashboardSwitcherProps = {
    /** Dashboard the route currently displays */
    activeDashboardID: InsightsDashboardID;

    /** Dashboards the user can switch between, in the order the sheet lists them */
    dashboardIDs: InsightsDashboardID[];
};

// A bottom docked menu ignores its anchor.
const ANCHOR_POSITION: AnchorPosition = {horizontal: 0, vertical: 0};

const DASHBOARD_ITEM_SENTRY_LABELS: Record<InsightsDashboardID, SentryLabel> = {
    [CONST.INSIGHTS.DASHBOARD.SPEND]: CONST.SENTRY_LABEL.INSIGHTS.DASHBOARD_SWITCHER_ITEM.SPEND,
    [CONST.INSIGHTS.DASHBOARD.EFFICIENCY]: CONST.SENTRY_LABEL.INSIGHTS.DASHBOARD_SWITCHER_ITEM.EFFICIENCY,
    [CONST.INSIGHTS.DASHBOARD.COMPLIANCE]: CONST.SENTRY_LABEL.INSIGHTS.DASHBOARD_SWITCHER_ITEM.COMPLIANCE,
};

function InsightsDashboardSwitcher({activeDashboardID, dashboardIDs}: InsightsDashboardSwitcherProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['DownArrow', 'UpArrow', 'Checkmark']);
    const anchorRef = useRef<ComponentRef<typeof View>>(null);
    const [isMenuVisible, setIsMenuVisible] = useState(false);

    const title = translate(INSIGHTS_DASHBOARD_SPECS[activeDashboardID].labelKey);
    const titleText = <TopBar.Title>{title}</TopBar.Title>;

    // With a single dashboard there is nothing to switch to, so the title stays plain.
    if (dashboardIDs.length <= 1) {
        return titleText;
    }

    const closeMenu = () => setIsMenuVisible(false);

    const menuItems: PopoverMenuItem[] = dashboardIDs.map((dashboardID) => {
        const isSelected = dashboardID === activeDashboardID;
        return {
            key: dashboardID,
            text: translate(INSIGHTS_DASHBOARD_SPECS[dashboardID].labelKey),
            rightIcon: isSelected ? icons.Checkmark : undefined,
            success: isSelected,
            accessibilityState: {selected: isSelected},
            sentryLabel: DASHBOARD_ITEM_SENTRY_LABELS[dashboardID],
            // Navigating under the closing sheet would move the screens behind it, and can leave the modal marked as visible.
            shouldCallAfterModalHide: true,
            onSelected: () => {
                if (isSelected) {
                    return;
                }
                startInsightsDashboardContentLoadSpan();
                Navigation.navigate(ROUTES.INSIGHTS.getRoute(dashboardID));
            },
        };
    });

    return (
        <View
            ref={anchorRef}
            style={[styles.flexShrink1, styles.flexRow]}
        >
            <PressableWithFeedback
                onPress={() => setIsMenuVisible(true)}
                role={CONST.ROLE.BUTTON}
                accessibilityLabel={title}
                sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.DASHBOARD_SWITCHER}
                style={[styles.flexShrink1, styles.flexRow, styles.alignItemsCenter, styles.gap1]}
            >
                {titleText}
                <Icon
                    src={isMenuVisible ? icons.UpArrow : icons.DownArrow}
                    fill={theme.icon}
                    width={variables.iconSizeSmall}
                    height={variables.iconSizeSmall}
                />
            </PressableWithFeedback>
            <PopoverMenu
                isVisible={isMenuVisible}
                onClose={closeMenu}
                onItemSelected={closeMenu}
                headerText={translate('common.insights')}
                menuItems={menuItems}
                anchorRef={anchorRef}
                anchorPosition={ANCHOR_POSITION}
            />
        </View>
    );
}

export default InsightsDashboardSwitcher;
