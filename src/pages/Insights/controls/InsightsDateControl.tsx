import type {CustomDateModifier} from '@components/Search/FilterComponents/DatePresetFilterBase';
import DateSelectPopup from '@components/Search/FilterDropdowns/DateSelectPopup';
import DropdownButton from '@components/Search/FilterDropdowns/DropdownButton';
import type {PopoverComponentProps} from '@components/Search/FilterDropdowns/FilterPopupButton';

import useLocalize from '@hooks/useLocalize';

import {getDateDisplayValue, getDatePresets} from '@libs/SearchUIUtils';

import {fromSearchDateValues, toSearchDateValues} from '@pages/Insights/insightsFilterParsing';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import {buildDateFormValues} from '@pages/Insights/insightsQueries';

import CONST from '@src/CONST';

import React from 'react';

import type {InsightsControlPopoverProps, InsightsControlProps} from './insightsControls';

const INSIGHTS_ALLOWED_CUSTOM_DATE_MODIFIERS: readonly CustomDateModifier[] = [CONST.SEARCH.DATE_MODIFIERS.ON];
const INSIGHTS_DATE_PRESETS = getDatePresets(CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE, false);

type InsightsDatePopupProps = InsightsControlProps<InsightsFilters['date']> & Pick<PopoverComponentProps, 'closeOverlay' | 'setPopoverWidth'> & {onBackButtonPress?: () => void};

function InsightsDatePopup({value, onChange, closeOverlay, setPopoverWidth, onBackButtonPress}: InsightsDatePopupProps) {
    const {translate} = useLocalize();

    return (
        <DateSelectPopup
            label={translate('common.date')}
            value={toSearchDateValues(value)}
            onBackButtonPress={onBackButtonPress}
            presets={INSIGHTS_DATE_PRESETS}
            allowedCustomDateModifiers={INSIGHTS_ALLOWED_CUSTOM_DATE_MODIFIERS}
            onChange={(dateValues) => onChange(fromSearchDateValues(dateValues) ?? value)}
            closeOverlay={closeOverlay}
            setPopoverWidth={setPopoverWidth}
            applySentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_POPUP_APPLY.DATE}
        />
    );
}

function InsightsDateControl({value, onChange, popoverAnchorAlignment}: InsightsControlProps<InsightsFilters['date']> & InsightsControlPopoverProps) {
    const {translate, dateFnsLocale} = useLocalize();

    const datePopover = ({closeOverlay, setPopoverWidth}: PopoverComponentProps) => (
        <InsightsDatePopup
            value={value}
            onChange={onChange}
            closeOverlay={closeOverlay}
            setPopoverWidth={setPopoverWidth}
        />
    );

    return (
        <DropdownButton
            label={translate('common.date')}
            value={getDateDisplayValue(CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE, buildDateFormValues(value), translate, dateFnsLocale)}
            sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_DATE}
            popoverAnchorAlignment={popoverAnchorAlignment}
            PopoverComponent={datePopover}
        />
    );
}

export default InsightsDateControl;
export {InsightsDatePopup};
