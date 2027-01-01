import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';

import * as API from '@libs/API';
import type {
    ActivatePhysicalExpensifyCardParams,
    ApproveDigitalWalletCardAdditionParams,
    CalculateExpensifyCardPartialSettlementParams,
    CardDeactivateParams,
    CreateExpensifyCardParams,
    DeletePersonalCardParams,
    FreezeCardParams,
    OpenCardDetailsPageParams,
    OpenIssueNewCardShippingAddressStepParams,
    QueueExpensifyCardForBillingParams,
    QueueExpensifyCardPartialSettlementParams,
    ReportVirtualExpensifyCardFraudParams,
    RequestReplacementExpensifyCardParams,
    ResolveFraudAlertParams,
    RevealExpensifyCardDetailsParams,
    SetExpensifyCardRuleParams,
    SetPersonalCardReimbursableParams,
    SetPersonalDetailsAndActivateExpensifyCardParams,
    StartIssueNewCardFlowParams,
    ToggleCardContinuousReconciliationParams,
    UnassignCardParams,
    UpdateCardTransactionStartDateParams,
    UpdateCompanyCardNameParams,
    UpdateExpensifyCardLimitParams,
    UpdateExpensifyCardLimitTypeParams,
    UpdateExpensifyCardTitleParams,
} from '@libs/API/parameters';
import type {ActivatePhysicalCardPersonalDetails} from '@libs/API/parameters/SetPersonalDetailsAndActivateExpensifyCardParams';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import type {CardProgramKey} from '@libs/CardUtils';
import {getDisplayedExpensifyCardLimitType, getTranslationKeyForLimitType, shouldShowShippingAddressStep} from '@libs/CardUtils';
import {convertToShortDisplayString} from '@libs/CurrencyUtils';
import DateUtils from '@libs/DateUtils';
import * as ErrorUtils from '@libs/ErrorUtils';
import escapeCsvField from '@libs/escapeCsvField';
import localFileDownload from '@libs/localFileDownload';
import Log from '@libs/Log';
import deferNavigate from '@libs/Navigation/deferNavigate';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {rand64} from '@libs/NumberUtils';
import {temporaryGetDisplayNameOrDefault} from '@libs/PersonalDetailsUtils';
import {addSMSDomainIfPhoneNumber} from '@libs/PhoneNumber';
import {isReportOpenOrUnsubmitted} from '@libs/ReportUtils';
import {buildSpendRuleAST} from '@libs/SpendRulesUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {SpendRuleForm} from '@src/types/form';
import type {Card, CompanyCardFeedWithDomainID, ExpensifyCardManualBilling, PersonalDetailsList, Report, Transaction} from '@src/types/onyx';
import type {CardLimitType, ExpensifyCardDetails, IssueNewCardData, IssueNewCardStep, PossibleFraudData} from '@src/types/onyx/Card';
import type {ExpensifyCardRule} from '@src/types/onyx/ExpensifyCardSettings';
import type {SelectedTimezone} from '@src/types/onyx/PersonalDetails';
import type {ConnectionName} from '@src/types/onyx/Policy';
import type {SavedCSVColumnLayoutData} from '@src/types/onyx/SavedCSVColumnLayout';

import type {OnyxCollection, OnyxUpdate} from 'react-native-onyx';
import type {PartialDeep, ValueOf} from 'type-fest';

import Onyx from 'react-native-onyx';

import markSearchPageDataStale from './markSearchPageDataStale';

type ReplacementReason = 'damaged' | 'stolen';

// Only the latest Settle balance preview may open the confirmation
let activePartialSettlementPreviewID = 0;

type IssueNewCardFlowData = {
    /** Step to be set in Onyx */
    step?: IssueNewCardStep;

    /** Whether the user is editing step */
    isEditing?: boolean;

    /** Data required to be sent to issue a new card */
    data?: Partial<IssueNewCardData>;

    policyID: string | undefined;

    /** Whether the changing assignee is disabled. E.g., The assignee is auto selected from workspace members page */
    isChangeAssigneeDisabled?: boolean;
};

type CardOnyxUpdate = OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST | typeof ONYXKEYS.CARD_LIST>;
type CardListUpdateData = Omit<PartialDeep<Card>, 'errors'> & {
    errors?: Card['errors'] | null;
};

/**
 * Shared isLoading updates so both card writes show and hide the same spinner. The generic failure error is a
 * fallback for responses that carry no message of their own; a backend error keyed by a later timestamp wins.
 */
function buildCardLoadingOnyxData(cardID: number) {
    const mergeCard = (value: CardListUpdateData): Array<OnyxUpdate<typeof ONYXKEYS.CARD_LIST>> => [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {[cardID]: value},
        },
    ];

    return {
        optimisticData: mergeCard({errors: null, isLoading: true}),
        successData: mergeCard({isLoading: false}),
        failureData: mergeCard({errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'), isLoading: false}),
    };
}

function reportVirtualExpensifyCardFraud(card: Card, validateCode: string) {
    const cardID = card?.cardID ?? CONST.DEFAULT_NUMBER_ID;
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.FORMS.REPORT_VIRTUAL_CARD_FRAUD | typeof ONYXKEYS.ACCOUNT | typeof ONYXKEYS.FORMS.REPORT_PHYSICAL_CARD_FORM>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.REPORT_VIRTUAL_CARD_FRAUD,
            value: {
                cardID: cardID.toString(),
                isLoading: true,
                errors: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {isLoading: true},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.REPORT_PHYSICAL_CARD_FORM,
            value: {cardTerminatedWithoutReplacement: null},
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.FORMS.REPORT_VIRTUAL_CARD_FRAUD | typeof ONYXKEYS.ACCOUNT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.REPORT_VIRTUAL_CARD_FRAUD,
            value: {
                isLoading: false,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {isLoading: false},
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.FORMS.REPORT_VIRTUAL_CARD_FRAUD | typeof ONYXKEYS.ACCOUNT | typeof ONYXKEYS.FORMS.REPORT_PHYSICAL_CARD_FORM>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.REPORT_VIRTUAL_CARD_FRAUD,
            value: {
                isLoading: false,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ACCOUNT,
            value: {isLoading: false},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.REPORT_PHYSICAL_CARD_FORM,
            value: {cardTerminatedWithoutReplacement: null},
        },
    ];

    const parameters: ReportVirtualExpensifyCardFraudParams = {
        cardID,
        validateCode,
    };

    API.write(WRITE_COMMANDS.REPORT_VIRTUAL_EXPENSIFY_CARD_FRAUD, parameters, {
        optimisticData,
        successData,
        failureData,
    });
}

/**
 * Call the API to deactivate the card and request a new one
 * @param cardID - id of the card that is going to be replaced
 * @param reason - reason for replacement
 */
function requestReplacementExpensifyCard(cardID: number, reason: ReplacementReason, validateCode: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.FORMS.REPORT_PHYSICAL_CARD_FORM>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.REPORT_PHYSICAL_CARD_FORM,
            value: {
                isLoading: true,
                errors: null,
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.FORMS.REPORT_PHYSICAL_CARD_FORM>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.REPORT_PHYSICAL_CARD_FORM,
            value: {
                isLoading: false,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.FORMS.REPORT_PHYSICAL_CARD_FORM>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.REPORT_PHYSICAL_CARD_FORM,
            value: {
                isLoading: false,
            },
        },
    ];

    const parameters: RequestReplacementExpensifyCardParams = {
        cardID,
        reason,
        validateCode,
    };

    API.write(WRITE_COMMANDS.REQUEST_REPLACEMENT_EXPENSIFY_CARD, parameters, {
        optimisticData,
        successData,
        failureData,
    });
}

/**
 * Activates the physical Expensify card based on the last four digits of the card number
 */
function activatePhysicalExpensifyCard(cardLastFourDigits: string, cardID: number) {
    const parameters: ActivatePhysicalExpensifyCardParams = {
        cardLastFourDigits,
        cardID,
    };

    const {optimisticData, successData, failureData} = buildCardLoadingOnyxData(cardID);
    API.write(WRITE_COMMANDS.ACTIVATE_PHYSICAL_EXPENSIFY_CARD, parameters, {optimisticData, successData: [...successData, markSearchPageDataStale], failureData});
}

/**
 * Saves the details the cardholder confirmed and activates their physical Expensify card, once they enter a magic code
 */
function setPersonalDetailsAndActivateExpensifyCard(cardLastFourDigits: string, cardID: number, personalDetails: ActivatePhysicalCardPersonalDetails, validateCode?: string) {
    const parameters: SetPersonalDetailsAndActivateExpensifyCardParams = {
        ...personalDetails,
        cardLastFourDigits,
        cardID,
        validateCode,
    };

    // The server sends the error for a wrong magic code or wrong digits, so a failure doesn't add a generic error
    const {optimisticData, successData} = buildCardLoadingOnyxData(cardID);
    API.write(WRITE_COMMANDS.SET_PERSONAL_DETAILS_AND_ACTIVATE_EXPENSIFY_CARD, parameters, {optimisticData, successData: [markSearchPageDataStale], finallyData: successData});
}

/**
 * Opens the confirm or deny flow for a digital wallet addition. Every entry point goes through here so they share one
 * URL and `backTo` keeps the page they came from underneath. This card's details page is already where the route goes
 * back to, so it sends no `backTo`.
 */
function navigateToAddCardToDigitalWallet(cardID: number) {
    const isOpenedOverCardDetails = Navigation.getActiveRouteWithoutParams() === `/${createDynamicRoute(DYNAMIC_ROUTES.WALLET_DOMAIN_CARD.getRoute(String(cardID)), ROUTES.SETTINGS_WALLET)}`;
    const backTo = isOpenedOverCardDetails ? undefined : Navigation.getActiveRoute();

    // Called straight from a press handler, so defer it and let the touch finish before the RHP mounts.
    deferNavigate(() => Navigation.navigate(ROUTES.SETTINGS_WALLET_CARD_ADD_TO_DIGITAL_WALLET.getRoute(String(cardID), backTo)));
}

/**
 * Confirms or denies adding the card to a digital wallet. Confirming needs a magic code. Denying does not.
 */
function approveDigitalWalletCardAddition(cardID: number, isApproved: boolean, validateCode?: string) {
    const parameters: ApproveDigitalWalletCardAdditionParams = {
        cardID,
        isApproved,
        validateCode,
    };

    API.write(WRITE_COMMANDS.APPROVE_DIGITAL_WALLET_CARD_ADDITION, parameters, buildCardLoadingOnyxData(cardID));
}

/**
 * Clears errors for a specific cardID
 */
function clearCardListErrors(cardID: number) {
    Onyx.merge(ONYXKEYS.CARD_LIST, {[cardID]: {errors: null, isLoading: false}});
}

function clearCardErrorField(cardID: number, fieldName: string) {
    Onyx.merge(ONYXKEYS.CARD_LIST, {
        [cardID]: {
            errorFields: {
                [fieldName]: null,
            },
        },
    });
}

function clearCardNameValuePairsErrorField(cardID: number, fieldName: string) {
    Onyx.merge(ONYXKEYS.CARD_LIST, {
        [cardID]: {
            nameValuePairs: {
                errorFields: {
                    [fieldName]: null,
                },
            },
        },
    });
}

function setPersonalCardReimbursable(cardID: number, reimbursable: boolean, previousValue?: boolean) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.CARD_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: {
                    reimbursable,
                    pendingFields: {
                        reimbursable: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                    errorFields: {
                        reimbursable: null,
                    },
                },
            },
        },
    ];

    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.CARD_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: {
                    pendingFields: {
                        reimbursable: null,
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.CARD_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: {
                    ...(previousValue === undefined ? {} : {reimbursable: previousValue}),
                    pendingFields: {
                        reimbursable: null,
                    },
                    errorFields: {
                        reimbursable: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                    },
                },
            },
        },
    ];

    const parameters: SetPersonalCardReimbursableParams = {
        cardID,
        reimbursable,
    };

    API.write(WRITE_COMMANDS.SET_PERSONAL_CARD_REIMBURSABLE, parameters, {optimisticData, finallyData, failureData});
}

function syncCard(cardID: number, lastScrapeResult?: number, breakConnection?: boolean) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.CARD_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: {
                    isLoadingLastUpdated: true,
                    lastScrapeResult: CONST.JSON_CODE.SUCCESS,
                    pendingFields: {
                        lastScrape: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                    errorFields: {
                        lastScrape: null,
                    },
                },
            },
        },
    ];

    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.CARD_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: {
                    isLoadingLastUpdated: false,
                    pendingFields: {
                        lastScrape: null,
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.CARD_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: {
                    lastScrapeResult,
                    isLoadingLastUpdated: false,
                    pendingFields: {
                        lastScrape: null,
                    },
                    errorFields: {
                        lastScrape: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                    },
                },
            },
        },
    ];

    const parameters: {cardID: number; breakConnection?: number} = {
        cardID,
    };

    if (breakConnection) {
        // Simulate "Account refresh required" error code for testing
        parameters.breakConnection = 438;
    }

    API.write(WRITE_COMMANDS.SYNC_CARD, parameters, {optimisticData, finallyData, failureData});
}

function unassignCard(card: Card) {
    const cardID = card.cardID;
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.CARD_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: {
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.CARD_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: null,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.CARD_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: {
                    pendingAction: null,
                    errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        },
    ];

    const parameters: UnassignCardParams = {
        cardID,
    };

    API.write(WRITE_COMMANDS.UNASSIGN_CARD, parameters, {optimisticData, successData, failureData});
}

function updateAssignedCardName(cardID: string, newCardTitle: string, oldCardTitle?: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.CARD_LIST | typeof ONYXKEYS.NVP_EXPENSIFY_COMPANY_CARDS_CUSTOM_NAMES>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: {
                    nameValuePairs: {
                        cardTitle: newCardTitle,
                        pendingFields: {
                            cardTitle: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                        },
                        errorFields: {
                            cardTitle: null,
                        },
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_EXPENSIFY_COMPANY_CARDS_CUSTOM_NAMES,
            value: {
                [cardID]: newCardTitle,
            },
        },
    ];

    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.CARD_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: {
                    nameValuePairs: {
                        pendingFields: {
                            cardTitle: null,
                        },
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.CARD_LIST | typeof ONYXKEYS.NVP_EXPENSIFY_COMPANY_CARDS_CUSTOM_NAMES>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: {
                    nameValuePairs: {
                        cardTitle: oldCardTitle,
                        pendingFields: {
                            cardTitle: null,
                        },
                        errorFields: {
                            cardTitle: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                        },
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_EXPENSIFY_COMPANY_CARDS_CUSTOM_NAMES,
            value: {
                [cardID]: oldCardTitle,
            },
        },
    ];

    const parameters: UpdateCompanyCardNameParams = {
        cardID: Number(cardID),
        cardName: newCardTitle,
    };

    API.write(WRITE_COMMANDS.UPDATE_COMPANY_CARD_NAME, parameters, {optimisticData, finallyData, failureData});
}

function updateAssignedCardTransactionStartDate(cardID: string, newStartDate: string, oldStartDate?: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.CARD_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: {
                    scrapeMinDate: newStartDate,
                    pendingFields: {
                        scrapeMinDate: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                    errorFields: {
                        scrapeMinDate: null,
                    },
                },
            },
        },
    ];

    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.CARD_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: {
                    pendingFields: {
                        scrapeMinDate: null,
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.CARD_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: {
                    scrapeMinDate: oldStartDate ?? null,
                    pendingFields: {
                        scrapeMinDate: null,
                    },
                    errorFields: {
                        scrapeMinDate: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                    },
                },
            },
        },
    ];

    const parameters: UpdateCardTransactionStartDateParams = {
        cardID: Number(cardID),
        startDate: newStartDate,
    };

    API.write(WRITE_COMMANDS.UPDATE_CARD_TRANSACTION_START_DATE, parameters, {optimisticData, finallyData, failureData});
}

function clearReportVirtualCardFraudForm() {
    Onyx.merge(ONYXKEYS.FORMS.REPORT_VIRTUAL_CARD_FRAUD, {cardID: null, isLoading: false, errors: null});
}

/**
 * Makes an API call to get travel card details (cvv)
 * This function purposefully uses `makeRequestWithSideEffects` method. For security reason
 * card details cannot be persisted in Onyx and have to be asked for each time a user want's to
 * reveal them.
 *
 * @param cardID - travel card ID
 *
 * @returns promise with card details object
 */
function revealTravelCardDetails(cardID: number, validateCode: string): Promise<Partial<ExpensifyCardDetails>> {
    return new Promise((resolve, reject) => {
        const parameters: RevealExpensifyCardDetailsParams = {cardID, validateCode};

        const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.ACCOUNT,
                value: {isLoading: true},
            },
        ];

        const successData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.ACCOUNT,
                value: {isLoading: false},
            },
        ];

        const failureData: Array<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>> = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.ACCOUNT,
                value: {isLoading: false},
            },
        ];

        // eslint-disable-next-line rulesdir/no-api-side-effects-method
        API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.REVEAL_EXPENSIFY_TRAVEL_CARD_DETAILS, parameters, {
            optimisticData,
            successData,
            failureData,
        })
            .then((response) => {
                if (response?.jsonCode !== CONST.JSON_CODE.SUCCESS) {
                    if (response?.jsonCode === CONST.JSON_CODE.INCORRECT_VALIDATE_CODE) {
                        // eslint-disable-next-line prefer-promise-reject-errors
                        reject('validateCodeForm.error.incorrectSecurityCode');
                        return;
                    }

                    if (response?.jsonCode === CONST.HTTP_STATUS.INTERNAL_SERVER_ERROR) {
                        // eslint-disable-next-line prefer-promise-reject-errors
                        reject('cardPage.unexpectedError');
                        return;
                    }

                    // eslint-disable-next-line prefer-promise-reject-errors
                    reject('cardPage.cardDetailsLoadingFailure');
                    return;
                }
                resolve(response);
            })
            // eslint-disable-next-line prefer-promise-reject-errors
            .catch(() => reject('cardPage.cardDetailsLoadingFailure'));
    });
}

function updateSettlementFrequency(
    workspaceAccountID: number,
    programKey: CardProgramKey,
    settlementFrequency: ValueOf<typeof CONST.EXPENSIFY_CARD.FREQUENCY_SETTING>,
    currentMonthlySettlementDate?: number,
) {
    const monthlySettlementDate = settlementFrequency === CONST.EXPENSIFY_CARD.FREQUENCY_SETTING.DAILY ? null : new Date().getDate();

    const settlementValue = {[programKey]: {monthlySettlementDate}};
    const failureValue = {[programKey]: {monthlySettlementDate: currentMonthlySettlementDate}};

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${workspaceAccountID}`,
            value: settlementValue,
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${workspaceAccountID}`,
            value: settlementValue,
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${workspaceAccountID}`,
            value: failureValue,
        },
    ];

    const parameters = {
        policyAccountID: workspaceAccountID,
        settlementFrequency,
        feedCountry: programKey,
    };

    API.write(WRITE_COMMANDS.UPDATE_CARD_SETTLEMENT_FREQUENCY, parameters, {optimisticData, successData, failureData});
}

function toggleCashbackToBill(workspaceAccountID: number, programKey: CardProgramKey, shouldApplyCashbackToBill: boolean, currentValue?: boolean) {
    const optimisticValue = {
        [programKey]: {shouldApplyCashbackToBill, pendingFields: {shouldApplyCashbackToBill: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}},
    };
    const successValue = {[programKey]: {shouldApplyCashbackToBill, pendingFields: {shouldApplyCashbackToBill: null}}};
    const failureValue = {
        [programKey]: {shouldApplyCashbackToBill: currentValue ?? true, pendingFields: {shouldApplyCashbackToBill: null}},
        errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
    };

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${workspaceAccountID}`,
            value: optimisticValue,
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${workspaceAccountID}`,
            value: successValue,
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${workspaceAccountID}`,
            value: failureValue,
        },
    ];

    const parameters = {
        policyAccountID: workspaceAccountID,
        shouldApplyCashbackToBill,
    };

    API.write(WRITE_COMMANDS.TOGGLE_CARD_CASHBACK_TO_BILL, parameters, {optimisticData, successData, failureData});
}

function clearCashbackToBillError(workspaceAccountID: number) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${workspaceAccountID}`, {errors: null});
}

function clearSettleBalanceError(workspaceAccountID: number) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${workspaceAccountID}`, {errorFields: {settleBalance: null}});
}

function updateSettlementAccount(
    domainName: string,
    workspaceAccountID: number,
    policyID: string,
    programKey: CardProgramKey,
    settlementBankAccountID?: number,
    currentSettlementBankAccountID?: number,
    isTravelSettlementAccountPending = false,
) {
    if (!settlementBankAccountID) {
        return;
    }

    const optimisticValue = {
        [programKey]: {paymentBankAccountID: settlementBankAccountID, errorFields: {paymentBankAccountID: null}},
        isLoading: true,
        // The backend writes its error to this root field, which Travel Billing shares, so leave it alone while Travel's error is pending
        ...(!isTravelSettlementAccountPending && {errorFields: {paymentBankAccountID: null}}),
    };

    // Clears a marker left by an earlier queued change that failed after this one's optimistic clear
    const successValue = {[programKey]: {paymentBankAccountID: settlementBankAccountID, errorFields: {paymentBankAccountID: null}}, isLoading: false};

    const failureValue = {
        // Kept under the program so it marks a card failure without touching the root field Travel Billing reads
        [programKey]: {
            paymentBankAccountID: currentSettlementBankAccountID,
            errorFields: {paymentBankAccountID: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
        },
        isLoading: false,
    };

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${workspaceAccountID}`,
            value: optimisticValue,
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${workspaceAccountID}`,
            value: successValue,
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${workspaceAccountID}`,
            value: failureValue,
        },
    ];

    const parameters = {
        domainName,
        settlementBankAccountID,
    };

    API.write(WRITE_COMMANDS.UPDATE_CARD_SETTLEMENT_ACCOUNT, parameters, {optimisticData, successData, failureData});
}

function clearSettlementAccountError(workspaceAccountID: number, programKey: CardProgramKey) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${workspaceAccountID}`, {[programKey]: {errorFields: {paymentBankAccountID: null}}});
}

function getCardDefaultName(userName?: string) {
    if (!userName) {
        return '';
    }
    return `${userName}'s Card`;
}

function setIssueNewCardData(policyID: string, data: Partial<IssueNewCardData>) {
    return Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_ISSUE_NEW_EXPENSIFY_CARD}${policyID}`, {data});
}

function setIssueNewCardStepAndData({data, isEditing, step, policyID, isChangeAssigneeDisabled}: IssueNewCardFlowData) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_ISSUE_NEW_EXPENSIFY_CARD}${policyID}`, {
        data,
        isEditing,
        currentStep: step,
        errors: null,
        isChangeAssigneeDisabled,
    });
}

function setDraftInviteAccountID(assigneeEmail: string | undefined, assigneeAccountID: number | undefined, policyID: string) {
    Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${policyID}`, {
        [assigneeEmail ?? '']: assigneeAccountID,
    });
}

function clearIssueNewCardFlow(policyID: string | undefined) {
    Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_ISSUE_NEW_EXPENSIFY_CARD}${policyID}`, {
        currentStep: null,
        data: {},
        isSuccessful: false,
        isLoading: false,
    });
}

function clearIssueNewCardFormData() {
    Onyx.set(ONYXKEYS.FORMS.ISSUE_NEW_EXPENSIFY_CARD_FORM, {});
}

function clearIssueNewCardError(policyID: string | undefined) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_ISSUE_NEW_EXPENSIFY_CARD}${policyID}`, {errors: null});
}

function buildCardListUpdates(workspaceAccountID: number, cardID: number, cardUpdateData: CardListUpdateData, shouldUpdateCardList: boolean): CardOnyxUpdate[] {
    const workspaceKey = `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${workspaceAccountID}_${CONST.EXPENSIFY_CARD.BANK}` as `${typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${string}`;
    const updates: CardOnyxUpdate[] = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: workspaceKey,
            value: {[cardID]: cardUpdateData},
        },
    ];

    if (shouldUpdateCardList) {
        updates.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {[cardID]: cardUpdateData},
        });
    }

    return updates;
}

function freezeCard(workspaceAccountID: number, card: Card, currentUserAccountID: number) {
    const cardID = card.cardID;
    const previousFrozen = card?.nameValuePairs?.frozen ?? null;
    const shouldUpdateCardList = card.accountID === currentUserAccountID;

    const frozenData: CardListUpdateData = {
        state: CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED,
        nameValuePairs: {
            frozen: {
                byAccountID: currentUserAccountID,
                date: DateUtils.getDBTime(),
            },
            pendingFields: {frozen: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        },
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
        isLoading: true,
        errors: null,
    };

    const optimisticData = buildCardListUpdates(workspaceAccountID, cardID, frozenData, shouldUpdateCardList);
    const successData = buildCardListUpdates(
        workspaceAccountID,
        cardID,
        {
            nameValuePairs: {
                pendingFields: {frozen: null},
            },
            pendingAction: null,
            isLoading: false,
        },
        shouldUpdateCardList,
    );
    const failureData = buildCardListUpdates(
        workspaceAccountID,
        cardID,
        {
            state: card?.state ?? CONST.EXPENSIFY_CARD.STATE.OPEN,
            nameValuePairs: {
                frozen: previousFrozen,
                pendingFields: {frozen: null},
            },
            pendingAction: null,
            isLoading: false,
            errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
        },
        shouldUpdateCardList,
    );

    const parameters: FreezeCardParams = {
        cardID,
    };

    API.write(WRITE_COMMANDS.FREEZE_CARD, parameters, {
        optimisticData,
        successData: [...successData, markSearchPageDataStale],
        failureData,
    });
}

/**
 * Freezes the cardholder's open card locally after a fraud report, the same way the server's freeze job will.
 * The failure data only runs when the server rejects the report, and then the server queues no freeze.
 */
function getFraudReportFreezeOnyxData(card: Card): {optimisticData: CardOnyxUpdate[]; failureData: CardOnyxUpdate[]} {
    // The server only freezes cards that are open when the fraud is reported
    if (card.state !== CONST.EXPENSIFY_CARD.STATE.OPEN) {
        return {optimisticData: [], failureData: []};
    }

    const workspaceAccountID = Number(card.fundID ?? CONST.DEFAULT_NUMBER_ID);
    const optimisticData = buildCardListUpdates(
        workspaceAccountID,
        card.cardID,
        {
            state: CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED,
            nameValuePairs: {frozen: {byAccountID: card.accountID, date: DateUtils.getDBTime()}},
        },
        true,
    );
    const failureData = buildCardListUpdates(
        workspaceAccountID,
        card.cardID,
        {
            state: card.state,
            nameValuePairs: {frozen: card.nameValuePairs?.frozen ?? null},
        },
        true,
    );
    return {optimisticData, failureData};
}

/** Optimistic data for a fraud report that terminates the card, so it drops out of the active cards until the server's update lands */
function getFraudReportTerminateOnyxData(card: Card): {optimisticData: CardOnyxUpdate[]; failureData: CardOnyxUpdate[]} {
    if (card.state === CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED) {
        return {optimisticData: [], failureData: []};
    }

    const workspaceAccountID = Number(card.fundID ?? CONST.DEFAULT_NUMBER_ID);
    const optimisticData = buildCardListUpdates(workspaceAccountID, card.cardID, {state: CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED}, true);
    const failureData = buildCardListUpdates(workspaceAccountID, card.cardID, {state: card.state}, true);
    return {optimisticData, failureData};
}

function unfreezeCard(workspaceAccountID: number, card: Card, currentUserAccountID: number) {
    const cardID = card.cardID;
    const previousFrozen = card?.nameValuePairs?.frozen ?? null;
    const shouldUpdateCardList = card.accountID === currentUserAccountID;

    const unfrozenData: CardListUpdateData = {
        state: CONST.EXPENSIFY_CARD.STATE.OPEN,
        nameValuePairs: {
            frozen: null,
            pendingFields: {frozen: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        },
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
        isLoading: true,
        errors: null,
    };

    const optimisticData = buildCardListUpdates(workspaceAccountID, cardID, unfrozenData, shouldUpdateCardList);
    const successData = buildCardListUpdates(
        workspaceAccountID,
        cardID,
        {
            nameValuePairs: {
                pendingFields: {frozen: null},
            },
            pendingAction: null,
            isLoading: false,
        },
        shouldUpdateCardList,
    );
    const failureData = buildCardListUpdates(
        workspaceAccountID,
        cardID,
        {
            state: card?.state ?? CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED,
            nameValuePairs: {
                frozen: previousFrozen,
                pendingFields: {frozen: null},
            },
            pendingAction: null,
            isLoading: false,
            errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
        },
        shouldUpdateCardList,
    );

    const parameters: FreezeCardParams = {
        cardID,
    };

    API.write(WRITE_COMMANDS.UNFREEZE_CARD, parameters, {
        optimisticData,
        successData: [...successData, markSearchPageDataStale],
        failureData,
    });
}

function updateExpensifyCardLimit(
    workspaceAccountID: number,
    cardID: number,
    newLimit: number,
    newAvailableSpend: number,
    oldLimit?: number,
    oldAvailableSpend?: number,
    isVirtualCard?: boolean,
) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${workspaceAccountID}_${CONST.EXPENSIFY_CARD.BANK}`,
            value: {
                [cardID]: {
                    availableSpend: newAvailableSpend,
                    nameValuePairs: {
                        unapprovedExpenseLimit: newLimit,
                        pendingFields: {unapprovedExpenseLimit: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                    },
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    pendingFields: {availableSpend: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                    isLoading: true,
                    errors: null,
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${workspaceAccountID}_${CONST.EXPENSIFY_CARD.BANK}`,
            value: {
                [cardID]: {
                    nameValuePairs: {
                        pendingFields: {unapprovedExpenseLimit: null},
                    },
                    pendingAction: null,
                    pendingFields: {availableSpend: null},
                    isLoading: false,
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${workspaceAccountID}_${CONST.EXPENSIFY_CARD.BANK}`,
            value: {
                [cardID]: {
                    availableSpend: oldAvailableSpend,
                    nameValuePairs: {
                        unapprovedExpenseLimit: oldLimit,
                        pendingFields: {unapprovedExpenseLimit: null},
                    },
                    pendingAction: null,
                    pendingFields: {availableSpend: null},
                    isLoading: false,
                    errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        },
    ];

    const parameters: UpdateExpensifyCardLimitParams = {
        cardID,
        limit: newLimit,
        isVirtualCard: isVirtualCard ?? false,
    };

    API.write(WRITE_COMMANDS.UPDATE_EXPENSIFY_CARD_LIMIT, parameters, {optimisticData, successData, failureData});
}

function updateExpensifyCardTitle(workspaceAccountID: number, cardID: number, newCardTitle: string, oldCardTitle?: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${workspaceAccountID}_${CONST.EXPENSIFY_CARD.BANK}`,
            value: {
                [cardID]: {
                    nameValuePairs: {
                        cardTitle: newCardTitle,
                        pendingFields: {cardTitle: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                    },
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    isLoading: true,
                    errors: null,
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${workspaceAccountID}_${CONST.EXPENSIFY_CARD.BANK}`,
            value: {
                [cardID]: {
                    nameValuePairs: {
                        pendingFields: {cardTitle: null},
                    },
                    pendingAction: null,
                    isLoading: false,
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${workspaceAccountID}_${CONST.EXPENSIFY_CARD.BANK}`,
            value: {
                [cardID]: {
                    nameValuePairs: {
                        cardTitle: oldCardTitle,
                        pendingFields: {cardTitle: null},
                    },
                    pendingAction: null,
                    isLoading: false,
                    errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        },
    ];

    const parameters: UpdateExpensifyCardTitleParams = {
        cardID,
        cardTitle: newCardTitle,
    };

    API.write(WRITE_COMMANDS.UPDATE_EXPENSIFY_CARD_TITLE, parameters, {optimisticData, successData, failureData});
}

type UpdateExpensifyCardLimitTypeActionParams = {
    workspaceAccountID: number;
    cardID: number;
    newLimitType: CardLimitType;
    timeZone?: SelectedTimezone;
    oldCardNameValuePairs?: Card['nameValuePairs'];
    validFrom?: string;
    validThru?: string;
    shouldClearValidityDates?: boolean;
    /** Leave existing validity dates unchanged. Used by inline table edits. */
    shouldSkipValidityDateUpdate?: boolean;
};

function updateExpensifyCardLimitType({
    workspaceAccountID,
    cardID,
    newLimitType,
    timeZone,
    oldCardNameValuePairs,
    validFrom,
    validThru,
    shouldClearValidityDates,
    shouldSkipValidityDateUpdate = false,
}: UpdateExpensifyCardLimitTypeActionParams) {
    const normalizedValidFrom = validFrom ? DateUtils.normalizeDateToStartOfDay(validFrom, timeZone) : undefined;
    const normalizedValidThru = validThru ? DateUtils.normalizeDateToEndOfDay(validThru, timeZone) : undefined;

    const pendingFields = {
        limitType: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
        ...(shouldSkipValidityDateUpdate
            ? {}
            : {
                  validFrom: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                  validThru: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
              }),
    };
    const clearedPendingFields = {
        limitType: null,
        ...(shouldSkipValidityDateUpdate ? {} : {validFrom: null, validThru: null}),
    };

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${workspaceAccountID}_${CONST.EXPENSIFY_CARD.BANK}`,
            value: {
                [cardID]: {
                    nameValuePairs: {
                        limitType: newLimitType,
                        pendingFields,
                        ...(shouldSkipValidityDateUpdate
                            ? {}
                            : {
                                  validFrom: shouldClearValidityDates ? null : normalizedValidFrom,
                                  validThru: shouldClearValidityDates ? null : normalizedValidThru,
                              }),
                    },
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    pendingFields: {availableSpend: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                    isLoading: true,
                    errors: null,
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${workspaceAccountID}_${CONST.EXPENSIFY_CARD.BANK}`,
            value: {
                [cardID]: {
                    isLoading: false,
                    nameValuePairs: {
                        pendingFields: clearedPendingFields,
                    },
                    pendingAction: null,
                    pendingFields: {availableSpend: null},
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${workspaceAccountID}_${CONST.EXPENSIFY_CARD.BANK}`,
            value: {
                [cardID]: {
                    nameValuePairs: {
                        limitType: oldCardNameValuePairs?.limitType,
                        pendingFields: clearedPendingFields,
                        ...(shouldSkipValidityDateUpdate
                            ? {}
                            : {
                                  validFrom: oldCardNameValuePairs?.validFrom,
                                  validThru: oldCardNameValuePairs?.validThru,
                              }),
                    },
                    pendingFields: {availableSpend: null},
                    pendingAction: null,
                    isLoading: false,
                    errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        },
    ];

    const parameters: UpdateExpensifyCardLimitTypeParams = {
        cardID,
        limitType: newLimitType,
        ...(shouldSkipValidityDateUpdate
            ? {}
            : {
                  validFrom: normalizedValidFrom,
                  validThru: normalizedValidThru,
                  clearValidityDates: shouldClearValidityDates,
              }),
    };

    API.write(WRITE_COMMANDS.UPDATE_EXPENSIFY_CARD_LIMIT_TYPE, parameters, {
        optimisticData,
        successData: shouldSkipValidityDateUpdate ? successData : [...successData, markSearchPageDataStale],
        failureData,
    });
}

function deactivateCard(workspaceAccountID: number, card?: Card) {
    const cardID = card?.cardID ?? CONST.DEFAULT_NUMBER_ID;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST | typeof ONYXKEYS.CARD_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${workspaceAccountID}_${CONST.EXPENSIFY_CARD.BANK}`,
            value: {
                [cardID]: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: null,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST | typeof ONYXKEYS.CARD_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${workspaceAccountID}_${CONST.EXPENSIFY_CARD.BANK}`,
            value: {
                [cardID]: {
                    ...card,
                    errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: {
                    ...card,
                    errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        },
    ];

    const parameters: CardDeactivateParams = {
        cardID,
    };

    API.write(WRITE_COMMANDS.CARD_DEACTIVATE, parameters, {optimisticData, successData: [markSearchPageDataStale], failureData});
}

type DeletePersonalCardData = {
    cardID: number;
    card?: Card;
    allTransactions: OnyxCollection<Transaction>;
    allReports: OnyxCollection<Report>;
    savedColumnLayout?: SavedCSVColumnLayoutData;
};

/**
 * Deletes a personal card (CSV-imported card) and its associated transactions.
 * The backend will handle deleting transactions on unsubmitted/open reports.
 */
function deletePersonalCard({cardID, card, allTransactions, allReports, savedColumnLayout}: DeletePersonalCardData) {
    // Find all transactions associated with this card that are on open/unsubmitted reports
    // This matches the backend logic which only deletes transactions on open reports
    const transactionsToDelete: Transaction[] = [];
    for (const transaction of Object.values(allTransactions ?? {})) {
        if (transaction?.cardID === cardID && isReportOpenOrUnsubmitted(transaction.reportID, allReports)) {
            transactionsToDelete.push(transaction);
        }
    }

    // Optimistically remove the card and its saved column layout immediately for instant UI feedback
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.CARD_LIST | typeof ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST | typeof ONYXKEYS.COLLECTION.TRANSACTION>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST,
            value: {
                [cardID]: null,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.CARD_LIST | typeof ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST | typeof ONYXKEYS.COLLECTION.TRANSACTION>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: {
                    ...card,
                    pendingAction: null,
                    errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        },
    ];

    // Restore the saved column layout on failure if it existed
    if (savedColumnLayout) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST,
            value: {
                [cardID]: savedColumnLayout,
            },
        });
    }

    // Optimistically delete transactions and prepare failure data to restore them
    for (const transaction of transactionsToDelete) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
            value: null,
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
            value: transaction,
        });
    }

    const parameters: DeletePersonalCardParams = {
        cardID,
    };

    API.write(WRITE_COMMANDS.DELETE_PERSONAL_CARD, parameters, {optimisticData, failureData});
}

function startIssueNewCardFlow(policyID: string | undefined) {
    const parameters: StartIssueNewCardFlowParams = {
        policyID,
    };

    API.read(READ_COMMANDS.START_ISSUE_NEW_CARD_FLOW, parameters);
}

/** Finds out whether the cardholder has a phone number for the shipping label, so we know if the admin needs to enter one */
function openIssueNewCardShippingAddressStep(policyID: string | undefined, assigneeEmail: string | undefined) {
    if (!assigneeEmail) {
        return;
    }

    const parameters: OpenIssueNewCardShippingAddressStepParams = {
        policyID,
        assigneeEmail: addSMSDomainIfPhoneNumber(assigneeEmail),
    };

    API.read(READ_COMMANDS.OPEN_ISSUE_NEW_CARD_SHIPPING_ADDRESS_STEP, parameters);
}

function clearIssueNewCardAssigneePhoneNumber(policyID: string | undefined) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_ISSUE_NEW_EXPENSIFY_CARD}${policyID}`, {hasAssigneePhoneNumber: null});
}

function configureExpensifyCardsForPolicy(policyID: string, workspaceAccountID: number, bankAccountID?: number) {
    if (!bankAccountID) {
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS | typeof ONYXKEYS.COLLECTION.EXPENSIFY_CARD_BANK_ACCOUNT_METADATA>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${workspaceAccountID}`,
            value: {
                isLoading: true,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_BANK_ACCOUNT_METADATA}${workspaceAccountID}`,
            value: {
                isLoading: true,
                isSuccess: false,
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS | typeof ONYXKEYS.COLLECTION.EXPENSIFY_CARD_BANK_ACCOUNT_METADATA>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${workspaceAccountID}`,
            value: {
                isLoading: false,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_BANK_ACCOUNT_METADATA}${workspaceAccountID}`,
            value: {
                isLoading: false,
                isSuccess: true,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS | typeof ONYXKEYS.COLLECTION.EXPENSIFY_CARD_BANK_ACCOUNT_METADATA>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${workspaceAccountID}`,
            value: {
                isLoading: false,
                errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_BANK_ACCOUNT_METADATA}${workspaceAccountID}`,
            value: {
                isLoading: false,
                isSuccess: false,
            },
        },
    ];

    const parameters = {
        policyID,
        bankAccountID,
    };

    API.write(WRITE_COMMANDS.CONFIGURE_EXPENSIFY_CARDS_FOR_POLICY, parameters, {
        optimisticData,
        successData,
        failureData,
    });
}

function issueExpensifyCard(domainAccountID: number, policyID: string | undefined, validateCode: string, timeZone: SelectedTimezone | undefined, data?: IssueNewCardData) {
    if (!data) {
        return;
    }

    const spendRuleEnabled = !!data.spendRuleEnabled;
    const spendRuleOption = data.spendRuleOption ?? CONST.EXPENSIFY_CARD.SPEND_RULE_OPTION.COPY_EXISTING;
    const {assigneeEmail, limit, limitType, cardTitle, cardType, validFrom, validThru, spendRuleValue, spendRuleID, shippingAddress} = data;
    const normalizedAssigneeEmail = addSMSDomainIfPhoneNumber(assigneeEmail);

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_ISSUE_NEW_EXPENSIFY_CARD | typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_ISSUE_NEW_EXPENSIFY_CARD}${policyID}`,
            value: {
                isLoading: true,
                errors: null,
                isSuccessful: null,
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_ISSUE_NEW_EXPENSIFY_CARD | typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_ISSUE_NEW_EXPENSIFY_CARD}${policyID}`,
            value: {
                isLoading: false,
                isSuccessful: true,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_ISSUE_NEW_EXPENSIFY_CARD | typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_ISSUE_NEW_EXPENSIFY_CARD}${policyID}`,
            value: {
                isLoading: false,
                errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
            },
        },
    ];

    const isCopyingSpendRule = spendRuleEnabled && spendRuleOption === CONST.EXPENSIFY_CARD.SPEND_RULE_OPTION.COPY_EXISTING && spendRuleID;
    const isCreatingNewSpendRule = spendRuleEnabled && spendRuleOption === CONST.EXPENSIFY_CARD.SPEND_RULE_OPTION.CREATE_NEW && spendRuleValue;

    const parameters: CreateExpensifyCardParams = {
        assigneeEmail: normalizedAssigneeEmail,
        limit,
        limitType,
        cardTitle,
        validateCode,
        domainAccountID,
    };

    if (isCopyingSpendRule) {
        parameters.cardRuleID = spendRuleID;
    } else if (isCreatingNewSpendRule) {
        const cardRuleID = rand64();
        const spendRule = buildSpendRuleAST(spendRuleValue);

        parameters.cardRuleID = cardRuleID;
        parameters.cardRuleValue = JSON.stringify(spendRule);

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${domainAccountID}`,
            value: {
                hasOnceLoaded: true,
                cardRules: {
                    [cardRuleID]: {
                        ...spendRule,
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    },
                },
            },
        });

        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${domainAccountID}`,
            value: {
                cardRules: {
                    [cardRuleID]: {
                        pendingAction: null,
                    },
                },
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${domainAccountID}`,
            value: {
                cardRules: {
                    [cardRuleID]: null,
                },
            },
        });
    }

    if (cardType === CONST.EXPENSIFY_CARD.CARD_TYPE.PHYSICAL) {
        API.write(
            WRITE_COMMANDS.CREATE_EXPENSIFY_CARD,
            {...parameters, policyID, shippingAddress: shippingAddress && shouldShowShippingAddressStep(data) ? JSON.stringify(shippingAddress) : undefined},
            {
                optimisticData,
                successData,
                failureData,
            },
        );
        return;
    }

    // eslint-disable-next-line rulesdir/no-multiple-api-calls
    API.write(
        WRITE_COMMANDS.CREATE_ADMIN_ISSUED_VIRTUAL_CARD,
        {
            ...parameters,
            policyID,
            validFrom: validFrom ? DateUtils.normalizeDateToStartOfDay(validFrom, timeZone) : undefined,
            validThru: validThru ? DateUtils.normalizeDateToEndOfDay(validThru, timeZone) : undefined,
        },
        {
            optimisticData,
            successData: [...successData, markSearchPageDataStale],
            failureData,
        },
    );
}

/**
 * Asks if any Expensify Card has a wallet addition waiting to be confirmed.
 */
function getExpensifyCardPendingWalletApproval() {
    const setIsChecking = (value: boolean): Array<OnyxUpdate<typeof ONYXKEYS.RAM_ONLY_IS_CHECKING_PENDING_WALLET_APPROVAL>> => [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.RAM_ONLY_IS_CHECKING_PENDING_WALLET_APPROVAL,
            value,
        },
    ];

    API.read(READ_COMMANDS.GET_EXPENSIFY_CARD_PENDING_WALLET_APPROVAL, null, {optimisticData: setIsChecking(true), finallyData: setIsChecking(false)});
}

function openCardDetailsPage(cardID: number) {
    const parameters: OpenCardDetailsPageParams = {
        cardID,
    };

    API.read(READ_COMMANDS.OPEN_CARD_DETAILS_PAGE, parameters);
}

type ContinuousReconciliationUpdate = OnyxUpdate<
    | typeof ONYXKEYS.COLLECTION.EXPENSIFY_CARD_USE_CONTINUOUS_RECONCILIATION
    | typeof ONYXKEYS.COLLECTION.EXPENSIFY_CARD_USE_CONTINUOUS_RECONCILIATION_PENDING_ACTION
    | typeof ONYXKEYS.COLLECTION.EXPENSIFY_CARD_CONTINUOUS_RECONCILIATION_CONNECTION
    | typeof ONYXKEYS.COLLECTION.EXPENSIFY_CARD_RECONCILIATION_LIABILITY_ACCOUNT_ID
>;

function toggleContinuousReconciliation(
    workspaceAccountID: number,
    policyID: string,
    shouldUseContinuousReconciliation: boolean,
    connectionName: ConnectionName,
    oldConnectionName?: ConnectionName,
    expensifyCardLiabilityAccountID?: string,
    oldLiabilityAccountID?: string,
) {
    const parameters: ToggleCardContinuousReconciliationParams = shouldUseContinuousReconciliation
        ? {
              policyAccountID: workspaceAccountID,
              policyID,
              shouldUseContinuousReconciliation,
              expensifyCardContinuousReconciliationConnection: connectionName,
              ...(expensifyCardLiabilityAccountID ? {expensifyCardLiabilityAccountID} : {}),
          }
        : {
              policyAccountID: workspaceAccountID,
              policyID,
              shouldUseContinuousReconciliation,
          };

    const optimisticData: ContinuousReconciliationUpdate[] = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_USE_CONTINUOUS_RECONCILIATION}${workspaceAccountID}`,
            value: shouldUseContinuousReconciliation,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_USE_CONTINUOUS_RECONCILIATION_PENDING_ACTION}${workspaceAccountID}`,
            value: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_CONTINUOUS_RECONCILIATION_CONNECTION}${workspaceAccountID}`,
            value: connectionName,
        },
    ];

    const successData: ContinuousReconciliationUpdate[] = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_USE_CONTINUOUS_RECONCILIATION}${workspaceAccountID}`,
            value: shouldUseContinuousReconciliation,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_USE_CONTINUOUS_RECONCILIATION_PENDING_ACTION}${workspaceAccountID}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_CONTINUOUS_RECONCILIATION_CONNECTION}${workspaceAccountID}`,
            value: connectionName,
        },
    ];

    const failureData: ContinuousReconciliationUpdate[] = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_USE_CONTINUOUS_RECONCILIATION}${workspaceAccountID}`,
            value: !shouldUseContinuousReconciliation,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_USE_CONTINUOUS_RECONCILIATION_PENDING_ACTION}${workspaceAccountID}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_CONTINUOUS_RECONCILIATION_CONNECTION}${workspaceAccountID}`,
            value: oldConnectionName ?? null,
        },
    ];

    if (expensifyCardLiabilityAccountID) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_RECONCILIATION_LIABILITY_ACCOUNT_ID}${workspaceAccountID}`,
            value: expensifyCardLiabilityAccountID,
        });
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_RECONCILIATION_LIABILITY_ACCOUNT_ID}${workspaceAccountID}`,
            value: expensifyCardLiabilityAccountID,
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_RECONCILIATION_LIABILITY_ACCOUNT_ID}${workspaceAccountID}`,
            value: oldLiabilityAccountID ?? null,
        });
    }

    API.write(WRITE_COMMANDS.TOGGLE_CARD_CONTINUOUS_RECONCILIATION, parameters, {
        optimisticData,
        successData,
        failureData,
    });
}

function setCardReconciliationAccount(workspaceAccountID: number, domainName: string, expensifyCardIntegrationWithdrawalID: string, currentReconciliationBankAccountID?: string) {
    const parameters = {
        domainName,
        expensifyCardIntegrationWithdrawalID,
    };

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.EXPENSIFY_CARD_RECONCILIATION_BANK_ACCOUNT_ID>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_RECONCILIATION_BANK_ACCOUNT_ID}${workspaceAccountID}`,
            value: expensifyCardIntegrationWithdrawalID,
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.EXPENSIFY_CARD_RECONCILIATION_BANK_ACCOUNT_ID>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_RECONCILIATION_BANK_ACCOUNT_ID}${workspaceAccountID}`,
            value: currentReconciliationBankAccountID ?? null,
        },
    ];

    API.write(WRITE_COMMANDS.SET_CARD_RECONCILIATION_BANK_ACCOUNT, parameters, {optimisticData, failureData});
}

function updateSelectedFeed(feed: CompanyCardFeedWithDomainID, policyID: string | undefined) {
    if (!policyID) {
        return;
    }

    Onyx.update([
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${policyID}`,
            value: feed,
        },
    ]);
}

function updateSelectedExpensifyCardFeed(feed: number, policyID: string | undefined) {
    if (!policyID) {
        return;
    }

    Onyx.update([
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.LAST_SELECTED_EXPENSIFY_CARD_FEED}${policyID}`,
            value: feed,
        },
    ]);
}

/** Shows the settlement as queued right away, and brings the Settle balance button back with an error if the backend refuses it */
function buildQueuedSettlementOnyxData(domainAccountID: number, queuedValue: ExpensifyCardManualBilling) {
    const manualBillingKey = `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_MANUAL_BILLING}${domainAccountID}` as const;
    const cardSettingsKey = `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${domainAccountID}` as const;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_MANUAL_BILLING | typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: manualBillingKey,
            value: queuedValue,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: cardSettingsKey,
            value: {errorFields: {settleBalance: null}},
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_MANUAL_BILLING | typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: manualBillingKey,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: cardSettingsKey,
            value: {errorFields: {settleBalance: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.expensifyCard.settleBalanceError')}},
        },
    ];

    return {optimisticData, failureData};
}

function queueExpensifyCardForBilling(domainAccountID: number, feedCountry?: CardProgramKey) {
    const parameters: QueueExpensifyCardForBillingParams = {
        feedCountry,
        domainAccountID,
    };

    API.write(WRITE_COMMANDS.QUEUE_EXPENSIFY_CARD_FOR_BILLING, parameters, buildQueuedSettlementOnyxData(domainAccountID, 'true'));
}

/** Queues the previewed partial settlement for the next billing run */
function queueExpensifyCardPartialSettlement(
    domainAccountID: number,
    feedCountry: CardProgramKey | undefined,
    partialSettlement: Pick<QueueExpensifyCardPartialSettlementParams, 'amount' | 'roundedAmount'>,
) {
    const parameters: QueueExpensifyCardPartialSettlementParams = {
        feedCountry,
        domainAccountID,
        amount: partialSettlement.amount,
        roundedAmount: partialSettlement.roundedAmount,
    };

    const queuedValue: ExpensifyCardManualBilling = {type: CONST.EXPENSIFY_CARD.SETTLEMENT_TYPE.PARTIAL, amount: partialSettlement.roundedAmount};
    API.write(WRITE_COMMANDS.QUEUE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, parameters, buildQueuedSettlementOnyxData(domainAccountID, queuedValue));
}

function cancelExpensifyCardPartialSettlementPreview() {
    activePartialSettlementPreviewID += 1;
}

/** Resolves undefined if a newer preview or a cancel replaced this one */
async function previewExpensifyCardPartialSettlement(domainAccountID: number, feedCountry: CardProgramKey | undefined, amount: number) {
    activePartialSettlementPreviewID += 1;
    const previewID = activePartialSettlementPreviewID;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.FORMS.SETTLE_EXPENSIFY_CARD_BALANCE_FORM>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.SETTLE_EXPENSIFY_CARD_BALANCE_FORM,
            value: {isLoading: true},
        },
    ];

    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.FORMS.SETTLE_EXPENSIFY_CARD_BALANCE_FORM>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.SETTLE_EXPENSIFY_CARD_BALANCE_FORM,
            value: {isLoading: false},
        },
    ];

    const parameters: CalculateExpensifyCardPartialSettlementParams = {domainAccountID, feedCountry, amount};

    // eslint-disable-next-line rulesdir/no-api-side-effects-method -- the rounded amount is shown to the admin before anything is written, so the response has to come back to the caller
    const response = await API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.CALCULATE_EXPENSIFY_CARD_PARTIAL_SETTLEMENT, parameters, {optimisticData, finallyData});
    return previewID === activePartialSettlementPreviewID ? response : undefined;
}

function setExpensifyCardRule(domainAccountID: number, cardRuleID: string, spendRuleValues: SpendRuleForm, existingRule?: ExpensifyCardRule) {
    const ruleID = cardRuleID;
    const ruleAST = buildSpendRuleAST(spendRuleValues, existingRule?.created);

    if (!ruleAST) {
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${domainAccountID}`,
            value: {
                hasOnceLoaded: true,
                cardRules: {
                    [ruleID]: {
                        ...ruleAST,
                        pendingAction: existingRule ? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE : CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${domainAccountID}`,
            value: {
                hasOnceLoaded: true,
                cardRules: {
                    [ruleID]: {
                        pendingAction: null,
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${domainAccountID}`,
            value: {
                hasOnceLoaded: true,
                cardRules: {
                    [ruleID]: existingRule ?? null,
                },
            },
        },
    ];

    const parameters: SetExpensifyCardRuleParams = {
        domainAccountID,
        cardRuleID: ruleID,
        cardRuleValue: JSON.stringify(ruleAST),
    };

    API.write(WRITE_COMMANDS.SET_EXPENSIFY_CARD_RULE, parameters, {optimisticData, successData, failureData});
}

function deleteExpensifyCardRule(domainAccountID: number, cardRuleID: string, existingRule: ExpensifyCardRule) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${domainAccountID}`,
            value: {
                hasOnceLoaded: true,
                cardRules: {
                    [cardRuleID]: {
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${domainAccountID}`,
            value: {
                hasOnceLoaded: true,
                cardRules: {
                    [cardRuleID]: null,
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${domainAccountID}`,
            value: {
                hasOnceLoaded: true,
                cardRules: {
                    [cardRuleID]: existingRule,
                },
            },
        },
    ];

    const parameters: SetExpensifyCardRuleParams = {
        domainAccountID,
        cardRuleID,
        cardRuleValue: '',
    };

    API.write(WRITE_COMMANDS.SET_EXPENSIFY_CARD_RULE, parameters, {optimisticData, successData, failureData});
}

/**
 * Resolves a fraud alert for a given card.
 * When the user clicks on the whisper it sets the optimistic data to the resolution and calls the API
 */
function resolveFraudAlert(
    cardID: number | undefined,
    isFraud: boolean,
    reportID: string | undefined,
    reportActionID: string | undefined,
    previousPossibleFraud: PossibleFraudData | null = null,
) {
    if (!reportID || !reportActionID || !cardID) {
        Log.hmmm('[resolveFraudAlert] Missing required parameters');
        return;
    }

    const resolution = isFraud ? CONST.CARD_FRAUD_ALERT_RESOLUTION.FRAUD : CONST.CARD_FRAUD_ALERT_RESOLUTION.RECOGNIZED;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.CARD_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [reportActionID]: {
                    originalMessage: {
                        resolution,
                    },
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: {
                    nameValuePairs: {
                        possibleFraud: null,
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [reportActionID]: {
                    pendingAction: null,
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.CARD_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [reportActionID]: {
                    originalMessage: {
                        resolution: null,
                    },
                    pendingAction: null,
                    errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: {
                    nameValuePairs: {
                        possibleFraud: previousPossibleFraud,
                    },
                },
            },
        },
    ];

    const parameters: ResolveFraudAlertParams = {
        cardID,
        isFraud,
    };

    API.write(WRITE_COMMANDS.RESOLVE_FRAUD_ALERT, parameters, {optimisticData, successData, failureData});
}

function getOwnerEmailForCard(card: Card, personalDetailsList: PersonalDetailsList | undefined): string {
    const accountID = card.accountID ?? CONST.DEFAULT_NUMBER_ID;
    return personalDetailsList?.[String(accountID)]?.login ?? '';
}

function getCardholderNameForCSV(
    card: Card,
    personalDetailsList: PersonalDetailsList | undefined,
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
): string {
    const accountID = card.accountID ?? CONST.DEFAULT_NUMBER_ID;
    const details = personalDetailsList?.[String(accountID)];
    if (!details?.displayName?.trim()) {
        return '';
    }
    return temporaryGetDisplayNameOrDefault({
        passedPersonalDetails: details,
        defaultValue: '',
        shouldFallbackToHidden: false,
        shouldAddCurrentUserPostfix: false,
        translate,
        formatPhoneNumber,
    });
}

type ExportExpensifyCardListToCSVParams = {
    /** Workspace policy ID (used in the download filename) */
    policyID: string;

    /** Cards to include in the export (typically the current selection) */
    cards: Card[];

    /** Personal details used to resolve cardholder email */
    personalDetailsList: PersonalDetailsList | undefined;

    /** Settlement / card program currency for limit amounts */
    settlementCurrency: string;

    /** Policy default limit type, used for cards that have none stored so the export matches the card list */
    defaultLimitType: CardLimitType;

    translate: LocalizedTranslate;

    /** Formats a phone-number login for display in the current locale */
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
};

function exportExpensifyCardListToCSV({policyID, cards, personalDetailsList, settlementCurrency, defaultLimitType, translate, formatPhoneNumber}: ExportExpensifyCardListToCSVParams) {
    if (cards.length === 0) {
        return;
    }

    const header = [
        translate('common.email'),
        translate('workspace.expensifyCard.name'),
        translate('workspace.expensifyCard.lastFour'),
        translate('workspace.expensifyCard.csvColumnType'),
        translate('workspace.expensifyCard.csvColumnLimitType'),
        translate('workspace.expensifyCard.csvColumnLimit'),
    ]
        .map(escapeCsvField)
        .join(',');

    const rows = cards.map((card) => {
        const owner = getOwnerEmailForCard(card, personalDetailsList);
        const ownerNameColumn = getCardholderNameForCSV(card, personalDetailsList, translate, formatPhoneNumber);
        const lastFourColumn = card.lastFourPAN ?? '';
        const typeColumn = card.nameValuePairs?.isVirtual ? translate('workspace.expensifyCard.virtual') : translate('workspace.expensifyCard.physical');
        const limitTypeColumn = translate(getTranslationKeyForLimitType(getDisplayedExpensifyCardLimitType(card.nameValuePairs?.limitType, defaultLimitType)));
        const limitAmount = card.nameValuePairs?.unapprovedExpenseLimit ?? 0;
        const limitColumn = convertToShortDisplayString(limitAmount, settlementCurrency);

        return [owner, ownerNameColumn, lastFourColumn, typeColumn, limitTypeColumn, limitColumn].map(escapeCsvField).join(',');
    });

    const csvContent = [header, ...rows].join('\r\n');
    const safePolicySegment = policyID.replaceAll(/[^\dA-Za-z-_]/g, '') || 'workspace';
    const fileName = `ExpensifyCards_${safePolicySegment}.csv`;
    localFileDownload(fileName, csvContent, translate);
}

function setCardReconciliationLiabilityAccountDraft(workspaceAccountID: number, liabilityAccountID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_RECONCILIATION_LIABILITY_ACCOUNT_ID}${workspaceAccountID}`, liabilityAccountID);
}

export {
    requestReplacementExpensifyCard,
    activatePhysicalExpensifyCard,
    setPersonalDetailsAndActivateExpensifyCard,
    clearCardListErrors,
    clearReportVirtualCardFraudForm,
    clearIssueNewCardError,
    reportVirtualExpensifyCardFraud,
    revealTravelCardDetails,
    updateSettlementFrequency,
    setIssueNewCardStepAndData,
    clearIssueNewCardFlow,
    updateExpensifyCardLimit,
    freezeCard,
    getFraudReportFreezeOnyxData,
    getFraudReportTerminateOnyxData,
    unfreezeCard,
    updateExpensifyCardTitle,
    updateSettlementAccount,
    clearSettlementAccountError,
    startIssueNewCardFlow,
    openIssueNewCardShippingAddressStep,
    clearIssueNewCardAssigneePhoneNumber,
    configureExpensifyCardsForPolicy,
    issueExpensifyCard,
    openCardDetailsPage,
    getExpensifyCardPendingWalletApproval,
    approveDigitalWalletCardAddition,
    navigateToAddCardToDigitalWallet,
    clearCardErrorField,
    clearCardNameValuePairsErrorField,
    setPersonalCardReimbursable,
    syncCard,
    unassignCard,
    updateAssignedCardName,
    updateAssignedCardTransactionStartDate,
    toggleCashbackToBill,
    clearCashbackToBillError,
    clearSettleBalanceError,
    toggleContinuousReconciliation,
    setCardReconciliationLiabilityAccountDraft,
    setCardReconciliationAccount,
    updateExpensifyCardLimitType,
    updateSelectedFeed,
    updateSelectedExpensifyCardFeed,
    deactivateCard,
    deletePersonalCard,
    getCardDefaultName,
    queueExpensifyCardForBilling,
    queueExpensifyCardPartialSettlement,
    cancelExpensifyCardPartialSettlementPreview,
    previewExpensifyCardPartialSettlement,
    clearIssueNewCardFormData,
    setDraftInviteAccountID,
    resolveFraudAlert,
    exportExpensifyCardListToCSV,
    deleteExpensifyCardRule,
    setExpensifyCardRule,
    setIssueNewCardData,
};
export type {ReplacementReason};
