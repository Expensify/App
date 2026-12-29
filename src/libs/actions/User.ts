import type {LocaleContextProps} from '@components/LocaleContextProvider';

import * as ActiveClientManager from '@libs/ActiveClientManager';
import AgentZeroOptimisticStore from '@libs/AgentZeroOptimisticStore';
import * as API from '@libs/API';
import type {
    AddNewContactMethodParams,
    CloseAccountParams,
    DeleteContactMethodParams,
    GetStatementPDFParams,
    RequestContactMethodValidateCodeParams,
    RevokeDeviceParams,
    SetAlertContactMethodParams,
    SetContactMethodAsDefaultParams,
    SetContactMethodWhatsAppPreferenceParams,
    SetNameValuePairParams,
    SetPersonalExpenseRulesParams,
    TogglePlatformMuteParams,
    UpdateChatPriorityModeParams,
    UpdateNewsletterSubscriptionParams,
    UpdatePreferredEmojiSkinToneParams,
    UpdateStatusParams,
    UpdateThemeParams,
    ValidateSecondaryLoginParams,
    VerifyAddSecondaryLoginCodeParams,
} from '@libs/API/parameters';
import type LockAccountParams from '@libs/API/parameters/LockAccountParams';
import type {ResendValidateCodeReasonParams} from '@libs/API/parameters/ResendValidateCodeParams';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {doServersShareDatabase} from '@libs/ApiUtils';
import type {Server} from '@libs/ApiUtils';
import {openClassicSignOutAfter} from '@libs/ClassicSignIn';
import DateUtils from '@libs/DateUtils';
import * as ErrorUtils from '@libs/ErrorUtils';
import type Platform from '@libs/getPlatform/types';
import {getIntegrationWaitlistField, getIntegrationWaitlistNVPKey} from '@libs/IntegrationWaitlistUtils';
import type {WaitlistIntegration} from '@libs/IntegrationWaitlistUtils';
import Log from '@libs/Log';
import {getMovedReportID} from '@libs/ModifiedExpenseMessage';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import * as SequentialQueue from '@libs/Network/SequentialQueue';
import * as PersonalDetailsUtils from '@libs/PersonalDetailsUtils';
import {addSMSDomainIfPhoneNumber} from '@libs/PhoneNumber';
import Pusher from '@libs/Pusher';
import PusherUtils from '@libs/PusherUtils';
import * as ReportActionsUtils from '@libs/ReportActionsUtils';
import * as ReportUtils from '@libs/ReportUtils';
import playSound, {SOUNDS} from '@libs/Sound';
import {getLoginKey} from '@libs/UserUtils';
import Visibility from '@libs/Visibility';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {ExpenseRuleForm, FlagForReviewRuleForm, MerchantRuleForm, MerchantTypeRuleForm, RequireFieldsRuleForm, SpendRuleForm} from '@src/types/form';
import type {AppReview, Beta, BlockedFromConcierge, Credentials, CustomStatusDraft, ExpenseRule, NewLogin, ReportAttributesDerivedValue, Session} from '@src/types/onyx';
import type {AccountingIntegrationWaitlistConnectionName} from '@src/types/onyx/AccountingIntegrationWaitlist';
import type Login from '@src/types/onyx/Login';
import type {Errors} from '@src/types/onyx/OnyxCommon';
import type {AnyOnyxServerUpdate, OnyxServerUpdate} from '@src/types/onyx/OnyxUpdatesFromServer';
import type {CurrentUserPersonalDetails, Status} from '@src/types/onyx/PersonalDetails';
import type ReportAction from '@src/types/onyx/ReportAction';
import type {AnyOnyxUpdate} from '@src/types/onyx/Request';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import type PrefixedRecord from '@src/types/utils/PrefixedRecord';

import type {OnyxCollection, OnyxEntry, OnyxUpdate} from 'react-native-onyx';
import type {OnyxKey} from 'react-native-onyx/dist/types';
import type {ValueOf} from 'type-fest';

import {isBefore} from 'date-fns';
import {Str} from 'expensify-common';
import debounce from 'lodash/debounce';
import Onyx from 'react-native-onyx';

import {reconnectApp} from './App';
import applyOnyxUpdatesReliably from './applyOnyxUpdatesReliably';
import {getDeviceInfoWithID} from './Device';
import {openOldDotLink} from './Link';
import {showReportActionNotification} from './Report';
import {isAnonymousUser, resendValidateCode as sessionResendValidateCode, signOutForServerSwitch, storeActiveServer} from './Session';
import redirectToSignIn from './SignInRedirect';

function getExpensifyLoginKey(contactMethod: string) {
    return `${CONST.PARTNER_ID.EXPENSIFY}_${contactMethod}`;
}

// `sessionAccountID` is only used in actions, not during render. So `Onyx.connectWithoutView` is appropriate.
let sessionAccountID: number | undefined;
Onyx.connectWithoutView({
    key: ONYXKEYS.SESSION,
    callback: (value) => {
        sessionAccountID = value?.accountID;
    },
});

// This value is used in the handler for a RECONNECT_APP Pusher event, so it's not possible to use useOnyx().
let lastUpdateIDAppliedToClient: OnyxEntry<number>;
Onyx.connectWithoutView({
    key: ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT,
    callback: (value) => {
        lastUpdateIDAppliedToClient = value;
    },
});

type DomainOnyxUpdate =
    | OnyxUpdate<`${typeof ONYXKEYS.COLLECTION.DOMAIN}${string}`>
    | OnyxUpdate<`${typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${string}`>
    | OnyxUpdate<`${typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${string}`>;

type AccountOnyxUpdate = OnyxUpdate<typeof ONYXKEYS.ACCOUNT>;

type LockAccountOnyxUpdate = DomainOnyxUpdate | AccountOnyxUpdate;
type LockAccountOnyxKey =
    | typeof ONYXKEYS.ACCOUNT
    | `${typeof ONYXKEYS.COLLECTION.DOMAIN}${string}`
    | `${typeof ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${string}`
    | `${typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${string}`;

function revokeDevice(login: NewLogin, autoGeneratedLogin: string | undefined) {
    if (!autoGeneratedLogin) {
        return;
    }

    const loginKey = getLoginKey(login);
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.LOGINS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.LOGINS,
            value: {
                [loginKey]: {
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                },
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.LOGINS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.LOGINS,
            value: {
                [loginKey]: null,
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.LOGINS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.LOGINS,
            value: {
                [loginKey]: {
                    errorFields: {
                        revoke: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                    },
                    pendingAction: null,
                },
            },
        },
    ];

    const parameters: RevokeDeviceParams = {partnerUserID: login.partnerUserID, partnerID: login.partnerID};

    API.write(WRITE_COMMANDS.REVOKE_DEVICE, parameters, {
        optimisticData,
        successData,
        failureData,
    }).then(() => {
        if (login.partnerUserID !== autoGeneratedLogin) {
            return;
        }
        Log.info('Redirecting to Sign In because the current device was revoked');

        // The device includes this browser's Expensify Classic session, which only its sign-out page can end
        openClassicSignOutAfter(redirectToSignIn(CONST.SIGN_OUT_REASON.DEVICE_REVOKED));
    });
}

function clearRevokeError(loginKey: string) {
    Onyx.merge(ONYXKEYS.LOGINS, {
        [loginKey]: {
            errorFields: {
                revoke: null,
            },
        },
    });
}

/**
 * Attempt to close the user's account
 */
function closeAccount(reason: string, validateCode: string) {
    // Note: successData does not need to set isLoading to false because if the CloseAccount
    // command succeeds, its response clears all Onyx data.

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.FORMS.CLOSE_ACCOUNT_FORM>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.CLOSE_ACCOUNT_FORM,
            value: {isLoading: true, errors: null},
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.FORMS.CLOSE_ACCOUNT_FORM>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.CLOSE_ACCOUNT_FORM,
            value: {isLoading: false},
        },
    ];

    const parameters: CloseAccountParams = {message: reason, validateCode};

    API.write(WRITE_COMMANDS.CLOSE_ACCOUNT, parameters, {
        optimisticData,
        failureData,
    });
}

/**
 * Resend a validation link to a given login
 */
function resendValidateCode(reasonParams: ResendValidateCodeReasonParams, login: string) {
    sessionResendValidateCode(reasonParams, login);
}

/**
 * Requests a new validateCode be sent for the passed contact method
 *
 * @param contactMethod - the new contact method that the user is trying to verify
 * @param sendViaWhatsApp - whether to deliver the code via WhatsApp instead of SMS
 */
function requestContactMethodValidateCode(contactMethod: string, sendViaWhatsApp = false) {
    const loginKey = getExpensifyLoginKey(contactMethod);
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.LOGINS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.LOGINS,
            value: {
                [loginKey]: {
                    validateCodeSent: false,
                    errorFields: {
                        validateCodeSent: null,
                        validateLogin: null,
                    },
                    pendingFields: {
                        validateCodeSent: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.LOGINS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.LOGINS,
            value: {
                [loginKey]: {
                    validateCodeSent: true,
                    validateCodeRetryAt: null,
                    pendingFields: {
                        validateCodeSent: null,
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.LOGINS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.LOGINS,
            value: {
                [loginKey]: {
                    validateCodeSent: false,
                    errorFields: {
                        validateCodeSent: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('contacts.genericFailureMessages.requestContactMethodValidateCode'),
                    },
                    pendingFields: {
                        validateCodeSent: null,
                    },
                },
            },
        },
    ];

    getDeviceInfoWithID().then((deviceInfo) => {
        const parameters: RequestContactMethodValidateCodeParams = {
            email: contactMethod,
            deviceInfo,
            ...(sendViaWhatsApp ? {sendViaWhatsApp: true} : {}),
        };
        API.write(WRITE_COMMANDS.REQUEST_CONTACT_METHOD_VALIDATE_CODE, parameters, {optimisticData, successData, failureData});
    });
}

/**
 * Sets whether the user account is subscribed to Expensify news
 */
function updateNewsletterSubscription(isSubscribed: boolean) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {isSubscribedToNewsletter: isSubscribed},
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {isSubscribedToNewsletter: !isSubscribed},
        },
    ];

    const parameters: UpdateNewsletterSubscriptionParams = {isSubscribed};

    API.write(WRITE_COMMANDS.UPDATE_NEWSLETTER_SUBSCRIPTION, parameters, {
        optimisticData,
        failureData,
    });
}

/**
 * Request to remove the current user's email from the suppression list.
 * The backend derives the email from the session, so no params are sent. A backend failure still returns 200, so the
 * caller decides success vs failure by re-reading `hasEmailDeliveryFailure` once `isUnblockingEmail` clears.
 */
function requestEmailUnblock() {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {isUnblockingEmail: true},
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {isUnblockingEmail: false},
        },
    ];
    // The failure surface is the ConfirmModal driven by hasEmailDeliveryFailure, so we deliberately do not write to account.errors here.
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {isUnblockingEmail: false},
        },
    ];

    API.write(WRITE_COMMANDS.USER_UNBLOCK_EMAIL, null, {optimisticData, successData, failureData});
}

/**
 * Delete a specific contact method
 * @param contactMethod - the contact method being deleted
 */
function deleteContactMethod(contactMethod: string, loginList: Record<string, Login>) {
    const oldLoginData = loginList[contactMethod];
    const loginKey = getExpensifyLoginKey(contactMethod);

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.LOGINS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.LOGINS,
            value: {
                [loginKey]: {
                    errorFields: null,
                    pendingFields: {
                        deletedLogin: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    },
                },
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.LOGINS | typeof ONYXKEYS.NVP_WHATSAPP_PHONES>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.LOGINS,
            value: {
                [loginKey]: null,
            },
        },
        ...(Str.isSMSLogin(contactMethod)
            ? [
                  {
                      onyxMethod: Onyx.METHOD.MERGE,
                      key: ONYXKEYS.NVP_WHATSAPP_PHONES,
                      value: {
                          [Str.removeSMSDomain(contactMethod)]: null,
                      },
                  },
              ]
            : []),
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.LOGINS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.LOGINS,
            value: {
                [loginKey]: {
                    ...oldLoginData,
                    errorFields: {
                        ...oldLoginData?.errorFields,
                        deletedLogin: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('contacts.genericFailureMessages.deleteContactMethod'),
                    },
                    pendingFields: {
                        deletedLogin: null,
                    },
                },
            },
        },
    ];

    const parameters: DeleteContactMethodParams = {partnerUserID: contactMethod};

    API.write(WRITE_COMMANDS.DELETE_CONTACT_METHOD, parameters, {optimisticData, successData, failureData});
}

/**
 * Clears a list of contact methods optimistically. This is used when the contact method fails to be added to the backend.
 */
function clearContactMethod(contactMethods: string[]) {
    if (contactMethods.length === 0) {
        return;
    }

    const loginsToClear = contactMethods.reduce<Record<string, null>>((acc, method) => {
        acc[getExpensifyLoginKey(method)] = null;
        return acc;
    }, {});

    Onyx.merge(ONYXKEYS.LOGINS, loginsToClear);
}

/**
 * Clears error for a specific field on validate action code.
 */
function clearValidateCodeActionError(fieldName: string) {
    Onyx.merge(ONYXKEYS.VALIDATE_ACTION_CODE, {
        errorFields: {
            [fieldName]: null,
        },
    });
}

/**
 * Clears any possible stored errors for a specific field on a contact method
 */
function clearContactMethodErrors(contactMethod: string, fieldName: string) {
    Onyx.merge(ONYXKEYS.LOGINS, {
        [getExpensifyLoginKey(contactMethod)]: {
            errorFields: {
                [fieldName]: null,
            },
            pendingFields: {
                [fieldName]: null,
            },
        },
    });
}

/**
 * Dismisses a contact method's errors for the given fields, leaving any pending request on those fields in place.
 */
function dismissContactMethodError(contactMethod: string, fieldNames: readonly string[]) {
    Onyx.merge(ONYXKEYS.LOGINS, {
        [getExpensifyLoginKey(contactMethod)]: {
            errorFields: Object.fromEntries(fieldNames.map((fieldName) => [fieldName, null])),
        },
    });
}

/**
 * Resets the state indicating whether a validation code has been sent to a specific contact method.
 *
 * @param contactMethod - The identifier of the contact method to reset.
 */
function resetContactMethodValidateCodeSentState(contactMethod: string) {
    Onyx.merge(ONYXKEYS.LOGINS, {
        [getExpensifyLoginKey(contactMethod)]: {
            validateCodeSent: false,
        },
    });
}

/**
 * Clears unvalidated new contact method action
 */
function clearUnvalidatedNewContactMethodAction() {
    Onyx.merge(ONYXKEYS.PENDING_CONTACT_ACTION, null);
}

function clearPendingContactActionErrors() {
    Onyx.merge(ONYXKEYS.PENDING_CONTACT_ACTION, {
        errorFields: null,
    });
}

/**
 * Adds a secondary login to a user's account
 */
function addNewContactMethod(contactMethod: string, validateCode = '', sendViaWhatsApp = false) {
    const loginKey = getExpensifyLoginKey(contactMethod);
    const whatsAppPhone = sendViaWhatsApp && Str.isSMSLogin(contactMethod) ? Str.removeSMSDomain(contactMethod) : '';
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.LOGINS | typeof ONYXKEYS.ACCOUNT | typeof ONYXKEYS.PENDING_CONTACT_ACTION | typeof ONYXKEYS.NVP_WHATSAPP_PHONES>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.LOGINS,
            value: {
                [loginKey]: {
                    partnerID: CONST.PARTNER_ID.EXPENSIFY,
                    partnerUserID: contactMethod,
                    validatedDate: '',
                    errorFields: {
                        addedLogin: null,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {isLoading: true},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.PENDING_CONTACT_ACTION,
            value: {
                contactMethod,
                isLoading: true,
                errorFields: {
                    actionVerified: null,
                },
            },
        },
        ...(whatsAppPhone
            ? [
                  {
                      onyxMethod: Onyx.METHOD.MERGE,
                      key: ONYXKEYS.NVP_WHATSAPP_PHONES,
                      value: {
                          [whatsAppPhone]: true,
                      },
                  },
              ]
            : []),
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.PENDING_CONTACT_ACTION | typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.PENDING_CONTACT_ACTION,
            value: {
                actionVerified: true,
                isLoading: false,
                isVerifiedValidateActionCode: false,
                validateActionCode: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {isLoading: false},
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT | typeof ONYXKEYS.PENDING_CONTACT_ACTION | typeof ONYXKEYS.LOGINS | typeof ONYXKEYS.NVP_WHATSAPP_PHONES>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {isLoading: false},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.PENDING_CONTACT_ACTION,
            value: {
                isLoading: false,
                actionVerified: false,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.LOGINS,
            value: {
                [loginKey]: {
                    errorFields: {
                        // Key 0 so a server-sent error always sorts newer than this fallback, even with device clock skew
                        addedLogin: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('contacts.genericFailureMessages.addContactMethod', 0),
                    },
                },
            },
        },
        ...(whatsAppPhone
            ? [
                  {
                      onyxMethod: Onyx.METHOD.MERGE,
                      key: ONYXKEYS.NVP_WHATSAPP_PHONES,
                      value: {
                          [whatsAppPhone]: null,
                      },
                  },
              ]
            : []),
    ];

    const parameters: AddNewContactMethodParams = {
        partnerUserID: contactMethod,
        validateCode,
        ...(sendViaWhatsApp ? {sendViaWhatsApp: true} : {}),
    };

    API.write(WRITE_COMMANDS.ADD_NEW_CONTACT_METHOD, parameters, {optimisticData, successData, failureData});
}

/**
 * Requests a security code to verify the current user.
 * @param params - Pass an empty email if the network layer should use the session login.
 */
function requestValidateCodeAction(params: ResendValidateCodeReasonParams & {email: string}) {
    const requestedAt = Date.now();
    const requestParams = {...params, email: addSMSDomainIfPhoneNumber(params.email) || undefined};

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.VALIDATE_ACTION_CODE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.VALIDATE_ACTION_CODE,
            value: {
                lastValidateCodeRequestedAt: requestedAt,
                lastValidateCodeReason: params.reasonCode,
                isLoading: true,
                pendingFields: {
                    actionVerified: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
                errorFields: {
                    actionVerified: null,
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.VALIDATE_ACTION_CODE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.VALIDATE_ACTION_CODE,
            value: {
                isLoading: false,
                errorFields: {
                    actionVerified: null,
                },
                pendingFields: {
                    actionVerified: null,
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.VALIDATE_ACTION_CODE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.VALIDATE_ACTION_CODE,
            value: {
                lastValidateCodeRequestedAt: null,
                lastValidateCodeReason: null,
                isLoading: false,
                errorFields: {
                    actionVerified: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('contacts.genericFailureMessages.requestContactMethodValidateCode'),
                },
                pendingFields: {
                    actionVerified: null,
                },
            },
        },
    ];

    API.write(WRITE_COMMANDS.RESEND_VALIDATE_CODE, requestParams, {optimisticData, successData, failureData});
}

/**
 * Validates a secondary login / contact method
 */
function validateSecondaryLogin(contactMethod: string, validateCode: string) {
    const loginKey = getExpensifyLoginKey(contactMethod);
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.LOGINS | typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.LOGINS,
            value: {
                [loginKey]: {
                    errorFields: {
                        validateLogin: null,
                        validateCodeSent: null,
                    },
                    pendingFields: {
                        validateLogin: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                ...CONST.DEFAULT_ACCOUNT_DATA,
                isLoading: true,
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.LOGINS | typeof ONYXKEYS.ACCOUNT | typeof ONYXKEYS.VALIDATE_ACTION_CODE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.LOGINS,
            value: {
                [loginKey]: {
                    validatedDate: DateUtils.getDBTime(),
                    pendingFields: {
                        validateLogin: null,
                    },
                    errorFields: {
                        validateCodeSent: null,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                isLoading: false,
                validated: true,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.VALIDATE_ACTION_CODE,
            value: {
                lastValidateCodeRequestedAt: null,
                lastValidateCodeReason: null,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.LOGINS | typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.LOGINS,
            value: {
                [loginKey]: {
                    errorFields: {
                        validateLogin: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('contacts.genericFailureMessages.validateSecondaryLogin'),
                        validateCodeSent: null,
                    },
                    pendingFields: {
                        validateLogin: null,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {isLoading: false},
        },
    ];

    getDeviceInfoWithID().then((deviceInfo) => {
        const parameters: ValidateSecondaryLoginParams = {partnerUserID: contactMethod, validateCode, deviceInfo};
        API.write(WRITE_COMMANDS.VALIDATE_SECONDARY_LOGIN, parameters, {optimisticData, successData, failureData});
    });
}

/**
 * Checks the blockedFromConcierge object to see if it has an expiresAt key,
 * and if so whether the expiresAt date of a user's ban is before right now
 *
 */
function isBlockedFromConcierge(blockedFromConciergeNVP: OnyxEntry<BlockedFromConcierge>): boolean {
    if (isEmptyObject(blockedFromConciergeNVP)) {
        return false;
    }

    if (!blockedFromConciergeNVP?.expiresAt) {
        return false;
    }

    return isBefore(new Date(), new Date(blockedFromConciergeNVP.expiresAt));
}

/** Reads the report actions a server push update writes under a reportActions_ key. */
function getReportActionsFromServerUpdate<TKey extends OnyxKey>(update: OnyxServerUpdate<TKey>): Array<ReportAction | null | undefined> {
    // The server sends push updates untyped, and only the reportActions_ key says that the value is a report actions collection. A deleted action is null.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    return Object.values((update.value as OnyxCollection<ReportAction | null>) ?? {});
}

function triggerNotifications<TKey extends OnyxKey>(
    onyxUpdates: Array<OnyxServerUpdate<TKey>>,
    currentUserAccountID: number,
    currentUserEmail: string,
    topmostOneTransactionThreadReportID: string | undefined,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    reportAttributes?: ReportAttributesDerivedValue['reports'],
) {
    for (const update of onyxUpdates) {
        if (!update.shouldNotify && !update.shouldShowPushNotification) {
            continue;
        }

        const reportID = update.key.replace(ONYXKEYS.COLLECTION.REPORT_ACTIONS, '');
        const reportActions = getReportActionsFromServerUpdate(update);

        for (const action of reportActions) {
            if (action) {
                // They aren't connected to a UI anywhere, it's OK to use currentUserEmail
                const derivedMovedFromReportName = reportAttributes?.[getMovedReportID(action, CONST.REPORT.MOVE_TYPE.FROM) ?? '']?.reportName;
                showReportActionNotification(
                    reportID,
                    action,
                    topmostOneTransactionThreadReportID,
                    currentUserAccountID,
                    currentUserEmail,
                    formatPhoneNumber,
                    reportAttributes?.[reportID]?.reportName,
                    derivedMovedFromReportName,
                );
            }
        }
    }
}

const isChannelMuted = (reportId: string, currentUserAccountID: number) =>
    new Promise((resolve) => {
        // We use `connectWithoutView` here since this connection is non-reactive in nature.
        const connection = Onyx.connectWithoutView({
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportId}`,
            callback: (report) => {
                connection.unsubscribe();
                const notificationPreference = report?.participants?.[currentUserAccountID]?.notificationPreference;

                resolve(!notificationPreference || notificationPreference === CONST.REPORT.NOTIFICATION_PREFERENCE.MUTE || ReportUtils.isHiddenForCurrentUser(notificationPreference));
            },
        });
    });

function playSoundForMessageType<TKey extends OnyxKey>(pushJSON: Array<OnyxServerUpdate<TKey>>, currentUserAccountID: number, currentUserEmail: string) {
    const reportActionsOnly = pushJSON.filter((update) => update.key?.includes('reportActions_'));
    // "reportActions_5134363522480668" -> "5134363522480668"
    const reportID = reportActionsOnly
        .map((value) => value.key.split('_').at(1))
        .find((reportKey) => reportKey === Navigation.getTopmostReportId() && Visibility.isVisible() && Visibility.hasFocus());

    if (!reportID) {
        return;
    }

    isChannelMuted(reportID, currentUserAccountID).then((isSoundMuted) => {
        if (isSoundMuted) {
            return;
        }

        try {
            const flatten = reportActionsOnly.flatMap((update) => getReportActionsFromServerUpdate(update));

            for (const data of flatten) {
                // A deleted action (null) has always ended this check without a sound.
                if (!data) {
                    return;
                }

                // Someone completes a task
                if (data.actionName === CONST.REPORT.ACTIONS.TYPE.TASK_COMPLETED) {
                    return playSound(SOUNDS.SUCCESS);
                }
            }

            const types = flatten.map((data) => ReportActionsUtils.getOriginalMessage(data)).filter(Boolean);

            for (const message of types) {
                if (!message) {
                    return;
                }

                // Pay someone flow
                if ('IOUDetails' in message) {
                    return playSound(SOUNDS.SUCCESS);
                }

                // mention user
                if ('html' in message && typeof message.html === 'string' && message.html.includes(`<mention-user>@${currentUserEmail}</mention-user>`)) {
                    return playSound(SOUNDS.ATTENTION);
                }

                // mention @here
                if ('html' in message && typeof message.html === 'string' && message.html.includes('<mention-here>')) {
                    return playSound(SOUNDS.ATTENTION);
                }

                // assign a task
                if ('taskReportID' in message) {
                    return playSound(SOUNDS.ATTENTION);
                }

                // Submit expense flow
                if ('IOUTransactionID' in message) {
                    return playSound(SOUNDS.ATTENTION);
                }

                // Someone reimburses an expense
                if ('paymentType' in message) {
                    return playSound(SOUNDS.SUCCESS);
                }

                // plain message
                if ('html' in message) {
                    return playSound(SOUNDS.RECEIVE);
                }
            }
        } catch (e) {
            let errorMessage = String(e);
            if (e instanceof Error) {
                errorMessage = e.message;
            }

            Log.client(`Unexpected error occurred while parsing the data to play a sound: ${errorMessage}`);
        }
    });
}

/**
 * Handles the newest events from Pusher where a single mega multipleEvents contains
 * an array of singular events all in one event
 */
function subscribeToUserEvents(
    currentUserAccountID: number,
    currentUserEmail: string,
    getTopmostOneTransactionThreadReportID: () => string | undefined,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    getReportAttributes?: () => ReportAttributesDerivedValue['reports'] | undefined,
) {
    // If we don't have the user's accountID yet (because the app isn't fully setup yet) we can't subscribe so return early
    if (!currentUserAccountID) {
        return;
    }

    PusherUtils.onPrivateUserChannelResubscribe(currentUserAccountID.toString());

    // Temporary labels bypass the reliable update stream, but wait for the current API response so an older snapshot cannot overwrite them.
    // Keep events in arrival order even when they wait on different queued requests.
    let processingStatusEventsPromise = Promise.resolve();
    PusherUtils.subscribeToPrivateUserChannelEvent(Pusher.TYPE.AGENT_ZERO_PROCESSING_STATUS, currentUserAccountID.toString(), (pushJSON) => {
        // Each tab keeps its own pending messages in memory, so every tab applies the decision. It does not write Onyx,
        // so it does not need to wait for this tab's queued requests, which may not include the send at all.
        const status = pushJSON.conciergeProcessingStatus;
        if (status && sessionAccountID === currentUserAccountID) {
            AgentZeroOptimisticStore.reconcile(status);
        }

        processingStatusEventsPromise = processingStatusEventsPromise
            .then(() => SequentialQueue.getCurrentRequest())
            .then(() => {
                if (sessionAccountID !== currentUserAccountID || !ActiveClientManager.isClientTheLeader()) {
                    return;
                }

                return Onyx.update(pushJSON.updates);
            })
            .catch((error: unknown) => {
                Log.alert('[subscribeToUserEvents] Applying Agent Zero processing status failed', {
                    error: error instanceof Error ? error.message : String(error),
                });
            });
    });

    // Handles the mega multipleEvents from Pusher which contains an array of single events.
    // Each single event is passed to PusherUtils in order to trigger the callbacks for that event
    PusherUtils.subscribeToPrivateUserChannelEvent(Pusher.TYPE.MULTIPLE_EVENTS, currentUserAccountID.toString(), (pushJSON) => {
        const pushEventData = pushJSON;
        // If this is not the main client, we shouldn't process any data received from pusher.
        if (!ActiveClientManager.isClientTheLeader()) {
            Log.info('[Pusher] Received updates, but ignoring it since this is not the active client');
            return;
        }
        // The data for the update is an object, containing updateIDs from the server and an array of onyx updates (this array is the same format as the original format above)
        // Example: {lastUpdateID: 1, previousUpdateID: 0, updates: [{onyxMethod: 'whatever', key: 'foo', value: 'bar'}]}
        const updates = {
            type: CONST.ONYX_UPDATE_TYPES.PUSHER,
            lastUpdateID: Number(pushEventData.lastUpdateID ?? CONST.DEFAULT_NUMBER_ID),
            updates: pushEventData.updates ?? [],
            previousUpdateID: Number(pushJSON.previousUpdateID ?? CONST.DEFAULT_NUMBER_ID),
        };
        Log.info('[subscribeToUserEvents] Applying Onyx updates');
        applyOnyxUpdatesReliably(updates).catch((error: unknown) => {
            Log.alert('[subscribeToUserEvents] Applying the updates failed, the watermark is held so the next update recovers the range', {
                lastUpdateID: updates.lastUpdateID,
                previousUpdateID: updates.previousUpdateID,
                error: error instanceof Error ? error.message : String(error),
            });
        });
    });

    // Debounce the playSoundForMessageType function to avoid playing sounds too often, for example when a user comeback after offline and a lot of messages come in
    // See https://github.com/Expensify/App/issues/57961 for more details
    const debouncedPlaySoundForMessageType = debounce(
        (pushJSONMessage: AnyOnyxServerUpdate[]) => {
            playSoundForMessageType(pushJSONMessage, currentUserAccountID, currentUserEmail);
        },
        CONST.TIMING.PLAY_SOUND_MESSAGE_DEBOUNCE_TIME,
        {trailing: true},
    );

    // Handles Onyx updates coming from Pusher through the mega multipleEvents.
    PusherUtils.subscribeToMultiEvent(Pusher.TYPE.MULTIPLE_EVENT_TYPE.ONYX_API_UPDATE, (pushJSON: AnyOnyxServerUpdate[]) => {
        debouncedPlaySoundForMessageType(pushJSON);

        return SequentialQueue.getCurrentRequest().then(() => {
            // If we don't have the currentUserAccountID (user is logged out) or this is not the
            // main client we don't want to update Onyx with data from Pusher
            if (!currentUserAccountID) {
                return;
            }
            if (!ActiveClientManager.isClientTheLeader()) {
                Log.info('[Pusher] Received updates, but ignoring it since this is not the active client');
                return;
            }

            const onyxUpdatePromise = Onyx.update(pushJSON).then(() => {
                triggerNotifications(pushJSON, currentUserAccountID, currentUserEmail, getTopmostOneTransactionThreadReportID(), formatPhoneNumber, getReportAttributes?.());
            });

            // Return a promise when Onyx is done updating so that the OnyxUpdatesManager can properly apply all
            // the onyx updates in order
            return onyxUpdatePromise;
        });
    });

    // We have an event to reconnect the App. It is triggered when we detect that the user passed updateID
    // is not in the DB
    PusherUtils.subscribeToMultiEvent(Pusher.TYPE.MULTIPLE_EVENT_TYPE.RECONNECT_APP, () => {
        // This event is broadcast on the account-wide channel, so every signed-in device receives it, not only
        // the one whose updateID is missing. A full ReconnectApp uses setCollection and clears report actions the
        // device already holds (#97847, #100791). Pass lastUpdateID so the server can reply incrementally. It
        // still returns full data when it can't serve that range, and we fall back to a full reconnect when the
        // client has no lastUpdateID yet.
        reconnectApp(lastUpdateIDAppliedToClient);
        return Promise.resolve();
    });
}

/**
 * Sync preferredSkinTone with Onyx and Server
 */
function updatePreferredSkinTone(skinTone: number) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.PREFERRED_EMOJI_SKIN_TONE>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.PREFERRED_EMOJI_SKIN_TONE,
            value: skinTone,
        },
    ];

    const parameters: UpdatePreferredEmojiSkinToneParams = {value: skinTone};

    API.write(WRITE_COMMANDS.UPDATE_PREFERRED_EMOJI_SKIN_TONE, parameters, {optimisticData});
}

function setInboxTab(tab: ValueOf<typeof CONST.INBOX_TAB>) {
    Onyx.merge(ONYXKEYS.NVP_INBOX_TAB, tab);
}

/**
 * Sync user chat priority mode with Onyx and Server
 * @param mode
 * @param [automatic] if we changed the mode automatically
 */
function updateChatPriorityMode(mode: ValueOf<typeof CONST.PRIORITY_MODE>, automatic = false) {
    const autoSwitchedToFocusMode = mode === CONST.PRIORITY_MODE.GSD && automatic;
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_PRIORITY_MODE | typeof ONYXKEYS.NVP_TRY_FOCUS_MODE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_PRIORITY_MODE,
            value: mode,
        },
    ];

    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: ONYXKEYS.NVP_TRY_FOCUS_MODE,
        value: true,
    });

    const parameters: UpdateChatPriorityModeParams = {
        value: mode,
        automatic,
    };

    API.write(WRITE_COMMANDS.UPDATE_CHAT_PRIORITY_MODE, parameters, {optimisticData});

    if (!autoSwitchedToFocusMode) {
        Navigation.goBack();
    }
}

/**
 * Switches the server the app sends requests to, and signs the user out when the new server doesn't share the current
 * one's database.
 */
function setActiveServer(server: Server, currentServer: Server, session: OnyxEntry<Session>, credentials: OnyxEntry<Credentials>) {
    if (doServersShareDatabase(currentServer, server)) {
        storeActiveServer(server);
        return;
    }

    // LogOut goes to the active server, so the new one is only stored once the sign-out has reached the server being left
    signOutForServerSwitch(session, credentials, server).catch((error: unknown) => {
        Log.warn('[setActiveServer] The server switch did not finish', {error});
    });
}

function togglePlatformMute(platform: Platform, mutedPlatforms: Partial<Record<Platform, true>>) {
    const newMutedPlatforms = mutedPlatforms?.[platform]
        ? {...mutedPlatforms, [platform]: undefined} // Remove platform if it's muted
        : {...mutedPlatforms, [platform]: true}; // Add platform if it's not muted

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_MUTED_PLATFORMS>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.NVP_MUTED_PLATFORMS,
            value: newMutedPlatforms,
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_MUTED_PLATFORMS>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.NVP_MUTED_PLATFORMS,
            value: mutedPlatforms,
        },
    ];

    const parameters: TogglePlatformMuteParams = {platformToMute: platform};

    API.write(WRITE_COMMANDS.TOGGLE_PLATFORM_MUTE, parameters, {
        optimisticData,
        failureData,
    });
}

/**
 * Sets the contact method that gets action-required notifications, once the server has checked the magic code sent to the default contact method.
 *
 * @param contactMethod - partnerUserID of a validated contact method on the account
 * @param validateCode - the magic code sent to the default contact method
 * @param defaultContactMethod - the account's default contact method
 * @param previousAlertContactMethod - the contact method that gets alerts now
 * @param useWhatsApp - when defined for a WhatsApp-connected phone, switches its alert channel between WhatsApp (true) and SMS (false)
 */
function setAlertContactMethod(contactMethod: string, validateCode: string, defaultContactMethod: string | undefined, previousAlertContactMethod: string | undefined, useWhatsApp?: boolean) {
    const loginKey = getExpensifyLoginKey(contactMethod);
    const whatsAppPhone = useWhatsApp && Str.isSMSLogin(contactMethod) ? Str.removeSMSDomain(contactMethod) : '';
    // Logins match case-insensitively, the same way Auth matches them
    const isSameLogin = (login: string | undefined) => !!login && Str.caseInsensitiveEquals(login, contactMethod);
    // Pattern C: only set a pending indicator optimistically, because the server can reject the magic code
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.LOGINS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.LOGINS,
            value: {
                [loginKey]: {
                    pendingFields: {
                        alertLogin: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                    errorFields: {
                        alertLogin: null,
                    },
                },
            },
        },
    ];

    // The default contact method is never flagged, so alerts keep following the default if it changes later
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.LOGINS | typeof ONYXKEYS.NVP_WHATSAPP_PHONES>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.LOGINS,
            value: {
                ...(previousAlertContactMethod && !isSameLogin(previousAlertContactMethod)
                    ? {[getExpensifyLoginKey(previousAlertContactMethod)]: {additionalData: {isAlertLogin: null, isWhatsAppAlert: null}}}
                    : {}),
                [loginKey]: {
                    additionalData: {
                        isAlertLogin: isSameLogin(defaultContactMethod) ? null : true,
                        isWhatsAppAlert: useWhatsApp ? true : null,
                    },
                    pendingFields: {
                        alertLogin: null,
                    },
                },
            },
        },
        ...(whatsAppPhone
            ? [
                  {
                      onyxMethod: Onyx.METHOD.MERGE,
                      key: ONYXKEYS.NVP_WHATSAPP_PHONES,
                      value: {
                          [whatsAppPhone]: true,
                      },
                  },
              ]
            : []),
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.LOGINS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.LOGINS,
            value: {
                [loginKey]: {
                    pendingFields: {
                        alertLogin: null,
                    },
                    errorFields: {
                        // The lowest key, so a specific error from the server, like an incorrect magic code, is the one shown
                        alertLogin: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('contacts.genericFailureMessages.setAlertContactMethod', 0),
                    },
                },
            },
        },
    ];

    const parameters: SetAlertContactMethodParams = {
        partnerUserID: contactMethod,
        validateCode,
        ...(useWhatsApp !== undefined ? {useWhatsApp} : {}),
    };

    API.write(WRITE_COMMANDS.SET_ALERT_CONTACT_METHOD, parameters, {optimisticData, successData, failureData});
}

/**
 * Connects or disconnects WhatsApp for a verified phone contact method without re-verifying it.
 *
 * @param shouldClearAlertLogin - when disconnecting the active WhatsApp alerts row, optimistically clears its isAlertLogin flag so alerts fall back to the default
 * @param shouldClearWhatsAppAlert - when disconnecting, optimistically clears its isWhatsAppAlert flag
 */
function setContactMethodWhatsAppPreference(contactMethod: string, enabled: boolean, shouldClearAlertLogin = false, shouldClearWhatsAppAlert = false) {
    if (!Str.isSMSLogin(contactMethod)) {
        return;
    }

    const e164Phone = Str.removeSMSDomain(contactMethod);
    const loginKey = getExpensifyLoginKey(contactMethod);
    const shouldResetAlertLogin = !enabled && shouldClearAlertLogin;
    const shouldResetWhatsAppAlert = !enabled && shouldClearWhatsAppAlert;
    const shouldResetAlertFlags = shouldResetAlertLogin || shouldResetWhatsAppAlert;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_WHATSAPP_PHONES | typeof ONYXKEYS.LOGINS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_WHATSAPP_PHONES,
            value: {
                [e164Phone]: enabled ? true : null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.LOGINS,
            value: {
                [loginKey]: {
                    ...(shouldResetAlertFlags
                        ? {additionalData: {...(shouldResetAlertLogin ? {isAlertLogin: null} : {}), ...(shouldResetWhatsAppAlert ? {isWhatsAppAlert: null} : {})}}
                        : {}),
                    pendingFields: {
                        whatsAppPreference: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                    errorFields: {
                        whatsAppPreference: null,
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.LOGINS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.LOGINS,
            value: {
                [loginKey]: {
                    pendingFields: {
                        whatsAppPreference: null,
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_WHATSAPP_PHONES | typeof ONYXKEYS.LOGINS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_WHATSAPP_PHONES,
            value: {
                [e164Phone]: enabled ? null : true,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.LOGINS,
            value: {
                [loginKey]: {
                    ...(shouldResetAlertFlags
                        ? {additionalData: {...(shouldResetAlertLogin ? {isAlertLogin: true} : {}), ...(shouldResetWhatsAppAlert ? {isWhatsAppAlert: true} : {})}}
                        : {}),
                    pendingFields: {
                        whatsAppPreference: null,
                    },
                    errorFields: {
                        // Key 0 so a server-sent error always sorts newer than this fallback, even with device clock skew
                        whatsAppPreference: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('contacts.genericFailureMessages.setWhatsAppPreference', 0),
                    },
                },
            },
        },
    ];

    const parameters: SetContactMethodWhatsAppPreferenceParams = {partnerUserID: contactMethod, enabled};

    API.write(WRITE_COMMANDS.SET_CONTACT_METHOD_WHATSAPP_PREFERENCE, parameters, {optimisticData, successData, failureData});
}

/**
 * Clear the data about a screen share request from Onyx.
 */
function clearScreenShareRequest() {
    Onyx.set(ONYXKEYS.SCREEN_SHARE_REQUEST, null);
}

/**
 * Open an OldDot tab linking to a screen share request.
 * @param accessToken Access token required to join a screen share room, generated by the backend
 * @param roomName Name of the screen share room to join
 */
function joinScreenShare(accessToken: string, roomName: string) {
    openOldDotLink(`inbox?action=screenShare&accessToken=${accessToken}&name=${roomName}`);
    clearScreenShareRequest();
}

/**
 * Downloads the statement PDF for the provided period.
 *
 * @param period YYYYMM format
 */
function generateStatementPDF(period: string) {
    const parameters: GetStatementPDFParams = {period};

    // makeRequestWithSideEffects is used here because this function is only ever used to prepare another network request to download the prepared statement, and there's no optimistic data to show in the UI.
    // There's a loading spinner that stays visible not only until the statement is generated, but also until the statement is downloaded.
    // Therefore, it doesn't make sense to rely on the UI layer and unnecessary re-renders to trigger the subsequent network request.
    // eslint-disable-next-line rulesdir/no-api-side-effects-method
    return API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.GET_STATEMENT_PDF, parameters);
}

/**
 * Sets a contact method / secondary login as the user's "Default" contact method.
 * This uses no offline support (Pattern C) — state is only updated after the server confirms success.
 * @param skipNavigation - When true, do not navigate (caller handles navigation, e.g. via useEffect when primaryContactMethod updates).
 */
function setContactMethodAsDefault(
    currentUserPersonalDetails: CurrentUserPersonalDetails,
    newDefaultContactMethod: string,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    backTo: string | undefined,
    skipNavigation: boolean,
    validateCode: string,
) {
    const loginKey = getExpensifyLoginKey(newDefaultContactMethod);
    // Pattern C: only set a pending indicator optimistically, no actual data changes
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.LOGINS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.LOGINS,
            value: {
                [loginKey]: {
                    pendingFields: {
                        defaultLogin: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                    errorFields: {
                        defaultLogin: null,
                    },
                },
            },
        },
    ];

    // Pattern C: apply all actual data changes only after server confirms success
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT | typeof ONYXKEYS.SESSION | typeof ONYXKEYS.LOGINS> | PersonalDetailsUtils.PersonalDetailsOnyxUpdate> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                primaryLogin: newDefaultContactMethod,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.SESSION,
            value: {
                email: newDefaultContactMethod,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.LOGINS,
            value: {
                [loginKey]: {
                    pendingFields: {
                        defaultLogin: null,
                    },
                    // Auth clears the flag on a login that becomes the default, since alerts follow the default when nothing is flagged
                    additionalData: {
                        isAlertLogin: null,
                    },
                },
            },
        },
        PersonalDetailsUtils.buildPersonalDetailsUpdate({
            [currentUserPersonalDetails.accountID]: {
                login: newDefaultContactMethod,
                displayName: PersonalDetailsUtils.createDisplayName(newDefaultContactMethod, currentUserPersonalDetails, formatPhoneNumber),
            },
        }),
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.LOGINS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.LOGINS,
            value: {
                [loginKey]: {
                    pendingFields: {
                        defaultLogin: null,
                    },
                    errorFields: {
                        defaultLogin: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('contacts.genericFailureMessages.setDefaultContactMethod'),
                    },
                },
            },
        },
    ];

    const parameters: SetContactMethodAsDefaultParams = {
        partnerUserID: newDefaultContactMethod,
        validateCode,
    };

    API.write(WRITE_COMMANDS.SET_CONTACT_METHOD_AS_DEFAULT, parameters, {
        optimisticData,
        successData,
        failureData,
    });
    if (!skipNavigation) {
        Navigation.goBack(createDynamicRoute(DYNAMIC_ROUTES.CONTACT_METHODS.path, backTo));
    }
}

function updateTheme(theme: ValueOf<typeof CONST.THEME>, shouldGoBack: boolean, session: OnyxEntry<Session>) {
    // When toggling high contrast from the sign-in page, the user is not signed in. So persist the preference locally only.
    if (!sessionAccountID || isAnonymousUser(session)) {
        Onyx.set(ONYXKEYS.PREFERRED_THEME, theme);
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.PREFERRED_THEME>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.PREFERRED_THEME,
            value: theme,
        },
    ];

    const parameters: UpdateThemeParams = {
        value: theme,
    };

    API.write(WRITE_COMMANDS.UPDATE_THEME, parameters, {optimisticData});

    if (shouldGoBack) {
        Navigation.goBack();
    }
}

function setHighContrastIntent(hasIntent: boolean | null) {
    Onyx.set(ONYXKEYS.SIGN_IN_HIGH_CONTRAST_INTENT, hasIntent);
}

/**
 * Sets a custom status
 */
function updateCustomStatus(currentUserAccountID: number, status: Status) {
    const optimisticData: PersonalDetailsUtils.PersonalDetailsOnyxUpdate[] = [
        PersonalDetailsUtils.buildPersonalDetailsUpdate({
            [currentUserAccountID]: {
                status,
            },
        }),
    ];

    const parameters: UpdateStatusParams = {text: status.text, emojiCode: status.emojiCode, clearAfter: status.clearAfter};

    API.write(WRITE_COMMANDS.UPDATE_STATUS, parameters, {
        optimisticData,
    });
}

/**
 * Clears the custom status
 */
function clearCustomStatus(currentUserAccountID: number) {
    const optimisticData: PersonalDetailsUtils.PersonalDetailsOnyxUpdate[] = [
        PersonalDetailsUtils.buildPersonalDetailsUpdate({
            [currentUserAccountID]: {
                status: null, // Clearing the field
            },
        }),
    ];
    API.write(WRITE_COMMANDS.CLEAR_STATUS, null, {optimisticData});
}

/**
 * Sets a custom status
 *
 * @param status.text
 * @param status.emojiCode
 * @param status.clearAfter - ISO 8601 format string, which represents the time when the status should be cleared
 */
function updateDraftCustomStatus(status: CustomStatusDraft) {
    Onyx.merge(ONYXKEYS.CUSTOM_STATUS_DRAFT, status);
}

/**
 * Sets a clear after date for the custom status
 *
 */
function updateStatusDraftCustomClearAfterDate(date: string) {
    Onyx.set(ONYXKEYS.STATUS_DRAFT_CUSTOM_CLEAR_AFTER_DATE, date);
}

/**
 * Clear the custom draft status
 */
function clearDraftCustomStatus() {
    Onyx.merge(ONYXKEYS.CUSTOM_STATUS_DRAFT, {text: '', emojiCode: '', clearAfter: ''});
}

function dismissReferralBanner(type: ValueOf<typeof CONST.REFERRAL_PROGRAM.CONTENT_TYPES>) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_DISMISSED_REFERRAL_BANNERS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_DISMISSED_REFERRAL_BANNERS,
            value: {
                [type]: true,
            },
        },
    ];
    API.write(
        WRITE_COMMANDS.DISMISS_REFERRAL_BANNER,
        {type},
        {
            optimisticData,
        },
    );
}

function setNameValuePair<TKey extends OnyxKey>(name: TKey, value: SetNameValuePairParams['value'], revertedValue: SetNameValuePairParams['value'], shouldRevertValue = true) {
    const parameters: SetNameValuePairParams = {
        name,
        value: typeof value === 'object' && value != null ? JSON.stringify(value) : value,
    };

    const optimisticData: AnyOnyxUpdate[] = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: name,
            value,
        },
    ];

    const failureData: AnyOnyxUpdate[] | undefined = shouldRevertValue
        ? [
              {
                  onyxMethod: Onyx.METHOD.MERGE,
                  key: name,
                  value: revertedValue,
              },
          ]
        : undefined;

    API.write(WRITE_COMMANDS.SET_NAME_VALUE_PAIR, parameters, {
        optimisticData,
        failureData,
    });
}

function joinIntegrationWaitlist(integration: WaitlistIntegration) {
    const signupTimestamp = DateUtils.getDBTime();
    const nvpKey = getIntegrationWaitlistNVPKey(integration);
    const field = getIntegrationWaitlistField(integration);
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                pendingFields: {[field]: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
                errorFields: {[field]: null},
            },
        },
    ];
    // The confirmation modal must not treat a queued signup as confirmed membership.
    const successData: Array<OnyxUpdate<typeof nvpKey | typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: nvpKey,
            value: signupTimestamp,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {pendingFields: {[field]: null}},
        },
    ];
    const failureData: Array<OnyxUpdate<typeof nvpKey | typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: nvpKey,
            value: '',
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {
                pendingFields: {[field]: null},
                errorFields: {[field]: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
            },
        },
    ];

    // The queued request keeps this timestamp when it retries, preserving the original signup time.
    API.write(WRITE_COMMANDS.SET_NAME_VALUE_PAIR, {name: nvpKey, value: signupTimestamp}, {optimisticData, successData, failureData});
}

function clearIntegrationWaitlistError(integration: WaitlistIntegration) {
    Onyx.merge(ONYXKEYS.ACCOUNT, {errorFields: {[getIntegrationWaitlistField(integration)]: null}});
}

/**
 * Signs the workspace up to hear when an accounting integration becomes available. The server sends back the whole
 * waitlist, so this only tracks the request itself.
 */
function joinAccountingIntegrationWaitlist(policyID: string, connectionName: AccountingIntegrationWaitlistConnectionName) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNTING_INTEGRATION_WAITLIST_REQUESTS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNTING_INTEGRATION_WAITLIST_REQUESTS,
            value: {[policyID]: {[connectionName]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, errors: null}}},
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNTING_INTEGRATION_WAITLIST_REQUESTS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNTING_INTEGRATION_WAITLIST_REQUESTS,
            value: {[policyID]: {[connectionName]: null}},
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNTING_INTEGRATION_WAITLIST_REQUESTS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNTING_INTEGRATION_WAITLIST_REQUESTS,
            value: {[policyID]: {[connectionName]: {pendingAction: null, errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')}}},
        },
    ];

    API.write(WRITE_COMMANDS.JOIN_ACCOUNTING_INTEGRATION_WAITLIST, {policyID, connectionName}, {optimisticData, successData, failureData});
}

/** Removes the workspace's failed attempt to join an accounting integration waitlist, so the user can try again */
function clearAccountingIntegrationWaitlistError(policyID: string, connectionName: AccountingIntegrationWaitlistConnectionName) {
    Onyx.merge(ONYXKEYS.ACCOUNTING_INTEGRATION_WAITLIST_REQUESTS, {[policyID]: {[connectionName]: null}});
}

function dismissMarketingWindow(updateKey: string) {
    const optimisticData: AnyOnyxUpdate[] = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_LAST_DISMISSED_MARKETING_WINDOW,
            value: updateKey,
        },
    ];

    API.write(WRITE_COMMANDS.DISMISS_MARKETING_WINDOW, {updateKey}, {optimisticData});
}

/**
 * Dismiss the Auto-Submit explanation modal
 * @param shouldDismiss Whether the user selected "Don't show again"
 */
function dismissASAPSubmitExplanation(shouldDismiss: boolean) {
    Onyx.merge(ONYXKEYS.NVP_DISMISSED_ASAP_SUBMIT_EXPLANATION, shouldDismiss);
}

/**
 * Persist that the user has seen the Submit plan migration in-product modal so it is never shown again.
 *
 * The Onyx key is prefixed with `nvp_`, but the backend NVP name is unprefixed (`submitMigrationModalShown`),
 * so we can't reuse the generic `setNameValuePair` (which sends the prefixed Onyx key as the API `name`).
 * Instead we send the unprefixed backend name while still storing the value under the prefixed Onyx key.
 */
function setSubmitMigrationModalShown() {
    const optimisticData: AnyOnyxUpdate[] = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_SUBMIT_MIGRATION_MODAL_SHOWN,
            value: true,
        },
    ];

    const failureData: AnyOnyxUpdate[] = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_SUBMIT_MIGRATION_MODAL_SHOWN,
            value: false,
        },
    ];

    const parameters: SetNameValuePairParams = {
        name: CONST.SUBMIT_MIGRATION_MODAL_SHOWN_NVP_NAME,
        value: true,
    };

    API.write(WRITE_COMMANDS.SET_NAME_VALUE_PAIR, parameters, {optimisticData, failureData});
}

function requestRefund() {
    API.write(WRITE_COMMANDS.REQUEST_REFUND, null);
}

function setIsDebugModeEnabled(isDebugModeEnabled: boolean) {
    Onyx.set(ONYXKEYS.IS_DEBUG_MODE_ENABLED, isDebugModeEnabled);
}

function setShouldShowBranchNameInTitle(value: boolean) {
    Onyx.set(ONYXKEYS.SHOULD_SHOW_BRANCH_NAME_IN_TITLE, value);
}

function setShouldHideEnvironmentBadge(value: boolean) {
    Onyx.set(ONYXKEYS.SHOULD_HIDE_ENVIRONMENT_BADGE, value);
}

function setBetaOverride(beta: Beta, value: boolean) {
    Onyx.merge(ONYXKEYS.BETA_OVERRIDES, {[beta]: value});
}

function clearBetaOverride(beta: Beta) {
    Onyx.merge(ONYXKEYS.BETA_OVERRIDES, {[beta]: null});
}

function clearBetaOverrides() {
    Onyx.set(ONYXKEYS.BETA_OVERRIDES, null);
}

function lockAccount(currentUserAccountID: number, accountID: number | undefined, domainAccountID: number | undefined, domainName: string | undefined) {
    let domainOptimisticData: DomainOnyxUpdate[] = [];
    let domainFailureData: DomainOnyxUpdate[] = [];
    let domainSuccessData: DomainOnyxUpdate[] = [];
    if (accountID && domainAccountID) {
        const userLockKey = `${CONST.DOMAIN.PRIVATE_LOCKED_ACCOUNT_PREFIX}${accountID}`;
        const userUnlockRequestedKey = `${CONST.DOMAIN.PRIVATE_UNLOCK_REQUESTED_PREFIX}${accountID}`;

        domainOptimisticData = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                value: {
                    [userLockKey]: true,
                    // A new lock must not inherit a previously submitted unlock request.
                    [userUnlockRequestedKey]: false,
                } as PrefixedRecord<typeof CONST.DOMAIN.PRIVATE_LOCKED_ACCOUNT_PREFIX | typeof CONST.DOMAIN.PRIVATE_UNLOCK_REQUESTED_PREFIX, boolean>,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                value: {
                    member: {
                        [accountID]: {
                            lockAccount: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                        },
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                value: {
                    memberErrors: {
                        [accountID]: {
                            lockAccountErrors: null,
                        },
                    },
                },
            },
        ];

        domainFailureData = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                value: {
                    [userLockKey]: false,
                } as PrefixedRecord<typeof CONST.DOMAIN.PRIVATE_LOCKED_ACCOUNT_PREFIX, boolean>,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                value: {
                    member: {
                        [accountID]: {
                            lockAccount: null,
                        },
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                value: {
                    memberErrors: {
                        [accountID]: {
                            lockAccountErrors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('failedToLockAccountPage.failedToLockAccount'),
                        },
                    },
                },
            },
        ];

        domainSuccessData = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                value: {
                    member: {
                        [accountID]: {
                            lockAccount: null,
                        },
                    },
                },
            },
        ];
    }

    let currentUserOptimisticData: AccountOnyxUpdate[] = [];
    let currentUserFailureData: AccountOnyxUpdate[] = [];
    let currentUserSuccessData: AccountOnyxUpdate[] = [];
    if (!accountID || accountID === currentUserAccountID) {
        currentUserOptimisticData = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.ACCOUNT,
                value: {
                    isLoading: true,
                    lockAccount: {
                        errors: null,
                    },
                },
            },
        ];
        currentUserFailureData = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.ACCOUNT,
                value: {
                    isLoading: false,
                    errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('failedToLockAccountPage.failedToLockAccountDescription'),
                },
            },
        ];
        currentUserSuccessData = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.ACCOUNT,
                value: {
                    isLoading: false,
                    lockAccount: {
                        errors: null,
                    },
                },
            },
        ];
    }

    const optimisticData: LockAccountOnyxUpdate[] = [...domainOptimisticData, ...currentUserOptimisticData];

    const successData: LockAccountOnyxUpdate[] = [...domainSuccessData, ...currentUserSuccessData];

    const failureData: LockAccountOnyxUpdate[] = [...domainFailureData, ...currentUserFailureData];

    const params: LockAccountParams = {
        accountID: accountID ?? currentUserAccountID,
        domainAccountID,
        domainName,
    };

    // We need to know if this command fails so that we can navigate the user to a failure page.
    // eslint-disable-next-line rulesdir/no-api-side-effects-method
    return API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.LOCK_ACCOUNT, params, {optimisticData, successData, failureData});
}

function requestUnlockAccount(accountID: number, domainAccountID?: number, domainName?: string) {
    const optimisticData: DomainOnyxUpdate[] = [];
    const successData: DomainOnyxUpdate[] = [];
    const failureData: DomainOnyxUpdate[] = [];

    if (domainAccountID) {
        optimisticData.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                value: {member: {[accountID]: {unlockAccount: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                value: {memberErrors: {[accountID]: {unlockAccountErrors: null}}},
            },
        );

        successData.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                value: {
                    [`${CONST.DOMAIN.PRIVATE_UNLOCK_REQUESTED_PREFIX}${accountID}`]: true,
                } as PrefixedRecord<typeof CONST.DOMAIN.PRIVATE_UNLOCK_REQUESTED_PREFIX, boolean>,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                value: {member: {[accountID]: {unlockAccount: null}}},
            },
        );

        failureData.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                value: {member: {[accountID]: {unlockAccount: null}}},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                value: {memberErrors: {[accountID]: {unlockAccountErrors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')}}},
            },
        );
    }

    const params: LockAccountParams = {
        accountID,
        domainAccountID,
        domainName,
    };

    API.write(WRITE_COMMANDS.REQUEST_UNLOCK_ACCOUNT, params, {optimisticData, successData, failureData});
}

function clearUnlockAccountError(domainAccountID: number, accountID: number) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
        memberErrors: {[accountID]: {unlockAccountErrors: null}},
    });
}

type RespondToProactiveAppReviewParams = {
    response: 'positive' | 'negative' | 'skip';
    optimisticReportActionID?: string;
    policyID: string | undefined;
};

/**
 * Respond to the proactive app review prompt and optionally create a Concierge message
 */
function respondToProactiveAppReview(
    response: 'positive' | 'negative' | 'skip',
    currentProactiveAppReview: AppReview | null | undefined,
    userEmail: string | undefined,
    userAccountID: number,
    delegateAccountID: number | undefined,
    policyID: string | undefined,
    message?: string,
    conciergeChatReportID?: string,
) {
    const params: RespondToProactiveAppReviewParams = {response, policyID};
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.NVP_APP_REVIEW>> = [];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.NVP_APP_REVIEW>> = [];

    // Capture current values for failure data
    const originalResponse = currentProactiveAppReview?.response;
    const originalLastPrompt = currentProactiveAppReview?.lastPrompt;

    // For positive/negative responses, create an optimistic Concierge message
    if (message && conciergeChatReportID && response !== 'skip') {
        const conciergeAccountID = CONST.ACCOUNT_ID.CONCIERGE;
        const optimisticReportAction = ReportUtils.buildOptimisticAddCommentReportAction({
            text: message,
            actorAccountID: conciergeAccountID,
            reportID: conciergeChatReportID,
            currentUserEmail: userEmail,
            currentUserAccountID: userAccountID,
            delegateAccountIDParam: delegateAccountID,
        });
        const optimisticReportActionID = optimisticReportAction.reportAction.reportActionID;
        const currentTime = DateUtils.getDBTime();

        params.optimisticReportActionID = optimisticReportActionID;

        optimisticData.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${conciergeChatReportID}`,
                value: {
                    [optimisticReportActionID]: optimisticReportAction.reportAction,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${conciergeChatReportID}`,
                value: {
                    lastVisibleActionCreated: optimisticReportAction.reportAction.created,
                    lastMessageText: message,
                    lastActorAccountID: conciergeAccountID,
                    lastReadTime: currentTime,
                },
            },
        );

        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${conciergeChatReportID}`,
            value: {
                [optimisticReportActionID]: {
                    pendingAction: null,
                },
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${conciergeChatReportID}`,
            value: {
                [optimisticReportActionID]: {
                    errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        });
    }

    // Always add the NVP_APP_REVIEW updates
    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: ONYXKEYS.NVP_APP_REVIEW,
        value: {
            response,
            lastPrompt: DateUtils.getDBTime(),
        },
    });

    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: ONYXKEYS.NVP_APP_REVIEW,
        value: {
            response: originalResponse,
            lastPrompt: originalLastPrompt,
        },
    });

    // Record locally that this client prompted and got an answer. This is not optimistic data: the prompt
    // happened regardless of what the request returns, and nvp_appReview is server-owned, so the timestamp
    // we merge into it can be dropped by any authoritative push of that key.
    // The record is scoped by the session's accountID, not userAccountID: the modal can be on screen before
    // the personal details list hydrates, and until it does the caller's accountID is CONST.DEFAULT_NUMBER_ID,
    // which would stamp a record that never matches the signed-in account again.
    if (sessionAccountID) {
        Onyx.set(ONYXKEYS.APP_REVIEW_LAST_PROMPT, {accountID: sessionAccountID, lastPrompt: DateUtils.getDBTime()});
    }

    API.write(WRITE_COMMANDS.RESPOND_TO_PROACTIVE_APP_REVIEW, params, {optimisticData, successData, failureData});
}

/**
 * Verify the validation code for adding a secondary login within the contact method flow.
 *
 * This handles the complete flow for verifying a secondary login:
 * 1. Verifies the validation code entered by the user
 * 2. On success, stores the validateCode to allow adding the new email
 * 3. On failure, updates the state to reflect the failed verification
 *
 * @param validateCode - The validation code entered by the user
 */
function verifyAddSecondaryLoginCode(validateCode: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.PENDING_CONTACT_ACTION>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.PENDING_CONTACT_ACTION,
            value: {
                validateActionCode: validateCode,
                isLoading: true,
                errorFields: {
                    validateActionCode: null,
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.PENDING_CONTACT_ACTION | typeof ONYXKEYS.VALIDATE_ACTION_CODE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.PENDING_CONTACT_ACTION,
            value: {
                isVerifiedValidateActionCode: true,
                isLoading: false,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.VALIDATE_ACTION_CODE,
            value: {
                lastValidateCodeRequestedAt: null,
                lastValidateCodeReason: null,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.PENDING_CONTACT_ACTION>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.PENDING_CONTACT_ACTION,
            value: {
                isVerifiedValidateActionCode: false,
                isLoading: false,
            },
        },
    ];

    const parameters: VerifyAddSecondaryLoginCodeParams = {validateCode};

    API.write(WRITE_COMMANDS.VERIFY_ADD_SECONDARY_LOGIN_CODE, parameters, {optimisticData, successData, failureData});
}

function setServerErrorsOnForm(errors: Errors) {
    Onyx.set(ONYXKEYS.FORMS.NEW_CONTACT_METHOD_FORM, {
        errors,
    });
}

function updateIsVerifiedValidateActionCode(isVerifiedValidateActionCode: boolean) {
    Onyx.merge(ONYXKEYS.PENDING_CONTACT_ACTION, {
        isVerifiedValidateActionCode,
    });
}

function deleteExpenseRules(expenseRules: ExpenseRule[], selectedRuleKeys: string[], getKeyForRule: (rule: ExpenseRule) => string) {
    if (selectedRuleKeys.length === 0) {
        return;
    }

    // selectedRuleKeys are in format "${hash}-${index}" to distinguish duplicates
    const isRuleSelected = (rule: ExpenseRule, index: number) => {
        const keyForList = `${getKeyForRule(rule)}-${index}`;
        return selectedRuleKeys.includes(keyForList);
    };

    const optimisticRules = expenseRules.map((rule, index) => {
        if (isRuleSelected(rule, index)) {
            return {...rule, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE};
        }
        return rule;
    });

    const successRules = expenseRules.filter((rule, index) => !isRuleSelected(rule, index));
    const rulesForAPI = successRules.map(({pendingAction, errors, ...rule}) => rule);

    const failureRules = expenseRules.map((rule, index) => {
        if (isRuleSelected(rule, index)) {
            return {...rule, pendingAction: null, errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')};
        }
        return rule;
    });

    const parameters: SetPersonalExpenseRulesParams = {
        value: JSON.stringify(rulesForAPI),
        shouldUpdateMatchingTransactions: false,
        ruleToApply: '',
    };

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_EXPENSE_RULES>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.NVP_EXPENSE_RULES,
            value: optimisticRules,
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_EXPENSE_RULES>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.NVP_EXPENSE_RULES,
            value: successRules,
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_EXPENSE_RULES>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.NVP_EXPENSE_RULES,
            value: failureRules,
        },
    ];

    API.write(WRITE_COMMANDS.SET_PERSONAL_EXPENSE_RULES, parameters, {
        optimisticData,
        successData,
        failureData,
    });
}

function clearExpenseRuleErrors(expenseRules: ExpenseRule[], selectedRuleKey: string, getKeyForRule: (rule: ExpenseRule) => string) {
    const ruleIndex = expenseRules.findIndex((rule, index) => `${getKeyForRule(rule)}-${index}` === selectedRuleKey);

    if (ruleIndex === -1) {
        return;
    }

    const updatedExpenseRules = [...expenseRules];
    const rule = updatedExpenseRules.at(ruleIndex);

    if (!rule) {
        return;
    }

    updatedExpenseRules[ruleIndex] = {
        ...rule,
        pendingAction: null,
        errors: undefined,
    };

    Onyx.set(ONYXKEYS.NVP_EXPENSE_RULES, updatedExpenseRules);
}

function saveExpenseRule(
    expenseRules: ExpenseRule[],
    newRule: ExpenseRule,
    existingRuleKey: string | undefined,
    getKeyForRule: (rule: ExpenseRule) => string,
    shouldUpdateMatchingTransactions = false,
) {
    const isEditing = !!existingRuleKey;
    const pendingAction = isEditing ? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE : CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD;

    const ruleWithPendingAction: ExpenseRule = {
        ...newRule,
        pendingAction,
    };

    const ruleForSuccess: ExpenseRule = {
        ...newRule,
        pendingAction: null,
        errors: undefined,
    };

    let optimisticRules: ExpenseRule[];
    let successRules: ExpenseRule[];
    let failureRules: ExpenseRule[];

    if (isEditing) {
        let isUpdated = false;
        optimisticRules = expenseRules.map((rule) => {
            if (!isUpdated && getKeyForRule(rule) === existingRuleKey) {
                isUpdated = true;
                return ruleWithPendingAction;
            }
            return rule;
        });

        isUpdated = false;
        successRules = expenseRules.map((rule) => {
            if (!isUpdated && getKeyForRule(rule) === existingRuleKey) {
                isUpdated = true;
                return ruleForSuccess;
            }
            return rule;
        });

        failureRules = expenseRules.map((rule) => {
            if (getKeyForRule(rule) === existingRuleKey) {
                return {...rule, pendingAction: null, errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')};
            }
            return rule;
        });
    } else {
        optimisticRules = [...expenseRules, ruleWithPendingAction];
        successRules = [...expenseRules, ruleForSuccess];
        failureRules = expenseRules;
    }

    const rulesForAPI = successRules
        .filter((rule) => rule.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
        .map(({pendingAction: _pendingAction, errors: _errors, ...rule}) => rule);

    const parameters: SetPersonalExpenseRulesParams = {
        value: JSON.stringify(rulesForAPI),
        shouldUpdateMatchingTransactions,
        ruleToApply: shouldUpdateMatchingTransactions ? JSON.stringify(newRule) : '',
    };

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_EXPENSE_RULES>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.NVP_EXPENSE_RULES,
            value: optimisticRules,
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_EXPENSE_RULES>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.NVP_EXPENSE_RULES,
            value: successRules,
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_EXPENSE_RULES>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.NVP_EXPENSE_RULES,
            value: failureRules,
        },
    ];

    API.write(WRITE_COMMANDS.SET_PERSONAL_EXPENSE_RULES, parameters, {
        optimisticData,
        successData,
        failureData,
    });
}

function setDraftRule(ruleData: Partial<ExpenseRuleForm>) {
    Onyx.set(ONYXKEYS.FORMS.EXPENSE_RULE_FORM, ruleData);
}

function openTroubleshootSettingsPage() {
    API.read(READ_COMMANDS.OPEN_TROUBLESHOOT_SETTINGS_PAGE, null);
}

function openMultifactorAuthenticationRevokePage() {
    API.read(READ_COMMANDS.OPEN_MULTIFACTOR_AUTHENTICATION_REVOKE_PAGE, null);
}

function updateDraftRule(ruleData: Partial<ExpenseRuleForm>) {
    Onyx.merge(ONYXKEYS.FORMS.EXPENSE_RULE_FORM, ruleData);
}

function clearDraftRule() {
    Onyx.set(ONYXKEYS.FORMS.EXPENSE_RULE_FORM, null);
}

function setDraftMerchantRule(ruleData: Partial<MerchantRuleForm>) {
    Onyx.set(ONYXKEYS.FORMS.MERCHANT_RULE_FORM, ruleData);
}

function updateDraftMerchantRule(ruleData: Partial<MerchantRuleForm>) {
    Onyx.merge(ONYXKEYS.FORMS.MERCHANT_RULE_FORM, ruleData);
}

function clearDraftMerchantRule() {
    Onyx.set(ONYXKEYS.FORMS.MERCHANT_RULE_FORM, null);
}

function setDraftSpendRule(ruleData: Partial<SpendRuleForm>) {
    Onyx.set(ONYXKEYS.FORMS.SPEND_RULE_FORM, ruleData);
}

function updateDraftSpendRule(ruleData: Partial<SpendRuleForm>) {
    Onyx.merge(ONYXKEYS.FORMS.SPEND_RULE_FORM, ruleData);
}

function clearDraftSpendRule() {
    Onyx.set(ONYXKEYS.FORMS.SPEND_RULE_FORM, null);
}

function setDraftRequireFieldsRule(ruleData: Partial<RequireFieldsRuleForm>) {
    Onyx.set(ONYXKEYS.FORMS.REQUIRE_FIELDS_RULE_FORM, ruleData);
}

function updateDraftRequireFieldsRule(ruleData: Partial<RequireFieldsRuleForm>) {
    Onyx.merge(ONYXKEYS.FORMS.REQUIRE_FIELDS_RULE_FORM, ruleData);
}

function clearDraftRequireFieldsRule() {
    Onyx.set(ONYXKEYS.FORMS.REQUIRE_FIELDS_RULE_FORM, null);
}

function setDraftFlagForReviewRule(ruleData: Partial<FlagForReviewRuleForm>) {
    Onyx.set(ONYXKEYS.FORMS.FLAG_FOR_REVIEW_RULE_FORM, ruleData);
}

function updateDraftFlagForReviewRule(ruleData: Partial<FlagForReviewRuleForm>) {
    Onyx.merge(ONYXKEYS.FORMS.FLAG_FOR_REVIEW_RULE_FORM, ruleData);
}

function clearDraftFlagForReviewRule() {
    Onyx.set(ONYXKEYS.FORMS.FLAG_FOR_REVIEW_RULE_FORM, null);
}

function setDraftMerchantTypeRule(ruleData: Partial<MerchantTypeRuleForm>) {
    Onyx.set(ONYXKEYS.FORMS.MERCHANT_TYPE_RULE_FORM, ruleData);
}

function updateDraftMerchantTypeRule(ruleData: Partial<MerchantTypeRuleForm>) {
    Onyx.merge(ONYXKEYS.FORMS.MERCHANT_TYPE_RULE_FORM, ruleData);
}

function clearDraftMerchantTypeRule() {
    Onyx.set(ONYXKEYS.FORMS.MERCHANT_TYPE_RULE_FORM, null);
}

export {
    revokeDevice,
    clearRevokeError,
    closeAccount,
    setServerErrorsOnForm,
    dismissReferralBanner,
    dismissASAPSubmitExplanation,
    resendValidateCode,
    requestContactMethodValidateCode,
    updateNewsletterSubscription,
    requestEmailUnblock,
    deleteContactMethod,
    clearContactMethodErrors,
    dismissContactMethodError,
    clearContactMethod,
    addNewContactMethod,
    validateSecondaryLogin,
    isBlockedFromConcierge,
    subscribeToUserEvents,
    updatePreferredSkinTone,
    setInboxTab,
    updateChatPriorityMode,
    setActiveServer,
    togglePlatformMute,
    setAlertContactMethod,
    setContactMethodWhatsAppPreference,
    joinScreenShare,
    clearScreenShareRequest,
    generateStatementPDF,
    setContactMethodAsDefault,
    updateTheme,
    setHighContrastIntent,
    resetContactMethodValidateCodeSentState,
    updateCustomStatus,
    clearCustomStatus,
    updateDraftCustomStatus,
    updateStatusDraftCustomClearAfterDate,
    clearDraftCustomStatus,
    requestRefund,
    setNameValuePair,
    joinIntegrationWaitlist,
    clearIntegrationWaitlistError,
    joinAccountingIntegrationWaitlist,
    clearAccountingIntegrationWaitlistError,
    setSubmitMigrationModalShown,
    clearUnvalidatedNewContactMethodAction,
    clearPendingContactActionErrors,
    requestValidateCodeAction,
    clearValidateCodeActionError,
    setIsDebugModeEnabled,
    setShouldShowBranchNameInTitle,
    setShouldHideEnvironmentBadge,
    setBetaOverride,
    clearBetaOverride,
    clearBetaOverrides,
    lockAccount,
    requestUnlockAccount,
    clearUnlockAccountError,
    respondToProactiveAppReview,
    verifyAddSecondaryLoginCode,
    updateIsVerifiedValidateActionCode,
    setDraftRule,
    updateDraftRule,
    clearDraftRule,
    saveExpenseRule,
    deleteExpenseRules,
    clearExpenseRuleErrors,
    setDraftMerchantRule,
    updateDraftMerchantRule,
    clearDraftMerchantRule,
    setDraftSpendRule,
    updateDraftSpendRule,
    clearDraftSpendRule,
    setDraftRequireFieldsRule,
    updateDraftRequireFieldsRule,
    clearDraftRequireFieldsRule,
    setDraftFlagForReviewRule,
    updateDraftFlagForReviewRule,
    clearDraftFlagForReviewRule,
    setDraftMerchantTypeRule,
    updateDraftMerchantTypeRule,
    clearDraftMerchantTypeRule,
    openTroubleshootSettingsPage,
    openMultifactorAuthenticationRevokePage,
    dismissMarketingWindow,
};

export {type LockAccountOnyxKey};
