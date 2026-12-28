import AddressForm from '@components/AddressForm';
import type {FormProviderProps} from '@components/Form/FormProvider';
import type {FormOnyxValues} from '@components/Form/types';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import type {SubPageProps} from '@hooks/useSubPage/types';
import useThemeStyles from '@hooks/useThemeStyles';

import getAddressPartChange from '@libs/AddressUtils';
import {getCountryCode, normalizeCountryCode} from '@libs/CountryUtils';
import {getAddressStreetLines, getCurrentAddress} from '@libs/PersonalDetailsUtils';

import {setDraftValues} from '@userActions/FormActions';

import CONST from '@src/CONST';
import type {Country} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/HomeAddressForm';
import type {PersonalBankAccountForm} from '@src/types/form/PersonalBankAccountForm';
import type {Address} from '@src/types/onyx/PrivatePersonalDetails';

import React, {useState} from 'react';
import {View} from 'react-native';

type AddressStepProps = SubPageProps & {
    /** Whether to persist field values as draft on keystroke */
    shouldSaveDraft?: boolean;

    /** Whether to hide the country selector (e.g. when country cannot be changed) */
    shouldHideCountrySelector?: boolean;

    /** Whether the form submit button should be enabled when offline */
    enabledWhenOffline?: boolean;

    /** What the user typed before leaving the step without submitting it. It's shown instead of the saved address. */
    unfinishedAddress?: Partial<PersonalBankAccountForm> | null;

    /** Reports each edit, for a flow that keeps them itself instead of using shouldSaveDraft */
    onValueChange?: FormProviderProps['onValueChange'];
};

function AddressStep({onNext, isEditing, shouldSaveDraft = false, shouldHideCountrySelector = false, enabledWhenOffline, unfinishedAddress, onValueChange}: AddressStepProps) {
    const styles = useThemeStyles();

    const [privatePersonalDetails] = useOnyx(ONYXKEYS.PRIVATE_PERSONAL_DETAILS);
    const [bankAccountPersonalDetails] = useOnyx(ONYXKEYS.FORMS.PERSONAL_BANK_ACCOUNT_FORM_DRAFT);
    const [homeAddressFormDraft] = useOnyx(ONYXKEYS.FORMS.HOME_ADDRESS_FORM_DRAFT);

    const normalizedAddress = normalizeCountryCode(getCurrentAddress(privatePersonalDetails));
    const [street1, street2] = bankAccountPersonalDetails?.addressStreet
        ? [bankAccountPersonalDetails.addressStreet, bankAccountPersonalDetails.addressStreet2]
        : getAddressStreetLines(normalizedAddress);
    const address = {
        city: bankAccountPersonalDetails?.addressCity ?? normalizedAddress?.city ?? '',
        state: bankAccountPersonalDetails?.addressState ?? normalizedAddress?.state ?? '',
        zip: bankAccountPersonalDetails?.addressZipCode ?? normalizedAddress?.zip ?? '',
        // Legacy saved country names reach this field, so only a lookup could narrow it, and that would clear them.
        // A truthful type means widening the stored Address country, AddressForm's country prop and context, and CountrySelector's label lookup, for all four AddressForm callers.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        country: (bankAccountPersonalDetails?.country ?? normalizedAddress?.country ?? '') as Country | '',
    };

    const draftCountry = shouldSaveDraft ? homeAddressFormDraft?.country : getCountryCode(unfinishedAddress?.country);
    const draftState = shouldSaveDraft ? homeAddressFormDraft?.state : unfinishedAddress?.addressState;
    const {translate} = useLocalize();

    // Store only user edits. Untouched fields are derived from the latest saved address and draft.
    const [addressEdits, setAddressEdits] = useState<Partial<Pick<Address, 'country' | 'state' | 'city' | 'zip'>>>({});
    const currentCountry = addressEdits.country ?? draftCountry ?? address.country;
    const state = addressEdits.state ?? draftState ?? address.state;
    const city = addressEdits.city ?? unfinishedAddress?.addressCity ?? address.city;
    const zipcode = addressEdits.zip ?? unfinishedAddress?.addressZipCode ?? address.zip;

    const handleAddressChange = (value: unknown, key: unknown) => {
        const addressPartChange = getAddressPartChange(value, key);
        if (!addressPartChange) {
            return;
        }
        const {key: addressPartKey, value: addressPart} = addressPartChange;

        if (addressPartKey === INPUT_IDS.COUNTRY && addressPart !== currentCountry) {
            setAddressEdits((previousEdits) => ({...previousEdits, country: getCountryCode(addressPart) ?? '', state: '', city: '', zip: ''}));
            // The state field shows the value from this step, so the form doesn't save or report that it was cleared
            if (shouldSaveDraft) {
                setDraftValues(ONYXKEYS.FORMS.HOME_ADDRESS_FORM, {[INPUT_IDS.STATE]: ''});
            }
            onValueChange?.('', INPUT_IDS.STATE);
            return;
        }
        if (addressPartKey === INPUT_IDS.STATE) {
            setAddressEdits((previousEdits) => ({...previousEdits, state: addressPart, city: '', zip: ''}));
            return;
        }
        if (addressPartKey === INPUT_IDS.CITY) {
            setAddressEdits((previousEdits) => ({...previousEdits, city: addressPart, zip: ''}));
            return;
        }
        setAddressEdits((previousEdits) => ({...previousEdits, zip: addressPart}));
    };

    const updateAddress = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.HOME_ADDRESS_FORM>) => {
        const submittedAddress = {
            addressStreet: values.addressLine1?.trim() ?? '',
            addressStreet2: values.addressLine2?.trim() ?? '',
            addressCity: values.city?.trim() ?? '',
            addressState: values.state?.trim() ?? '',
            addressZipCode: values?.zipPostCode?.trim().toUpperCase() ?? '',
            country: currentCountry,
        };
        setDraftValues(ONYXKEYS.FORMS.PERSONAL_BANK_ACCOUNT_FORM, submittedAddress);
        onNext(submittedAddress);
    };

    return (
        <>
            <View style={[styles.mh5, styles.mb6]}>
                <Text style={[styles.textHeadlineLineHeightXXL, styles.mb3]}>{translate('personalInfoStep.whatsYourAddress')}</Text>
                <Text style={[styles.textSupporting]}>{translate('personalInfoStep.addressSubtitle')}</Text>
            </View>
            <AddressForm
                formID={ONYXKEYS.FORMS.HOME_ADDRESS_FORM}
                forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                onSubmit={updateAddress}
                submitButtonText={translate(isEditing ? 'common.confirm' : 'common.next')}
                city={city}
                country={currentCountry}
                onAddressChanged={handleAddressChange}
                onValueChange={onValueChange}
                state={state}
                street1={unfinishedAddress?.addressStreet ?? street1}
                street2={unfinishedAddress?.addressStreet2 ?? street2}
                zip={zipcode}
                shouldSaveDraft={shouldSaveDraft}
                shouldHideCountrySelector={shouldHideCountrySelector}
                enabledWhenOffline={enabledWhenOffline}
                shouldValidatePhysicalAddress
            />
        </>
    );
}

AddressStep.displayName = 'AddressStep';

export default AddressStep;
