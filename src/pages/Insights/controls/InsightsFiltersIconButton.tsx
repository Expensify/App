/** The icon-only Filters button of the Insights controls, for layouts too narrow for the label. It opens the same popup as the labeled button. */
import Icon from '@components/Icon';
import {PressableWithFeedback} from '@components/Pressable';
import FilterPopupButton from '@components/Search/FilterDropdowns/FilterPopupButton';
import type {ButtonComponentProps} from '@components/Search/FilterDropdowns/FilterPopupButton';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';

import type {InsightsFilterControlsProps} from './insightsControls';

import INSIGHTS_CONTROL_ANCHOR_ALIGNMENT from './insightsControls';
import useInsightsFiltersPopover from './useInsightsFiltersPopover';

/** Opens the list of every filter the dashboard has from an icon, named Filters for screen readers. */
function InsightsFiltersIconButton(props: InsightsFilterControlsProps) {
    const {translate} = useLocalize();
    const theme = useTheme();
    const styles = useThemeStyles();
    const icons = useMemoizedLazyExpensifyIcons(['Filter']);
    const filtersPopover = useInsightsFiltersPopover(props);

    const filtersIconButton = ({onPress, ref, isExpanded}: ButtonComponentProps) => (
        <PressableWithFeedback
            ref={ref}
            accessibilityLabel={translate('search.filtersHeader')}
            role={CONST.ROLE.BUTTON}
            accessibilityState={{expanded: isExpanded}}
            style={styles.searchActionsBar(true)}
            hoverStyle={styles.buttonHoveredBG}
            sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_FILTERS}
            onPress={onPress}
        >
            <Icon
                src={icons.Filter}
                fill={theme.icon}
                size={CONST.ICON_SIZE.SMALL}
            />
        </PressableWithFeedback>
    );

    return (
        <FilterPopupButton
            PopoverComponent={filtersPopover}
            renderButton={filtersIconButton}
            popoverAnchorAlignment={INSIGHTS_CONTROL_ANCHOR_ALIGNMENT}
        />
    );
}

export default InsightsFiltersIconButton;
