import AddressForm from '@components/AddressForm';
import type {FormOnyxValues} from '@components/Form/types';
import Text from '@components/Text';

import useEditedAddress from '@hooks/useEditedAddress';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {getCountryCode} from '@libs/CountryUtils';

import type {EnableTravelSubPageProps} from '@pages/Travel/EnableTravel/types';

import {updateAddress} from '@userActions/Policy/Policy';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import {View} from 'react-native';

function WorkspaceAddressStep({policy, policyID, onNext}: EnableTravelSubPageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const address = policy?.address;

    const {country, state, city, zip, onAddressChanged, followedInputIDs} = useEditedAddress({
        country: getCountryCode(address?.country),
        state: address?.state,
        city: address?.city,
        zip: address?.zipCode,
    });

    const handleSubmit = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.HOME_ADDRESS_FORM>) => {
        updateAddress(policyID, {
            addressStreet: values.addressLine1?.trim() ?? '',
            addressStreet2: values.addressLine2?.trim() ?? '',
            city: values.city.trim(),
            state: values.state.trim(),
            zipCode: values?.zipPostCode?.trim().toUpperCase() ?? '',
            country: values.country,
        });
        onNext();
    };

    return (
        <>
            <View style={[styles.ph5, styles.mb3]}>
                <Text style={styles.textHeadlineLineHeightXXL}>{translate('travel.workspaceAddress.headline')}</Text>
            </View>
            <AddressForm
                formID={ONYXKEYS.FORMS.HOME_ADDRESS_FORM}
                onSubmit={handleSubmit}
                submitButtonText={translate('common.next')}
                // EnableTravelContent's ScreenWrapper already applies the legacy (non-edge-to-edge) bottom
                // safe-area padding for the whole stepper, so this form must not also add its own, otherwise
                // the inset is padded twice, visible as extra bottom padding on iOS.
                addBottomSafeAreaPadding={false}
                city={city}
                country={country}
                onAddressChanged={onAddressChanged}
                state={state}
                street1={address?.addressStreet}
                street2={address?.addressStreet2}
                zip={zip}
                followedInputIDs={followedInputIDs}
            />
        </>
    );
}

export default WorkspaceAddressStep;
