/** Lets an admin record a vendor's invoice as a bill for the technical contact of their email domain, as Classic does. */
import AmountFormInline from '@components/AmountFormAdapters/AmountFormInline';
import AttachmentPicker from '@components/AttachmentPicker';
import AccountAvatar from '@components/Avatar/connected/AccountAvatar';
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import DatePicker from '@components/DatePicker';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import FormHelpMessage from '@components/FormHelpMessage';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import Icon from '@components/Icon';
import MenuItem from '@components/MenuItem';
import PDFThumbnail from '@components/PDFThumbnail';
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';
import TextInput from '@components/TextInput';
import Tooltip from '@components/Tooltip';
import UploadedFileChip from '@components/UploadFile/components/UploadedFileChip';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useBillReceiverEmail from '@hooks/useBillReceiverEmail';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePersonalDetailByLogin, {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import Accessibility from '@libs/Accessibility';
import {createBill} from '@libs/actions/BillPay';
import {convertToBackendAmount} from '@libs/CurrencyUtils';
import getHadTabNavigation from '@libs/hadTabNavigation';
import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import Navigation from '@libs/Navigation/Navigation';
import {getSearchKeyForDataType} from '@libs/SearchKeyUtils';
import {buildCannedSearchQuery, getCurrentSearchQueryJSON} from '@libs/SearchQueryUtils';
import suppressFocusRing from '@libs/suppressFocusRing';
import {getMerchantError, getMerchantErrorMessage, isValidDate, isValidEmailWithTLD} from '@libs/ValidationUtils';

import IOURequestStepCurrencyModal from '@pages/iou/request/step/IOURequestStepCurrencyModal';

import formSpacingStyles from '@styles/formSpacingStyles';
import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import INPUT_IDS from '@src/types/form/CreateBillForm';

import type {ComponentRef} from 'react';
import type {ValueOf} from 'type-fest';

import {accountIDSelector, emailSelector} from '@selectors/Session';
import {format} from 'date-fns';
import {Str} from 'expensify-common';
import React, {useRef, useState} from 'react';
import {View} from 'react-native';

import useBillPDFAttachment from './useBillPDFAttachment';

const ALLOWED_BILL_ATTACHMENT_EXTENSIONS: Array<ValueOf<typeof CONST.API_ATTACHMENT_VALIDATIONS.ALLOWED_RECEIPT_EXTENSIONS>> = ['pdf'];

type CreateBillPageContentProps = {
    receiverEmail: string;
};

function CreateBillPageContent({receiverEmail}: CreateBillPageContentProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const {inputCallbackRef} = useAutoFocusInput();
    const attachPDFButtonRef = useRef<ComponentRef<typeof View>>(null);
    const isDismissingPDFErrorRef = useRef(false);
    const theme = useTheme();
    const icons = useMemoizedLazyExpensifyIcons(['Close', 'ReceiptPlus']);
    const [email] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const [currentUserAccountID = CONST.DEFAULT_NUMBER_ID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    const receiverAccountID = usePersonalDetailByLogin(receiverEmail, (personalDetails) => personalDetails?.accountID);
    const receiverDisplayName = usePersonalDetailByLogin(receiverEmail, (personalDetails) => personalDetails?.displayName);
    const receiverTitle = receiverDisplayName || receiverEmail;
    const receiverDescription = receiverEmail !== receiverTitle ? receiverEmail : undefined;
    const [currency, setCurrency] = useState<string>(CONST.CURRENCY.USD);
    const [isCurrencyPickerVisible, setIsCurrencyPickerVisible] = useState(false);
    const [isDiscardModalVisible, setIsDiscardModalVisible] = useState(false);
    const [defaultDate] = useState(() => format(new Date(), CONST.DATE.FNS_FORMAT_STRING));
    const [amount, setAmount] = useState('');
    const [vendorEmail, setVendorEmail] = useState('');
    const [merchant, setMerchant] = useState('');
    const [date, setDate] = useState(defaultDate);
    const {
        attachment,
        attachmentError,
        pendingPDFValidation,
        isAttachmentBusy,
        canSubmitAttachment,
        getIsPickingAttachment,
        openPDFPicker,
        removeAttachment,
        dismissAttachmentError,
        acceptValidatedPDF,
        rejectPendingPDF,
        markAttachmentSubmitted,
    } = useBillPDFAttachment();

    const hasUnsavedChanges = amount !== '' || currency !== CONST.CURRENCY.USD || vendorEmail !== '' || merchant !== '' || date !== defaultDate || !!attachment;

    const {suppressDiscardPrompt} = useDiscardChangesConfirmation({
        getHasUnsavedChanges: () => hasUnsavedChanges,
        onVisibilityChange: setIsDiscardModalVisible,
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
        if (!canSubmitAttachment()) {
            return;
        }
        markAttachmentSubmitted();
        suppressDiscardPrompt();
        const submitterEmail = values.vendorEmail.trim().toLowerCase();
        const reportID = createBill({
            // Classic sends the bill to the bill intake of the user's own email domain.
            domain: Str.extractEmailDomain(email ?? '').toLowerCase(),
            submitterEmail,
            merchant: values.merchant.trim(),
            amount: convertToBackendAmount(Number(values.amount)),
            currency,
            date: values.date,
            receiverAccountID,
            receiverEmail,
            billSenderAccountID: getPersonalDetailsByLogin()[submitterEmail]?.accountID,
            currentUserAccountID,
            getCurrencyDecimals,
            file: attachment,
        });

        // Opening the bill report would switch to Inbox, so a bill created from Spend keeps the user on Spend.
        if (isSearchTopmostFullScreenRoute()) {
            if (getCurrentSearchQueryJSON()?.type === CONST.SEARCH.DATA_TYPES.BILL) {
                Navigation.dismissModal();
                return;
            }
            const query = buildCannedSearchQuery({type: CONST.SEARCH.DATA_TYPES.BILL});
            const searchKey = getSearchKeyForDataType(CONST.SEARCH.DATA_TYPES.BILL);
            Navigation.revealRouteBeforeDismissingModal(ROUTES.SEARCH_ROOT.getRoute({query, searchKey}));
            return;
        }
        Navigation.dismissModalWithReport({reportID});
    };

    const attachButtonLabel = translate(attachment ? 'billPay.replacePDF' : 'billPay.attachPDF');

    const dismissPDFError = () => {
        dismissAttachmentError();
        // Dismissing unmounts the close button, so restore focus to Attach PDF and hide the focus ring outside Tab navigation.
        if (!getHadTabNavigation()) {
            suppressFocusRing(attachPDFButtonRef.current);
        }
        // Moving focus off an empty input during error dismissal must not mark that field as touched.
        isDismissingPDFErrorRef.current = true;
        Accessibility.moveAccessibilityFocus(attachPDFButtonRef.current);
        isDismissingPDFErrorRef.current = false;
    };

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
                isSubmitDisabled={isAttachmentBusy}
                shouldSkipBlur={() => getIsPickingAttachment() || isDismissingPDFErrorRef.current}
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
                                    isCurrencyPickerVisible={isCurrencyPickerVisible}
                                    onCurrencyButtonPress={() => setIsCurrencyPickerVisible(true)}
                                    // Lock the text inputs while the discard prompt is open so iOS cannot refocus them after a canceled back swipe.
                                    readOnly={isDiscardModalVisible}
                                    ref={inputCallbackRef}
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
                                            ref={attachPDFButtonRef}
                                            accessibilityLabel={attachButtonLabel}
                                            role={CONST.ROLE.BUTTON}
                                            style={styles.moneyRequestAddReceiptButton}
                                            hoverStyle={styles.buttonHoveredBG}
                                            // Keeps the active input focused on web so clicking Attach PDF does not blur it before the picker opens.
                                            onMouseDown={(event) => event.preventDefault()}
                                            onPress={() => openPDFPicker(openPicker)}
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
                            <View style={[styles.flexRow, styles.alignItemsCenter, formSpacingStyles.fieldMessage]}>
                                <FormHelpMessage
                                    message={attachmentError}
                                    style={[styles.flex1, styles.mt0, styles.mb0]}
                                />
                                <Tooltip text={translate('common.dismiss')}>
                                    {/* Offset the padding so the 28x28 button keeps the field message spacing without overlapping Attach PDF. */}
                                    <PressableWithFeedback
                                        onPress={dismissPDFError}
                                        // Keeps the active input focused on web so clicking Dismiss does not blur it before focus moves.
                                        onMouseDown={(event) => event.preventDefault()}
                                        style={[styles.p1, styles.mtn1, styles.mbn1, styles.mrn1, styles.ml1]}
                                        role={CONST.ROLE.BUTTON}
                                        accessibilityLabel={translate('common.dismiss')}
                                        sentryLabel={CONST.SENTRY_LABEL.CREATE_BILL.DISMISS_PDF_ERROR}
                                    >
                                        <Icon
                                            fill={theme.icon}
                                            src={icons.Close}
                                        />
                                    </PressableWithFeedback>
                                </Tooltip>
                            </View>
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
                        editable={!isDiscardModalVisible}
                    />
                    <InputWrapper
                        InputComponent={TextInput}
                        inputID={INPUT_IDS.MERCHANT}
                        valueType="string"
                        onValueChange={setMerchant}
                        label={translate('common.merchant')}
                        accessibilityLabel={translate('common.merchant')}
                        role={CONST.ROLE.PRESENTATION}
                        editable={!isDiscardModalVisible}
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
            {!!pendingPDFValidation?.file.uri && (
                <PDFThumbnail
                    key={pendingPDFValidation.requestID}
                    style={styles.invisiblePDF}
                    previewSourceURL={pendingPDFValidation.file.uri}
                    onLoadSuccess={() => acceptValidatedPDF(pendingPDFValidation)}
                    onPassword={() => rejectPendingPDF(pendingPDFValidation, CONST.FILE_VALIDATION_ERRORS.PROTECTED_FILE)}
                    onLoadError={() => rejectPendingPDF(pendingPDFValidation, CONST.FILE_VALIDATION_ERRORS.FILE_CORRUPTED)}
                />
            )}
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
