/** The Filters button of the Insights controls, which opens the popup listing every Insights filter. */
import Button from '@components/Button';
import Icon from '@components/Icon';
import {PressableWithFeedback} from '@components/Pressable';
import FilterPopupButton from '@components/Search/FilterDropdowns/FilterPopupButton';
import type {ButtonComponentProps, PopoverComponentProps} from '@components/Search/FilterDropdowns/FilterPopupButton';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';

import type {InsightsFilterControlsProps} from './insightsControls';

import INSIGHTS_CONTROL_ANCHOR_ALIGNMENT from './insightsControls';
import InsightsFiltersPopup from './InsightsFiltersPopup';

type InsightsFiltersButtonProps = InsightsFilterControlsProps & {
    /** Shows only the Filters icon instead of the labeled button, for layouts too narrow for the label */
    isIconOnly?: boolean;
};

/** Opens the list of every filter the dashboard has, including those with no chip. */
function InsightsFiltersButton({filters, defaultFilters, onChange, isPolicyAvailable, isIconOnly = false}: InsightsFiltersButtonProps) {
    const {translate} = useLocalize();
    const theme = useTheme();
    const styles = useThemeStyles();
    const icons = useMemoizedLazyExpensifyIcons(['Filter']);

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

    const filtersButton = ({onPress, ref, isExpanded}: ButtonComponentProps) => (
        <Button
            ref={ref}
            size={CONST.BUTTON_SIZE.SMALL}
            accessibilityLabel={translate('search.filtersHeader')}
            onPress={onPress}
            innerStyles={isExpanded ? styles.buttonDefaultHovered : undefined}
            sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_FILTERS}
        >
            <Button.Icon src={icons.Filter} />
            <Button.Text>{translate('search.filtersHeader')}</Button.Text>
        </Button>
    );

    // The popup keeps the row it is on while mounted, so it remounts on every open and close to start from the list.
    const filtersPopup = ({setPopoverWidth, isExpanded}: PopoverComponentProps) => (
        <InsightsFiltersPopup
            key={String(isExpanded)}
            filters={filters}
            defaultFilters={defaultFilters}
            onChange={onChange}
            isPolicyAvailable={isPolicyAvailable}
            setPopoverWidth={setPopoverWidth}
        />
    );

    return (
        <FilterPopupButton
            PopoverComponent={filtersPopup}
            renderButton={isIconOnly ? filtersIconButton : filtersButton}
            popoverAnchorAlignment={INSIGHTS_CONTROL_ANCHOR_ALIGNMENT}
        />
    );
}

export default InsightsFiltersButton;
