import CurrencyPopup from '@components/Search/FilterDropdowns/CurrencyPopup';
import DropdownButton from '@components/Search/FilterDropdowns/DropdownButton';
import type {PopoverComponentProps} from '@components/Search/FilterDropdowns/FilterPopupButton';

import useLocalize from '@hooks/useLocalize';

import CONST from '@src/CONST';

import React from 'react';

import type {InsightsControlPopoverProps, InsightsControlProps} from './insightsControls';

type InsightsGroupCurrencyControlProps = InsightsControlProps<string> & {
    /** Currency Reset returns to, the one the dashboard starts from */
    defaultValue: string;
};

type InsightsGroupCurrencyPopupProps = InsightsGroupCurrencyControlProps & Pick<PopoverComponentProps, 'closeOverlay'> & {onBackButtonPress?: () => void};

function InsightsGroupCurrencyPopup({value, defaultValue, onChange, closeOverlay, onBackButtonPress}: InsightsGroupCurrencyPopupProps) {
    const {translate} = useLocalize();

    return (
        <CurrencyPopup
            label={translate('common.groupCurrency')}
            value={value}
            defaultValue={defaultValue}
            searchPlaceholder={translate('common.search')}
            onChange={(item) => onChange(item?.value ?? defaultValue)}
            closeOverlay={closeOverlay}
            onBackButtonPress={onBackButtonPress}
            applySentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_POPUP_APPLY.GROUP_CURRENCY}
            resetSentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_POPUP_RESET.GROUP_CURRENCY}
        />
    );
}

function InsightsGroupCurrencyControl({value, defaultValue, onChange, popoverAnchorAlignment}: InsightsGroupCurrencyControlProps & InsightsControlPopoverProps) {
    const {translate} = useLocalize();
    const label = translate('common.groupCurrency');

    const currencyPopover = ({closeOverlay}: PopoverComponentProps) => (
        <InsightsGroupCurrencyPopup
            value={value}
            defaultValue={defaultValue}
            onChange={onChange}
            closeOverlay={closeOverlay}
        />
    );

    return (
        <DropdownButton
            label={label}
            value={value}
            sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_GROUP_CURRENCY}
            popoverAnchorAlignment={popoverAnchorAlignment}
            PopoverComponent={currencyPopover}
        />
    );
}

export default InsightsGroupCurrencyControl;
export {InsightsGroupCurrencyPopup};
