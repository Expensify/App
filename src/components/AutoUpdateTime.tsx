import useLiveLocalTime from '@hooks/useLiveLocalTime';
import useLocalize from '@hooks/useLocalize';

import type {Timezone} from '@src/types/onyx/PersonalDetails';

/**
 * Displays the user's local time and updates it every minute.
 * The time auto-update logic is extracted to this component to avoid re-rendering a more complex component, e.g. DetailsPage.
 */
import React from 'react';

import MenuItemField from './MenuItem/presets/MenuItemField';

type AutoUpdateTimeProps = {
    /** Timezone of the user from their personal details */
    timezone: Timezone;
};

function AutoUpdateTime({timezone}: AutoUpdateTimeProps) {
    const {translate} = useLocalize();
    const localTime = useLiveLocalTime(timezone);

    return (
        <MenuItemField
            name={translate('detailsPage.localTime')}
            value={localTime}
        />
    );
}

export default AutoUpdateTime;
