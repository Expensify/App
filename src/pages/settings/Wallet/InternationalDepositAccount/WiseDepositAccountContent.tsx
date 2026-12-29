/** Lets an employee pick the country of their bank account, then fills in the bank account form Wise defines for it. */
import CheckboxWithLabel from '@components/CheckboxWithLabel';
import DotIndicatorMessage from '@components/DotIndicatorMessage';
import DynamicFormFlow from '@components/DynamicForm';
import type {DynamicFormValues} from '@components/DynamicForm/types';
import getRefreshAnswers, {getClearedAnswerKeys} from '@components/DynamicForm/utils/getRefreshAnswers';
import type {FormValue} from '@components/Form/types';
import FullScreenLoadingIndicator from '@components/FullscreenLoadingIndicator';
import Header from '@components/Header';
import {KYCWallContext} from '@components/KYCWall/KYCWallContext';
import ScreenWrapper from '@components/ScreenWrapper';
import TermsOfServiceLabel from '@components/TermsOfServiceLabel';

import useABADepositAccountCheck from '@hooks/useABADepositAccountCheck';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePrevious from '@hooks/usePrevious';
import useThemeStyles from '@hooks/useThemeStyles';

import {getLatestErrorMessage} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';

import CountrySelectionList from '@pages/settings/Wallet/CountrySelectionList';

import {
    clearPersonalBankAccount,
    clearWiseBankAccountFields,
    clearWiseBankAccountFieldsKeepingCountry,
    clearWiseBankAccountForm,
    createWiseBankAccount,
    getWiseBankAccountFields,
    saveWiseNameCheckedAnswers,
} from '@userActions/BankAccounts';
import {clearSensitiveAnswers} from '@userActions/DynamicForm';
import {clearDraftValues, clearErrors, replaceDraftValues, setDraftValues} from '@userActions/FormActions';
import {continueSetup} from '@userActions/PaymentMethods';

import CONST, {COUNTRIES_US_BANK_FLOW} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES from '@src/ROUTES';
import type {DynamicFormSensitiveAnswers, PersonalBankAccount} from '@src/types/onyx';
import type {Errors} from '@src/types/onyx/OnyxCommon';

import type {OnyxEntry} from 'react-native-onyx';

import {isUserValidatedSelector} from '@selectors/Account';
import React, {useContext, useEffect, useEffectEvent, useRef, useState} from 'react';

import getCurrentSchemaAnswers from './getCurrentSchemaAnswers';
import navigateToUSBankAccountFlow from './navigateToUSBankAccountFlow';
import WiseBankAccountAdded from './WiseBankAccountAdded';

type WiseDepositAccountContentProps = {
    backTo?: Route;

    /** The form page the URL points at, if any */
    subPage?: string;

    /** The page was opened from the confirmation page to change an answer */
    isEditing?: boolean;
};

const onSuccessFallbackRouteSelector = (personalBankAccount: OnyxEntry<PersonalBankAccount>) => personalBankAccount?.onSuccessFallbackRoute;

const sensitiveAnswersSelector = (sensitiveAnswersByForm: OnyxEntry<DynamicFormSensitiveAnswers>) => sensitiveAnswersByForm?.[ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM];

/** Whether the serialized answers the bank checked match the current ones in every answer but one */
function hasSameOtherAnswers(checkedAnswers: string | undefined, currentAnswerEntries: Array<[string, unknown]>, inputID: string) {
    if (!checkedAnswers || !inputID) {
        return false;
    }
    const checkedAnswerEntries: unknown = JSON.parse(checkedAnswers);
    if (!Array.isArray(checkedAnswerEntries)) {
        return false;
    }
    const isOtherAnswer = (entry: unknown) => Array.isArray(entry) && entry.at(0) !== inputID;
    return JSON.stringify(checkedAnswerEntries.filter(isOtherAnswer)) === JSON.stringify(currentAnswerEntries.filter(isOtherAnswer));
}

/** The schema's currency field, which also picks the kind of account Wise asks for */
const CURRENCY_INPUT_ID = 'currency';

const COUNTRIES = Object.keys(CONST.ALL_COUNTRIES).filter((countryISO) => !CONST.WISE.EXCLUDED_BANK_ACCOUNT_COUNTRIES.includes(countryISO));

/**
 * The fields key is RAM-only, so a reload or a deep link opens a form page with no schema, and the screen shows the country list instead.
 * The URL is replaced with the base route to match it. This only runs when the screen opens: leaving the flow also clears the schema while the
 * screen is still closing, and replacing the URL then would open the flow again.
 */
function useReturnToCountryListOnOpenWithoutSchema(isOnPageWithoutSchema: boolean, backTo: Route | undefined) {
    const returnToCountryList = useEffectEvent(() => {
        if (!isOnPageWithoutSchema) {
            return;
        }
        Navigation.navigate(ROUTES.SETTINGS_ADD_BANK_ACCOUNT.getRoute(backTo), {forceReplace: true});
    });
    useEffect(() => {
        returnToCountryList();
    }, []);
}

function WiseDepositAccountContent({backTo, subPage, isEditing}: WiseDepositAccountContentProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const [wiseBankAccountFields] = useOnyx(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS);
    const [draftValues] = useOnyx(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM_DRAFT);
    const [formState] = useOnyx(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM);
    const [sensitiveAnswers] = useOnyx(ONYXKEYS.RAM_ONLY_DYNAMIC_FORM_SENSITIVE_ANSWERS, {selector: sensitiveAnswersSelector});
    const [country] = useOnyx(ONYXKEYS.COUNTRY);
    const [isUserValidated] = useOnyx(ONYXKEYS.ACCOUNT, {selector: isUserValidatedSelector});
    const [onSuccessFallbackRoute] = useOnyx(ONYXKEYS.PERSONAL_BANK_ACCOUNT, {selector: onSuccessFallbackRouteSelector});
    const kycWallRef = useContext(KYCWallContext);
    const storedCountry = wiseBankAccountFields?.country ?? country ?? '';
    const [selectedCountry, setSelectedCountry] = useState(COUNTRIES.includes(storedCountry) ? storedCountry : '');
    const {isCheckingABAWorkspace, navigateToABAFormIfNeeded} = useABADepositAccountCheck(selectedCountry);
    // The terms tick is kept on this screen only, not in the draft, so a new visit to the flow asks for it again
    const [hasAcceptedTerms, setHasAcceptedTerms] = useState(false);
    const [shouldShowTermsError, setShouldShowTermsError] = useState(false);
    // Remounts the form when it starts over, since its pages keep what the user typed in their own state as well as in the draft
    const [formStartCount, setFormStartCount] = useState(0);
    // Read once when the screen opens: a success that arrives later belongs to this visit and shows the success screen
    const [hasSuccessFromEarlierVisit, setHasSuccessFromEarlierVisit] = useState(() => !!formState?.isSuccess);
    // The error a retry already answered. The error clears only once Onyx catches up, so a second tap in the meantime would send the request twice.
    const retriedErrorsRef = useRef<Errors | undefined>(undefined);
    const errorMessage = getLatestErrorMessage(wiseBankAccountFields);
    const payoutType = wiseBankAccountFields?.payoutType;
    const formCurrency = wiseBankAccountFields?.currency;
    const schema = wiseBankAccountFields?.schema;
    // Empty answers and key order are ignored so that saving a page without changing it compares equal
    const currentAnswerEntries = Object.entries({...draftValues, ...sensitiveAnswers})
        .filter(([, answer]) => answer !== '' && answer !== undefined && answer !== null)
        .sort(([firstKey], [secondKey]) => (firstKey < secondKey ? -1 : 1));
    const currentAnswers = JSON.stringify(currentAnswerEntries);
    const checkedVerificationOfPayee = formState?.verificationOfPayee;
    // The bank checked one set of answers, so its result stops applying as soon as any of them differs
    const verificationOfPayee = wiseBankAccountFields?.nameCheckedAnswers === currentAnswers ? checkedVerificationOfPayee : undefined;
    const nameCheckMessage = checkedVerificationOfPayee
        ? {
              inputID: checkedVerificationOfPayee.field,
              message: checkedVerificationOfPayee.nameOnAccount
                  ? translate('addPersonalBankAccount.nameCheckMismatch', checkedVerificationOfPayee.nameOnAccount)
                  : translate('addPersonalBankAccount.nameCheckUnmatched'),
              forwardedFSClass: checkedVerificationOfPayee.nameOnAccount ? CONST.FULLSTORY.CLASS.MASK : undefined,
          }
        : undefined;
    const nameCheckError = verificationOfPayee ? nameCheckMessage : undefined;
    // The name the bank holds stays true while the user fixes the flagged answer, so its page keeps showing it until another answer changes
    const nameCheckHint = nameCheckMessage && hasSameOtherAnswers(wiseBankAccountFields?.nameCheckedAnswers, currentAnswerEntries, nameCheckMessage.inputID) ? nameCheckMessage : undefined;

    // The currency and payout type selects start on what the server picked. A value the server just sent replaces the user's pick, while a screen
    // that opens on a later page only fills what the draft is missing, so a pick kept after a failed refresh survives the next page.
    const hasSchema = !!schema;
    const previousPayoutType = usePrevious(payoutType);
    const previousFormCurrency = usePrevious(formCurrency);
    const shouldSeed = (serverValue: string | undefined, previousServerValue: string | undefined, draftValue: unknown): serverValue is string =>
        !!serverValue && draftValue !== serverValue && (serverValue !== previousServerValue || !draftValue);
    const seedServerChoices = useEffectEvent(() => {
        const seed: Record<string, string> = {};
        if (shouldSeed(payoutType, previousPayoutType, draftValues?.payoutType)) {
            seed.payoutType = payoutType;
        }
        if (shouldSeed(formCurrency, previousFormCurrency, draftValues?.currency)) {
            seed.currency = formCurrency;
        }
        if (Object.keys(seed).length === 0) {
            return;
        }
        setDraftValues(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM, seed);
    });
    useEffect(() => {
        if (!hasSchema) {
            return;
        }
        seedServerChoices();
    }, [hasSchema, payoutType, formCurrency]);

    useReturnToCountryListOnOpenWithoutSchema(!!subPage && !schema && !wiseBankAccountFields?.isLoading, backTo);

    // The form key is persisted, so a failed submit's error is cleared when the flow opens and when it closes. Otherwise it shows on the
    // confirmation page the next time the user opens the flow, before they press Confirm
    useEffect(() => {
        clearErrors(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM);
        return () => {
            clearErrors(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM);
        };
    }, []);

    // Back from the first form page shows the country list again, so the URL drops the form page to match it
    const returnToCountryList = () => {
        clearWiseBankAccountFieldsKeepingCountry(selectedCountry);
        Navigation.navigate(ROUTES.SETTINGS_ADD_BANK_ACCOUNT.getRoute(backTo), {forceReplace: true});
    };

    // The purpose page only asks what the account is for, so like the Corpay flow, the user lands on the wallet instead of answering it again
    const exitRoute = backTo && !backTo.includes(ROUTES.SETTINGS_BANK_ACCOUNT_PURPOSE) ? backTo : ROUTES.SETTINGS_WALLET;

    const clearFlow = () => {
        clearDraftValues(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM);
        // The form drops these itself only when it sees the submit end, and a success replaces the form before that
        clearSensitiveAnswers(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM);
        clearWiseBankAccountForm();
        clearWiseBankAccountFields();
    };

    // A success is cleared by Continue, so closing the success screen another way (a swipe, Escape) leaves it, with the created account's
    // answers, for the next visit. That visit starts over instead of opening on the success screen.
    const clearSuccessFromEarlierVisit = useEffectEvent(() => {
        if (!hasSuccessFromEarlierVisit) {
            return;
        }
        clearFlow();
    });
    useEffect(() => {
        clearSuccessFromEarlierVisit();
    }, []);

    // Escape and a swipe close the success screen without Continue, so what does not depend on where the user goes next runs as soon as the account exists
    const hasSuccessThisVisit = !!formState?.isSuccess && !hasSuccessFromEarlierVisit;
    useEffect(() => {
        if (!hasSuccessThisVisit) {
            return undefined;
        }
        // Only Continue resumes a payment that asked for a bank account, so closing the screen another way drops where it would go on
        return () => clearPersonalBankAccount();
    }, [hasSuccessThisVisit]);

    const leaveFlow = () => {
        clearFlow();
        Navigation.goBack(exitRoute);
    };

    const finishFlow = () => {
        clearFlow();
        // A payment that asked for a bank account saved where to go on, so it resumes now that the account exists
        if (onSuccessFallbackRoute) {
            continueSetup(kycWallRef, onSuccessFallbackRoute);
        } else {
            Navigation.goBack(exitRoute);
        }
        clearPersonalBankAccount();
    };

    const confirmCountry = () => {
        if (navigateToABAFormIfNeeded()) {
            return;
        }
        if (COUNTRIES_US_BANK_FLOW.includes(selectedCountry)) {
            navigateToUSBankAccountFlow(isUserValidated);
            return;
        }
        clearDraftValues(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM);
        // A success from an earlier visit is kept on the device, so it is dropped before the new form arrives
        clearWiseBankAccountForm();
        setHasSuccessFromEarlierVisit(false);
        getWiseBankAccountFields(selectedCountry);
    };

    // A refresh that failed leaves the server's currency behind the user's pick, so the user's answer wins over what the server last sent. An empty answer means no pick yet
    const getAnswerCurrency = (answers: Record<string, unknown>) => (typeof answers.currency === 'string' && answers.currency !== '' ? answers.currency : wiseBankAccountFields?.currency);

    /**
     * Another currency can mean another account, so every answer, the holder's included, is dropped rather than carried over to the new form, as in the Corpay flow.
     * A page opened from the confirmation page leaves edit mode, since confirming there again would show a form with every answer gone.
     */
    const startOverWithCurrency = (currency: string) => {
        // One write, since a pick from the confirmation page replaces the screen, and a screen that opened on an empty draft would put the server's currency back
        replaceDraftValues(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM, {[CURRENCY_INPUT_ID]: currency});
        clearSensitiveAnswers(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM);
        setFormStartCount((count) => count + 1);
        getWiseBankAccountFields(selectedCountry, currency);
        if (isEditing && subPage) {
            Navigation.navigate(ROUTES.SETTINGS_ADD_BANK_ACCOUNT.getRoute(backTo, subPage), {forceReplace: true});
        }
    };

    const refreshForm = (inputID: string, value: FormValue, otherAnswers?: DynamicFormValues) => {
        // The draft this render read still holds the currency from before the pick, so picking the same currency again keeps the answers
        if (inputID === CURRENCY_INPUT_ID && typeof value === 'string' && value !== getAnswerCurrency(draftValues ?? {})) {
            startOverWithCurrency(value);
            return;
        }
        // The answers a change clears, such as the zip of the old country, are cleared in the draft too, so Try again, which reads the draft, does not send them back
        const clearedKeys = getClearedAnswerKeys(otherAnswers);
        if (clearedKeys.length > 0) {
            setDraftValues(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM, Object.fromEntries(clearedKeys.map((key) => [key, ''])));
        }
        const answers = getRefreshAnswers(getCurrentSchemaAnswers(schema, draftValues), inputID, value, otherAnswers);
        getWiseBankAccountFields(selectedCountry, getAnswerCurrency(answers), answers);
    };

    // The draft holds every pick, so the retry works from any page or screen, including one opened after the failure, and sends what the user has answered since.
    // A new currency left only the currency in the draft, so its retry asks for that currency's form again.
    const retryRefresh = () => {
        const failedErrors = wiseBankAccountFields?.errors;
        if (!failedErrors || retriedErrorsRef.current === failedErrors) {
            return;
        }
        retriedErrorsRef.current = failedErrors;
        // An empty answer is one the user has not given or one a change cleared, and the refresh leaves a cleared one out, so none is sent
        const answers = Object.fromEntries(Object.entries(getCurrentSchemaAnswers(schema, draftValues)).filter(([, answer]) => answer !== ''));
        getWiseBankAccountFields(selectedCountry, getAnswerCurrency(answers), answers);
    };

    // The flow keeps the answers when nothing is sent, so the user can tick the terms and confirm again. The tick itself is not sent, as in the Corpay flow.
    const submitForm = (answers: DynamicFormValues) => {
        if (!hasAcceptedTerms) {
            setShouldShowTermsError(true);
            return;
        }
        saveWiseNameCheckedAnswers(currentAnswers);
        createWiseBankAccount(selectedCountry, getAnswerCurrency(answers), answers, !!verificationOfPayee?.canConfirm);
    };

    const toggleTerms = (isChecked?: boolean) => {
        setHasAcceptedTerms(!!isChecked);
        setShouldShowTermsError(false);
    };

    // Only the first form takes the whole screen. A refresh keeps the form mounted, so the page keeps what the user typed and shows its progress in place.
    if (wiseBankAccountFields?.isLoading && !schema) {
        return (
            <FullScreenLoadingIndicator
                shouldUseGoBackButton
                onGoBack={leaveFlow}
            />
        );
    }

    // The form state is saved on the device, while the form is only kept in memory. A success left behind by a reload shows the country list instead.
    if (hasSuccessThisVisit && schema) {
        return <WiseBankAccountAdded onContinue={finishFlow} />;
    }

    if (schema) {
        return (
            <DynamicFormFlow
                key={formStartCount}
                schema={schema}
                formID={ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM}
                headerTitle={translate('bankAccount.addBankAccount')}
                confirmationTitle={translate('addPersonalBankAccount.confirmationStepHeader')}
                confirmationSubtitle={translate('addPersonalBankAccount.confirmationStepSubHeader')}
                testID="WiseDepositAccountContent"
                buildRoute={(pageName, action) => ROUTES.SETTINGS_ADD_BANK_ACCOUNT.getRoute(backTo, pageName, action)}
                currency={wiseBankAccountFields.currency}
                onRefreshRequirements={refreshForm}
                onSubmit={submitForm}
                isSubmitting={!!formState?.isLoading}
                submitError={getLatestErrorMessage(formState)}
                submitFieldError={nameCheckError}
                fieldHint={nameCheckHint}
                isRefreshingRequirements={!!wiseBankAccountFields.isLoading}
                refreshError={errorMessage}
                onRetryRefresh={retryRefresh}
                onBack={returnToCountryList}
            >
                <CheckboxWithLabel
                    value={hasAcceptedTerms}
                    onInputChange={toggleTerms}
                    accessibilityLabel={`${translate('common.iAcceptThe')} ${translate('common.addCardTermsOfService')}`}
                    LabelComponent={TermsOfServiceLabel}
                    errorText={shouldShowTermsError ? translate('common.error.acceptTerms') : undefined}
                />
            </DynamicFormFlow>
        );
    }

    return (
        <ScreenWrapper
            shouldEnableMaxHeight
            testID="WiseDepositAccountContent"
        >
            <Header>
                <Header.BackButton onPress={leaveFlow} />
                <Header.Title title={translate('bankAccount.addBankAccount')} />
            </Header>
            {!!errorMessage && (
                <DotIndicatorMessage
                    style={[styles.mh5, styles.mb3]}
                    type="error"
                    messages={{error: errorMessage}}
                />
            )}
            <CountrySelectionList
                selectedCountry={selectedCountry}
                countries={COUNTRIES}
                onCountrySelected={setSelectedCountry}
                onConfirm={confirmCountry}
                isLoading={isCheckingABAWorkspace}
            />
        </ScreenWrapper>
    );
}

export default WiseDepositAccountContent;
