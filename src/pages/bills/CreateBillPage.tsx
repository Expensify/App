/** Lets an admin record a vendor's invoice as a bill for the technical contact of their email domain, as Classic does. */
import AmountFormInline from '@components/AmountFormAdapters/AmountFormInline';
import AttachmentPicker from '@components/AttachmentPicker';
import AccountAvatar from '@components/Avatar/connected/AccountAvatar';
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import DatePicker from '@components/DatePicker';
import DotIndicatorMessage from '@components/DotIndicatorMessage';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import Icon from '@components/Icon';
import MenuItem from '@components/MenuItem';
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';
import TextInput from '@components/TextInput';
import Tooltip from '@components/Tooltip';
import UploadedFileChip from '@components/UploadFile/components/UploadedFileChip';

import useBillReceiverEmail from '@hooks/useBillReceiverEmail';
import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePersonalDetailByLogin from '@hooks/usePersonalDetailByLogin';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {createBill} from '@libs/actions/BillPay';
import {convertToBackendAmount} from '@libs/CurrencyUtils';
import {getErrorMessage} from '@libs/ErrorUtils';
import {getFileValidationErrorText} from '@libs/fileDownload/FileUtils';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';
import validateAttachmentFile from '@libs/validateAttachmentFile';
import {getMerchantError, getMerchantErrorMessage, isValidDate, isValidEmailWithTLD} from '@libs/ValidationUtils';

import IOURequestStepCurrencyModal from '@pages/iou/request/step/IOURequestStepCurrencyModal';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/CreateBillForm';
import type {FileObject} from '@src/types/utils/Attachment';

import type {ValueOf} from 'type-fest';

import {emailSelector} from '@selectors/Session';
import {format} from 'date-fns';
import {Str} from 'expensify-common';
import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

const ALLOWED_BILL_ATTACHMENT_EXTENSIONS: Array<ValueOf<typeof CONST.API_ATTACHMENT_VALIDATIONS.ALLOWED_RECEIPT_EXTENSIONS>> = ['pdf'];

function revokeBlobURI(uri: string | undefined) {
    if (!uri?.startsWith('blob:')) {
        return;
    }
    URL.revokeObjectURL(uri);
}

type CreateBillPageContentProps = {
    receiverEmail: string;
};

function CreateBillPageContent({receiverEmail}: CreateBillPageContentProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const theme = useTheme();
    const icons = useMemoizedLazyExpensifyIcons(['ReceiptPlus']);
    const [email] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const receiverAccountID = usePersonalDetailByLogin(receiverEmail, (personalDetails) => personalDetails?.accountID);
    const receiverDisplayName = usePersonalDetailByLogin(receiverEmail, (personalDetails) => personalDetails?.displayName);
    const receiverTitle = receiverDisplayName || receiverEmail;
    const receiverDescription = receiverEmail !== receiverTitle ? receiverEmail : undefined;
    const [currency, setCurrency] = useState<string>(CONST.CURRENCY.USD);
    const [isCurrencyPickerVisible, setIsCurrencyPickerVisible] = useState(false);
    const [defaultDate] = useState(() => format(new Date(), CONST.DATE.FNS_FORMAT_STRING));
    const [amount, setAmount] = useState('');
    const [vendorEmail, setVendorEmail] = useState('');
    const [merchant, setMerchant] = useState('');
    const [date, setDate] = useState(defaultDate);

    const [attachment, setAttachment] = useState<FileObject | undefined>(undefined);
    const [attachmentError, setAttachmentError] = useState('');
    const [isValidatingAttachment, setIsValidatingAttachment] = useState(false);
    const attachmentRef = useRef<FileObject | undefined>(undefined);
    const selectionRequestIDRef = useRef(0);
    const isValidatingAttachmentRef = useRef(false);

    useEffect(() => {
        return () => {
            selectionRequestIDRef.current += 1;
            isValidatingAttachmentRef.current = false;
            revokeBlobURI(attachmentRef.current?.uri);
        };
    }, []);

    const setAttachmentValidationPending = (isPending: boolean) => {
        isValidatingAttachmentRef.current = isPending;
        setIsValidatingAttachment(isPending);
    };

    const attachPDF = async (files: FileObject[]) => {
        const pickedFile = files.at(0);
        if (!pickedFile) {
            return;
        }

        const requestID = ++selectionRequestIDRef.current;

        if (!Str.isPDF(pickedFile.name ?? '')) {
            setAttachmentValidationPending(false);
            revokeBlobURI(pickedFile.uri);
            setAttachmentError(getFileValidationErrorText(translate, {error: CONST.FILE_VALIDATION_ERRORS.WRONG_FILE_TYPE}, {isValidatingReceipt: true}).reason);
            return;
        }

        setAttachmentValidationPending(true);
        let result: Awaited<ReturnType<typeof validateAttachmentFile>>;
        try {
            // Pass true for isValidatingReceipts so bill PDFs enforce the receipt size limits.
            result = await validateAttachmentFile(pickedFile, undefined, true);
        } catch (error) {
            Log.warn('[CreateBillPage] Failed to validate PDF attachment', {error: getErrorMessage(error)});
            revokeBlobURI(pickedFile.uri);
            if (requestID === selectionRequestIDRef.current) {
                setAttachmentValidationPending(false);
                setAttachmentError(getFileValidationErrorText(translate, {error: CONST.FILE_VALIDATION_ERRORS.FILE_INVALID}, {isValidatingReceipt: true}).reason);
            }
            return;
        }

        if (requestID !== selectionRequestIDRef.current) {
            // On web, validateAttachmentFile revokes pickedFile.uri and creates result.file.uri only when valid.
            revokeBlobURI(result.isValid ? result.file.uri : pickedFile.uri);
            return;
        }

        setAttachmentValidationPending(false);

        if (!result.isValid) {
            revokeBlobURI(pickedFile.uri);
            setAttachmentError(getFileValidationErrorText(translate, {error: result.error}, {isValidatingReceipt: true}).reason);
            return;
        }

        revokeBlobURI(attachmentRef.current?.uri);
        attachmentRef.current = result.file;
        setAttachment(result.file);
        setAttachmentError('');
    };

    const removeAttachment = () => {
        selectionRequestIDRef.current += 1;
        setAttachmentValidationPending(false);
        revokeBlobURI(attachmentRef.current?.uri);
        attachmentRef.current = undefined;
        setAttachment(undefined);
        setAttachmentError('');
    };

    const hasUnsavedChanges = amount !== '' || currency !== CONST.CURRENCY.USD || vendorEmail !== '' || merchant !== '' || date !== defaultDate || !!attachment;

    const {suppressDiscardPrompt} = useDiscardChangesConfirmation({
        getHasUnsavedChanges: () => hasUnsavedChanges,
        shouldCloseRHPOnDiscard: true,
    });

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.CREATE_BILL_FORM>) => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.CREATE_BILL_FORM> = {};
        if (!values.amount.trim()) {
            errors.amount = translate('common.error.fieldRequired');
        } else if (!(convertToBackendAmount(Number(values.amount)) > 0)) {
            errors.amount = translate('common.error.invalidAmount');
        }

        const trimmedVendorEmail = values.vendorEmail.trim();
        if (!trimmedVendorEmail) {
            errors.vendorEmail = translate('common.error.fieldRequired');
        } else if (!isValidEmailWithTLD(trimmedVendorEmail)) {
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
        // FormProvider only disables the submit button, so submitting from a text input or before the next render still calls onSubmit.
        if (isValidatingAttachmentRef.current) {
            return;
        }
        suppressDiscardPrompt();
        const reportID = createBill({
            // Classic sends the bill to the bill intake of the user's own email domain.
            domain: Str.extractEmailDomain(email ?? '').toLowerCase(),
            submitterEmail: values.vendorEmail.trim().toLowerCase(),
            merchant: values.merchant.trim(),
            amount: convertToBackendAmount(Number(values.amount)),
            currency,
            date: values.date,
            receiverAccountID,
            file: attachment,
        });
        Navigation.dismissModalWithReport({reportID});
    };

    const attachButtonLabel = translate(attachment ? 'billPay.replacePDF' : 'billPay.attachPDF');

    return (
        <>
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
                isSubmitDisabled={isValidatingAttachment}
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
                <View style={styles.sectionDividerLine} />
                <View style={[styles.gap4, styles.pv5]}>
                    <View>
                        <View style={[styles.flexRow, styles.gap2]}>
                            <View style={styles.flex1}>
                                <InputWrapper
                                    InputComponent={AmountFormInline}
                                    inputID={INPUT_IDS.AMOUNT}
                                    valueType="string"
                                    onValueChange={setAmount}
                                    label={translate('iou.amount')}
                                    currency={currency}
                                    shouldShowCurrencyButton
                                    currencyButtonAccessibilityLabel={`${translate('common.currency')}, ${currency}`}
                                    onCurrencyButtonPress={() => setIsCurrencyPickerVisible(true)}
                                />
                            </View>
                            <AttachmentPicker
                                acceptedFileTypes={ALLOWED_BILL_ATTACHMENT_EXTENSIONS}
                                shouldSkipAttachmentTypeModal
                                fileLimit={1}
                            >
                                {({openPicker}) => (
                                    <Tooltip text={attachButtonLabel}>
                                        <PressableWithFeedback
                                            accessibilityLabel={attachButtonLabel}
                                            role={CONST.ROLE.BUTTON}
                                            style={styles.moneyRequestAddReceiptButton}
                                            hoverStyle={styles.buttonHoveredBG}
                                            onPress={() =>
                                                openPicker({
                                                    onPicked: (files) => {
                                                        attachPDF(files);
                                                    },
                                                })
                                            }
                                            sentryLabel={CONST.SENTRY_LABEL.CREATE_BILL.ATTACH_PDF_BUTTON}
                                        >
                                            <Icon
                                                src={icons.ReceiptPlus}
                                                fill={theme.icon}
                                                width={variables.iconSizeNormal}
                                                height={variables.iconSizeNormal}
                                            />
                                        </PressableWithFeedback>
                                    </Tooltip>
                                )}
                            </AttachmentPicker>
                        </View>
                        {!!attachment && (
                            <UploadedFileChip
                                key={attachment.uri ?? attachment.name}
                                file={attachment}
                                onRemove={removeAttachment}
                                shouldExtendRemoveTouchArea
                            />
                        )}
                        {!!attachmentError && (
                            <DotIndicatorMessage
                                style={[styles.formError, styles.mt3]}
                                type="error"
                                messages={{attachmentError}}
                            />
                        )}
                    </View>
                    <InputWrapper
                        InputComponent={TextInput}
                        inputID={INPUT_IDS.VENDOR_EMAIL}
                        valueType="string"
                        onValueChange={setVendorEmail}
                        label={translate('billPay.vendorEmail')}
                        accessibilityLabel={translate('billPay.vendorEmail')}
                        role={CONST.ROLE.PRESENTATION}
                        inputMode={CONST.INPUT_MODE.EMAIL}
                        autoCapitalize="none"
                    />
                    <InputWrapper
                        InputComponent={TextInput}
                        inputID={INPUT_IDS.MERCHANT}
                        valueType="string"
                        onValueChange={setMerchant}
                        label={translate('common.merchant')}
                        accessibilityLabel={translate('common.merchant')}
                        role={CONST.ROLE.PRESENTATION}
                    />
                    <InputWrapper
                        InputComponent={DatePicker}
                        inputID={INPUT_IDS.DATE}
                        valueType="string"
                        onValueChange={setDate}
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
        </>
    );
}

function CreateBillPage() {
    const receiverEmail = useBillReceiverEmail();

    return (
        <ScreenWrapper
            testID="CreateBillPage"
            shouldEnableMaxHeight
        >
            <FullPageNotFoundView shouldShow={!receiverEmail}>{!!receiverEmail && <CreateBillPageContent receiverEmail={receiverEmail} />}</FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default CreateBillPage;
