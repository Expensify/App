import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import type {ForwardedFSClassProps} from '@libs/Fullstory/types';
import type {Option} from '@libs/searchOptions';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';

import {authTokenTypeSelector} from '@selectors/Session';
import React, {useState} from 'react';

import CountrySelectorModal from './CountrySelectorModal';

type CountryPickerProps = ForwardedFSClassProps & {
    value?: string;

    /** Callback when the list item is selected */
    onInputChange?: (value: string, key?: string) => void;

    /** Form Error description */
    errorText?: string;

    /** Row title */
    label?: string;

    /** The row cannot be opened for now, such as offline, and shows as dimmed */
    disabled?: boolean;
};

function CountryPicker({value, errorText, onInputChange = () => {}, label, disabled = false, forwardedFSClass}: CountryPickerProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {translate} = useLocalize();
    const [isPickerVisible, setIsPickerVisible] = useState(false);

    const hidePickerModal = () => {
        setIsPickerVisible(false);
    };

    const updateInput = (item: Option) => {
        onInputChange?.(item.value);
        hidePickerModal();
    };

    return (
        <>
            <MenuItem.Root
                onPress={callIfAuthenticated(() => setIsPickerVisible(true), session)}
                isDisabled={disabled}
                sentryLabel={CONST.SENTRY_LABEL.COUNTRY_PICKER.OPEN}
            >
                <MenuItemField.Row
                    name={label ?? translate('common.country')}
                    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- saved addresses can hold legacy country names outside the Country union, and narrowing would change displayed text
                    value={value ? translate(`allCountries.${value}` as TranslationPaths) : undefined}
                    forwardedFSClass={forwardedFSClass}
                >
                    {!!errorText && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                    <MenuItem.Chevron />
                </MenuItemField.Row>
                {!!errorText && (
                    <MenuItem.HelpText
                        isError
                        message={errorText}
                    />
                )}
            </MenuItem.Root>
            <CountrySelectorModal
                isVisible={isPickerVisible}
                currentCountry={value ?? ''}
                onCountrySelected={updateInput}
                onClose={hidePickerModal}
                label={translate('common.country')}
                onBackdropPress={hidePickerModal}
            />
        </>
    );
}

export default CountryPicker;
