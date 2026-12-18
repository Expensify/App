import AddressSearch from '@components/AddressSearch';
import CountrySelector from '@components/CountrySelector';
import DatePicker from '@components/DatePicker';
import DelegateNoAccessWrapper from '@components/DelegateNoAccessWrapper';
import isCountryCode from '@components/DynamicForm/utils/isCountryCode';
import FormFields from '@components/Form/FormFields';
import FormProvider from '@components/Form/FormProvider';
import FormPushRow from '@components/Form/FormPushRow';
import FormSection from '@components/Form/FormSection';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import FSClassView from '@components/FSClassView';
import FullScreenLoadingIndicator from '@components/FullscreenLoadingIndicator';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import StateSelector from '@components/StateSelector';
import TextInput from '@components/TextInput';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearDraftValues, setDraftValues} from '@libs/actions/FormActions';
import {normalizeCountryCode, resolveStateCode} from '@libs/CountryUtils';
import {appendCountryCode} from '@libs/LoginUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {getCurrentAddress, getStreetLines} from '@libs/PersonalDetailsUtils';
import {doesContainReservedWord, getAgeRequirementError, getCountryZipRegexDetails, isRequiredFulfilled, isValidDisplayName, isValidPhoneNumber} from '@libs/ValidationUtils';

import formSpacingStyles from '@styles/formSpacingStyles';

import CONST from '@src/CONST';
import type {Country} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/PersonalDetailsForm';

import {useNavigation, useRoute} from '@react-navigation/native';
import {subYears} from 'date-fns';
import {CONST as COMMON_CONST} from 'expensify-common';
import React, {useEffect, useRef, useState} from 'react';

function PrivatePersonalDetailsPage() {
    const route = useRoute<PlatformStackRouteProp<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.PROFILE.PRIVATE_PERSONAL_DETAILS>>();
    const fieldToFocus = route.params?.fieldToFocus;
    const navigation = useNavigation();
    const {inputCallbackRef: registerInput, inputRef} = useAutoFocusInput();
    const hasLeftFormRef = useRef(false);

    // The profile link should only focus its field on entry, even if a picker causes the form to register its inputs again.
    useEffect(
        () =>
            navigation.addListener('blur', () => {
                hasLeftFormRef.current = true;
                inputRef.current = null;
            }),
        [navigation, inputRef],
    );

    const inputCallbackRef: typeof registerInput = (input) => registerInput(hasLeftFormRef.current ? null : input);

    const [privatePersonalDetails] = useOnyx(ONYXKEYS.PRIVATE_PERSONAL_DETAILS);
    const [draftValues] = useOnyx(ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM_DRAFT);
    const [isLoadingApp = true] = useOnyx(ONYXKEYS.IS_LOADING_APP);
    const [countryCode = CONST.DEFAULT_COUNTRY_CODE] = useOnyx(ONYXKEYS.COUNTRY_CODE);
    const [defaultCountry] = useOnyx(ONYXKEYS.COUNTRY);
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    const legalFirstName = privatePersonalDetails?.legalFirstName ?? '';
    const legalLastName = privatePersonalDetails?.legalLastName ?? '';
    const phoneNumber = privatePersonalDetails?.phoneNumber ?? '';
    const dob = privatePersonalDetails?.dob ?? '';
    const address = normalizeCountryCode(getCurrentAddress(privatePersonalDetails));
    const [street1, street2Fallback] = getStreetLines(address?.street);
    const initialStreet1 = street1 ?? '';
    const initialStreet2 = address?.street2 ?? street2Fallback ?? '';
    const city = address?.city ?? '';
    const state = address?.state ?? '';
    const zip = address?.zip ?? '';
    const country = address?.country ?? '';

    const normalizedState = resolveStateCode(state);

    // Draft values seed local state on remount (e.g. returning from the confirm-validate-code page) so the address-search
    // suggestion's country/state choices survive a back-navigation instead of reverting to geolocation defaults.
    const draftCountry = draftValues?.[INPUT_IDS.COUNTRY] ?? '';
    const draftState = draftValues?.[INPUT_IDS.STATE] ?? '';
    const [selectedCountry, setSelectedCountry] = useState<Country | ''>(draftCountry || country || (defaultCountry && isCountryCode(defaultCountry) ? defaultCountry : ''));
    const [selectedState, setSelectedState] = useState(draftState || normalizedState);

    // The draft is what feeds the confirm-validate-code page; clearing it on every unmount wipes the submission
    // payload as soon as we navigate to the confirm-validate-code RHP. Skip clearing in that case and let the confirm-validate-code
    // success path (or the next intentional back out) handle cleanup.
    const skipClearDraftOnUnmountRef = useRef(false);
    useEffect(
        () => () => {
            if (skipClearDraftOnUnmountRef.current) {
                return;
            }
            clearDraftValues(ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM);
        },
        [],
    );

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM>): FormInputErrors<typeof ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM> => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM> = {};

        const firstNameValue = values[INPUT_IDS.LEGAL_FIRST_NAME] ?? '';
        if (!firstNameValue.trim()) {
            errors[INPUT_IDS.LEGAL_FIRST_NAME] = translate('common.error.fieldRequired');
        } else if (!isValidDisplayName(firstNameValue)) {
            errors[INPUT_IDS.LEGAL_FIRST_NAME] = translate('privatePersonalDetails.error.cannotIncludeCommaOrSemicolon');
        } else if (firstNameValue.length > CONST.LEGAL_NAME.MAX_LENGTH) {
            errors[INPUT_IDS.LEGAL_FIRST_NAME] = translate('common.error.characterLimitExceedCounter', firstNameValue.length, CONST.LEGAL_NAME.MAX_LENGTH);
        } else if (doesContainReservedWord(firstNameValue, CONST.DISPLAY_NAME.RESERVED_NAMES)) {
            errors[INPUT_IDS.LEGAL_FIRST_NAME] = translate('personalDetails.error.containsReservedWord');
        }

        const lastNameValue = values[INPUT_IDS.LEGAL_LAST_NAME] ?? '';
        if (!lastNameValue.trim()) {
            errors[INPUT_IDS.LEGAL_LAST_NAME] = translate('common.error.fieldRequired');
        } else if (!isValidDisplayName(lastNameValue)) {
            errors[INPUT_IDS.LEGAL_LAST_NAME] = translate('privatePersonalDetails.error.cannotIncludeCommaOrSemicolon');
        } else if (lastNameValue.length > CONST.LEGAL_NAME.MAX_LENGTH) {
            errors[INPUT_IDS.LEGAL_LAST_NAME] = translate('common.error.characterLimitExceedCounter', lastNameValue.length, CONST.LEGAL_NAME.MAX_LENGTH);
        } else if (doesContainReservedWord(lastNameValue, CONST.DISPLAY_NAME.RESERVED_NAMES)) {
            errors[INPUT_IDS.LEGAL_LAST_NAME] = translate('personalDetails.error.containsReservedWord');
        }

        const dobValue = values[INPUT_IDS.DATE_OF_BIRTH] ?? '';
        if (!dobValue) {
            errors[INPUT_IDS.DATE_OF_BIRTH] = translate('common.error.fieldRequired');
        } else {
            const dateError = getAgeRequirementError(translate, dobValue, CONST.DATE_BIRTH.MIN_AGE_FOR_PAYMENT, CONST.DATE_BIRTH.MAX_AGE);
            if (dateError) {
                errors[INPUT_IDS.DATE_OF_BIRTH] = dateError;
            }
        }

        const phoneValue = values[INPUT_IDS.PHONE_NUMBER] ?? '';
        if (!isRequiredFulfilled(phoneValue)) {
            errors[INPUT_IDS.PHONE_NUMBER] = translate('common.error.fieldRequired');
        } else {
            const phoneWithCountryCode = appendCountryCode(phoneValue, countryCode);
            if (!isValidPhoneNumber(phoneWithCountryCode)) {
                errors[INPUT_IDS.PHONE_NUMBER] = translate('common.error.phoneNumber');
            }
        }

        const streetValue = values[INPUT_IDS.ADDRESS_LINE_1] ?? '';
        if (!streetValue.trim()) {
            errors[INPUT_IDS.ADDRESS_LINE_1] = translate('common.error.fieldRequired');
        }

        const cityValue = values[INPUT_IDS.CITY] ?? '';
        if (!cityValue.trim()) {
            errors[INPUT_IDS.CITY] = translate('common.error.fieldRequired');
        }

        const stateValue = values[INPUT_IDS.STATE] ?? '';
        const effectiveCountry = values[INPUT_IDS.COUNTRY] ?? '';
        // Country changes validate before the change handler converts a full state name to its code.
        if (!stateValue.trim() || (effectiveCountry === CONST.COUNTRY.US && !Object.hasOwn(COMMON_CONST.STATES, resolveStateCode(stateValue)))) {
            errors[INPUT_IDS.STATE] = translate('common.error.fieldRequired');
        }

        const zipValue = values[INPUT_IDS.ZIP_POST_CODE] ?? '';
        const countryRegexDetails = getCountryZipRegexDetails(effectiveCountry);
        const countrySpecificZipRegex = countryRegexDetails?.regex;
        if (countrySpecificZipRegex) {
            if (!countrySpecificZipRegex.test(zipValue.trim().toUpperCase())) {
                if (isRequiredFulfilled(zipValue.trim())) {
                    errors[INPUT_IDS.ZIP_POST_CODE] = translate('privatePersonalDetails.error.incorrectZipFormat', countryRegexDetails?.samples ?? '');
                } else {
                    errors[INPUT_IDS.ZIP_POST_CODE] = translate('common.error.fieldRequired');
                }
            }
        } else if (!COMMON_CONST.GENERIC_ZIP_CODE_REGEX.test(zipValue.trim().toUpperCase())) {
            errors[INPUT_IDS.ZIP_POST_CODE] = translate('privatePersonalDetails.error.incorrectZipFormat');
        }

        if (!effectiveCountry) {
            errors[INPUT_IDS.COUNTRY] = translate('common.error.fieldRequired');
        }

        return errors;
    };

    const hasChanges = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM>): boolean => {
        if ((values[INPUT_IDS.LEGAL_FIRST_NAME] ?? '') !== legalFirstName) {
            return true;
        }
        if ((values[INPUT_IDS.LEGAL_LAST_NAME] ?? '') !== legalLastName) {
            return true;
        }
        if ((values[INPUT_IDS.DATE_OF_BIRTH] ?? '') !== dob) {
            return true;
        }
        if ((values[INPUT_IDS.PHONE_NUMBER] ?? '') !== phoneNumber) {
            return true;
        }
        if ((values[INPUT_IDS.ADDRESS_LINE_1] ?? '') !== initialStreet1) {
            return true;
        }
        if ((values[INPUT_IDS.ADDRESS_LINE_2] ?? '') !== initialStreet2) {
            return true;
        }
        if ((values[INPUT_IDS.CITY] ?? '') !== city) {
            return true;
        }
        if ((values[INPUT_IDS.STATE] ?? '') !== normalizedState) {
            return true;
        }
        if ((values[INPUT_IDS.ZIP_POST_CODE] ?? '') !== zip) {
            return true;
        }
        if ((values[INPUT_IDS.COUNTRY] ?? '') !== country) {
            return true;
        }
        return false;
    };

    const onSubmit = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM>) => {
        // Resolve US state names to codes so hasChanges compares equivalent values and submission uses codes.
        // Other countries accept free-text states, so preserve those values.
        const normalizedValues = values[INPUT_IDS.COUNTRY] === CONST.COUNTRY.US ? {...values, [INPUT_IDS.STATE]: resolveStateCode(values[INPUT_IDS.STATE] ?? '')} : values;
        if (!hasChanges(normalizedValues)) {
            Navigation.goBack();
            return;
        }
        // UI-prefilled values (geolocation country, normalized state) only live in component state until the user touches
        // a field, so write the full form values to the draft before navigating so the confirm step submits them.
        setDraftValues(ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM, normalizedValues);
        skipClearDraftOnUnmountRef.current = true;
        Navigation.navigate(ROUTES.SETTINGS_PRIVATE_PERSONAL_DETAILS_CONFIRM_VALIDATE_CODE);
    };

    if (isLoadingApp) {
        return <FullScreenLoadingIndicator />;
    }

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom
            testID="PrivatePersonalDetailsPage"
        >
            <DelegateNoAccessWrapper accessDeniedVariants={[CONST.DELEGATE.DENIED_ACCESS_VARIANTS.DELEGATE]}>
                <HeaderWithBackButtonAndTitle title={translate('privatePersonalDetails.personalDetails')} />
                {/* Only the fields are masked, so the headings and the Save button stay readable in session recordings */}
                <FormProvider
                    style={[styles.flexGrow1, styles.ph5]}
                    formID={ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM}
                    validate={validate}
                    onSubmit={onSubmit}
                    submitButtonText={translate('common.save')}
                    submitButtonStyles={formSpacingStyles.submitButton}
                >
                    <FormSection>
                        <FormSection.Title>{translate('privatePersonalDetails.basicDetails')}</FormSection.Title>
                        <FormFields>
                            <FSClassView forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>
                                <InputWrapper
                                    InputComponent={TextInput}
                                    inputID={INPUT_IDS.LEGAL_FIRST_NAME}
                                    label={translate('privatePersonalDetails.legalFirstName')}
                                    aria-label={translate('privatePersonalDetails.legalFirstName')}
                                    role={CONST.ROLE.PRESENTATION}
                                    defaultValue={legalFirstName}
                                    shouldSaveDraft
                                    spellCheck={false}
                                    autoCapitalize="words"
                                    autoComplete="given-name"
                                    ref={fieldToFocus === INPUT_IDS.LEGAL_FIRST_NAME ? inputCallbackRef : undefined}
                                />
                            </FSClassView>
                            <FSClassView forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>
                                <InputWrapper
                                    InputComponent={TextInput}
                                    inputID={INPUT_IDS.LEGAL_LAST_NAME}
                                    label={translate('privatePersonalDetails.legalLastName')}
                                    aria-label={translate('privatePersonalDetails.legalLastName')}
                                    role={CONST.ROLE.PRESENTATION}
                                    defaultValue={legalLastName}
                                    shouldSaveDraft
                                    spellCheck={false}
                                    autoCapitalize="words"
                                    autoComplete="family-name"
                                    ref={fieldToFocus === INPUT_IDS.LEGAL_LAST_NAME ? inputCallbackRef : undefined}
                                />
                            </FSClassView>
                            <FSClassView forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>
                                <InputWrapper
                                    InputComponent={DatePicker}
                                    inputID={INPUT_IDS.DATE_OF_BIRTH}
                                    // The picker's own vertical margin would add to the field gap
                                    wrapperStyle={styles.mv0}
                                    label={translate('common.date')}
                                    defaultValue={dob}
                                    shouldSaveDraft
                                    minDate={subYears(new Date(), CONST.DATE_BIRTH.MAX_AGE)}
                                    maxDate={subYears(new Date(), CONST.DATE_BIRTH.MIN_AGE_FOR_PAYMENT)}
                                    autoComplete="birthdate-full"
                                    autoFocus={fieldToFocus === INPUT_IDS.DATE_OF_BIRTH}
                                />
                            </FSClassView>
                            <FSClassView forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>
                                <InputWrapper
                                    InputComponent={TextInput}
                                    inputID={INPUT_IDS.PHONE_NUMBER}
                                    label={translate('common.phoneNumber')}
                                    aria-label={translate('common.phoneNumber')}
                                    role={CONST.ROLE.PRESENTATION}
                                    defaultValue={phoneNumber}
                                    shouldSaveDraft
                                    spellCheck={false}
                                    inputMode={CONST.INPUT_MODE.TEL}
                                    autoComplete="tel"
                                    ref={fieldToFocus === INPUT_IDS.PHONE_NUMBER ? inputCallbackRef : undefined}
                                />
                            </FSClassView>
                        </FormFields>
                    </FormSection>
                    <FormSection>
                        <FormSection.Divider />
                        <FormSection.Title>{translate('privatePersonalDetails.address')}</FormSection.Title>
                        <FormFields>
                            <FSClassView forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>
                                <InputWrapper
                                    InputComponent={AddressSearch}
                                    inputID={INPUT_IDS.ADDRESS_LINE_1}
                                    label={translate('common.addressLine', 1)}
                                    defaultValue={initialStreet1}
                                    shouldSaveDraft
                                    autoComplete="address-line1"
                                    ref={fieldToFocus === INPUT_IDS.ADDRESS_LINE_1 ? inputCallbackRef : undefined}
                                    renamedInputKeys={{
                                        street: INPUT_IDS.ADDRESS_LINE_1,
                                        street2: INPUT_IDS.ADDRESS_LINE_2,
                                        city: INPUT_IDS.CITY,
                                        state: INPUT_IDS.STATE,
                                        zipCode: INPUT_IDS.ZIP_POST_CODE,
                                        country: INPUT_IDS.COUNTRY,
                                    }}
                                    onValueChange={(value: unknown, key: unknown) => {
                                        const stringValue = typeof value === 'string' ? value : '';
                                        if (key === INPUT_IDS.COUNTRY) {
                                            setSelectedCountry(isCountryCode(stringValue) ? stringValue : '');
                                        } else if (key === INPUT_IDS.STATE) {
                                            setSelectedState(stringValue);
                                        }
                                    }}
                                />
                            </FSClassView>
                            <FSClassView forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>
                                <InputWrapper
                                    InputComponent={TextInput}
                                    inputID={INPUT_IDS.ADDRESS_LINE_2}
                                    label={translate('common.addressLine', 2)}
                                    aria-label={translate('common.addressLine', 2)}
                                    role={CONST.ROLE.PRESENTATION}
                                    defaultValue={initialStreet2}
                                    shouldSaveDraft
                                    spellCheck={false}
                                    autoComplete="address-line2"
                                />
                            </FSClassView>
                            <FSClassView forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>
                                <InputWrapper
                                    InputComponent={TextInput}
                                    inputID={INPUT_IDS.CITY}
                                    label={translate('common.city')}
                                    aria-label={translate('common.city')}
                                    role={CONST.ROLE.PRESENTATION}
                                    defaultValue={city}
                                    shouldSaveDraft
                                    spellCheck={false}
                                    autoComplete="street-address"
                                />
                            </FSClassView>
                            {selectedCountry === CONST.COUNTRY.US ? (
                                <FormPushRow forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>
                                    <InputWrapper
                                        InputComponent={StateSelector}
                                        inputID={INPUT_IDS.STATE}
                                        value={selectedState}
                                        onValueChange={(value: unknown) => setSelectedState(typeof value === 'string' ? value : '')}
                                        shouldSaveDraft
                                    />
                                </FormPushRow>
                            ) : (
                                <FSClassView forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>
                                    <InputWrapper
                                        InputComponent={TextInput}
                                        inputID={INPUT_IDS.STATE}
                                        label={translate('common.stateOrProvince')}
                                        aria-label={translate('common.stateOrProvince')}
                                        role={CONST.ROLE.PRESENTATION}
                                        sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.ADDRESS_STATE_OR_PROVINCE}
                                        value={selectedState}
                                        onValueChange={(value: unknown) => setSelectedState(typeof value === 'string' ? value : '')}
                                        shouldSaveDraft
                                        spellCheck={false}
                                    />
                                </FSClassView>
                            )}
                            <FSClassView forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>
                                <InputWrapper
                                    InputComponent={TextInput}
                                    inputID={INPUT_IDS.ZIP_POST_CODE}
                                    label={translate('common.zipPostCode')}
                                    aria-label={translate('common.zipPostCode')}
                                    role={CONST.ROLE.PRESENTATION}
                                    defaultValue={zip}
                                    shouldSaveDraft
                                    spellCheck={false}
                                    autoComplete="postal-code"
                                />
                            </FSClassView>
                            <FormPushRow forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>
                                <InputWrapper
                                    InputComponent={CountrySelector}
                                    inputID={INPUT_IDS.COUNTRY}
                                    value={selectedCountry}
                                    onValueChange={(value: unknown) => {
                                        const newCountry = typeof value === 'string' && isCountryCode(value) ? value : '';
                                        if (newCountry === selectedCountry) {
                                            return;
                                        }
                                        setSelectedCountry(newCountry);
                                        if (newCountry === CONST.COUNTRY.US) {
                                            const resolved = resolveStateCode(selectedState);
                                            const validState = Object.hasOwn(COMMON_CONST.STATES, resolved) ? resolved : '';
                                            setSelectedState(validState);
                                            setDraftValues(ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM, {[INPUT_IDS.STATE]: validState});
                                            return;
                                        }
                                        // A previously selected US state (or another country's value) does not apply to the new country.
                                        setSelectedState('');
                                        setDraftValues(ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM, {[INPUT_IDS.STATE]: ''});
                                    }}
                                    shouldSaveDraft
                                />
                            </FormPushRow>
                        </FormFields>
                    </FormSection>
                </FormProvider>
            </DelegateNoAccessWrapper>
        </ScreenWrapper>
    );
}

PrivatePersonalDetailsPage.displayName = 'PrivatePersonalDetailsPage';

export default PrivatePersonalDetailsPage;
