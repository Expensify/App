import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import {read, write} from '@libs/API';
import type {SimulateWiseEventParams, SimulateWiseOnboardingEventParams} from '@libs/API/parameters';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {getCommandURL} from '@libs/ApiUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import fileDownload from '@libs/fileDownload';
import enhanceParameters from '@libs/Network/enhanceParameters';
import {canReuseWiseQuote, getWiseQuoteRequest} from '@libs/WiseQuoteUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';
import type {OnyxData} from '@src/types/onyx/Request';

import Onyx from 'react-native-onyx';

import {getAllIncludingOngoing} from './PersistedRequests';

type WiseEmbeddedLinkKey = typeof ONYXKEYS.RAM_ONLY_WISE_KYC_REVIEW_EMBEDDED_LINK | typeof ONYXKEYS.RAM_ONLY_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK;

/** Builds the loading state and the error of a fetch of a link to one of Wise's hosted pages. The server puts the link itself in the key. */
function buildWiseEmbeddedLinkOnyxData(key: WiseEmbeddedLinkKey): OnyxData<WiseEmbeddedLinkKey> {
    return {
        optimisticData: [{onyxMethod: Onyx.METHOD.SET, key, value: {isLoading: true}}],
        successData: [{onyxMethod: Onyx.METHOD.MERGE, key, value: {isLoading: false}}],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key,
                value: {
                    isLoading: false,
                    errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        ],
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
 * The admin reaches Wise's direct-debit page either as a standalone step or at the end of Wise's KYC form, so a redirect from it means they finished. The pending field shows
 * the account in review until the server answers, and leaves the status alone, since the server sends a status only when it changes. The instrument is kept until the server
 * records it, since Wise refuses to authorize the bank account again, so a failed save asks the admin to send it again.
 */
function setWisePaymentInstrument(bankAccountID: number, paymentInstrumentID: string) {
    const onyxData: OnyxData<typeof ONYXKEYS.BANK_ACCOUNT_LIST | typeof ONYXKEYS.WISE_UNSAVED_PAYMENT_INSTRUMENTS> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.BANK_ACCOUNT_LIST,
                value: {
                    [bankAccountID]: {
                        pendingFields: {
                            [CONST.WISE.PAYMENT_INSTRUMENT_FIELD]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                        },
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
                value: {
                    [bankAccountID]: {
                        pendingFields: {[CONST.WISE.PAYMENT_INSTRUMENT_FIELD]: null},
                    },
                },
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
                        pendingFields: {[CONST.WISE.PAYMENT_INSTRUMENT_FIELD]: null},
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.WISE_UNSAVED_PAYMENT_INSTRUMENTS,
                value: {
                    [bankAccountID]: {
                        errors: getMicroSecondOnyxErrorWithTranslationKey('walletPage.wiseOnboarding.directDebitRequired.authorizationFailed'),
                    },
                },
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
                value: {
                    wiseQuote: null,
                    wiseQuoteError: null,
                    wiseQuoteRequest: {...request, hasResponse: false},
                    errorFields: {wiseQuote: null},
                },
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
                value: {
                    errorFields: {
                        wiseQuote: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                    },
                },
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

/**
 * Optimistic update with no API call: sets the account's Wise onboarding to in review on the device as soon as Wise's hosted KYC form ends with success.
 * Wise sends the form's real result only to our server, through a webhook, so the bank account the server sends next replaces this status with the real one.
 */
function setOptimisticWiseOnboardingInReview(bankAccountID: number) {
    Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {
        [bankAccountID]: {
            accountData: {
                additionalData: {
                    wise: {status: CONST.WISE.ONBOARDING_STATUS.IN_REVIEW},
                },
            },
        },
    });
}

/** The new transfer state reaches the report later, through Wise's webhooks */
function simulateWiseEvent(reportID: string, simulationEvent: SimulateWiseEventParams['simulationEvent']) {
    // The buttons disable only after a rerender, so a second quick press is refused here
    if (getAllIncludingOngoing().some((request) => request.command === WRITE_COMMANDS.SIMULATE_WISE_EVENT && request.data?.reportID === reportID)) {
        return;
    }

    const parameters: SimulateWiseEventParams = {reportID, simulationEvent};
    const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${reportID}` as const;
    const metadataKey = `${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}` as const;
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_METADATA> = {
        optimisticData: [
            {onyxMethod: Onyx.METHOD.MERGE, key: metadataKey, value: {pendingWiseSimulation: simulationEvent}},
            {onyxMethod: Onyx.METHOD.MERGE, key: reportKey, value: {errorFields: {[CONST.WISE.SIMULATION_ERROR_FIELD]: null}}},
        ],
        // A 460 response skips failureData, while the queue applies only failureData when it gives up on a request, so both clear the pending state
        finallyData: [{onyxMethod: Onyx.METHOD.MERGE, key: metadataKey, value: {pendingWiseSimulation: null}}],
        failureData: [
            {onyxMethod: Onyx.METHOD.MERGE, key: metadataKey, value: {pendingWiseSimulation: null}},
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportKey,
                value: {
                    errorFields: {
                        [CONST.WISE.SIMULATION_ERROR_FIELD]: getMicroSecondOnyxErrorWithTranslationKey('iou.wiseSandboxPanel.simulationError'),
                    },
                },
            },
        ],
    };

    write(WRITE_COMMANDS.SIMULATE_WISE_EVENT, parameters, onyxData);
}

/** The new onboarding status reaches the bank account later, through Wise's webhooks */
function simulateWiseOnboardingEvent(bankAccountID: number, simulationEvent: SimulateWiseOnboardingEventParams['simulationEvent']) {
    if (getAllIncludingOngoing().some((request) => request.command === WRITE_COMMANDS.SIMULATE_WISE_ONBOARDING_EVENT && request.data?.bankAccountID === bankAccountID)) {
        return;
    }

    const parameters: SimulateWiseOnboardingEventParams = {
        bankAccountID,
        simulationEvent,
    };
    const onyxData: OnyxData<typeof ONYXKEYS.BANK_ACCOUNT_LIST> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.BANK_ACCOUNT_LIST,
                value: {
                    [bankAccountID]: {
                        pendingWiseSimulation: simulationEvent,
                        errorFields: {[CONST.WISE.SIMULATION_ERROR_FIELD]: null},
                    },
                },
            },
        ],
        finallyData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.BANK_ACCOUNT_LIST,
                value: {[bankAccountID]: {pendingWiseSimulation: null}},
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.BANK_ACCOUNT_LIST,
                value: {
                    [bankAccountID]: {
                        pendingWiseSimulation: null,
                        errorFields: {
                            [CONST.WISE.SIMULATION_ERROR_FIELD]: getMicroSecondOnyxErrorWithTranslationKey('iou.wiseSandboxPanel.simulationError'),
                        },
                    },
                },
            },
        ],
    };

    write(WRITE_COMMANDS.SIMULATE_WISE_ONBOARDING_EVENT, parameters, onyxData);
}

function clearWiseOnboardingSimulationError(bankAccountID: number) {
    Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {
        [bankAccountID]: {
            errorFields: {[CONST.WISE.SIMULATION_ERROR_FIELD]: null},
        },
    });
}

export {
    clearWiseEmbeddedLink,
    clearWiseOnboardingSimulationError,
    downloadWiseTransferReceipt,
    getWiseKYCReviewEmbeddedLink,
    getWisePaymentInstrumentEmbeddedLink,
    getWiseQuote,
    setOptimisticWiseOnboardingInReview,
    setWisePaymentInstrument,
    simulateWiseEvent,
    simulateWiseOnboardingEvent,
};
export type {WiseEmbeddedLinkKey};
