import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import type {LocalizedTranslate} from '@components/LocaleContextProvider';
import type {OnfidoDataWithApplicantID} from '@components/Onfido/types';

import * as API from '@libs/API';
import type {
    AddPersonalBankAccountParams,
    BankAccountHandlePlaidErrorParams,
    ConnectBankAccountParams,
    CreateCollectOnlyDepositAccountParams,
    CreateDepositABAAccountParams,
    CreateTestBankAccountParams,
    CreateWithdrawalABAAccountParams,
    DeletePaymentBankAccountParams,
    LinkPlaidToBankAccountParams,
    EnableGlobalReimbursementsForUSDBankAccountParams,
    FinishCorpayBankAccountOnboardingParams,
    OpenReimbursementAccountPageParams,
    ResendFailedValidationAmountsParams,
    SaveCorpayOnboardingBeneficialOwnerParams,
    SendReminderForCorpaySignerInformationParams,
    ShareBankAccountAndSetPayerParams,
    ShareBankAccountParams,
    UnshareBankAccountParams,
    UpdateBankAccountParams,
    UpdatePersonalBankAccountInfoParams,
    UploadUserKYBDocsParams,
    ValidateBankAccountWithTransactionsParams,
    VerifyIdentityForBankAccountParams,
} from '@libs/API/parameters';
import type AskForCorpaySignerInformationParams from '@libs/API/parameters/AskForCorpaySignerInformationParams';
import type CreateWiseBankAccountParams from '@libs/API/parameters/CreateWiseBankAccountParams';
import type GetWiseBankAccountFieldsParams from '@libs/API/parameters/GetWiseBankAccountFieldsParams';
import type {SaveCorpayOnboardingCompanyDetails} from '@libs/API/parameters/SaveCorpayOnboardingCompanyDetailsParams';
import type SaveCorpayOnboardingDirectorInformationParams from '@libs/API/parameters/SaveCorpayOnboardingDirectorInformationParams';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import * as NetworkStore from '@libs/Network/NetworkStore';
import type {MemberForList} from '@libs/OptionsListUtils';
import {getFormattedStreet} from '@libs/PersonalDetailsUtils';
import {buildOptimisticAddCommentReportAction} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import type {Country} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type {InternationalBankAccountForm, PersonalBankAccountForm} from '@src/types/form';
import type {ACHContractStepProps, BeneficialOwnersStepProps, CompanyStepProps, ReimbursementAccountForm, RequestorStepProps} from '@src/types/form/ReimbursementAccountForm';
import type {BankAccountList, InitiatingBankAccountUnlock, LastPaymentMethod, LastPaymentMethodType, PersonalBankAccount} from '@src/types/onyx';
import type {BankAccountAdditionalData} from '@src/types/onyx/BankAccount';
import type PlaidBankAccount from '@src/types/onyx/PlaidBankAccount';
import type {BankAccountStep, ReimbursementAccountStep, ReimbursementAccountSubStep} from '@src/types/onyx/ReimbursementAccount';
import type {AnyOnyxData, OnyxData} from '@src/types/onyx/Request';

import type {OnyxEntry, OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import getMakeDefaultPaymentOnyxData from './getMakeDefaultPaymentOnyxData';
import {setBankAccountSubStep} from './ReimbursementAccount';

/** Loads the reimbursement countries of the user's policies, which decide whether to collect local or wire details. */
function openDepositAccountSetup() {
    API.read(READ_COMMANDS.OPEN_DEPOSIT_ACCOUNT_SETUP, null, {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.SET,
                key: ONYXKEYS.RAM_ONLY_IS_LOADING_DEPOSIT_ACCOUNT_SETUP,
                value: true,
            },
        ],
        finallyData: [
            {
                onyxMethod: Onyx.METHOD.SET,
                key: ONYXKEYS.RAM_ONLY_IS_LOADING_DEPOSIT_ACCOUNT_SETUP,
                value: false,
            },
        ],
    });
}

/** Creates a deposit account Expensify never pays to - the employer exports the details and reimburses elsewhere. */
function createCollectOnlyDepositAccount(parameters: CreateCollectOnlyDepositAccountParams) {
    const onyxData: OnyxData<typeof ONYXKEYS.PERSONAL_BANK_ACCOUNT> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.PERSONAL_BANK_ACCOUNT,
                value: {isLoading: true, errors: null, shouldShowSuccess: false},
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.PERSONAL_BANK_ACCOUNT,
                value: {shouldShowSuccess: true},
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.PERSONAL_BANK_ACCOUNT,
                // Key 0 so a server-sent error always sorts newer than this fallback, even with device clock skew
                value: {errors: getMicroSecondOnyxErrorWithTranslationKey('walletPage.addBankAccountFailure', 0)},
            },
        ],
        finallyData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.PERSONAL_BANK_ACCOUNT,
                value: {isLoading: false},
            },
        ],
    };

    API.write(WRITE_COMMANDS.CREATE_COLLECT_ONLY_DEPOSIT_ACCOUNT, parameters, onyxData);
}

/** Creates an ABA withdrawal account. */
function createWithdrawalABAAccount(parameters: CreateWithdrawalABAAccountParams) {
    const onyxData: OnyxData<typeof ONYXKEYS.FORMS.ABA_WITHDRAWAL_ACCOUNT_FORM | typeof ONYXKEYS.FORMS.ABA_WITHDRAWAL_ACCOUNT_FORM_DRAFT> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.FORMS.ABA_WITHDRAWAL_ACCOUNT_FORM,
                value: {isLoading: true, errors: null},
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.FORMS.ABA_WITHDRAWAL_ACCOUNT_FORM,
                value: {isLoading: false, isSuccess: true},
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: ONYXKEYS.FORMS.ABA_WITHDRAWAL_ACCOUNT_FORM_DRAFT,
                value: null,
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.FORMS.ABA_WITHDRAWAL_ACCOUNT_FORM,
                // Key 0 so a server-sent error always sorts newer than this fallback, even with device clock skew
                value: {isLoading: false, isSuccess: false, errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage', 0)},
            },
        ],
    };

    API.write(WRITE_COMMANDS.CREATE_WITHDRAWAL_ABA_ACCOUNT, parameters, onyxData);
}

/** Clears the result of the last attempt to create an ABA withdrawal account, so the form starts fresh. */
function clearCreateWithdrawalABAAccount() {
    Onyx.merge(ONYXKEYS.FORMS.ABA_WITHDRAWAL_ACCOUNT_FORM, {isSuccess: null, errors: null});
}

/** Creates an AU deposit account. */
function createDepositABAAccount(parameters: CreateDepositABAAccountParams) {
    const onyxData: OnyxData<typeof ONYXKEYS.FORMS.ABA_DEPOSIT_ACCOUNT_FORM | typeof ONYXKEYS.FORMS.ABA_DEPOSIT_ACCOUNT_FORM_DRAFT> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.FORMS.ABA_DEPOSIT_ACCOUNT_FORM,
                value: {isLoading: true, errors: null},
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.FORMS.ABA_DEPOSIT_ACCOUNT_FORM,
                value: {isLoading: false, isSuccess: true},
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: ONYXKEYS.FORMS.ABA_DEPOSIT_ACCOUNT_FORM_DRAFT,
                value: null,
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.FORMS.ABA_DEPOSIT_ACCOUNT_FORM,
                // Key 0 so a server-sent error always sorts newer than this fallback, even with device clock skew
                value: {isLoading: false, isSuccess: false, errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage', 0)},
            },
        ],
    };

    API.write(WRITE_COMMANDS.CREATE_DEPOSIT_ABA_ACCOUNT, parameters, onyxData);
}

function clearCreateDepositABAAccount() {
    Onyx.merge(ONYXKEYS.FORMS.ABA_DEPOSIT_ACCOUNT_FORM, {isSuccess: null, errors: null});
}

export {
    goToWithdrawalAccountSetupStep,
    resetUSDBankAccount,
    resetNonUSDBankAccount,
    hideBankAccountErrors,
    setBankAccountSubStep,
    updateReimbursementAccountDraft,
    requestResetBankAccount,
    cancelResetBankAccount,
} from './ReimbursementAccount';
export {openPlaidBankAccountSelector, openPlaidBankLogin} from './Plaid';
export {openOnfidoFlow, answerQuestionsForWallet, verifyIdentity, acceptWalletTerms} from './Wallet';

let bankAccountList: OnyxEntry<BankAccountList>;

Onyx.connectWithoutView({
    key: ONYXKEYS.BANK_ACCOUNT_LIST,
    callback: (value) => (bankAccountList = value),
});

type AccountFormValues = typeof ONYXKEYS.FORMS.PERSONAL_BANK_ACCOUNT_FORM | typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM;

type OpenPersonalBankAccountSetupViewProps = {
    /** The reportID of the report to redirect to once the flow is finished */
    exitReportID?: string;

    /** The policyID of the policy to set the bank account on */
    policyID?: string;

    source?: string;
    shouldSetUpUSBankAccount?: boolean;
    isUserValidated?: boolean;

    /** Route to navigate to after adding a bank account when the KYC flow should continue */
    onSuccessFallbackRoute?: Route;
};

type VBBAOnyxKey =
    | typeof ONYXKEYS.REIMBURSEMENT_ACCOUNT
    | typeof ONYXKEYS.NVP_LAST_PAYMENT_METHOD
    | typeof ONYXKEYS.ONFIDO_TOKEN
    | typeof ONYXKEYS.ONFIDO_APPLICANT_ID
    | typeof ONYXKEYS.RAM_ONLY_PLAID_LINK_TOKEN;

function clearPlaid(): Promise<void | void[]> {
    Onyx.set(ONYXKEYS.RAM_ONLY_PLAID_LINK_TOKEN, '');
    Onyx.set(ONYXKEYS.PLAID_CURRENT_EVENT, null);
    return Onyx.set(ONYXKEYS.PLAID_DATA, CONST.PLAID.DEFAULT_DATA);
}

function clearInternationalBankAccount() {
    return clearPlaid()
        .then(() => Onyx.set(ONYXKEYS.CORPAY_FIELDS, null))
        .then(() => Onyx.set(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM_DRAFT, null));
}

function openPlaidView() {
    clearPlaid().then(() => setBankAccountSubStep(CONST.BANK_ACCOUNT.SETUP_TYPE.PLAID));
}

function setPlaidEvent(eventName: string | null) {
    Onyx.set(ONYXKEYS.PLAID_CURRENT_EVENT, eventName);
}

/**
 * Opens the personal bank account setup flow and resets PERSONAL_BANK_ACCOUNT state before navigation.
 * Any existing PERSONAL_BANK_ACCOUNT data is fully replaced with only the fields passed to this function,
 * so callers that pass no parameters (e.g. Wallet > Add bank account) clear all existing data including
 * a leftover onSuccessFallbackRoute from a previous flow.
 */
function openPersonalBankAccountSetupView({
    exitReportID,
    policyID,
    source,
    shouldSetUpUSBankAccount = false,
    isUserValidated = true,
    onSuccessFallbackRoute,
}: OpenPersonalBankAccountSetupViewProps) {
    clearInternationalBankAccount().then(() => {
        const personalBankAccountState: Partial<PersonalBankAccount> = {};

        if (exitReportID) {
            personalBankAccountState.exitReportID = exitReportID;
        }
        if (policyID) {
            personalBankAccountState.policyID = policyID;
        }
        if (source) {
            personalBankAccountState.source = source;
        }
        if (onSuccessFallbackRoute) {
            personalBankAccountState.onSuccessFallbackRoute = onSuccessFallbackRoute;
        }

        // Use set instead of merge so each new flow starts with only the fields we explicitly pass, not leftover fields from a previous flow.
        Onyx.set(ONYXKEYS.PERSONAL_BANK_ACCOUNT, Object.keys(personalBankAccountState).length > 0 ? personalBankAccountState : null);
        Onyx.set(ONYXKEYS.FORMS.PERSONAL_BANK_ACCOUNT_FORM_DRAFT, null);
        Onyx.set(ONYXKEYS.FORMS.HOME_ADDRESS_FORM_DRAFT, null);

        if (!isUserValidated) {
            // This flow always adds a personal deposit account, so the purpose screen is skipped once the account is validated.
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.ADD_BANK_ACCOUNT_VERIFY_ACCOUNT.getRoute(true, shouldSetUpUSBankAccount)));
            return;
        }
        if (shouldSetUpUSBankAccount) {
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.ADD_US_BANK_ACCOUNT.getRoute()));
            return;
        }
        Navigation.navigate(ROUTES.SETTINGS_ADD_BANK_ACCOUNT.getRoute(Navigation.getActiveRoute()));
    });
}

/**
 * Open the personal bank account setup flow using Plaid, with an optional exitReportID to redirect to once the flow is finished.
 */
function openPersonalBankAccountSetupWithPlaid(exitReportID?: string) {
    clearPlaid().then(() => {
        if (exitReportID) {
            Onyx.merge(ONYXKEYS.PERSONAL_BANK_ACCOUNT, {exitReportID});
        }
        Onyx.merge(ONYXKEYS.FORMS.PERSONAL_BANK_ACCOUNT_FORM_DRAFT, {setupType: CONST.BANK_ACCOUNT.SETUP_TYPE.PLAID});
    });
}

function clearPersonalBankAccountSetupType() {
    Onyx.merge(ONYXKEYS.FORMS.PERSONAL_BANK_ACCOUNT_FORM_DRAFT, {setupType: null});
}

function clearPersonalBankAccountErrors() {
    Onyx.merge(ONYXKEYS.PERSONAL_BANK_ACCOUNT, {errors: null, updateError: null});
}

type PersonalBankAccountUpdateData = Pick<
    PersonalBankAccountForm,
    'legalFirstName' | 'legalLastName' | 'addressStreet' | 'addressStreet2' | 'addressCity' | 'addressState' | 'addressZipCode' | 'phoneNumber'
>;

function updatePersonalBankAccountInfo(bankAccountID: number, accountData: PersonalBankAccountUpdateData) {
    // The BE concatenates addressStreet2 into addressStreet with a newline, so mirror that here to match the stored value.
    const formattedStreet = getFormattedStreet(accountData.addressStreet, accountData.addressStreet2);

    const bankAccountKey = String(bankAccountID);
    const prevData = bankAccountList?.[bankAccountKey]?.accountData?.additionalData;

    type AdditionalDataFields = Pick<BankAccountAdditionalData, 'firstName' | 'lastName' | 'addressStreet' | 'addressCity' | 'addressState' | 'addressZipCode' | 'companyPhone'>;

    // BE stores the update into additionalData.firstName / additionalData.lastName (OldDot field names).
    const additionalDataUpdate: AdditionalDataFields = {
        firstName: accountData.legalFirstName,
        lastName: accountData.legalLastName,
        addressStreet: formattedStreet,
        addressCity: accountData.addressCity,
        addressState: accountData.addressState,
        addressZipCode: accountData.addressZipCode,
        companyPhone: accountData.phoneNumber,
    };

    const parameters: UpdatePersonalBankAccountInfoParams = {
        bankAccountID,
        companyPhone: accountData.phoneNumber,
        legalFirstName: accountData.legalFirstName,
        legalLastName: accountData.legalLastName,
        addressStreet: accountData.addressStreet,
        addressStreet2: accountData.addressStreet2 ?? '',
        addressCity: accountData.addressCity,
        addressState: accountData.addressState,
        addressZip: accountData.addressZipCode,
    };

    const onyxData: OnyxData<typeof ONYXKEYS.PERSONAL_BANK_ACCOUNT | typeof ONYXKEYS.BANK_ACCOUNT_LIST | typeof ONYXKEYS.FORMS.HOME_ADDRESS_FORM> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.PERSONAL_BANK_ACCOUNT,
                value: {
                    isLoading: true,
                    errors: null,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.FORMS.HOME_ADDRESS_FORM,
                value: {
                    isLoading: true,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.BANK_ACCOUNT_LIST,
                value: {
                    [bankAccountKey]: {
                        accountData: {
                            additionalData: additionalDataUpdate,
                        },
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.PERSONAL_BANK_ACCOUNT,
                value: {
                    isLoading: false,
                    errors: null,
                    updateError: null,
                    shouldShowSuccess: true,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.FORMS.HOME_ADDRESS_FORM,
                value: {
                    isLoading: false,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.PERSONAL_BANK_ACCOUNT,
                value: {
                    isLoading: false,
                    errors: null,
                    updateError: 'addPersonalBankAccount.updatePersonalInfoFailure',
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.FORMS.HOME_ADDRESS_FORM,
                value: {
                    isLoading: false,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.BANK_ACCOUNT_LIST,
                value: {
                    [bankAccountKey]: {
                        accountData: {
                            additionalData: {
                                firstName: prevData?.firstName ?? null,
                                lastName: prevData?.lastName ?? null,
                                addressStreet: prevData?.addressStreet ?? null,
                                addressCity: prevData?.addressCity ?? null,
                                addressState: prevData?.addressState ?? null,
                                addressZipCode: prevData?.addressZipCode ?? null,
                                companyPhone: prevData?.companyPhone ?? null,
                            },
                        },
                    },
                },
            },
        ],
    };

    API.write(WRITE_COMMANDS.UPDATE_PERSONAL_BANK_ACCOUNT_INFO, parameters, onyxData);
}

/**
 * Whether after adding a bank account we should continue with the KYC flow. If so, we must specify the fallback route.
 */
function setPersonalBankAccountContinueKYCOnSuccess(onSuccessFallbackRoute: Route) {
    Onyx.merge(ONYXKEYS.PERSONAL_BANK_ACCOUNT, {onSuccessFallbackRoute});
}

/**
 * Clears personal bank account state, Plaid data, and the form draft.
 * Pass `preservedData` to retain specific fields (e.g. onSuccessFallbackRoute) across the reset.
 */
function clearPersonalBankAccount(preservedData?: Partial<PersonalBankAccount>) {
    clearPlaid();
    Onyx.set(ONYXKEYS.PERSONAL_BANK_ACCOUNT, preservedData ?? null);
    Onyx.set(ONYXKEYS.FORMS.PERSONAL_BANK_ACCOUNT_FORM_DRAFT, null);
    clearPersonalBankAccountSetupType();
}

/** Clears everything the personal bank account flows keep while open, including the address draft their address step saves */
function clearPersonalBankAccountFlow() {
    clearPersonalBankAccount();
    Onyx.set(ONYXKEYS.FORMS.HOME_ADDRESS_FORM_DRAFT, null);
}

function setUnconfirmedPersonalBankAccountEdit(inputID: string, value: unknown) {
    Onyx.merge(ONYXKEYS.PERSONAL_BANK_ACCOUNT, {unconfirmedEdits: {[inputID]: value}});
}

function clearUnconfirmedPersonalBankAccountEdits() {
    Onyx.merge(ONYXKEYS.PERSONAL_BANK_ACCOUNT, {unconfirmedEdits: null});
}

/** Resets state and seeds drafts via Onyx.set to avoid set/merge races. */
function resetPersonalBankAccountForUpdate(bankAccountID: number, initialPersonalInfo: Partial<PersonalBankAccountForm>) {
    clearPlaid();
    Onyx.set(ONYXKEYS.PERSONAL_BANK_ACCOUNT, {bankAccountID, initialPersonalInfo});
    Onyx.set(ONYXKEYS.FORMS.PERSONAL_BANK_ACCOUNT_FORM_DRAFT, initialPersonalInfo);
    Onyx.set(ONYXKEYS.FORMS.HOME_ADDRESS_FORM_DRAFT, {
        addressLine1: initialPersonalInfo.addressStreet,
        addressLine2: initialPersonalInfo.addressStreet2,
        city: initialPersonalInfo.addressCity,
        state: initialPersonalInfo.addressState,
        zipPostCode: initialPersonalInfo.addressZipCode,
        country: CONST.COUNTRY.US,
    });
}

function clearOnfidoToken() {
    Onyx.merge(ONYXKEYS.ONFIDO_TOKEN, '');
    Onyx.merge(ONYXKEYS.ONFIDO_APPLICANT_ID, '');
}

function updateAddPersonalBankAccountDraft(bankData: Partial<PersonalBankAccountForm>) {
    Onyx.merge(ONYXKEYS.FORMS.PERSONAL_BANK_ACCOUNT_FORM_DRAFT, bankData);
}

/**
 * Helper method to build the Onyx data required during setup of a Verified Business Bank Account
 */
function getVBBADataForOnyx(currentStep?: BankAccountStep, shouldShowLoading = true): OnyxData<VBBAOnyxKey> {
    const failureData: Array<OnyxUpdate<VBBAOnyxKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
            value: {
                isLoading: false,
                errors: getMicroSecondOnyxErrorWithTranslationKey('walletPage.addBankAccountFailure'),
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.RAM_ONLY_PLAID_LINK_TOKEN,
            value: null,
        },
    ];
    if (currentStep !== CONST.BANK_ACCOUNT.STEP.REQUESTOR) {
        failureData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.ONFIDO_TOKEN,
            value: null,
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.ONFIDO_APPLICANT_ID,
            value: null,
        });
    }

    return {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isLoading: shouldShowLoading,
                    errors: null,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isLoading: false,
                    errors: null,
                    // When setting up a bank account, we save the draft form values in Onyx.
                    // When we update the information for a step, the value of some fields that are returned from the API
                    // can be different from the value that we stored as the draft in Onyx (i.e. the phone number is formatted).
                    // This is why we store the current step used to call the API in order to update the corresponding draft data in Onyx.
                    // If currentStep is undefined that means this step don't need to update the data of the draft in Onyx.
                    draftStep: currentStep,
                },
            },
        ],
        failureData,
    };
}

function addBusinessWebsiteForDraft(websiteUrl: string) {
    Onyx.merge(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM_DRAFT, {website: websiteUrl});
}

/**
 * Get the Onyx data required to set the last used payment method to VBBA for a given policyID
 */
function getOnyxDataForConnectingVBBAAndLastPaymentMethod(policyID?: string, lastPaymentMethod?: LastPaymentMethodType | string): OnyxData<VBBAOnyxKey> {
    const onyxData = getVBBADataForOnyx();
    const lastUsedPaymentMethod = typeof lastPaymentMethod === 'string' ? lastPaymentMethod : lastPaymentMethod?.expense?.name;

    if (!lastUsedPaymentMethod && policyID) {
        onyxData.successData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_LAST_PAYMENT_METHOD,
            value: {
                [policyID]: {
                    expense: {
                        name: CONST.IOU.PAYMENT_TYPE.VBBA,
                    },
                    lastUsed: {
                        name: CONST.IOU.PAYMENT_TYPE.VBBA,
                    },
                },
            },
        });
    }

    return onyxData;
}

/**
 * Submit Bank Account step with Plaid data so php can perform some checks.
 *
 * @returns whether a backend request was started. Callers use this to know if they should wait for the
 * request to settle before navigating, since the new Chase flow switches to manual entry without any request.
 */
function connectBankAccountWithPlaid(bankAccountID: number, selectedPlaidBankAccount: PlaidBankAccount, policyID: string | undefined): boolean {
    const isChaseBank = selectedPlaidBankAccount.bankName?.toLowerCase() === CONST.BANK_NAMES.CHASE;
    if (bankAccountID === CONST.DEFAULT_NUMBER_ID && isChaseBank) {
        Onyx.merge(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {
            achData: {
                currentStep: CONST.BANK_ACCOUNT.STEP.BANK_ACCOUNT,
                subStep: CONST.BANK_ACCOUNT.SETUP_TYPE.MANUAL,
            },
            errors: null,
        });
        Onyx.merge(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM_DRAFT, {
            accountNumber: '',
            routingNumber: '',
        });
        return false;
    }

    const parameters: ConnectBankAccountParams = {
        bankAccountID: !Number.isNaN(bankAccountID) ? bankAccountID : CONST.DEFAULT_NUMBER_ID,
        routingNumber: selectedPlaidBankAccount.routingNumber,
        accountNumber: selectedPlaidBankAccount.accountNumber,
        bank: selectedPlaidBankAccount.bankName,
        plaidAccountID: selectedPlaidBankAccount.plaidAccountID,
        plaidAccessToken: selectedPlaidBankAccount.plaidAccessToken,
        plaidMask: selectedPlaidBankAccount.mask,
        isSavings: selectedPlaidBankAccount.isSavings,
        policyID,
    };

    API.write(WRITE_COMMANDS.CONNECT_BANK_ACCOUNT_WITH_PLAID, parameters, getVBBADataForOnyx());
    return true;
}

/**
 * Link (or re-link/fix) an existing verified Business Bank Account to Plaid.
 */
function linkPlaidToBankAccount(bankAccountID: number, publicToken: string) {
    const parameters: LinkPlaidToBankAccountParams = {bankAccountID, publicToken};

    const onyxData: OnyxData<typeof ONYXKEYS.BANK_ACCOUNT_LIST> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.BANK_ACCOUNT_LIST,
                value: {[bankAccountID]: {isLoading: true, errors: null, errorFields: {[CONST.BANK_ACCOUNT.PLAID_WRONG_ACCOUNT_ERROR_FIELD]: null}}},
            },
        ],
        finallyData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.BANK_ACCOUNT_LIST,
                value: {[bankAccountID]: {isLoading: false}},
            },
        ],
    };

    API.write(WRITE_COMMANDS.LINK_PLAID_TO_BANK_ACCOUNT, parameters, onyxData);
}

function clearLinkPlaidBankAccountErrors(bankAccountID: number) {
    return Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {
        [bankAccountID]: {isLoading: false, errors: null, errorFields: {[CONST.BANK_ACCOUNT.PLAID_WRONG_ACCOUNT_ERROR_FIELD]: null}},
    });
}

function addPersonalBankAccount(
    account: Partial<PlaidBankAccount & PersonalBankAccountForm>,
    personalPolicyID: string | undefined,
    {
        policyID,
        source,
        lastPaymentMethod,
        validateCode,
    }: {
        policyID?: string;
        source?: string;
        lastPaymentMethod?: LastPaymentMethodType | string | undefined;
        validateCode?: string;
    } = {},
) {
    const parameters: AddPersonalBankAccountParams = {
        addressName: account?.setupType === CONST.BANK_ACCOUNT.SETUP_TYPE.MANUAL ? `${account?.legalFirstName} ${account?.legalLastName}` : account.addressName,
        routingNumber: account?.routingNumber,
        accountNumber: account?.accountNumber,
        isSavings: account.isSavings ?? false,
        setupType: account?.setupType,
        bank: account?.bankName,
        plaidAccountID: account?.plaidAccountID,
        plaidAccessToken: account?.plaidAccessToken,
        phoneNumber: account?.phoneNumber,
        legalFirstName: account?.legalFirstName,
        legalLastName: account?.legalLastName,
        addressStreet: account?.addressStreet,
        addressStreet2: account?.addressStreet2 ?? '',
        addressCity: account?.addressCity,
        addressState: account?.addressState,
        addressZip: account?.addressZipCode,
        addressCountry: account?.country,
        confirmedOwnershipDetails: account?.confirmedOwnershipDetails,
    };
    if (policyID) {
        parameters.policyID = policyID;
    }
    if (source) {
        parameters.source = source;
    }
    if (validateCode) {
        parameters.validateCode = validateCode;
    }

    const onyxData: OnyxData<typeof ONYXKEYS.PERSONAL_BANK_ACCOUNT | typeof ONYXKEYS.USER_WALLET | typeof ONYXKEYS.NVP_LAST_PAYMENT_METHOD> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.PERSONAL_BANK_ACCOUNT,
                value: {
                    isLoading: true,
                    errors: null,
                    plaidAccountID: account.plaidAccountID,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.PERSONAL_BANK_ACCOUNT,
                value: {
                    isLoading: false,
                    errors: null,
                    shouldShowSuccess: true,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.USER_WALLET,
                value: {
                    currentStep: CONST.WALLET.STEP.ADDITIONAL_DETAILS,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.PERSONAL_BANK_ACCOUNT,
                value: {
                    isLoading: false,
                    // Key 0 so a server-sent error always sorts newer than this fallback, even with device clock skew
                    errors: getMicroSecondOnyxErrorWithTranslationKey('walletPage.addBankAccountFailure', 0),
                },
            },
        ],
    };

    if (personalPolicyID && !lastPaymentMethod) {
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_LAST_PAYMENT_METHOD,
            value: {
                [personalPolicyID]: {
                    iou: {
                        name: CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
                    },
                    lastUsed: {
                        name: CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
                    },
                },
            },
        });
        onyxData.successData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_LAST_PAYMENT_METHOD,
            value: {
                [personalPolicyID]: {
                    iou: {
                        name: CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
                    },
                    lastUsed: {
                        name: CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
                    },
                },
            },
        });
        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_LAST_PAYMENT_METHOD,
            value: {
                [personalPolicyID]: null,
            },
        });
    }

    API.write(WRITE_COMMANDS.ADD_PERSONAL_BANK_ACCOUNT, parameters, onyxData);
}

function createTestBankAccount(type: CreateTestBankAccountParams['type']) {
    const parameters: CreateTestBankAccountParams = {type};

    API.write(WRITE_COMMANDS.CREATE_TEST_BANK_ACCOUNT, parameters);
}

function deletePaymentBankAccount(
    bankAccountID: number,
    personalPolicyID: string | undefined,
    lastUsedPaymentMethods?: LastPaymentMethod,
    bankAccount?: OnyxEntry<PersonalBankAccount>,
    newBankAccountID?: number,
) {
    const parameters: DeletePaymentBankAccountParams = {bankAccountID};

    const bankAccountFailureData = {
        ...bankAccount,
        errors: getMicroSecondOnyxErrorWithTranslationKey('bankAccount.error.deletePaymentBankAccount'),
        pendingAction: null,
    };

    const onyxData: OnyxData<typeof ONYXKEYS.BANK_ACCOUNT_LIST | typeof ONYXKEYS.NVP_LAST_PAYMENT_METHOD | typeof ONYXKEYS.USER_WALLET | typeof ONYXKEYS.FUND_LIST> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.BANK_ACCOUNT_LIST}`,
                value: {[bankAccountID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}},
            },
        ],

        // Sometimes pusher updates aren't received when we close the App while still offline,
        // so we are setting the bankAccount to null here to ensure that it gets cleared out once we come back online.
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.BANK_ACCOUNT_LIST}`,
                value: {[bankAccountID]: null},
            },
        ],

        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.BANK_ACCOUNT_LIST}`,
                value: {
                    [bankAccountID]: bankAccountFailureData,
                },
            },
        ],
    };

    if (newBankAccountID) {
        const newDefaultPaymentMethodOnyxData = getMakeDefaultPaymentOnyxData(newBankAccountID);
        onyxData.optimisticData?.push(...newDefaultPaymentMethodOnyxData);
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.BANK_ACCOUNT_LIST,
            value: {
                [newBankAccountID]: {
                    isDefault: true,
                },
            },
        });
        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.USER_WALLET,
            value: {
                walletLinkedAccountID: bankAccountID,
                walletLinkedAccountType: CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT,
            },
        });
        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.BANK_ACCOUNT_LIST,
            value: {
                [newBankAccountID]: {
                    isDefault: false,
                },
            },
        });
    }
    for (const paymentMethodID of Object.keys(lastUsedPaymentMethods ?? {})) {
        const lastUsedPaymentMethod = lastUsedPaymentMethods?.[paymentMethodID];

        if (typeof lastUsedPaymentMethod === 'string' || !lastUsedPaymentMethod) {
            continue;
        }

        if (personalPolicyID === paymentMethodID && lastUsedPaymentMethod.iou?.name === CONST.IOU.PAYMENT_TYPE.EXPENSIFY) {
            const revertedLastUsedPaymentMethod = lastUsedPaymentMethod.lastUsed?.name !== CONST.IOU.PAYMENT_TYPE.EXPENSIFY ? lastUsedPaymentMethod.lastUsed?.name : null;

            onyxData.successData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.NVP_LAST_PAYMENT_METHOD,
                value: {
                    [personalPolicyID]: {
                        iou: {
                            name: revertedLastUsedPaymentMethod,
                            bankAccountID: null,
                        },
                        ...(!revertedLastUsedPaymentMethod ? {lastUsed: {name: null, bankAccountID: null}} : {}),
                    },
                },
            });

            onyxData.failureData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.NVP_LAST_PAYMENT_METHOD,
                value: {
                    [personalPolicyID]: {
                        expense: {
                            name: lastUsedPaymentMethod.iou?.name,
                            bankAccountID: lastUsedPaymentMethod.iou?.bankAccountID,
                        },
                        lastUsed: {
                            name: lastUsedPaymentMethod.lastUsed?.name,
                            bankAccountID: lastUsedPaymentMethod.lastUsed?.bankAccountID,
                        },
                    },
                },
            });
        }

        if (lastUsedPaymentMethod?.expense?.name === CONST.IOU.PAYMENT_TYPE.VBBA) {
            const revertedLastUsedPaymentMethod = lastUsedPaymentMethod.lastUsed.name !== CONST.IOU.PAYMENT_TYPE.VBBA ? lastUsedPaymentMethod.lastUsed.name : null;

            onyxData.successData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.NVP_LAST_PAYMENT_METHOD,
                value: {
                    [paymentMethodID]: {
                        expense: {
                            name: revertedLastUsedPaymentMethod,
                            bankAccountID: null,
                        },
                        ...(!revertedLastUsedPaymentMethod ? {lastUsed: {name: null, bankAccountID: null}} : {}),
                    },
                },
            });

            onyxData.failureData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.NVP_LAST_PAYMENT_METHOD,
                value: {
                    [paymentMethodID]: {
                        expense: {
                            name: lastUsedPaymentMethod.expense?.name,
                            bankAccountID: lastUsedPaymentMethod.expense?.bankAccountID,
                        },
                        lastUsed: {
                            name: lastUsedPaymentMethod.lastUsed?.name,
                            bankAccountID: lastUsedPaymentMethod.lastUsed?.bankAccountID,
                        },
                    },
                },
            });
        }
    }

    API.write(WRITE_COMMANDS.DELETE_PAYMENT_BANK_ACCOUNT, parameters, onyxData);
}

/**
 * Update the user's personal information on the bank account in database.
 *
 * This action is called by the requestor step in the Verified Bank Account flow
 * @param bankAccountID - ID for bank account
 * @param params - User personal data
 * @param policyID - ID of the policy we're setting the bank account on
 * @param isConfirmPage - If we're submitting from the confirmation substep, to trigger all external checks
 */
function updatePersonalInformationForBankAccount(bankAccountID: number, params: RequestorStepProps, policyID: string | undefined, isConfirmPage: boolean) {
    API.write(
        WRITE_COMMANDS.UPDATE_PERSONAL_INFORMATION_FOR_BANK_ACCOUNT,
        {
            ...params,
            bankAccountID,
            policyID,
            confirm: isConfirmPage,
        },
        getVBBADataForOnyx(CONST.BANK_ACCOUNT.STEP.REQUESTOR, isConfirmPage),
    );
}

function validateBankAccount(bankAccountID: number, validateCode: string, policyID?: string) {
    const parameters: ValidateBankAccountWithTransactionsParams = {
        bankAccountID,
        validateCode,
        policyID,
    };

    const onyxData: OnyxData<typeof ONYXKEYS.REIMBURSEMENT_ACCOUNT> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isLoading: true,
                    errors: null,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isLoading: false,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isLoading: false,
                    errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        ],
    };

    API.write(WRITE_COMMANDS.VALIDATE_BANK_ACCOUNT_WITH_TRANSACTIONS, parameters, onyxData);
}

function getCorpayBankAccountFields(country: string, currency: string) {
    const parameters = {
        countryISO: country,
        currency,
        isWithdrawal: true,
        isBusinessBankAccount: true,
    };

    const onyxData: OnyxData<typeof ONYXKEYS.CORPAY_FIELDS> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.CORPAY_FIELDS,
                value: {
                    isLoading: true,
                    isSuccess: false,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.CORPAY_FIELDS,
                value: {
                    isLoading: false,
                    isSuccess: true,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.CORPAY_FIELDS,
                value: {
                    isLoading: false,
                    isSuccess: false,
                },
            },
        ],
    };

    return API.read(READ_COMMANDS.GET_CORPAY_BANK_ACCOUNT_FIELDS, parameters, onyxData);
}

function createCorpayBankAccount(fields: ReimbursementAccountForm, policyID: string | undefined) {
    const parameters = {
        type: 1,
        isSavings: false,
        isWithdrawal: true,
        inputs: JSON.stringify(fields),
        policyID,
    };

    const onyxData: OnyxData<typeof ONYXKEYS.REIMBURSEMENT_ACCOUNT> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isLoading: true,
                    isCreateCorpayBankAccount: true,
                    errors: null,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isLoading: false,
                    isCreateCorpayBankAccount: false,
                    errors: null,
                    isSuccess: true,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isLoading: false,
                    isCreateCorpayBankAccount: false,
                    isSuccess: false,
                },
            },
        ],
    };

    return API.write(WRITE_COMMANDS.BANK_ACCOUNT_CREATE_CORPAY, parameters, onyxData);
}

function getCorpayOnboardingFields(country: Country | '') {
    // No request when there is no country yet — the calling effects re-fire once Onyx hydrates the selected country.
    if (!country) {
        return;
    }

    return API.read(READ_COMMANDS.GET_CORPAY_ONBOARDING_FIELDS, {countryISO: country});
}

function saveCorpayOnboardingCompanyDetails(parameters: SaveCorpayOnboardingCompanyDetails, bankAccountID: number) {
    const formattedParams = {
        inputs: JSON.stringify(parameters),
        bankAccountID,
    };

    const onyxData: OnyxData<typeof ONYXKEYS.REIMBURSEMENT_ACCOUNT> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isSavingCorpayOnboardingCompanyFields: true,
                    errors: null,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isSavingCorpayOnboardingCompanyFields: false,
                    isSuccess: true,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isSavingCorpayOnboardingCompanyFields: false,
                    isSuccess: false,
                    errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        ],
    };

    return API.write(WRITE_COMMANDS.SAVE_CORPAY_ONBOARDING_COMPANY_DETAILS, formattedParams, onyxData);
}

function saveCorpayOnboardingBeneficialOwners(parameters: SaveCorpayOnboardingBeneficialOwnerParams) {
    const onyxData: OnyxData<typeof ONYXKEYS.REIMBURSEMENT_ACCOUNT> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isSavingCorpayOnboardingBeneficialOwnersFields: true,
                    errors: null,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isSavingCorpayOnboardingBeneficialOwnersFields: false,
                    isSuccess: true,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isSavingCorpayOnboardingBeneficialOwnersFields: false,
                    isSuccess: false,
                    errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        ],
    };

    return API.write(WRITE_COMMANDS.SAVE_CORPAY_ONBOARDING_BENEFICIAL_OWNER, parameters, onyxData);
}

function saveCorpayOnboardingDirectorInformation(parameters: SaveCorpayOnboardingDirectorInformationParams) {
    const onyxData: OnyxData<typeof ONYXKEYS.REIMBURSEMENT_ACCOUNT | typeof ONYXKEYS.FORMS.ENTER_SINGER_INFO_FORM> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isSavingCorpayOnboardingDirectorInformation: true,
                    errors: null,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.FORMS.ENTER_SINGER_INFO_FORM,
                value: {
                    isSavingSignerInformation: true,
                    errors: null,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isSavingCorpayOnboardingDirectorInformation: false,
                    isSuccess: true,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.FORMS.ENTER_SINGER_INFO_FORM,
                value: {
                    isSavingSignerInformation: false,
                    isSuccess: true,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isSavingCorpayOnboardingDirectorInformation: false,
                    isSuccess: false,
                    errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.FORMS.ENTER_SINGER_INFO_FORM,
                value: {
                    isSavingSignerInformation: false,
                    isSuccess: false,
                    errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        ],
    };

    return API.write(WRITE_COMMANDS.SAVE_CORPAY_ONBOARDING_DIRECTOR_INFORMATION, parameters, onyxData);
}

function askForCorpaySignerInformation(parameters: AskForCorpaySignerInformationParams) {
    const onyxData: OnyxData<typeof ONYXKEYS.REIMBURSEMENT_ACCOUNT> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isAskingForCorpaySignerInformation: true,
                    errors: null,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isAskingForCorpaySignerInformation: false,
                    isAskingForCorpaySignerInformationSuccess: true,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isAskingForCorpaySignerInformation: false,
                    isAskingForCorpaySignerInformationSuccess: false,
                    errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        ],
    };

    return API.write(WRITE_COMMANDS.ASK_FOR_CORPAY_SIGNER_INFORMATION, parameters, onyxData);
}

function finishCorpayBankAccountOnboarding(parameters: FinishCorpayBankAccountOnboardingParams) {
    const onyxData: OnyxData<typeof ONYXKEYS.REIMBURSEMENT_ACCOUNT> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isFinishingCorpayBankAccountOnboarding: true,
                    errors: null,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isFinishingCorpayBankAccountOnboarding: false,
                    isSuccess: true,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isFinishingCorpayBankAccountOnboarding: false,
                    isSuccess: false,
                    errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        ],
    };

    return API.write(WRITE_COMMANDS.FINISH_CORPAY_BANK_ACCOUNT_ONBOARDING, parameters, onyxData);
}

function sendReminderForCorpaySignerInformation(parameters: SendReminderForCorpaySignerInformationParams) {
    const onyxData: OnyxData<typeof ONYXKEYS.REIMBURSEMENT_ACCOUNT> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isSendingReminderForCorpaySignerInformation: true,
                    errors: null,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isSendingReminderForCorpaySignerInformation: false,
                    isSuccess: true,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isSendingReminderForCorpaySignerInformation: false,
                    isSuccess: false,
                    errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        ],
    };

    return API.write(WRITE_COMMANDS.SEND_REMINDER_FOR_CORPAY_SINGER_INFORMATION, parameters, onyxData);
}

function enableGlobalReimbursementsForUSDBankAccount(parameters: EnableGlobalReimbursementsForUSDBankAccountParams) {
    const onyxData: OnyxData<typeof ONYXKEYS.FORMS.ENABLE_GLOBAL_REIMBURSEMENTS | typeof ONYXKEYS.FORMS.ENABLE_GLOBAL_REIMBURSEMENTS_DRAFT> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.FORMS.ENABLE_GLOBAL_REIMBURSEMENTS,
                value: {
                    isEnablingGlobalReimbursements: true,
                    errors: null,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.FORMS.ENABLE_GLOBAL_REIMBURSEMENTS,
                value: {
                    isEnablingGlobalReimbursements: false,
                    isSuccess: true,
                },
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: ONYXKEYS.FORMS.ENABLE_GLOBAL_REIMBURSEMENTS_DRAFT,
                value: null,
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.FORMS.ENABLE_GLOBAL_REIMBURSEMENTS,
                value: {
                    isEnablingGlobalReimbursements: false,
                    isSuccess: false,
                    errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        ],
    };

    return API.write(WRITE_COMMANDS.ENABLE_GLOBAL_REIMBURSEMENTS_FOR_USD_BANK_ACCOUNT, parameters, onyxData);
}

function clearEnableGlobalReimbursementsForUSDBankAccount() {
    Onyx.merge(ONYXKEYS.FORMS.ENABLE_GLOBAL_REIMBURSEMENTS, {isSuccess: null, isEnablingGlobalReimbursements: null});
}

function clearCorpayBankAccountFields() {
    Onyx.set(ONYXKEYS.CORPAY_FIELDS, null);
}

function getWiseBankAccountFields(country: string, currency?: string, inputs?: Record<string, unknown>) {
    const parameters: GetWiseBankAccountFieldsParams = {country, currency, inputs: inputs && JSON.stringify(inputs)};
    const onyxData: OnyxData<typeof ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS,
                value: {
                    isLoading: true,
                    errors: null,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS,
                value: {
                    // The form shows a Try again link next to this error, and the country list a Confirm button, so the message does not ask to try later
                    errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessageWithoutRetry'),
                },
            },
        ],
        finallyData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS,
                value: {
                    isLoading: false,
                },
            },
        ],
    };
    API.read(READ_COMMANDS.GET_WISE_BANK_ACCOUNT_FIELDS, parameters, onyxData);
}

function createWiseBankAccount(country: string, currency: string | undefined, inputs: Record<string, unknown>, confirmVerificationOfPayee = false) {
    const parameters: CreateWiseBankAccountParams = {country, currency, inputs: JSON.stringify(inputs)};
    if (confirmVerificationOfPayee) {
        parameters.confirmVerificationOfPayee = true;
    }
    const onyxData: AnyOnyxData = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM,
                value: {isLoading: true, isSuccess: null, errors: null, errorFields: null, verificationOfPayee: null},
            },
        ],
        successData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM, value: {isSuccess: true}}],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM,
                // Key 0 so a server-sent error always sorts newer than this fallback, even with device clock skew
                value: {errors: getMicroSecondOnyxErrorWithTranslationKey('walletPage.addBankAccountFailure', 0)},
            },
        ],
        finallyData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM, value: {isLoading: false}}],
    };
    API.write(WRITE_COMMANDS.CREATE_WISE_BANK_ACCOUNT, parameters, onyxData);
}

function clearWiseBankAccountFields() {
    Onyx.set(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, null);
}

/** Drops the form but keeps the picked country, since the country list opens as a new screen that starts on the stored country */
function clearWiseBankAccountFieldsKeepingCountry(country: string) {
    Onyx.set(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, {country});
}

/** Drops the result of the last submit, so the next visit opens on the form instead of the success screen */
function clearWiseBankAccountForm() {
    Onyx.merge(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM, {isSuccess: null, errors: null, errorFields: null, verificationOfPayee: null});
}

function saveWiseNameCheckedAnswers(answers: string) {
    Onyx.merge(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, {nameCheckedAnswers: answers});
}

function clearReimbursementAccountBankCreation() {
    Onyx.merge(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {isCreateCorpayBankAccount: null, isSuccess: null, isLoading: null});
}

function clearReimbursementAccountSaveCorpayOnboardingCompanyDetails() {
    Onyx.merge(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {isSuccess: null, isSavingCorpayOnboardingCompanyFields: null});
}

function clearReimbursementAccountSaveCorpayOnboardingBeneficialOwners() {
    Onyx.merge(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {isSuccess: null, isSavingCorpayOnboardingBeneficialOwnersFields: null});
}

function clearReimbursementAccountSaveCorpayOnboardingDirectorInformation() {
    Onyx.merge(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {isSuccess: null, isSavingCorpayOnboardingDirectorInformation: null});
}

function clearReimbursementAccountFinishCorpayBankAccountOnboarding() {
    Onyx.merge(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {isSuccess: null, isFinishingCorpayBankAccountOnboarding: null});
}

function clearEnterSignerInformationFormSave() {
    Onyx.merge(ONYXKEYS.FORMS.ENTER_SINGER_INFO_FORM, {isSuccess: null, isSavingSignerInformation: null});
}

function clearReimbursementAccountSendReminderForCorpaySignerInformation() {
    Onyx.merge(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {isSuccess: null, isSendingReminderForCorpaySignerInformation: null});
}

type OpenReimbursementAccountPageActionParams = {
    stepToOpen?: ReimbursementAccountStep;
    subStep?: ReimbursementAccountSubStep;
    localCurrentStep?: ReimbursementAccountStep;
    policyID?: string;
    bankAccountID?: number;
    shouldPreserveDraft?: boolean;
};

/**
 * Function to display and fetch data for Reimbursement Account step
 * @param stepToOpen - current step to open
 * @param subStep - particular step
 * @param localCurrentStep - last step on device
 * @param policyID - policy ID
 * @param bankAccountID - bank account ID
 * @param shouldPreserveDraft - if the draft should be preserved
 */
function openReimbursementAccountPage({stepToOpen = '', subStep = '', localCurrentStep = '', policyID, bankAccountID, shouldPreserveDraft}: OpenReimbursementAccountPageActionParams) {
    const onyxData: OnyxData<typeof ONYXKEYS.REIMBURSEMENT_ACCOUNT> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isLoading: true,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isLoading: false,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isLoading: false,
                },
            },
        ],
    };

    const parameters: OpenReimbursementAccountPageParams = {
        stepToOpen,
        subStep,
        localCurrentStep,
        policyID,
        bankAccountID,
        shouldPreserveDraft,
        includeUploadKYBSetupStep: true,
    };

    return API.read(READ_COMMANDS.OPEN_REIMBURSEMENT_ACCOUNT_PAGE, parameters, onyxData);
}

/**
 * Updates the bank account in the database with the company step data
 * @param params - Business step form data
 * @param policyID - ID of the policy we're setting the bank account on
 * @param isConfirmPage - If we're submitting from the confirmation substep, to trigger all external checks
 */
function updateCompanyInformationForBankAccount(bankAccountID: number, params: Partial<CompanyStepProps>, policyID: string | undefined, isConfirmPage: boolean) {
    API.write(
        WRITE_COMMANDS.UPDATE_COMPANY_INFORMATION_FOR_BANK_ACCOUNT,
        {
            ...params,
            bankAccountID,
            policyID,
            confirm: isConfirmPage,
        },
        getVBBADataForOnyx(CONST.BANK_ACCOUNT.STEP.COMPANY, isConfirmPage),
    );
}

/**
 * Add beneficial owners for the bank account and verify the accuracy of the information provided
 * @param params - Beneficial Owners step form params
 */
function updateBeneficialOwnersForBankAccount(bankAccountID: number, params: Partial<BeneficialOwnersStepProps>, policyID: string | undefined) {
    API.write(
        WRITE_COMMANDS.UPDATE_BENEFICIAL_OWNERS_FOR_BANK_ACCOUNT,
        {
            ...params,
            bankAccountID,
            policyID,
        },
        getVBBADataForOnyx(),
    );
}

/**
 * Accept the ACH terms and conditions and verify the accuracy of the information provided
 * @param params - Verification step form params
 * @param bankAccountID - ID for bank account
 * @param policyID - ID of the policy we're setting the bank account on
 * @param lastPaymentMethod - last payment method used in the app
 */
function acceptACHContractForBankAccount(bankAccountID: number, params: ACHContractStepProps, policyID?: string, lastPaymentMethod?: LastPaymentMethodType | string) {
    const onyxData = getOnyxDataForConnectingVBBAAndLastPaymentMethod(policyID, lastPaymentMethod);

    API.write(
        WRITE_COMMANDS.ACCEPT_ACH_CONTRACT_FOR_BANK_ACCOUNT,
        {
            ...params,
            bankAccountID,
            policyID,
            includeUploadKYBSetupStep: true,
        },
        onyxData,
    );
}

/**
 * Create the bank account with manually entered data.
 */
function connectBankAccountManually(bankAccountID: number, bankAccount: PlaidBankAccount, policyID: string | undefined) {
    const parameters: ConnectBankAccountParams = {
        bankAccountID: !Number.isNaN(bankAccountID) ? bankAccountID : CONST.DEFAULT_NUMBER_ID,
        routingNumber: bankAccount.routingNumber,
        accountNumber: bankAccount.accountNumber,
        bank: bankAccount.bankName,
        plaidAccountID: bankAccount.plaidAccountID,
        plaidAccessToken: bankAccount.plaidAccessToken,
        plaidMask: bankAccount.mask,
        isSavings: bankAccount.isSavings,
        policyID,
    };

    API.write(WRITE_COMMANDS.CONNECT_BANK_ACCOUNT_MANUALLY, parameters, getVBBADataForOnyx());
}

/**
 * Verify the user's identity via Onfido
 */
function verifyIdentityForBankAccount(bankAccountID: number, onfidoData: OnfidoDataWithApplicantID, policyID?: string) {
    const parameters: VerifyIdentityForBankAccountParams = {
        bankAccountID,
        onfidoData: JSON.stringify(onfidoData),
        policyID,
    };

    API.write(WRITE_COMMANDS.VERIFY_IDENTITY_FOR_BANK_ACCOUNT, parameters, getVBBADataForOnyx());
}

function uploadUserKYBDocs(parameters: UploadUserKYBDocsParams) {
    API.write(WRITE_COMMANDS.UPLOAD_USER_KYB_DOCS, parameters, getVBBADataForOnyx());
}

function openWorkspaceView(policyID: string | undefined) {
    API.read(
        READ_COMMANDS.OPEN_WORKSPACE_VIEW,
        {
            policyID,
        },
        {
            optimisticData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                    value: {
                        isLoading: true,
                    },
                },
            ],
            successData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                    value: {
                        isLoading: false,
                    },
                },
            ],
            failureData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                    value: {
                        isLoading: false,
                    },
                },
            ],
        },
    );
}

function handlePlaidError(bankAccountID: number, error: string, errorDescription: string, plaidRequestID: string) {
    const parameters: BankAccountHandlePlaidErrorParams = {
        bankAccountID,
        error,
        errorDescription,
        plaidRequestID,
    };

    API.write(WRITE_COMMANDS.BANK_ACCOUNT_HANDLE_PLAID_ERROR, parameters);
}

/**
 * Set the reimbursement account loading so that it happens right away, instead of when the API command is processed.
 */
function setReimbursementAccountLoading(isLoading: boolean) {
    Onyx.merge(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {isLoading});
}

function validatePlaidSelection(values: FormOnyxValues<AccountFormValues>, translate: LocalizedTranslate): FormInputErrors<AccountFormValues> {
    const errorFields: FormInputErrors<AccountFormValues> = {};

    if (!values.selectedPlaidAccountID) {
        errorFields.selectedPlaidAccountID = translate('bankAccount.error.youNeedToSelectAnOption');
    }

    return errorFields;
}

function fetchCorpayFields(bankCountry: string, bankCurrency?: string, isWithdrawal?: boolean, isBusinessBankAccount?: boolean) {
    API.write(
        WRITE_COMMANDS.GET_CORPAY_BANK_ACCOUNT_FIELDS,
        {countryISO: bankCountry, currency: bankCurrency, isWithdrawal, isBusinessBankAccount},
        {
            optimisticData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.PERSONAL_BANK_ACCOUNT,
                    value: {
                        isLoading: true,
                    },
                },
                {
                    onyxMethod: Onyx.METHOD.SET,
                    key: ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM_DRAFT,
                    value: {
                        bankCountry,
                        bankCurrency: bankCurrency ?? null,
                    },
                },
            ],
            finallyData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.PERSONAL_BANK_ACCOUNT,
                    value: {
                        isLoading: false,
                    },
                },
            ],
        },
    );
}

function clearUnshareBankAccountErrors(bankAccountID: number) {
    Onyx.merge(ONYXKEYS.UNSHARE_BANK_ACCOUNT, {errors: null});
    Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {[bankAccountID]: {errors: null}});
}

function unshareBankAccount(bankAccountID: number, ownerEmail: string) {
    const parameters: UnshareBankAccountParams = {
        bankAccountID,
        ownerEmail,
    };

    const onyxData: OnyxData<typeof ONYXKEYS.UNSHARE_BANK_ACCOUNT> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.UNSHARE_BANK_ACCOUNT,
                value: {
                    isLoading: true,
                    errors: null,
                    email: ownerEmail,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.UNSHARE_BANK_ACCOUNT,
                value: {
                    isLoading: false,
                    errors: null,
                    shouldShowSuccess: true,
                    email: null,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.UNSHARE_BANK_ACCOUNT,
                value: {
                    isLoading: false,
                    errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        ],
    };

    API.write(WRITE_COMMANDS.UNSHARE_BANK_ACCOUNT, parameters, onyxData);
}

function updateBankAccountName(bankAccountID: number, newName: string, oldName?: string) {
    const parameters: UpdateBankAccountParams = {
        bankAccountID,
        addressName: newName,
    };

    // The Wallet row renders `title`, while other consumers read `accountData.addressName`, so both need to be kept in sync
    const onyxData: OnyxData<typeof ONYXKEYS.BANK_ACCOUNT_LIST> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.BANK_ACCOUNT_LIST,
                value: {
                    [bankAccountID]: {
                        title: newName,
                        accountData: {addressName: newName},
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                        errors: null,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.BANK_ACCOUNT_LIST,
                value: {
                    [bankAccountID]: {
                        pendingAction: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.BANK_ACCOUNT_LIST,
                value: {
                    [bankAccountID]: {
                        title: oldName ?? null,
                        accountData: {addressName: oldName ?? null},
                        pendingAction: null,
                        errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                    },
                },
            },
        ],
    };

    API.write(WRITE_COMMANDS.UPDATE_BANK_ACCOUNT, parameters, onyxData);
}

function createCorpayBankAccountForWalletFlow(data: Partial<InternationalBankAccountForm>, classification: string, destinationCountry: string, preferredMethod: string) {
    const inputData = {
        ...data,
        classification,
        destinationCountry,
        preferredMethod,
        setupType: 'manual',
        fieldsType: 'international',
        country: data.bankCountry,
        currency: data.bankCurrency,
    };

    const parameters = {
        isWithdrawal: false,
        isSavings: true,
        inputs: JSON.stringify(inputData),
    };

    const onyxData: OnyxData<typeof ONYXKEYS.REIMBURSEMENT_ACCOUNT | typeof ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM_DRAFT> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isLoading: true,
                    isCreateCorpayBankAccount: true,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isLoading: false,
                    isCreateCorpayBankAccount: false,
                    errors: null,
                    isSuccess: true,
                },
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM_DRAFT,
                value: null,
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                value: {
                    isLoading: false,
                    isCreateCorpayBankAccount: false,
                    isSuccess: false,
                    errors: getMicroSecondOnyxErrorWithTranslationKey('walletPage.addBankAccountFailure'),
                },
            },
        ],
    };

    return API.write(WRITE_COMMANDS.BANK_ACCOUNT_CREATE_CORPAY, parameters, onyxData);
}

function clearShareBankAccount() {
    Onyx.set(ONYXKEYS.SHARE_BANK_ACCOUNT, null);
}

function clearShareBankAccountErrors(bankAccountID?: number) {
    Onyx.merge(ONYXKEYS.SHARE_BANK_ACCOUNT, {errors: null});
    if (bankAccountID) {
        Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {[bankAccountID]: {errors: null}});
    }
}

function setShareBankAccountAdmins(admins?: MemberForList[]) {
    Onyx.merge(ONYXKEYS.SHARE_BANK_ACCOUNT, {admins});
}

function shareBankAccount(bankAccountID: number, emailList: string[]) {
    const parameters: ShareBankAccountParams = {
        bankAccountID,
        emailList,
    };

    const onyxData: OnyxData<typeof ONYXKEYS.SHARE_BANK_ACCOUNT> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.SHARE_BANK_ACCOUNT,
                value: {
                    isLoading: true,
                    errors: null,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.SHARE_BANK_ACCOUNT,
                value: {
                    isLoading: false,
                    errors: null,
                    admins: null,
                    shouldShowSuccess: true,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.SHARE_BANK_ACCOUNT,
                value: {
                    isLoading: false,
                    errors: getMicroSecondOnyxErrorWithTranslationKey('walletPage.shareBankAccountFailure'),
                },
            },
        ],
    };

    API.write(WRITE_COMMANDS.SHARE_BANK_ACCOUNT, parameters, onyxData);
}

function shareBankAccountAndSetPayer(bankAccountID: number, shareeAccountID: number, policyID: string) {
    const parameters: ShareBankAccountAndSetPayerParams = {
        bankAccountID,
        shareeAccountID,
        policyID,
    };

    const onyxData: OnyxData<typeof ONYXKEYS.SHARE_BANK_ACCOUNT> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.SHARE_BANK_ACCOUNT,
                value: {
                    isLoading: true,
                    errors: null,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.SHARE_BANK_ACCOUNT,
                value: {
                    isLoading: false,
                    errors: null,
                    admins: null,
                    shouldShowSuccess: true,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.SHARE_BANK_ACCOUNT,
                value: {
                    isLoading: false,
                    errors: getMicroSecondOnyxErrorWithTranslationKey('walletPage.shareBankAccountFailure'),
                },
            },
        ],
    };

    API.write(WRITE_COMMANDS.SHARE_BANK_ACCOUNT_AND_UPDATE_POLICY_REIMBURSER, parameters, onyxData);
}

function openBankAccountSharePage() {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.IS_LOADING_SHARE_BANK_ACCOUNTS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.IS_LOADING_SHARE_BANK_ACCOUNTS,
            value: true,
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.IS_LOADING_SHARE_BANK_ACCOUNTS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.IS_LOADING_SHARE_BANK_ACCOUNTS,
            value: false,
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.IS_LOADING_SHARE_BANK_ACCOUNTS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.IS_LOADING_SHARE_BANK_ACCOUNTS,
            value: false,
        },
    ];

    return API.read(READ_COMMANDS.OPEN_BANK_ACCOUNT_SHARE_PAGE, null, {
        optimisticData,
        successData,
        failureData,
    });
}

function initiateBankAccountUnlock(bankAccountID: number, conciergeReportID: string | undefined, optimisticReportActionID: string | null | undefined) {
    const authToken = NetworkStore.getAuthToken();

    const nvpUnlockRequestedKey = `${ONYXKEYS.COLLECTION.NVP_LOCKED_VBA_UNLOCK_REQUESTED}${bankAccountID}` as const;

    const onyxData: OnyxData<typeof ONYXKEYS.INITIATING_BANK_ACCOUNT_UNLOCK | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.NVP_LOCKED_VBA_UNLOCK_REQUESTED> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.INITIATING_BANK_ACCOUNT_UNLOCK,
                value: {
                    isLoading: true,
                    isSuccess: false,
                },
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: nvpUnlockRequestedKey,
                value: new Date().toISOString(),
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.INITIATING_BANK_ACCOUNT_UNLOCK,
                value: {
                    errors: null,
                    isLoading: false,
                    isSuccess: null,
                    bankAccountIDToUnlock: null,
                    optimisticReportActionID: null,
                },
            },
            ...(optimisticReportActionID && conciergeReportID
                ? [
                      {
                          onyxMethod: Onyx.METHOD.MERGE,
                          key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${conciergeReportID}` as const,
                          value: {[optimisticReportActionID]: {pendingAction: null, isOptimisticAction: null}},
                      },
                  ]
                : []),
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.INITIATING_BANK_ACCOUNT_UNLOCK,
                value: {
                    isLoading: false,
                    isSuccess: false,
                    errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: nvpUnlockRequestedKey,
                value: null,
            },
            ...(optimisticReportActionID && conciergeReportID
                ? [
                      {
                          onyxMethod: Onyx.METHOD.MERGE,
                          key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${conciergeReportID}` as const,
                          value: {[optimisticReportActionID]: {errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')}},
                      },
                  ]
                : []),
        ],
    };

    return API.write(WRITE_COMMANDS.INITIATE_BANK_ACCOUNT_UNLOCK, {bankAccountID, authToken, optimisticReportActionID}, onyxData);
}

function pressLockedBankAccount(
    bankAccountID: number,
    translate: LocalizedTranslate,
    conciergeReportID: string | undefined,
    delegateAccountID: number | undefined,
    initiatingBankAccountUnlock: OnyxEntry<InitiatingBankAccountUnlock>,
) {
    if (initiatingBankAccountUnlock?.isLoading && initiatingBankAccountUnlock?.bankAccountIDToUnlock === bankAccountID) {
        return;
    }

    let optimisticReportActionID: string | undefined;

    if (conciergeReportID) {
        const bankAccount = Object.values(bankAccountList ?? {}).find((account) => account?.accountData?.bankAccountID === bankAccountID);
        const maskedAccountNumber = bankAccount?.accountData?.accountNumber ?? '';

        const html = translate('bankAccount.htmlUnlockMessage', maskedAccountNumber);
        const text = translate('bankAccount.textUnlockMessage', maskedAccountNumber);

        const {reportAction} = buildOptimisticAddCommentReportAction({
            text,
            actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
            reportID: conciergeReportID,
            delegateAccountIDParam: delegateAccountID,
        });
        optimisticReportActionID = reportAction.reportActionID;

        reportAction.message = [
            {
                type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                html,
                text,
                isEdited: false,
                whisperedTo: [],
                isDeletedParentAction: false,
                deleted: '',
            },
        ];
        Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${conciergeReportID}`, {
            [optimisticReportActionID]: reportAction,
        });
        Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`, {
            lastVisibleActionCreated: reportAction.created,
            lastActorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
        });
    }

    Onyx.merge(ONYXKEYS.INITIATING_BANK_ACCOUNT_UNLOCK, {
        bankAccountIDToUnlock: bankAccountID,
        optimisticReportActionID: optimisticReportActionID ?? null,
    });

    // Write the NVP immediately so the "already requested" guard fires on the next press.
    Onyx.merge(`${ONYXKEYS.COLLECTION.NVP_LOCKED_VBA_UNLOCK_REQUESTED}${bankAccountID}`, new Date().toISOString());
}

function resendFailedValidationAmounts(bankAccountID: number) {
    const parameters: ResendFailedValidationAmountsParams = {bankAccountID};

    const onyxData: OnyxData<typeof ONYXKEYS.BANK_ACCOUNT_LIST> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.BANK_ACCOUNT_LIST,
                value: {
                    [bankAccountID]: {
                        pendingFields: {accountData: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                        errors: null,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.BANK_ACCOUNT_LIST,
                value: {
                    [bankAccountID]: {
                        pendingFields: {accountData: null},
                        accountData: {
                            state: CONST.BANK_ACCOUNT.STATE.PENDING,
                            additionalData: {lastNocCode: null},
                        },
                        errors: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.BANK_ACCOUNT_LIST,
                value: {
                    [bankAccountID]: {
                        pendingFields: {accountData: null},
                        errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                    },
                },
            },
        ],
    };

    API.write(WRITE_COMMANDS.RESEND_FAILED_VALIDATION_AMOUNTS, parameters, onyxData);
}

function clearResendFailedValidationAmountsErrors(bankAccountID: number) {
    Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {[bankAccountID]: {errors: null}});
}

export {
    acceptACHContractForBankAccount,
    addBusinessWebsiteForDraft,
    addPersonalBankAccount,
    clearOnfidoToken,
    clearPersonalBankAccount,
    clearPersonalBankAccountFlow,
    clearUnconfirmedPersonalBankAccountEdits,
    setUnconfirmedPersonalBankAccountEdit,
    setPersonalBankAccountContinueKYCOnSuccess,
    resetPersonalBankAccountForUpdate,
    setPlaidEvent,
    openPlaidView,
    connectBankAccountManually,
    connectBankAccountWithPlaid,
    clearPlaid,
    linkPlaidToBankAccount,
    clearLinkPlaidBankAccountErrors,
    createCorpayBankAccount,
    createTestBankAccount,
    deletePaymentBankAccount,
    handlePlaidError,
    openPersonalBankAccountSetupView,
    openReimbursementAccountPage,
    updateBeneficialOwnersForBankAccount,
    updateCompanyInformationForBankAccount,
    updatePersonalInformationForBankAccount,
    openWorkspaceView,
    validateBankAccount,
    verifyIdentityForBankAccount,
    setReimbursementAccountLoading,
    openPersonalBankAccountSetupWithPlaid,
    updateAddPersonalBankAccountDraft,
    clearPersonalBankAccountSetupType,
    validatePlaidSelection,
    fetchCorpayFields,
    getWiseBankAccountFields,
    shareBankAccount,
    setShareBankAccountAdmins,
    clearShareBankAccount,
    clearReimbursementAccountBankCreation,
    getCorpayBankAccountFields,
    createCorpayBankAccountForWalletFlow,
    getCorpayOnboardingFields,
    saveCorpayOnboardingCompanyDetails,
    saveWiseNameCheckedAnswers,
    unshareBankAccount,
    clearUnshareBankAccountErrors,
    updateBankAccountName,
    clearReimbursementAccountSaveCorpayOnboardingCompanyDetails,
    saveCorpayOnboardingBeneficialOwners,
    saveCorpayOnboardingDirectorInformation,
    clearReimbursementAccountSaveCorpayOnboardingBeneficialOwners,
    clearReimbursementAccountSaveCorpayOnboardingDirectorInformation,
    clearCorpayBankAccountFields,
    clearWiseBankAccountFields,
    clearWiseBankAccountFieldsKeepingCountry,
    clearWiseBankAccountForm,
    createWiseBankAccount,
    finishCorpayBankAccountOnboarding,
    shareBankAccountAndSetPayer,
    clearReimbursementAccountFinishCorpayBankAccountOnboarding,
    enableGlobalReimbursementsForUSDBankAccount,
    clearEnableGlobalReimbursementsForUSDBankAccount,
    clearCreateWithdrawalABAAccount,
    clearCreateDepositABAAccount,
    askForCorpaySignerInformation,
    clearEnterSignerInformationFormSave,
    sendReminderForCorpaySignerInformation,
    clearPersonalBankAccountErrors,
    clearReimbursementAccountSendReminderForCorpaySignerInformation,
    openBankAccountSharePage,
    clearShareBankAccountErrors,
    updatePersonalBankAccountInfo,
    initiateBankAccountUnlock,
    pressLockedBankAccount,
    resendFailedValidationAmounts,
    clearResendFailedValidationAmountsErrors,
    uploadUserKYBDocs,
    createCollectOnlyDepositAccount,
    createWithdrawalABAAccount,
    createDepositABAAccount,
    openDepositAccountSetup,
};
