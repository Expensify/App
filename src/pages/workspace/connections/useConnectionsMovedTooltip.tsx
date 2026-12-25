import Icon from '@components/Icon';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import {useProductTrainingContext} from '@components/ProductTrainingContext';
import Text from '@components/Text';

import useBeforeRemove from '@hooks/useBeforeRemove';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {dismissProductTraining} from '@libs/actions/Welcome';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import {useIsFocused} from '@react-navigation/native';
import React, {useEffect, useRef} from 'react';
import {View} from 'react-native';

/**
 * The tooltip on the workspace menu's Connections item telling users their integrations moved there. Reaching
 * Connections, or leaving the page it was first shown on, counts as dismissing it, so it only shows once.
 */
function useConnectionsMovedTooltip(shouldShow: boolean, activeRoute: string | undefined, isOnConnectionsPage: boolean, isWorkspacesTabFocused: boolean) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Close']);
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const isFocused = useIsFocused();
    // On narrow layouts the workspace menu stays mounted under the page opened from it, so only show the tooltip while the menu itself is on screen.
    const isMenuVisible = !shouldUseNarrowLayout || isFocused;
    const {shouldShowProductTrainingTooltip, hideProductTrainingTooltip} = useProductTrainingContext(CONST.PRODUCT_TRAINING_TOOLTIP_NAMES.CONNECTIONS_MOVED, shouldShow);
    const isTooltipOnScreen = shouldShowProductTrainingTooltip && isMenuVisible;
    const shownOnRouteRef = useRef<string | undefined>(undefined);

    useEffect(() => {
        // Reaching Connections dismisses the tooltip even when the menu is covered, e.g. Connections opened from a link on a narrow layout
        if (shouldShowProductTrainingTooltip && isOnConnectionsPage) {
            shownOnRouteRef.current = undefined;
            dismissProductTraining(CONST.PRODUCT_TRAINING_TOOLTIP_NAMES.CONNECTIONS_MOVED);
            return;
        }
        if (isTooltipOnScreen && !shownOnRouteRef.current) {
            shownOnRouteRef.current = activeRoute;
        }
        const shownOnRoute = shownOnRouteRef.current;
        if (!shownOnRoute || (shownOnRoute === activeRoute && isWorkspacesTabFocused)) {
            return;
        }
        shownOnRouteRef.current = undefined;
        dismissProductTraining(CONST.PRODUCT_TRAINING_TOOLTIP_NAMES.CONNECTIONS_MOVED);
    }, [activeRoute, isOnConnectionsPage, isTooltipOnScreen, isWorkspacesTabFocused, shouldShowProductTrainingTooltip]);

    // Going back from the workspace removes the page without changing the route seen above
    useBeforeRemove(() => {
        if (!shownOnRouteRef.current) {
            return;
        }
        shownOnRouteRef.current = undefined;
        dismissProductTraining(CONST.PRODUCT_TRAINING_TOOLTIP_NAMES.CONNECTIONS_MOVED);
    });

    const hideTooltip = () => {
        shownOnRouteRef.current = undefined;
        hideProductTrainingTooltip();
    };

    const dismissTooltip = () => {
        shownOnRouteRef.current = undefined;
        dismissProductTraining(CONST.PRODUCT_TRAINING_TOOLTIP_NAMES.CONNECTIONS_MOVED, true);
    };

    const renderTooltipContent = (onPress: () => void) => (
        <View
            fsClass={CONST.FULLSTORY.CLASS.UNMASK}
            style={[styles.flexRow, styles.alignItemsCenter, styles.gap3, styles.pv2, styles.ph2]}
        >
            <PressableWithoutFeedback
                sentryLabel={CONST.SENTRY_LABEL.TOOLTIP.EDUCATION_TOOLTIP}
                onPress={onPress}
                role={CONST.ROLE.BUTTON}
                accessibilityLabel={`${translate('common.new')} ${translate('productTrainingTooltip.connectionsMoved')}`}
                style={styles.flexShrink1}
            >
                <Text style={styles.productTrainingTooltipText}>
                    <Text style={[styles.productTrainingTooltipText, styles.strong, StyleUtils.getColorStyle(theme.tooltipHighlightText)]}>{translate('common.new')}</Text>{' '}
                    {translate('productTrainingTooltip.connectionsMoved')}
                </Text>
            </PressableWithoutFeedback>
            <PressableWithoutFeedback
                sentryLabel={CONST.SENTRY_LABEL.PRODUCT_TRAINING.TOOLTIP}
                shouldUseAutoHitSlop
                accessibilityLabel={translate('common.close')}
                role={CONST.ROLE.BUTTON}
                onPress={dismissTooltip}
            >
                <Icon
                    src={expensifyIcons.Close}
                    fill={theme.icon}
                    width={variables.iconSizeSemiSmall}
                    height={variables.iconSizeSemiSmall}
                />
            </PressableWithoutFeedback>
        </View>
    );

    return {shouldShowTooltip: isTooltipOnScreen && !isOnConnectionsPage, hideTooltip, renderTooltipContent};
}

export default useConnectionsMovedTooltip;
