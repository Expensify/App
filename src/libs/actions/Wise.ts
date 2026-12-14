import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import {read, write} from '@libs/API';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {getCommandURL} from '@libs/ApiUtils';
import {isWiseOnboardingStatusWaitingOnAdmin} from '@libs/BankAccountUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import fileDownload from '@libs/fileDownload';
import Log from '@libs/Log';
import enhanceParameters from '@libs/Network/enhanceParameters';
import {canReuseWiseQuote, getWiseQuoteRequest} from '@libs/WiseQuoteUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';
import type {OnyxData} from '@src/types/onyx/Request';

import type {ValueOf} from 'type-fest';

import Onyx from 'react-native-onyx';

type WiseEmbeddedLinkKey = typeof ONYXKEYS.RAM_ONLY_WISE_KYC_REVIEW_EMBEDDED_LINK | typeof ONYXKEYS.RAM_ONLY_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK;

/** Builds the loading state and the error of a fetch of a link to one of Wise's hosted pages. The server puts the link itself in the key. */
function buildWiseEmbeddedLinkOnyxData(key: WiseEmbeddedLinkKey): OnyxData<WiseEmbeddedLinkKey> {
    return {
        optimisticData: [{onyxMethod: Onyx.METHOD.SET, key, value: {isLoading: true}}],
        successData: [{onyxMethod: Onyx.METHOD.MERGE, key, value: {isLoading: false}}],
        failureData: [{onyxMethod: Onyx.METHOD.MERGE, key, value: {isLoading: false, errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')}}],
    };
}

/** Fetches a fresh link to Wise's hosted KYC form for the bank account */
function getWiseKYCReviewEmbeddedLink(bankAccountID: number, redirectURL: string) {
    read(READ_COMMANDS.GET_WISE_KYC_REVIEW_EMBEDDED_LINK, {bankAccountID, redirectURL}, buildWiseEmbeddedLinkOnyxData(ONYXKEYS.RAM_ONLY_WISE_KYC_REVIEW_EMBEDDED_LINK));
}

/** Fetches a fresh link to Wise's hosted page where the admin authorizes Wise to debit the bank account */
function getWisePaymentInstrumentEmbeddedLink(bankAccountID: number, redirectURL: string) {
    read(READ_COMMANDS.GET_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK, {bankAccountID, redirectURL}, buildWiseEmbeddedLinkOnyxData(ONYXKEYS.RAM_ONLY_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK));
}

/**
 * Records the payment instrument Wise created when the admin authorized direct debit, which Wise names only in its redirect back to the app.
 * The admin reaches Wise's direct-debit page either as a standalone step or at the end of Wise's KYC form, so a redirect from it means they finished, and the account
 * shows in review. The pending field keeps it there until the server answers, since updates missed during the redirect can replay first. The instrument is kept until the
 * server records it, since Wise refuses to authorize the bank account again, so a failed save asks the admin to send it again.
 *
 * @param onboardingStatus - the account's status when Wise redirected. Only a status waiting on the admin changes optimistically, so an onboarding that moved on keeps what the server sent.
 */
function setWisePaymentInstrument(bankAccountID: number, paymentInstrumentID: string, onboardingStatus: ValueOf<typeof CONST.WISE.ONBOARDING_STATUS>) {
    const isWaitingForAdmin = isWiseOnboardingStatusWaitingOnAdmin(onboardingStatus);
    const onyxData: OnyxData<typeof ONYXKEYS.BANK_ACCOUNT_LIST | typeof ONYXKEYS.WISE_UNSAVED_PAYMENT_INSTRUMENTS> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.BANK_ACCOUNT_LIST,
                value: {
                    [bankAccountID]: {
                        ...(isWaitingForAdmin && {accountData: {additionalData: {wise: {status: CONST.WISE.ONBOARDING_STATUS.IN_REVIEW}}}}),
                        pendingFields: {[CONST.WISE.PAYMENT_INSTRUMENT_FIELD]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.WISE_UNSAVED_PAYMENT_INSTRUMENTS,
                value: {[bankAccountID]: {paymentInstrumentID, errors: null}},
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.BANK_ACCOUNT_LIST,
                value: {[bankAccountID]: {pendingFields: {[CONST.WISE.PAYMENT_INSTRUMENT_FIELD]: null}}},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.WISE_UNSAVED_PAYMENT_INSTRUMENTS,
                value: {[bankAccountID]: null},
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.BANK_ACCOUNT_LIST,
                value: {
                    [bankAccountID]: {
                        ...(isWaitingForAdmin && {accountData: {additionalData: {wise: {status: CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED}}}}),
                        pendingFields: {[CONST.WISE.PAYMENT_INSTRUMENT_FIELD]: null},
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.WISE_UNSAVED_PAYMENT_INSTRUMENTS,
                value: {[bankAccountID]: {errors: getMicroSecondOnyxErrorWithTranslationKey('walletPage.wiseOnboarding.directDebitRequired.authorizationFailed')}},
            },
        ],
    };

    write(WRITE_COMMANDS.SET_WISE_PAYMENT_INSTRUMENT, {bankAccountID, paymentInstrumentID}, onyxData);
}

/**
 * Asks Wise for a price for paying the report, unless the report holds a valid one for the same payment.
 * The server merges the new quote, or why Wise refused it, into the report, so the old ones are dropped first.
 */
function getWiseQuote(report: Report, full: boolean, bankAccountID: number, isFXCostPaidByCompany: boolean | undefined) {
    const request = getWiseQuoteRequest(report, full, bankAccountID, isFXCostPaidByCompany);
    if (canReuseWiseQuote(report, request)) {
        return;
    }

    const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}` as const;
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.REPORT> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportKey,
                value: {wiseQuote: null, wiseQuoteError: null, wiseQuoteRequest: {...request, hasResponse: false}, errorFields: {wiseQuote: null}},
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportKey,
                value: {wiseQuoteRequest: {hasResponse: true}},
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportKey,
                value: {errorFields: {wiseQuote: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')}},
            },
        ],
    };

    read(READ_COMMANDS.GET_WISE_QUOTE, {reportID: report.reportID, full, bankAccountID}, onyxData);
}

/**
 * Downloads the receipt of the report's Wise transfer. The server fetches it from Wise and responds with the PDF itself, so the
 * request bypasses the API queue and nothing goes to Onyx. The server responds with JSON when Wise has no receipt for the transfer.
 */
function downloadWiseTransferReceipt(reportID: string, translate: LocalizedTranslate, onDownloadFailed: () => void): Promise<void> {
    const finalParameters = enhanceParameters(READ_COMMANDS.GET_WISE_TRANSFER_RECEIPT, {reportID});
    const formData = new FormData();
    for (const [key, value] of Object.entries(finalParameters)) {
        formData.append(key, String(value));
    }

    return fileDownload(
        translate,
        getCommandURL({command: READ_COMMANDS.GET_WISE_TRANSFER_RECEIPT}),
        `Wise_Receipt_${reportID}.pdf`,
        '',
        false,
        formData,
        CONST.NETWORK.METHOD.POST,
        onDownloadFailed,
    );
}

/** Drops the link to one of Wise's hosted pages, which carries a token */
function clearWiseEmbeddedLink(key: WiseEmbeddedLinkKey) {
    Onyx.set(key, null);
}

/** Shows the authorization as failed when Wise's redirect after a finished authorization names no instrument, which leaves nothing to send the server */
function setWisePaymentInstrumentMissingError(bankAccountID: number) {
    Log.warn('Wise redirect after a finished direct-debit authorization has no payment instrument ID', {bankAccountID});
    Onyx.merge(ONYXKEYS.WISE_UNSAVED_PAYMENT_INSTRUMENTS, {
        [bankAccountID]: {errors: getMicroSecondOnyxErrorWithTranslationKey('walletPage.wiseOnboarding.directDebitRequired.authorizationFailed')},
    });
}

/** Drops the error of an authorization that named no instrument, once the admin authorizes again */
function clearWisePaymentInstrumentError(bankAccountID: number) {
    Onyx.merge(ONYXKEYS.WISE_UNSAVED_PAYMENT_INSTRUMENTS, {[bankAccountID]: null});
}

/**
 * Optimistic update with no API call: sets the account's Wise onboarding to in review on the device as soon as Wise's hosted KYC form ends with success.
 * Wise sends the form's real result only to our server, through a webhook, so the bank account the server sends next replaces this status with the real one.
 */
function setOptimisticWiseOnboardingInReview(bankAccountID: number) {
    Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {[bankAccountID]: {accountData: {additionalData: {wise: {status: CONST.WISE.ONBOARDING_STATUS.IN_REVIEW}}}}});
}

export {
    clearWiseEmbeddedLink,
    clearWisePaymentInstrumentError,
    downloadWiseTransferReceipt,
    getWiseKYCReviewEmbeddedLink,
    getWisePaymentInstrumentEmbeddedLink,
    getWiseQuote,
    setOptimisticWiseOnboardingInReview,
    setWisePaymentInstrument,
    setWisePaymentInstrumentMissingError,
};
export type {WiseEmbeddedLinkKey};
