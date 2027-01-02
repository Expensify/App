import CheckboxWithLabel from '@components/CheckboxWithLabel';
import CollapsibleHeaderOnKeyboardGroupMember from '@components/CollapsibleHeaderOnKeyboard/GroupMember';
import isCountryCode from '@components/DynamicForm/utils/isCountryCode';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import FormHelpMessage from '@components/FormHelpMessage';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import ScrollView from '@components/ScrollView';
import TermsOfServiceLabel from '@components/TermsOfServiceLabel';
import Text from '@components/Text';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {getLatestErrorMessage} from '@libs/ErrorUtils';

import type CustomSubPageProps from '@pages/settings/Wallet/InternationalDepositAccount/types';

import {clearReimbursementAccountBankCreation, createCorpayBankAccountForWalletFlow, hideBankAccountErrors} from '@userActions/BankAccounts';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CorpayFormField} from '@src/types/onyx';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import React, {useEffect} from 'react';
import Onyx from 'react-native-onyx';

const STEP_INDEXES = CONST.CORPAY_FIELDS.INDEXES.MAPPING;

type MenuItemProps = {
    id: string;
    description: string;
    title: string | undefined;
    onPress: () => void;
    interactive?: boolean;
    disabled?: boolean;
};

function Confirmation({onNext, onMove, formValues, fieldsMap}: CustomSubPageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const [reimbursementAccount] = useOnyx(ONYXKEYS.REIMBURSEMENT_ACCOUNT);
    const {isOffline} = useNetwork();
    const {getCurrencySymbol} = useCurrencyListActions();

    const getTitle = (field: CorpayFormField, fieldName: string) => {
        if ((field.valueSet ?? []).length > 0) {
            return field.valueSet?.find((type) => type.id === formValues[fieldName])?.text ?? formValues[fieldName];
        }

        if ((field?.links?.[0]?.content?.regions ?? []).length > 0) {
            return (field?.links?.[0]?.content?.regions ?? [])?.find(({code}) => code === formValues[fieldName])?.name ?? formValues[fieldName];
        }

        return formValues[fieldName];
    };

    const bankCountryName = isCountryCode(formValues.bankCountry) ? translate(`allCountries.${formValues.bankCountry}`) : formValues.bankCountry;

    const getDataAndGoToNextStep = async (values: FormOnyxValues<typeof ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM>) => {
        const corpayFields = await Onyx.get(ONYXKEYS.CORPAY_FIELDS);
        createCorpayBankAccountForWalletFlow({...formValues, ...values}, corpayFields?.classification ?? '', corpayFields?.destinationCountry ?? '', corpayFields?.preferredMethod ?? '');
    };

    useEffect(() => {
        if (reimbursementAccount?.isLoading === true || !!reimbursementAccount?.errors) {
            return;
        }

        if (reimbursementAccount?.isSuccess === true) {
            onNext();
            clearReimbursementAccountBankCreation();
        }
    }, [reimbursementAccount?.isLoading, reimbursementAccount?.isSuccess, reimbursementAccount?.errors, onNext]);

    // We want to clear errors every time we leave this page.
    // Therefore, we use useEffect, which clears errors when unmounted.
    // This is necessary so that when we close the BA flow or move on to another step, the error is cleared.
    // Additionally, we add error clearing to useEffect itself so that errors are cleared if this page opens after reloading.
    useEffect(() => {
        hideBankAccountErrors();
        return () => {
            hideBankAccountErrors();
        };
    }, []);

    const summaryItems: Array<MenuItemProps & WithRequiredSentryLabel> = [
        {
            id: 'bankCountry',
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_WALLET.INTERNATIONAL_CONFIRMATION_EDIT.COUNTRY,
            description: translate('common.country'),
            title: bankCountryName,
            onPress: () => {
                onMove(STEP_INDEXES.COUNTRY_SELECTOR);
            },
            disabled: isOffline,
        },
        {
            id: 'bankCurrency',
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_WALLET.INTERNATIONAL_CONFIRMATION_EDIT.BANK_ACCOUNT_DETAILS,
            description: translate('common.currency'),
            title: `${formValues.bankCurrency} - ${getCurrencySymbol(formValues.bankCurrency ?? '')}`,
            onPress: () => {
                onMove(STEP_INDEXES.BANK_ACCOUNT_DETAILS);
            },
            disabled: isOffline,
        },
    ];

    for (const [fieldName, field] of Object.entries(fieldsMap[CONST.CORPAY_FIELDS.PAGE_NAME.ACCOUNT_DETAILS] ?? {})) {
        summaryItems.push({
            id: `${CONST.CORPAY_FIELDS.PAGE_NAME.ACCOUNT_DETAILS}-${fieldName}`,
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_WALLET.INTERNATIONAL_CONFIRMATION_EDIT.BANK_ACCOUNT_DETAILS,
            description: field.label + (field.isRequired ? '' : ` (${translate('common.optional')})`),
            title: getTitle(field, fieldName),
            onPress: () => {
                onMove(STEP_INDEXES.BANK_ACCOUNT_DETAILS);
            },
        });
    }

    for (const [fieldName, field] of Object.entries(fieldsMap[CONST.CORPAY_FIELDS.PAGE_NAME.ACCOUNT_TYPE] ?? {})) {
        summaryItems.push({
            id: `${CONST.CORPAY_FIELDS.PAGE_NAME.ACCOUNT_TYPE}-${fieldName}`,
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_WALLET.INTERNATIONAL_CONFIRMATION_EDIT.ACCOUNT_TYPE,
            description: field.label + (field.isRequired ? '' : ` (${translate('common.optional')})`),
            title: getTitle(field, fieldName),
            onPress: () => {
                onMove(STEP_INDEXES.ACCOUNT_TYPE);
            },
        });
    }

    for (const [fieldName, field] of Object.entries(fieldsMap[CONST.CORPAY_FIELDS.PAGE_NAME.BANK_INFORMATION] ?? {}).sort(
        ([field1], [field2]) => CONST.CORPAY_FIELDS.BANK_INFORMATION_FIELDS.indexOf(field1) - CONST.CORPAY_FIELDS.BANK_INFORMATION_FIELDS.indexOf(field2),
    )) {
        summaryItems.push({
            id: `${CONST.CORPAY_FIELDS.PAGE_NAME.BANK_INFORMATION}-${fieldName}`,
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_WALLET.INTERNATIONAL_CONFIRMATION_EDIT.BANK_INFORMATION,
            description: field.label + (field.isRequired ? '' : ` (${translate('common.optional')})`),
            title: getTitle(field, fieldName),
            onPress: () => {
                onMove(STEP_INDEXES.BANK_INFORMATION);
            },
        });
    }

    for (const [fieldName, field] of Object.entries(fieldsMap[CONST.CORPAY_FIELDS.PAGE_NAME.ACCOUNT_HOLDER_DETAILS] ?? {}).sort(
        ([field1], [field2]) => CONST.CORPAY_FIELDS.ACCOUNT_HOLDER_FIELDS.indexOf(field1) - CONST.CORPAY_FIELDS.ACCOUNT_HOLDER_FIELDS.indexOf(field2),
    )) {
        summaryItems.push({
            id: `${CONST.CORPAY_FIELDS.PAGE_NAME.ACCOUNT_HOLDER_DETAILS}-${fieldName}`,
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_WALLET.INTERNATIONAL_CONFIRMATION_EDIT.ACCOUNT_HOLDER_INFORMATION,
            description: field.label + (field.isRequired ? '' : ` (${translate('common.optional')})`),
            title: fieldName === CONST.CORPAY_FIELDS.ACCOUNT_HOLDER_COUNTRY_KEY ? bankCountryName : getTitle(field, fieldName),
            onPress: () => {
                onMove(STEP_INDEXES.ACCOUNT_HOLDER_INFORMATION);
            },
            interactive: fieldName !== CONST.CORPAY_FIELDS.ACCOUNT_HOLDER_COUNTRY_KEY,
        });
    }

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM>): FormInputErrors<typeof ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM> => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM> = {};
        if (!values.acceptTerms) {
            errors.acceptTerms = translate('common.error.acceptTerms');
        }
        return errors;
    };

    const errorMessage = getLatestErrorMessage(reimbursementAccount);

    return (
        <ScrollView contentContainerStyle={styles.flexGrow1}>
            <CollapsibleHeaderOnKeyboardGroupMember>
                <Text style={[styles.textHeadlineLineHeightXXL, styles.ph5, styles.mb3]}>{translate('addPersonalBankAccount.confirmationStepHeader')}</Text>
                <Text style={[styles.mb6, styles.ph5, styles.textSupporting]}>{translate('addPersonalBankAccount.confirmationStepSubHeader')}</Text>
            </CollapsibleHeaderOnKeyboardGroupMember>
            {summaryItems.map(({id, description, title, interactive, disabled, onPress, sentryLabel}) => (
                <MenuItemField
                    sentryLabel={sentryLabel}
                    key={id}
                    name={description}
                    onPress={interactive === false ? undefined : onPress}
                    isDisabled={disabled}
                    testID={id}
                    value={title}
                    forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                />
            ))}
            <FormProvider
                formID={ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM}
                validate={validate}
                onSubmit={getDataAndGoToNextStep}
                scrollContextEnabled
                submitButtonText={translate('common.confirm')}
                style={[styles.mh5, styles.flexGrow1]}
                enabledWhenOffline={false}
                isLoading={reimbursementAccount?.isLoading}
                shouldHideFixErrorsAlert
            >
                <InputWrapper
                    InputComponent={CheckboxWithLabel}
                    accessibilityLabel={`${translate('common.iAcceptThe')} ${translate('common.addCardTermsOfService')}`}
                    inputID="acceptTerms"
                    LabelComponent={TermsOfServiceLabel}
                    style={[styles.mt3]}
                    shouldSaveDraft
                />
                {!!errorMessage && (
                    <FormHelpMessage
                        style={[styles.mt3, styles.mbn1]}
                        isError
                        message={errorMessage}
                    />
                )}
            </FormProvider>
        </ScrollView>
    );
}

export default Confirmation;
