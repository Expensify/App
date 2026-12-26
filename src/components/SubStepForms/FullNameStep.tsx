import FormFields from '@components/Form/FormFields';
import FormHeader from '@components/Form/FormHeader';
import FormProvider from '@components/Form/FormProvider';
import type {FormProviderProps} from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxKeys, FormOnyxValues} from '@components/Form/types';
import PatriotActLink from '@components/PatriotActLink';
import TextInput from '@components/TextInput';

import useLocalize from '@hooks/useLocalize';
import type {SubPageProps} from '@hooks/useSubPage/types';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ForwardedFSClassProps} from '@libs/Fullstory/types';
import {doesContainReservedWord, getFieldRequiredErrors, isRequiredFulfilled, isValidDisplayName} from '@libs/ValidationUtils';

import HelpLinks from '@pages/ReimbursementAccount/USD/Requestor/PersonalInfo/HelpLinks';

import formSpacingStyles from '@styles/formSpacingStyles';

import CONST from '@src/CONST';
import type {OnyxFormValuesMapping} from '@src/ONYXKEYS';

import React from 'react';
import {View} from 'react-native';

import getStringFormValue from './getStringFormValue';

type FullNameStepProps<TFormID extends keyof OnyxFormValuesMapping> = SubPageProps &
    ForwardedFSClassProps & {
        formID: TFormID;
        formTitle: string;

        /** Subtitle text shown below the title */
        formSubtitle?: string;

        /** The validation function to call when the form is submitted */
        customValidate?: (values: FormOnyxValues<TFormID>) => FormInputErrors<TFormID>;

        onSubmit: (values: FormOnyxValues<TFormID>) => void;
        stepFields: Array<FormOnyxKeys<TFormID>>;
        firstNameInputID: string;
        lastNameInputID: string;
        defaultValues: {
            firstName: string;
            lastName: string;
        };

        shouldShowHelpLinks?: boolean;

        /** Custom label of the first name input  */
        customFirstNameLabel?: string;

        /** Custom label of the last name input */
        customLastNameLabel?: string;

        /** Whether to show the Patriot Act help link (EnablePayments-only) */
        shouldShowPatriotActLink?: boolean;

        /** Whether the form submit button should be enabled when offline */
        enabledWhenOffline?: boolean;

        /** Reports each edit. Edit steps don't save drafts, so a flow that guards unsaved changes needs this to see them */
        onValueChange?: FormProviderProps['onValueChange'];
    };

type FullNameStepPropsWidened = Omit<FullNameStepProps<keyof OnyxFormValuesMapping>, never>;

/**
 * Non-generic implementation so OXC's React Compiler can memoize the component.
 * OXC bails on type params inside components ("Unsupported declaration type for hoisting").
 */
function FullNameStepImpl({
    formID,
    formTitle,
    formSubtitle,
    customValidate,
    onSubmit,
    stepFields,
    firstNameInputID,
    lastNameInputID,
    defaultValues,
    isEditing,
    shouldShowHelpLinks = true,
    customFirstNameLabel,
    customLastNameLabel,
    shouldShowPatriotActLink = false,
    forwardedFSClass = CONST.FULLSTORY.CLASS.MASK,
    enabledWhenOffline: enabledWhenOfflineProp = true,
    onValueChange,
}: FullNameStepPropsWidened) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();

    const validate = (values: FormOnyxValues<keyof OnyxFormValuesMapping>): FormInputErrors<keyof OnyxFormValuesMapping> => {
        const errors = getFieldRequiredErrors(values, stepFields, translate);

        const firstName = getStringFormValue(values, firstNameInputID);
        if (!isRequiredFulfilled(firstName)) {
            // @ts-expect-error type mismatch to be fixed
            errors[firstNameInputID] = translate('common.error.fieldRequired');
        } else if (!isValidDisplayName(firstName)) {
            // @ts-expect-error type mismatch to be fixed
            errors[firstNameInputID] = translate('privatePersonalDetails.error.cannotIncludeCommaOrSemicolon');
        } else if (firstName.length > CONST.LEGAL_NAME.MAX_LENGTH) {
            // @ts-expect-error type mismatch to be fixed
            errors[firstNameInputID] = translate('common.error.characterLimitExceedCounter', firstName.length, CONST.LEGAL_NAME.MAX_LENGTH);
        }

        if (doesContainReservedWord(firstName, CONST.DISPLAY_NAME.RESERVED_NAMES)) {
            // @ts-expect-error type mismatch to be fixed
            errors[firstNameInputID] = translate('personalDetails.error.containsReservedWord');
        }

        const lastName = getStringFormValue(values, lastNameInputID);
        if (!isRequiredFulfilled(lastName)) {
            // @ts-expect-error type mismatch to be fixed
            errors[lastNameInputID] = translate('common.error.fieldRequired');
        } else if (!isValidDisplayName(lastName)) {
            // @ts-expect-error type mismatch to be fixed
            errors[lastNameInputID] = translate('privatePersonalDetails.error.cannotIncludeCommaOrSemicolon');
        } else if (lastName.length > CONST.LEGAL_NAME.MAX_LENGTH) {
            // @ts-expect-error type mismatch to be fixed
            errors[lastNameInputID] = translate('common.error.characterLimitExceedCounter', lastName.length, CONST.LEGAL_NAME.MAX_LENGTH);
        }

        if (doesContainReservedWord(lastName, CONST.DISPLAY_NAME.RESERVED_NAMES)) {
            // @ts-expect-error type mismatch to be fixed
            errors[lastNameInputID] = translate('personalDetails.error.containsReservedWord');
        }
        return errors;
    };

    return (
        <FormProvider
            formID={formID}
            submitButtonText={translate(isEditing ? 'common.confirm' : 'common.next')}
            validate={customValidate ?? validate}
            onSubmit={onSubmit}
            onValueChange={onValueChange}
            style={[styles.mh5, styles.flexGrow1]}
            submitButtonStyles={formSpacingStyles.submitButton}
            enabledWhenOffline={enabledWhenOfflineProp}
        >
            <View>
                <FormHeader>
                    <FormHeader.Title>{formTitle}</FormHeader.Title>
                    {!!formSubtitle && <FormHeader.Description>{formSubtitle}</FormHeader.Description>}
                </FormHeader>
                <FormFields>
                    <InputWrapper
                        InputComponent={TextInput}
                        inputID={firstNameInputID}
                        label={customFirstNameLabel ?? translate('personalInfoStep.legalFirstName')}
                        aria-label={customFirstNameLabel ?? translate('personalInfoStep.legalFirstName')}
                        role={CONST.ROLE.PRESENTATION}
                        defaultValue={defaultValues.firstName}
                        shouldSaveDraft={!isEditing}
                        forwardedFSClass={forwardedFSClass}
                        autoComplete="given-name"
                    />
                    <InputWrapper
                        InputComponent={TextInput}
                        inputID={lastNameInputID}
                        label={customLastNameLabel ?? translate('personalInfoStep.legalLastName')}
                        aria-label={customLastNameLabel ?? translate('personalInfoStep.legalLastName')}
                        role={CONST.ROLE.PRESENTATION}
                        defaultValue={defaultValues.lastName}
                        shouldSaveDraft={!isEditing}
                        forwardedFSClass={forwardedFSClass}
                        autoComplete="family-name"
                    />
                    {shouldShowHelpLinks && (
                        <View>
                            <HelpLinks />
                            {shouldShowPatriotActLink && <PatriotActLink containerStyles={[styles.mt2]} />}
                        </View>
                    )}
                </FormFields>
            </View>
        </FormProvider>
    );
}

function FullNameStep<TFormID extends keyof OnyxFormValuesMapping>(props: FullNameStepProps<TFormID>) {
    return <FullNameStepImpl {...(props as unknown as FullNameStepPropsWidened)} />;
}

export default FullNameStep;
