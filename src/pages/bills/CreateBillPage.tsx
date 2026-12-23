/** Lets an admin record a vendor's invoice as a bill for the technical contact of their email domain, as Classic does. */
import AmountFormInline from '@components/AmountFormAdapters/AmountFormInline';
import AccountAvatar from '@components/Avatar/connected/AccountAvatar';
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import DatePicker from '@components/DatePicker';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItem from '@components/MenuItem';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useBillReceiverEmail from '@hooks/useBillReceiverEmail';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePersonalDetailByLogin from '@hooks/usePersonalDetailByLogin';
import useThemeStyles from '@hooks/useThemeStyles';

import {createBill} from '@libs/actions/BillPay';
import {convertToBackendAmount} from '@libs/CurrencyUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getMerchantError, getMerchantErrorMessage, isValidDate, isValidEmailWithTLD} from '@libs/ValidationUtils';

import IOURequestStepCurrencyModal from '@pages/iou/request/step/IOURequestStepCurrencyModal';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/CreateBillForm';

import {accountIDSelector, emailSelector} from '@selectors/Session';
import {format} from 'date-fns';
import {Str} from 'expensify-common';
import React, {useState} from 'react';
import {View} from 'react-native';

function CreateBillPage() {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const [email] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const [currentUserAccountID = CONST.DEFAULT_NUMBER_ID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    const receiverEmail = useBillReceiverEmail();
    const receiverAccountID = usePersonalDetailByLogin(receiverEmail, (personalDetails) => personalDetails?.accountID);
    const receiverDisplayName = usePersonalDetailByLogin(receiverEmail, (personalDetails) => personalDetails?.displayName);
    const receiverTitle = receiverDisplayName || receiverEmail || '';
    const receiverDescription = receiverEmail && receiverEmail !== receiverTitle ? receiverEmail : undefined;
    const [currency, setCurrency] = useState<string>(CONST.CURRENCY.USD);
    const [isCurrencyPickerVisible, setIsCurrencyPickerVisible] = useState(false);
    const [defaultDate] = useState(() => format(new Date(), CONST.DATE.FNS_FORMAT_STRING));

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.CREATE_BILL_FORM>) => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.CREATE_BILL_FORM> = {};
        if (!values.amount.trim()) {
            errors.amount = translate('common.error.fieldRequired');
        } else if (!(convertToBackendAmount(Number(values.amount)) > 0)) {
            errors.amount = translate('common.error.invalidAmount');
        }

        const vendorEmail = values.vendorEmail.trim();
        if (!vendorEmail) {
            errors.vendorEmail = translate('common.error.fieldRequired');
        } else if (!isValidEmailWithTLD(vendorEmail)) {
            errors.vendorEmail = translate('common.error.email');
        }

        const merchantError = getMerchantError(values.merchant, true);
        if (merchantError) {
            errors.merchant = getMerchantErrorMessage(translate, merchantError);
        }

        if (!values.date.trim()) {
            errors.date = translate('common.error.fieldRequired');
        } else if (!isValidDate(values.date)) {
            errors.date = translate('common.error.dateInvalid');
        }
        return errors;
    };

    const submit = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.CREATE_BILL_FORM>) => {
        const reportID = createBill({
            // Classic sends the bill to the bill intake of the user's own email domain.
            domain: Str.extractEmailDomain(email ?? '').toLowerCase(),
            submitterEmail: values.vendorEmail.trim().toLowerCase(),
            merchant: values.merchant.trim(),
            amount: convertToBackendAmount(Number(values.amount)),
            currency,
            date: values.date,
            receiverAccountID,
            receiverEmail: receiverEmail ?? '',
            currentUserAccountID,
            getCurrencyDecimals,
        });
        Navigation.dismissModalWithReport({reportID});
    };

    return (
        <ScreenWrapper
            testID="CreateBillPage"
            shouldEnableMaxHeight
        >
            <FullPageNotFoundView shouldShow={!receiverEmail}>
                <HeaderWithBackButtonAndTitle
                    title={translate('billPay.createBill')}
                    onBackButtonPress={() => Navigation.goBack()}
                />
                <FormProvider
                    formID={ONYXKEYS.FORMS.CREATE_BILL_FORM}
                    style={[styles.flexGrow1, styles.ph5]}
                    validate={validate}
                    onSubmit={submit}
                    submitButtonText={translate('billPay.createBill')}
                    enabledWhenOffline
                    shouldUseStrictHtmlTagValidation
                >
                    <View style={styles.mhn5}>
                        <Text style={[styles.ph5, styles.pv1, styles.textLabelSupporting]}>{translate('common.to')}</Text>
                        <MenuItem.Root accessibilityLabel={[translate('common.to'), receiverTitle, receiverDescription].filter(Boolean).join(', ')}>
                            <MenuItem.Row>
                                <MenuItem.Leading>
                                    <AccountAvatar
                                        accountID={receiverAccountID ?? CONST.DEFAULT_NUMBER_ID}
                                        accountEmail={receiverEmail}
                                        fallbackDisplayName={receiverTitle}
                                    />
                                </MenuItem.Leading>
                                <MenuItem.Content>
                                    <MenuItem.Title>{receiverTitle}</MenuItem.Title>
                                    {!!receiverDescription && <MenuItem.Description>{receiverDescription}</MenuItem.Description>}
                                </MenuItem.Content>
                            </MenuItem.Row>
                        </MenuItem.Root>
                    </View>
                    <View style={[styles.gap4, styles.pv5]}>
                        <InputWrapper
                            InputComponent={AmountFormInline}
                            inputID={INPUT_IDS.AMOUNT}
                            label={translate('iou.amount')}
                            currency={currency}
                            shouldShowCurrencyButton
                            currencyButtonAccessibilityLabel={`${translate('common.currency')}, ${currency}`}
                            onCurrencyButtonPress={() => setIsCurrencyPickerVisible(true)}
                        />
                        <InputWrapper
                            InputComponent={TextInput}
                            inputID={INPUT_IDS.VENDOR_EMAIL}
                            label={translate('billPay.vendorEmail')}
                            accessibilityLabel={translate('billPay.vendorEmail')}
                            role={CONST.ROLE.PRESENTATION}
                            inputMode={CONST.INPUT_MODE.EMAIL}
                            autoCapitalize="none"
                        />
                        <InputWrapper
                            InputComponent={TextInput}
                            inputID={INPUT_IDS.MERCHANT}
                            label={translate('common.merchant')}
                            accessibilityLabel={translate('common.merchant')}
                            role={CONST.ROLE.PRESENTATION}
                        />
                        <InputWrapper
                            InputComponent={DatePicker}
                            inputID={INPUT_IDS.DATE}
                            label={translate('common.date')}
                            defaultValue={defaultDate}
                        />
                    </View>
                </FormProvider>
                <IOURequestStepCurrencyModal
                    isPickerVisible={isCurrencyPickerVisible}
                    hidePickerModal={() => setIsCurrencyPickerVisible(false)}
                    headerText={translate('common.currency')}
                    value={currency}
                    onInputChange={setCurrency}
                />
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default CreateBillPage;
