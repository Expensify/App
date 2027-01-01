import type {SingleSelectItem} from '@components/Search/FilterComponents/SingleSelect';
import DropdownButton from '@components/Search/FilterDropdowns/DropdownButton';
import type {PopoverComponentProps} from '@components/Search/FilterDropdowns/FilterPopupButton';
import SingleSelectPopup from '@components/Search/FilterDropdowns/SingleSelectPopup';
import type {SearchCompareMode} from '@components/Search/types';

import useLocalize from '@hooks/useLocalize';

import CONST from '@src/CONST';

import React from 'react';

import type {InsightsControlPopoverProps, InsightsControlProps} from './insightsControls';

/** Stands in for no comparison, which the API has no mode of its own for. */
const COMPARE_NONE = 'none';

type InsightsCompareControlProps = InsightsControlProps<SearchCompareMode | undefined> & {
    /** Compare mode the dashboard starts from, which Reset returns to */
    defaultValue: SearchCompareMode | undefined;

    /** Shows a remove button on the pill that calls this */
    onClosePress?: () => void;
};

type InsightsComparePopupProps = Omit<InsightsCompareControlProps, 'onClosePress'> & Pick<PopoverComponentProps, 'closeOverlay'> & {onBackButtonPress?: () => void};

function useCompareItems(value: SearchCompareMode | undefined) {
    const {translate} = useLocalize();

    const items: Array<SingleSelectItem<SearchCompareMode | typeof COMPARE_NONE>> = [
        {text: translate('common.none'), value: COMPARE_NONE},
        {text: translate('insightsPage.compare.previousPeriod'), value: CONST.SEARCH.COMPARE.PREVIOUS_PERIOD},
        {text: translate('insightsPage.compare.average'), value: CONST.SEARCH.COMPARE.AVERAGE},
    ];
    return {label: translate('insightsPage.compare.label'), items, selectedItem: items.find((item) => item.value === (value ?? COMPARE_NONE))};
}

function InsightsComparePopup({value, defaultValue, onChange, closeOverlay, onBackButtonPress}: InsightsComparePopupProps) {
    const {label, items, selectedItem} = useCompareItems(value);

    return (
        <SingleSelectPopup
            label={label}
            items={items}
            value={selectedItem}
            defaultValue={defaultValue ?? COMPARE_NONE}
            closeOverlay={closeOverlay}
            onBackButtonPress={onBackButtonPress}
            onChange={(item) => onChange(!item || item.value === COMPARE_NONE ? undefined : item.value)}
            applySentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_POPUP_APPLY.COMPARE}
            resetSentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_POPUP_RESET.COMPARE}
        />
    );
}

function InsightsCompareControl({value, defaultValue, onChange, onClosePress, popoverAnchorAlignment}: InsightsCompareControlProps & InsightsControlPopoverProps) {
    const {label, selectedItem} = useCompareItems(value);

    const comparePopover = ({closeOverlay}: PopoverComponentProps) => (
        <InsightsComparePopup
            value={value}
            defaultValue={defaultValue}
            onChange={onChange}
            closeOverlay={closeOverlay}
        />
    );

    return (
        <DropdownButton
            label={label}
            // The pill reads as just "Compare" while nothing is compared, like the other filters with no selection
            value={value ? (selectedItem?.text ?? null) : null}
            sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_COMPARE}
            popoverAnchorAlignment={popoverAnchorAlignment}
            PopoverComponent={comparePopover}
            onClosePress={onClosePress}
        />
    );
}

export default InsightsCompareControl;
export {InsightsComparePopup, useCompareItems};
