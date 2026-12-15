import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import FraudProtection from '@libs/FraudProtection';
import {DEVICE_PARTNER_IDS} from '@libs/UserUtils';

import CONST, {FRAUD_PROTECTION_ATTRIBUTE, FRAUD_PROTECTION_EVENT} from '@src/CONST';

import {CONST as COMMON_CONST, Str} from 'expensify-common';

import type Middleware from './types';

type FraudSignal = {
    event: string;
    attribute?: {
        key: string;
        value: string;
        shouldHash?: boolean;
    };
};

type FraudSignalFactory = (requestData?: Record<string, unknown>, responseData?: Record<string, unknown>) => FraudSignal | undefined;

// Flag commands that create new accounts so the fraud protection backend can detect invite spam.
const createNewAccountCountSignal: FraudSignalFactory = (_, responseData) => {
    const newAccountCount = responseData?.newAccountCount;
    if (typeof newAccountCount !== 'number' || newAccountCount <= 0) {
        return undefined;
    }
    return {event: FRAUD_PROTECTION_EVENT.NEW_EMAILS_INVITED, attribute: {key: 'new_account_count', value: newAccountCount.toString()}};
};

const buildHashedCardNumberAttribute = (responseData: Record<string, unknown> | undefined): FraudSignal['attribute'] => {
    const pan = responseData?.pan;
    return typeof pan === 'string' && pan ? {key: 'hashed_card_number', value: pan, shouldHash: true} : undefined;
};

const revealedCardFraudSignal: FraudSignalFactory = (_, responseData) => ({
    event: FRAUD_PROTECTION_EVENT.VIEW_VIRTUAL_CARD_PAN,
    attribute: buildHashedCardNumberAttribute(responseData),
});

// RevokeDevice is also used for Integration Server API credentials, which should not emit RemoveDevice.
const createRevokeDeviceSignal: FraudSignalFactory = (requestData) => {
    const partnerID = requestData?.partnerID;
    const partnerUserID = requestData?.partnerUserID;
    if (typeof partnerID !== 'number' || !DEVICE_PARTNER_IDS.has(partnerID)) {
        return undefined;
    }
    if (typeof partnerUserID === 'string' && partnerUserID.startsWith(CONST.INTEGRATION_SERVER_OAUTH_LOGIN_PREFIX)) {
        return undefined;
    }
    return {event: FRAUD_PROTECTION_EVENT.REMOVE_DEVICE};
};

const buildValidateCodeReasonAttribute = (reason: string): FraudSignal['attribute'] => ({key: FRAUD_PROTECTION_ATTRIBUTE.VALIDATE_CODE_REASON.KEY, value: reason});

// The reason is always set, so a rule never reads the reason left in the session by an earlier code request
const createValidateCodeRequestedSignal =
    (reason: string): FraudSignalFactory =>
    () => ({event: FRAUD_PROTECTION_EVENT.REQUEST_VALIDATE_CODE, attribute: buildValidateCodeReasonAttribute(reason)});

// Some flows still request a code without a reasonCode, e.g. closing the account
const getValidateCodeRequestedWithReasonCodeSignal: FraudSignalFactory = (requestData) => {
    const reasonCode = requestData?.reasonCode;
    const reason = typeof reasonCode === 'string' && reasonCode ? reasonCode : FRAUD_PROTECTION_ATTRIBUTE.VALIDATE_CODE_REASON.OTHER;
    return {event: FRAUD_PROTECTION_EVENT.REQUEST_VALIDATE_CODE, attribute: buildValidateCodeReasonAttribute(reason)};
};

// Some of these commands only take a magic code in some flows, e.g. UpdateDelegateRole after the user has already validated, so the event is only sent when a code was used.
// The request doesn't say what the code was for, but each command only uses it for one thing.
const createValidateCodeUsedSignal =
    (reason: string): FraudSignalFactory =>
    (requestData) => {
        const validateCode = requestData?.validateCode;
        if (typeof validateCode !== 'string' || !validateCode) {
            return undefined;
        }
        return {event: FRAUD_PROTECTION_EVENT.USE_VALIDATE_CODE, attribute: buildValidateCodeReasonAttribute(reason)};
    };

// The 2FA step of sign in sends the same magic code again with the 2FA code, so only the first step counts as using it.
const getSignInValidateCodeSignal: FraudSignalFactory = (requestData, responseData) =>
    requestData?.twoFactorAuthCode ? undefined : createValidateCodeUsedSignal(COMMON_CONST.VALIDATE_CODE_REASONS.SIGN_IN)(requestData, responseData);

// BeginSignIn doesn't send a code to SAML accounts, so the backend tells us whether it sent one.
const getBeginSignInSignal: FraudSignalFactory = (requestData, responseData) =>
    responseData?.validateCodeSent === true ? createValidateCodeRequestedSignal(COMMON_CONST.VALIDATE_CODE_REASONS.SIGN_IN)(requestData, responseData) : undefined;

// The event doesn't include the login, so Group-IB is told whether it's a phone number, which takeovers often add to receive codes by text
const createLoginChangedSignal =
    (event: string): FraudSignalFactory =>
    (requestData) => {
        const partnerUserID = requestData?.partnerUserID;
        if (typeof partnerUserID !== 'string' || !partnerUserID) {
            return {event};
        }
        const loginType = Str.isSMSLogin(partnerUserID) ? FRAUD_PROTECTION_ATTRIBUTE.LOGIN_TYPE.PHONE : FRAUD_PROTECTION_ATTRIBUTE.LOGIN_TYPE.EMAIL;
        return {event, attribute: {key: FRAUD_PROTECTION_ATTRIBUTE.LOGIN_TYPE.KEY, value: loginType}};
    };

const getFraudAlertResolvedSignal: FraudSignalFactory = (requestData) => {
    const isFraud = requestData?.isFraud;
    if (typeof isFraud !== 'boolean') {
        return {event: FRAUD_PROTECTION_EVENT.RESOLVE_FRAUD_ALERT};
    }
    return {event: FRAUD_PROTECTION_EVENT.RESOLVE_FRAUD_ALERT, attribute: {key: FRAUD_PROTECTION_ATTRIBUTE.IS_FRAUD.KEY, value: isFraud ? 'true' : 'false'}};
};

// The first step only checks the old device, the device is replaced once the code from the new one is verified.
const getTwoFactorDeviceReplacedSignal: FraudSignalFactory = (requestData) => (requestData?.step === 'verify_new' ? {event: FRAUD_PROTECTION_EVENT.REPLACE_TWO_FACTOR_DEVICE} : undefined);

const getEmployeeRoles = (employees: unknown): string[] => {
    if (typeof employees !== 'string') {
        return [];
    }

    // A malformed payload must not throw here, because that would fail the API response this middleware passes on.
    try {
        const parsedEmployees: unknown = JSON.parse(employees);
        if (!Array.isArray(parsedEmployees)) {
            return [];
        }
        return parsedEmployees.flatMap((employee: unknown) =>
            typeof employee === 'object' && employee !== null && 'role' in employee && typeof employee.role === 'string' ? [employee.role] : [],
        );
    } catch {
        return [];
    }
};

const buildPolicyRoleAttribute = (role: string): FraudSignal['attribute'] => ({key: FRAUD_PROTECTION_ATTRIBUTE.POLICY_ROLE.KEY, value: role});

const POLICY_ADMIN_ADDED_SIGNAL: FraudSignal = {event: FRAUD_PROTECTION_EVENT.ADD_POLICY_ADMIN, attribute: buildPolicyRoleAttribute(CONST.POLICY.ROLE.ADMIN)};

// One request can add members and admins together, so it counts as adding an admin when any of them is one, since that's the riskier action.
// Otherwise a request almost always adds members with a single role, so the first one stands for the rest.
const getPolicyMembersAddedSignal: FraudSignalFactory = (requestData) => {
    const roles = getEmployeeRoles(requestData?.employees);
    if (roles.includes(CONST.POLICY.ROLE.ADMIN)) {
        return POLICY_ADMIN_ADDED_SIGNAL;
    }
    const firstRole = roles.at(0);
    if (!firstRole) {
        return {event: FRAUD_PROTECTION_EVENT.ADD_POLICY_MEMBER};
    }
    return {event: FRAUD_PROTECTION_EVENT.ADD_POLICY_MEMBER, attribute: buildPolicyRoleAttribute(firstRole)};
};

// Only promotions to admin are tracked, other role changes don't give more access to the workspace.
const getPolicyAdminPromotedSignal: FraudSignalFactory = (requestData) =>
    getEmployeeRoles(requestData?.employees).includes(CONST.POLICY.ROLE.ADMIN) ? POLICY_ADMIN_ADDED_SIGNAL : undefined;

const fraudSignalFactoryByApiCommand: Record<string, FraudSignalFactory> = {
    [READ_COMMANDS.SIGN_IN_WITH_SUPPORT_AUTH_TOKEN]: () => ({event: FRAUD_PROTECTION_EVENT.START_SUPPORT_SESSION}),
    [SIDE_EFFECT_REQUEST_COMMANDS.CONNECT_AS_DELEGATE]: () => ({event: FRAUD_PROTECTION_EVENT.START_COPILOT_SESSION}),
    [SIDE_EFFECT_REQUEST_COMMANDS.DISCONNECT_AS_DELEGATE]: () => ({event: FRAUD_PROTECTION_EVENT.STOP_COPILOT_SESSION}),
    [WRITE_COMMANDS.CREATE_EXPENSIFY_CARD]: () => ({event: FRAUD_PROTECTION_EVENT.ISSUE_EXPENSIFY_CARD}),
    [WRITE_COMMANDS.CREATE_ADMIN_ISSUED_VIRTUAL_CARD]: () => ({event: FRAUD_PROTECTION_EVENT.ISSUE_ADMIN_ISSUED_VIRTUAL_CARD}),
    [WRITE_COMMANDS.REQUEST_REPLACEMENT_EXPENSIFY_CARD]: () => ({event: FRAUD_PROTECTION_EVENT.REQUEST_NEW_PHYSICAL_EXPENSIFY_CARD}),
    [WRITE_COMMANDS.REPORT_VIRTUAL_EXPENSIFY_CARD_FRAUD]: () => ({event: FRAUD_PROTECTION_EVENT.REQUEST_NEW_VIRTUAL_EXPENSIFY_CARD}),
    [WRITE_COMMANDS.MERGE_WITH_VALIDATE_CODE]: () => ({event: FRAUD_PROTECTION_EVENT.MERGE_ACCOUNT}),
    [WRITE_COMMANDS.ENABLE_TWO_FACTOR_AUTH]: () => ({event: FRAUD_PROTECTION_EVENT.TOGGLE_TWO_FACTOR_AUTH}),
    [WRITE_COMMANDS.DISABLE_TWO_FACTOR_AUTH]: () => ({event: FRAUD_PROTECTION_EVENT.DISABLE_TWO_FACTOR_AUTH}),
    [WRITE_COMMANDS.REPLACE_TWO_FACTOR_DEVICE]: getTwoFactorDeviceReplacedSignal,
    [WRITE_COMMANDS.ADD_NEW_CONTACT_METHOD]: createLoginChangedSignal(FRAUD_PROTECTION_EVENT.ADD_SECONDARY_LOGIN),
    [WRITE_COMMANDS.DELETE_CONTACT_METHOD]: createLoginChangedSignal(FRAUD_PROTECTION_EVENT.REMOVE_SECONDARY_LOGIN),
    [WRITE_COMMANDS.REVOKE_DEVICE]: createRevokeDeviceSignal,
    [WRITE_COMMANDS.SET_CONTACT_METHOD_AS_DEFAULT]: createLoginChangedSignal(FRAUD_PROTECTION_EVENT.CHANGE_PRIMARY_LOGIN),
    [READ_COMMANDS.BEGIN_SIGNIN]: getBeginSignInSignal,
    [WRITE_COMMANDS.REQUEST_NEW_VALIDATE_CODE]: getValidateCodeRequestedWithReasonCodeSignal,
    [WRITE_COMMANDS.RESEND_VALIDATE_CODE]: getValidateCodeRequestedWithReasonCodeSignal,
    [WRITE_COMMANDS.REQUEST_CONTACT_METHOD_VALIDATE_CODE]: createValidateCodeRequestedSignal(FRAUD_PROTECTION_ATTRIBUTE.VALIDATE_CODE_REASON.CONTACT_METHOD),
    [WRITE_COMMANDS.SIGN_IN_USER]: getSignInValidateCodeSignal,
    [WRITE_COMMANDS.SIGN_IN_USER_WITH_LINK]: getSignInValidateCodeSignal,
    [WRITE_COMMANDS.VALIDATE_SECONDARY_LOGIN]: createValidateCodeUsedSignal(FRAUD_PROTECTION_ATTRIBUTE.VALIDATE_CODE_REASON.CONTACT_METHOD),
    [WRITE_COMMANDS.VERIFY_ADD_SECONDARY_LOGIN_CODE]: createValidateCodeUsedSignal(COMMON_CONST.VALIDATE_CODE_REASONS.ADD_CONTACT_METHOD),
    [WRITE_COMMANDS.UPDATE_DELEGATE_ROLE]: createValidateCodeUsedSignal(COMMON_CONST.VALIDATE_CODE_REASONS.UPDATE_DELEGATE),
    [WRITE_COMMANDS.UPDATE_PRIVATE_PERSONAL_DETAILS]: createValidateCodeUsedSignal(COMMON_CONST.VALIDATE_CODE_REASONS.UPDATE_PERSONAL_DETAILS),
    [WRITE_COMMANDS.UPDATE_PERSONAL_DETAILS_FOR_WALLET]: createValidateCodeUsedSignal(COMMON_CONST.VALIDATE_CODE_REASONS.UPDATE_PERSONAL_DETAILS),
    [WRITE_COMMANDS.SET_PERSONAL_DETAILS_AND_SHIP_EXPENSIFY_CARDS]: createValidateCodeUsedSignal(COMMON_CONST.VALIDATE_CODE_REASONS.SHIP_CARD),
    [WRITE_COMMANDS.APPROVE_DIGITAL_WALLET_CARD_ADDITION]: createValidateCodeUsedSignal(CONST.EXPENSIFY_CARD.APPROVE_DIGITAL_WALLET_VALIDATE_CODE_REASON),
    [WRITE_COMMANDS.UNLINK_LOGIN]: createValidateCodeUsedSignal(FRAUD_PROTECTION_ATTRIBUTE.VALIDATE_CODE_REASON.CONTACT_METHOD),
    [WRITE_COMMANDS.VALIDATE_USER_AND_GET_ACCESSIBLE_POLICIES]: createValidateCodeUsedSignal(COMMON_CONST.VALIDATE_CODE_REASONS.VALIDATE_ACCOUNT),
    [SIDE_EFFECT_REQUEST_COMMANDS.MERGE_INTO_ACCOUNT_AND_LOGIN]: createValidateCodeUsedSignal(FRAUD_PROTECTION_ATTRIBUTE.VALIDATE_CODE_REASON.MERGE_ACCOUNT),
    [WRITE_COMMANDS.ADD_DELEGATE]: () => ({event: FRAUD_PROTECTION_EVENT.ADD_DELEGATE}),
    [WRITE_COMMANDS.REMOVE_DELEGATE]: () => ({event: FRAUD_PROTECTION_EVENT.REMOVE_DELEGATE}),
    [WRITE_COMMANDS.RESOLVE_FRAUD_ALERT]: getFraudAlertResolvedSignal,
    [WRITE_COMMANDS.FREEZE_CARD]: () => ({event: FRAUD_PROTECTION_EVENT.FREEZE_CARD}),
    [WRITE_COMMANDS.UNFREEZE_CARD]: () => ({event: FRAUD_PROTECTION_EVENT.UNFREEZE_CARD}),
    [SIDE_EFFECT_REQUEST_COMMANDS.REVEAL_CARD_PIN]: () => ({event: FRAUD_PROTECTION_EVENT.REVEAL_CARD_PIN}),
    [SIDE_EFFECT_REQUEST_COMMANDS.CHANGE_CARD_PIN]: () => ({event: FRAUD_PROTECTION_EVENT.CHANGE_CARD_PIN}),
    [WRITE_COMMANDS.ADD_MEMBERS_TO_WORKSPACE]: getPolicyMembersAddedSignal,
    [WRITE_COMMANDS.UPDATE_WORKSPACE_MEMBERS_ROLE]: getPolicyAdminPromotedSignal,
    [WRITE_COMMANDS.ADD_DOMAIN_MEMBER]: () => ({event: FRAUD_PROTECTION_EVENT.ADD_DOMAIN_MEMBER}),
    [WRITE_COMMANDS.ADD_DOMAIN_ADMIN]: () => ({event: FRAUD_PROTECTION_EVENT.ADD_DOMAIN_ADMIN}),
    [WRITE_COMMANDS.UPDATE_EXPENSIFY_CARD_LIMIT]: (requestData) =>
        requestData?.isVirtualCard === true ? {event: FRAUD_PROTECTION_EVENT.EDIT_LIMIT_ADMIN_ISSUE_VIRTUAL_CARD} : {event: FRAUD_PROTECTION_EVENT.EDIT_EXPENSIFY_CARD_LIMIT},
    [WRITE_COMMANDS.ADD_PAYMENT_CARD]: () => ({event: FRAUD_PROTECTION_EVENT.ADD_BILLING_CARD}),
    [WRITE_COMMANDS.ADD_PAYMENT_CARD_SCA]: () => ({event: FRAUD_PROTECTION_EVENT.ADD_BILLING_CARD}),
    [SIDE_EFFECT_REQUEST_COMMANDS.REVEAL_EXPENSIFY_TRAVEL_CARD_DETAILS]: revealedCardFraudSignal,
    [SIDE_EFFECT_REQUEST_COMMANDS.SET_PERSONAL_DETAILS_AND_REVEAL_EXPENSIFY_CARD]: revealedCardFraudSignal,
    [WRITE_COMMANDS.FINISH_CORPAY_BANK_ACCOUNT_ONBOARDING]: () => ({event: FRAUD_PROTECTION_EVENT.BUSINESS_BANK_ACCOUNT_SETUP}),
    [WRITE_COMMANDS.CONNECT_BANK_ACCOUNT_MANUALLY]: () => ({event: FRAUD_PROTECTION_EVENT.BUSINESS_BANK_ACCOUNT_SETUP}),
    [WRITE_COMMANDS.CONNECT_BANK_ACCOUNT_WITH_PLAID]: () => ({event: FRAUD_PROTECTION_EVENT.BUSINESS_BANK_ACCOUNT_SETUP}),
    [WRITE_COMMANDS.ADD_PERSONAL_BANK_ACCOUNT]: () => ({event: FRAUD_PROTECTION_EVENT.PERSONAL_BANK_ACCOUNT_SETUP}),
    [WRITE_COMMANDS.INVITE_TO_GROUP_CHAT]: createNewAccountCountSignal,
    [WRITE_COMMANDS.INVITE_TO_ROOM]: createNewAccountCountSignal,
    [WRITE_COMMANDS.SEND_MONEY_ELSEWHERE]: createNewAccountCountSignal,
    [WRITE_COMMANDS.SEND_MONEY_WITH_WALLET]: createNewAccountCountSignal,
    [WRITE_COMMANDS.OPEN_REPORT]: createNewAccountCountSignal,
};

const FraudMonitoring: Middleware = (response, request) =>
    response.then((responseData) => {
        if (!responseData || responseData.jsonCode !== CONST.JSON_CODE.SUCCESS) {
            return responseData;
        }

        const createFraudSignal = fraudSignalFactoryByApiCommand[request.command];
        if (!createFraudSignal) {
            return responseData;
        }

        const signal = createFraudSignal(request.data, responseData);
        if (!signal) {
            return responseData;
        }

        FraudProtection.sendEvent(signal.event);

        if (!signal.attribute) {
            return responseData;
        }

        FraudProtection.setAttribute(signal.attribute.key, signal.attribute.value, signal.attribute.shouldHash);
        return responseData;
    });

export default FraudMonitoring;
