import ActivityIndicator from '@components/ActivityIndicator';
import AddressForm from '@components/AddressForm';
import DelegateNoAccessWrapper from '@components/DelegateNoAccessWrapper';
import type {FormProviderProps} from '@components/Form/FormProvider';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import getAddressPartChange from '@libs/AddressUtils';
import {getCountryCode} from '@libs/CountryUtils';
import type {ForwardedFSClassProps} from '@libs/Fullstory/types';
import Navigation from '@libs/Navigation/Navigation';
import type {BackToParams} from '@libs/Navigation/types';

import type {FormOnyxValues} from '@src/components/Form/types';
import type {Country} from '@src/CONST';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/HomeAddressForm';
import type {Address} from '@src/types/onyx/PrivatePersonalDetails';

import type {ReactNode} from 'react';
import type {OnyxEntry} from 'react-native-onyx';

import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

type AddressPageProps = ForwardedFSClassProps & {
    /** User's private personal details */
    address?: Address;
    isLoadingApp: OnyxEntry<boolean>;
    /** Function to call when address form is submitted */
    updateAddress: (values: FormOnyxValues<typeof ONYXKEYS.FORMS.HOME_ADDRESS_FORM>) => void;
    title: string;

    /**
     * When true, the underlying AddressForm also requires the zip/postal code. Used by callers
     * that need a complete address (e.g. workspace addresses backing homeAndOffice exclusions).
     */
    shouldRequireZip?: boolean;

    defaultCountry?: Country;
    /** Custom address inputs, rendered inside the form's address context and privacy mask. */
    children?: ReactNode;

    /** Reports address edits so callers can detect unsaved changes */
    onValueChange?: FormProviderProps['onValueChange'];
} & BackToParams;

function AddressPage({title, address, updateAddress, isLoadingApp = true, backTo, defaultCountry, shouldRequireZip, children, forwardedFSClass, onValueChange}: AddressPageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    // Check if country is valid
    const {street} = address ?? {};
    const [street1, legacyStreet2] = street ? street.split('\n') : [undefined, undefined];
    // nullish coalescing cannot be used if explicit line 2 can be an empty string
    const street2 = address?.street2 || legacyStreet2;
    const [currentCountry, setCurrentCountry] = useState(address?.country ?? defaultCountry);
    const [state, setState] = useState(address?.state);
    const [city, setCity] = useState(address?.city);
    const [zipcode, setZipcode] = useState(address?.zip);

    useEffect(() => {
        if (!address) {
            return;
        }
        setState(address.state);
        setCurrentCountry(address.country);
        setCity(address.city);
        setZipcode(address.zip);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [address?.state, address?.country, address?.city, address?.zip]);

    const handleAddressChange = (value: unknown, key: unknown) => {
        const addressPartChange = getAddressPartChange(value, key);
        if (!addressPartChange) {
            return;
        }
        const {key: addressPartKey, value: addressPart} = addressPartChange;

        if (addressPartKey === INPUT_IDS.COUNTRY && addressPart !== currentCountry) {
            setCurrentCountry(getCountryCode(addressPart) ?? '');
            setState('');
            // The state field shows the value from this page, so the form doesn't report that it was cleared. The city and zip fields keep what they show, so there is nothing to report.
            onValueChange?.('', INPUT_IDS.STATE);
            setCity('');
            setZipcode('');
            return;
        }
        if (addressPartKey === INPUT_IDS.STATE) {
            setState(addressPart);
            setCity('');
            setZipcode('');
            return;
        }
        if (addressPartKey === INPUT_IDS.CITY) {
            setCity(addressPart);
            setZipcode('');
            return;
        }
        setZipcode(addressPart);
    };

    return (
        <ScreenWrapper
            enableEdgeToEdgeBottomSafeAreaPadding
            testID="AddressPage"
        >
            <DelegateNoAccessWrapper accessDeniedVariants={[CONST.DELEGATE.DENIED_ACCESS_VARIANTS.DELEGATE]}>
                <HeaderWithBackButtonAndTitle
                    title={title}
                    onBackButtonPress={() => Navigation.goBack(backTo)}
                />
                {isLoadingApp ? (
                    <View style={[styles.flex1, styles.fullScreenLoading]}>
                        <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
                    </View>
                ) : (
                    <AddressForm
                        formID={ONYXKEYS.FORMS.HOME_ADDRESS_FORM}
                        onSubmit={updateAddress}
                        onValueChange={onValueChange}
                        submitButtonText={translate('common.save')}
                        city={city}
                        country={currentCountry}
                        onAddressChanged={handleAddressChange}
                        state={state}
                        street1={street1}
                        street2={street2}
                        zip={zipcode}
                        shouldRequireZip={shouldRequireZip}
                        forwardedFSClass={forwardedFSClass}
                    >
                        {children}
                    </AddressForm>
                )}
            </DelegateNoAccessWrapper>
        </ScreenWrapper>
    );
}

export default AddressPage;
