import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxKeys, FormOnyxValues} from '@components/Form/types';
import Icon from '@components/Icon';
import Text from '@components/Text';
import TextInput from '@components/TextInput';
import TextLink from '@components/TextLink';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import type {SubPageProps} from '@hooks/useSubPage/types';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {hasOwnKey} from '@libs/ObjectUtils';
import {getFieldRequiredErrors, isValidRegistrationNumber} from '@libs/ValidationUtils';

import CONST from '@src/CONST';
import type {Country} from '@src/CONST';
import type {OnyxFormValuesMapping} from '@src/ONYXKEYS';

import React from 'react';
import {View} from 'react-native';

import getStringFormValue from './getStringFormValue';

type RegistrationNumberStepProps<TFormID extends keyof OnyxFormValuesMapping> = SubPageProps & {
    formID: TFormID;
    onSubmit: (values: FormOnyxValues<TFormID>) => void;
    inputID: Extract<FormOnyxKeys<TFormID>, string>;

    /** The default values for the input */
    defaultValue: string;

    /** Country of affiliated policy */
    country: Country | '';

    /** Whether to delay autoFocus to avoid conflicts with navigation animations */
    shouldDelayAutoFocus?: boolean;
};

function RegistrationNumberStep<TFormID extends keyof OnyxFormValuesMapping>({
    formID,
    onSubmit,
    inputID,
    defaultValue,
    isEditing,
    country,
    shouldDelayAutoFocus = false,
}: RegistrationNumberStepProps<TFormID>) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const theme = useTheme();
    const icons = useMemoizedLazyExpensifyIcons(['QuestionMark']);
    const {inputCallbackRef} = useAutoFocusInput();

    const helpLink = hasOwnKey(CONST.REGISTRATION_NUMBER_HELP_URL, country) ? CONST.REGISTRATION_NUMBER_HELP_URL[country] : CONST.REGISTRATION_NUMBER_HELP_URL.EU;

    const validate = (values: FormOnyxValues<TFormID>): FormInputErrors<TFormID> => {
        const errors = getFieldRequiredErrors(values, [inputID], translate);

        const registrationNumber = getStringFormValue(values, inputID);
        if (registrationNumber && !isValidRegistrationNumber(registrationNumber, country)) {
            errors[inputID] = translate('businessInfoStep.error.registrationNumber');
        }

        return errors;
    };
    return (
        <FormProvider
            formID={formID}
            submitButtonText={translate(isEditing ? 'common.confirm' : 'common.next')}
            onSubmit={onSubmit}
            validate={validate}
            style={[styles.mh5, styles.flexGrow1]}
            shouldHideFixErrorsAlert
        >
            <Text style={[styles.textHeadlineLineHeightXXL]}>{translate('businessInfoStep.whatsTheBusinessRegistrationNumber', country)}</Text>
            <InputWrapper
                InputComponent={TextInput}
                label={translate('businessInfoStep.registrationNumber')}
                aria-label={translate('businessInfoStep.registrationNumber')}
                role={CONST.ROLE.PRESENTATION}
                inputID={inputID}
                containerStyles={[styles.mt6]}
                defaultValue={defaultValue}
                shouldSaveDraft={!isEditing}
                autoFocus={!shouldDelayAutoFocus}
                ref={shouldDelayAutoFocus ? inputCallbackRef : undefined}
                forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
            />
            <View style={[styles.flexRow, styles.alignItemsCenter, styles.mt6]}>
                <Icon
                    src={icons.QuestionMark}
                    width={12}
                    height={12}
                    fill={theme.icon}
                />
                <View style={[styles.ml2, styles.dFlex, styles.flexRow]}>
                    <TextLink
                        style={[styles.textMicro]}
                        href={helpLink}
                        sentryLabel={CONST.SENTRY_LABEL.REGISTRATION_NUMBER_STEP.HELP_LINK}
                    >
                        {translate('businessInfoStep.whatsThisNumber')}
                    </TextLink>
                </View>
            </View>
        </FormProvider>
    );
}

export default RegistrationNumberStep;
