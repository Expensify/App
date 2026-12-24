import FormProvider from '@components/Form/FormProvider';
import type {FormProviderProps} from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import PatriotActLink from '@components/PatriotActLink';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import type {SubPageProps} from '@hooks/useSubPage/types';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ForwardedFSClassProps} from '@libs/Fullstory/types';

import HelpLinks from '@pages/ReimbursementAccount/USD/Requestor/PersonalInfo/HelpLinks';

import CONST from '@src/CONST';
import type {OnyxFormValuesMapping} from '@src/ONYXKEYS';

import type {InputModeOptions} from 'react-native';

import React from 'react';
import {View} from 'react-native';

type SingleFieldStepProps<TFormID extends keyof OnyxFormValuesMapping> = SubPageProps &
    ForwardedFSClassProps & {
        formID: TFormID;
        formTitle: string;

        /** The disclaimer to show below the form title */
        formDisclaimer?: string;

        /** The validation function to call when the form is submitted */
        validate: (values: FormOnyxValues<TFormID>) => FormInputErrors<TFormID>;

        onSubmit: (values: FormOnyxValues<TFormID>) => void;
        inputId: string;
        inputLabel: string;
        inputMode?: InputModeOptions;

        /** The default values for the form */
        defaultValue: string;

        shouldShowHelpLinks?: boolean;
        maxLength?: number;

        /** Should the submit button be enabled when offline */
        enabledWhenOffline?: boolean;

        /** Set the default value to the input if there is a valid saved value */
        shouldUseDefaultValue?: boolean;

        /** Should the input be disabled */
        disabled?: boolean;

        /** Placeholder displayed inside input */
        placeholder?: string;

        /** Whether to delay autoFocus to avoid conflicts with navigation animations */
        shouldDelayAutoFocus?: boolean;

        /** Whether to show the Patriot Act help link (EnablePayments-only) */
        shouldShowPatriotActLink?: boolean;

        /** Reports each edit. Edit steps don't save drafts, so a flow that guards unsaved changes needs this to see them */
        onValueChange?: FormProviderProps['onValueChange'];
    };

function SingleFieldStep<TFormID extends keyof OnyxFormValuesMapping>({
    formID,
    formTitle,
    formDisclaimer,
    validate,
    onSubmit,
    inputId,
    inputLabel,
    inputMode,
    defaultValue,
    isEditing,
    shouldShowHelpLinks = true,
    maxLength,
    enabledWhenOffline,
    shouldUseDefaultValue = true,
    disabled = false,
    placeholder,
    shouldDelayAutoFocus = false,
    shouldShowPatriotActLink = false,
    forwardedFSClass,
    onValueChange,
}: SingleFieldStepProps<TFormID>) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {inputCallbackRef} = useAutoFocusInput();

    return (
        <FormProvider
            formID={formID}
            submitButtonText={translate(isEditing ? 'common.confirm' : 'common.next')}
            validate={validate}
            onSubmit={onSubmit}
            onValueChange={onValueChange}
            style={[styles.mh5, styles.flexGrow1]}
            submitButtonStyles={[styles.mb0]}
            enabledWhenOffline={enabledWhenOffline}
            shouldHideFixErrorsAlert
        >
            <View>
                <Text style={[styles.textHeadlineLineHeightXXL]}>{formTitle}</Text>
                {!!formDisclaimer && <Text style={[styles.textSupporting, styles.mt3]}>{formDisclaimer}</Text>}
                <View style={[styles.flex1]}>
                    <InputWrapper
                        InputComponent={TextInput}
                        inputID={inputId}
                        label={inputLabel}
                        aria-label={inputLabel}
                        role={CONST.ROLE.PRESENTATION}
                        containerStyles={[styles.mt6]}
                        inputMode={inputMode}
                        defaultValue={defaultValue}
                        maxLength={maxLength}
                        shouldSaveDraft={!isEditing}
                        shouldUseDefaultValue={shouldUseDefaultValue}
                        disabled={disabled}
                        placeholder={placeholder}
                        autoFocus={!shouldDelayAutoFocus}
                        ref={shouldDelayAutoFocus ? inputCallbackRef : undefined}
                        forwardedFSClass={forwardedFSClass}
                    />
                </View>
                {shouldShowHelpLinks && (
                    <>
                        <HelpLinks containerStyles={[styles.mt5]} />
                        {shouldShowPatriotActLink && <PatriotActLink containerStyles={[styles.mt2]} />}
                    </>
                )}
            </View>
        </FormProvider>
    );
}

export default SingleFieldStep;
