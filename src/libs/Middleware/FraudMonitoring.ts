import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import FraudProtection from '@libs/FraudProtection';
import {DEVICE_PARTNER_IDS} from '@libs/UserUtils';

import CONST, {FRAUD_PROTECTION_EVENT} from '@src/CONST';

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
    [WRITE_COMMANDS.ADD_NEW_CONTACT_METHOD]: () => ({event: FRAUD_PROTECTION_EVENT.ADD_SECONDARY_LOGIN}),
    [WRITE_COMMANDS.DELETE_CONTACT_METHOD]: () => ({event: FRAUD_PROTECTION_EVENT.REMOVE_SECONDARY_LOGIN}),
    [WRITE_COMMANDS.REVOKE_DEVICE]: createRevokeDeviceSignal,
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
