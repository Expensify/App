/** The popover the Filters buttons of the Insights controls open, shared by the labeled and the icon-only button. */
import type {PopoverComponentProps} from '@components/Search/FilterDropdowns/FilterPopupButton';

import React from 'react';

import type {InsightsFilterControlsProps} from './insightsControls';

import InsightsFiltersPopup from './InsightsFiltersPopup';

/** Returns the popover component that lists every filter the dashboard has, including those with no chip. */
function useInsightsFiltersPopover({filters, defaultFilters, onChange, isPolicyAvailable}: InsightsFilterControlsProps) {
    // The popup keeps the row it is on while mounted, so it remounts on every open and close to start from the list.
    return ({setPopoverWidth, isExpanded}: PopoverComponentProps) => (
        <InsightsFiltersPopup
            key={String(isExpanded)}
            filters={filters}
            defaultFilters={defaultFilters}
            onChange={onChange}
            isPolicyAvailable={isPolicyAvailable}
            setPopoverWidth={setPopoverWidth}
        />
    );
}

export default useInsightsFiltersPopover;
