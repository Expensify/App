import type {LocaleContextProps} from '@components/LocaleContextProvider';

import type {CombinedCardFeeds} from '@hooks/useCardFeeds';

import * as API from '@libs/API';
import type {
    AssignCompanyCardParams,
    BulkUpdateCardTransactionStartDateParams,
    GetExpensifyCardStatementPDFParams,
    ImportCSVCompanyCardsParams,
    OpenPolicyAddCardFeedPageParams,
    OpenPolicyCompanyCardDetailsPageParams,
    OpenPolicyCompanyCardsFeedParams,
    OpenPolicyExpensifyCardsPageParams,
    RequestFeedSetupParams,
    SearchCompanyCardByNumberParams,
    SetCompanyCardExportAccountParams,
    SetFeedReimbursableParams,
    SetFeedStatementPeriodEndDayParams,
    UpdateCardTransactionStartDateParams,
    UpdateCompanyCardNameParams,
} from '@libs/API/parameters';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import * as CardUtils from '@libs/CardUtils';
import {getCardFeedWithDomainID} from '@libs/CardUtils';
import parseCSVDate, {hasInvalidCSVCalendarDate} from '@libs/CSVDateUtils';
import * as ErrorUtils from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {rand64} from '@libs/NumberUtils';
import * as ReportUtils from '@libs/ReportUtils';
import {hashText} from '@libs/UserUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Card, CardFeeds, CurrencyList, Policy} from '@src/types/onyx';
import type {AssignCard, AssignCardData} from '@src/types/onyx/AssignCard';
import type {
    AddNewCardFeedData,
    AddNewCardFeedStep,
    CardFeedData,
    CardFeedDetails,
    CardFeedWithNumber,
    CompanyCardFeed,
    CompanyCardFeedWithDomainID,
    CompanyCardFeedWithNumber,
    FeedReimbursable,
    SelectableFeedReimbursable,
    StatementPeriodEnd,
    StatementPeriodEndDay,
} from '@src/types/onyx/CardFeeds';
import type {CompanyCardNumberSearchResult} from '@src/types/onyx/CompanyCardNumberSearch';
import type {ImportFinalModal} from '@src/types/onyx/ImportedSpreadsheet';
import type {OnyxData} from '@src/types/onyx/Request';
import type Transaction from '@src/types/onyx/Transaction';

import type {NullishDeep, OnyxEntry, OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import {getImportFailedFinalModal, getImportFinalModalID, getImportFinalModalOnyxData, waitForImportFinalModal} from './ImportSpreadsheet';

type AddNewCompanyCardFlowData = {
    /** Step to be set in Onyx */
    step?: AddNewCardFeedStep;

    /** Whether the user is editing step */
    isEditing?: boolean;

    /** Data required to be sent to issue a new card */
    data?: Partial<AddNewCardFeedData>;
};

type ImportCSVCompanyCardsData = {
    policyID: string;
    domainAccountID: number;
    layoutName: string;
    layoutType: CompanyCardFeedWithNumber;
    columnMappings: string[];
    csvData: string[][];
    lastSelectedFeed?: CompanyCardFeedWithDomainID;
    workspaceCardFeeds?: OnyxEntry<CardFeeds>;
    existingInstanceID?: string;
};

type StartCardFeedRefreshParams = {
    policyID: string;
    feed: CompanyCardFeedWithDomainID;

    /**
     * Country stored on the feed. Required, even when undefined, so every caller passes it: a Plaid feed reconnects in this
     * country, and only falls back to a guess from outputCurrency and countryByIp when the feed has none.
     */
    feedCountry: string | undefined;
    outputCurrency?: string;
    currencyList?: CurrencyList;
    countryByIp?: string;
};

type OptimisticCompanyCardCSVTransaction = Pick<Transaction, 'transactionID' | 'amount' | 'created' | 'currency' | 'merchant' | 'category' | 'tag' | 'comment' | 'cardName' | 'bank'> & {
    reportID: '0';
    pendingAction: typeof CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD;
};

function getColumnIndex(columnMappings: string[], columnName: string): number {
    return columnMappings.findIndex((column) => column === columnName);
}

function parseCSVAmount(value: string): number | undefined {
    const sanitized = String(value).replaceAll(/[^\d.-]/g, '');
    if (!sanitized) {
        return undefined;
    }
    const parsedAmount = Math.round(Number(sanitized) * 100);
    if (Number.isNaN(parsedAmount)) {
        return undefined;
    }
    return parsedAmount;
}

function buildOptimisticCompanyCardCSVTransactions(
    csvData: string[][],
    columnMappings: string[],
    feedName: CompanyCardFeedWithNumber,
): {
    csvDataWithGeneratedIDs: string[][];
    normalizedColumnMappings: string[];
    transactions: OptimisticCompanyCardCSVTransaction[];
} {
    const normalizedColumnMappings = [...columnMappings];
    const csvDataWithGeneratedIDs = csvData.map((row) => [...row]);

    // The backend dedupes rows by their `externalID`, so a mapped Unique ID column makes re-uploading
    // the same file idempotent. Without one, every row gets a fresh generated ID and always imports.
    const mappedExternalIDColumnIndex = getColumnIndex(normalizedColumnMappings, CONST.CSV_IMPORT_COLUMNS.EXTERNAL_ID);
    const isExternalIDColumnMapped = mappedExternalIDColumnIndex >= 0;
    if (!isExternalIDColumnMapped) {
        normalizedColumnMappings.push(CONST.CSV_IMPORT_COLUMNS.EXTERNAL_ID);
    }
    const externalIDColumnIndex = isExternalIDColumnMapped ? mappedExternalIDColumnIndex : normalizedColumnMappings.length - 1;

    const cardNumberColumnIndex = getColumnIndex(normalizedColumnMappings, CONST.CSV_IMPORT_COLUMNS.CARD_NUMBER);
    const cardNameColumnIndex = getColumnIndex(normalizedColumnMappings, CONST.CSV_IMPORT_COLUMNS.CARD_NAME);
    const cardIdentityColumnIndex = cardNumberColumnIndex >= 0 ? cardNumberColumnIndex : cardNameColumnIndex;
    const postedDateColumnIndex = getColumnIndex(normalizedColumnMappings, CONST.CSV_IMPORT_COLUMNS.POSTED_DATE);
    const originalTransactionDateColumnIndex = getColumnIndex(normalizedColumnMappings, CONST.CSV_IMPORT_COLUMNS.ORIGINAL_TRANSACTION_DATE);
    const merchantColumnIndex = getColumnIndex(normalizedColumnMappings, CONST.CSV_IMPORT_COLUMNS.MERCHANT);
    const amountColumnIndex = getColumnIndex(normalizedColumnMappings, CONST.CSV_IMPORT_COLUMNS.AMOUNT);
    const currencyColumnIndex = getColumnIndex(normalizedColumnMappings, CONST.CSV_IMPORT_COLUMNS.CURRENCY);
    const categoryColumnIndex = getColumnIndex(normalizedColumnMappings, CONST.CSV_IMPORT_COLUMNS.CATEGORY);
    const tagColumnIndex = getColumnIndex(normalizedColumnMappings, CONST.CSV_IMPORT_COLUMNS.TAG);
    const commentColumnIndex = getColumnIndex(normalizedColumnMappings, CONST.CSV_IMPORT_COLUMNS.COMMENT);

    const transactions: OptimisticCompanyCardCSVTransaction[] = [];
    for (const row of csvDataWithGeneratedIDs) {
        const transactionID = rand64();

        // Fills the synthetic column, and any row whose mapped Unique ID cell is blank.
        if (!row.at(externalIDColumnIndex)?.trim()) {
            row[externalIDColumnIndex] = transactionID;
        }

        const cardName = cardIdentityColumnIndex >= 0 ? row.at(cardIdentityColumnIndex)?.trim() : undefined;
        const rawPostedDate = row.at(postedDateColumnIndex)?.trim();
        const created = rawPostedDate ? parseCSVDate(rawPostedDate) : null;
        const merchant = row.at(merchantColumnIndex)?.trim() ?? '';
        const currency = row.at(currencyColumnIndex)?.trim();
        const amountValue = row.at(amountColumnIndex) ?? '';
        const amount = parseCSVAmount(amountValue);

        if (!cardName || !created || !currency || amount === undefined) {
            continue;
        }

        // The backend expects yyyy-MM-dd dates, so write the normalized values back into
        // the row before it gets serialized and sent to Auth/Scrapers.
        row[postedDateColumnIndex] = created;
        if (originalTransactionDateColumnIndex >= 0) {
            const rawOriginalDate = row.at(originalTransactionDateColumnIndex)?.trim();
            const parsedOriginalDate = rawOriginalDate ? parseCSVDate(rawOriginalDate) : null;
            if (parsedOriginalDate) {
                row[originalTransactionDateColumnIndex] = parsedOriginalDate;
            }
        }

        const category = categoryColumnIndex >= 0 ? (row.at(categoryColumnIndex)?.trim() ?? '') : '';
        const tag = tagColumnIndex >= 0 ? (row.at(tagColumnIndex)?.trim() ?? '') : '';
        const comment = commentColumnIndex >= 0 ? (row.at(commentColumnIndex)?.trim() ?? '') : '';

        transactions.push({
            transactionID,
            amount,
            created,
            currency,
            merchant,
            category,
            tag,
            comment: {comment},
            cardName,
            bank: feedName,
            reportID: '0',
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        });
    }

    return {csvDataWithGeneratedIDs, normalizedColumnMappings, transactions};
}

function setAssignCardStepAndData({cardToAssign, isEditing, currentStep, isRefreshing}: Partial<AssignCard>) {
    Onyx.merge(ONYXKEYS.ASSIGN_CARD, {
        cardToAssign,
        isEditing,
        currentStep,
        isRefreshing,
    });
}

function clearAssignCardStepAndData() {
    Onyx.set(ONYXKEYS.ASSIGN_CARD, {});
}

function clearAssignCardErrors() {
    Onyx.merge(ONYXKEYS.ASSIGN_CARD, {errors: null});
}

function setAddNewCompanyCardStepAndData({data, isEditing, step}: NullishDeep<AddNewCompanyCardFlowData>) {
    Onyx.merge(ONYXKEYS.ADD_NEW_COMPANY_CARD, {
        data,
        isEditing,
        currentStep: step,
    });
}

function clearAddNewCardFlow() {
    Onyx.set(ONYXKEYS.ADD_NEW_COMPANY_CARD, {
        currentStep: null,
        data: {},
    });
}

function clearAddNewCompanyCardErrors() {
    Onyx.merge(ONYXKEYS.ADD_NEW_COMPANY_CARD, {errors: null});
}

function addNewCompanyCardsFeed(
    policyID: string | undefined,
    workspaceAccountID: number,
    cardFeed: CompanyCardFeed,
    feedDetails: CardFeedDetails,
    cardFeeds: OnyxEntry<CombinedCardFeeds>,
    lastSelectedFeed?: CompanyCardFeedWithDomainID,
) {
    if (!policyID) {
        return;
    }

    const feedType = CardUtils.getFeedType(cardFeed, cardFeeds);
    const newSelectedFeed = getCardFeedWithDomainID(feedType, workspaceAccountID);

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.LAST_SELECTED_FEED | typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${policyID}`,
            value: newSelectedFeed,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${workspaceAccountID}`,
            value: {
                isLoading: true,
                settings: {
                    companyCards: {
                        [feedType]: {
                            errors: null,
                        },
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.LAST_SELECTED_FEED | typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${policyID}`,
            value: lastSelectedFeed ?? null,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${workspaceAccountID}`,
            value: {
                isLoading: true,
                settings: {
                    companyCards: {
                        [feedType]: null,
                    },
                },
            },
        },
    ];

    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${workspaceAccountID}`,
            value: {
                isLoading: false,
            },
        },
    ];

    const parameters: RequestFeedSetupParams = {
        policyID,
        feedType,
        feedDetails: feedDetails
            ? Object.entries(feedDetails)
                  .map(([key, value]) => `${key}: ${value}`)
                  .join(', ')
            : '',
    };

    API.write(WRITE_COMMANDS.REQUEST_FEED_SETUP, parameters, {
        optimisticData,
        failureData,
        finallyData,
    });
}

function setWorkspaceCompanyCardFeedName(policyID: string, domainOrWorkspaceAccountID: number, bankName: CompanyCardFeedWithNumber, userDefinedName: string) {
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainOrWorkspaceAccountID}`,
                value: {
                    settings: {
                        companyCardNicknames: {
                            [bankName]: userDefinedName,
                        },
                    },
                },
            },
        ],
    };

    const parameters = {
        policyID,
        domainAccountID: domainOrWorkspaceAccountID,
        bankName,
        userDefinedName,
    };

    API.write(WRITE_COMMANDS.SET_COMPANY_CARD_FEED_NAME, parameters, onyxData);
}

function setWorkspaceCompanyCardTransactionLiability(
    domainOrWorkspaceAccountID: number,
    policyID: string,
    bankName: CompanyCardFeedWithNumber,
    liabilityType: string,
    oldLiabilityType: string | undefined,
) {
    const feedUpdates = {
        [bankName]: {
            liabilityType,
            pendingFields: {liabilityType: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            errorFields: {liabilityType: null},
        },
    };

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainOrWorkspaceAccountID}`,
                value: {
                    settings: {companyCards: feedUpdates},
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainOrWorkspaceAccountID}`,
                value: {
                    settings: {
                        companyCards: {
                            [bankName]: {pendingFields: {liabilityType: null}},
                        },
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainOrWorkspaceAccountID}`,
                value: {
                    settings: {
                        companyCards: {
                            [bankName]: {
                                liabilityType: oldLiabilityType ?? null,
                                pendingFields: {liabilityType: null},
                                errorFields: {liabilityType: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                            },
                        },
                    },
                },
            },
        ],
    };

    const parameters = {
        policyID,
        domainAccountID: domainOrWorkspaceAccountID,
        bankName,
        liabilityType,
    };

    API.write(WRITE_COMMANDS.SET_COMPANY_CARD_TRANSACTION_LIABILITY, parameters, onyxData);
}

function deleteWorkspaceCompanyCardFeed(
    policyID: string,
    domainOrWorkspaceAccountID: number,
    bankName: CompanyCardFeedWithNumber,
    cardIDs: string[],
    feedToOpen?: CompanyCardFeedWithDomainID,
) {
    const optimisticFeedUpdates = {
        [bankName]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
    };
    const failureFeedUpdates = {
        [bankName]: {
            pendingAction: null,
            errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
        },
    };
    const optimisticCardUpdates = Object.fromEntries(cardIDs.map((cardID) => [cardID, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}]));
    const failureCardUpdates = Object.fromEntries(cardIDs.map((cardID) => [cardID, {pendingAction: null}]));

    const optimisticData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER
            | typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST
            | typeof ONYXKEYS.CARD_LIST
            | typeof ONYXKEYS.COLLECTION.LAST_SELECTED_FEED
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainOrWorkspaceAccountID}`,
            value: {
                settings: {
                    companyCards: optimisticFeedUpdates,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainOrWorkspaceAccountID}_${bankName}`,
            value: optimisticCardUpdates,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: optimisticCardUpdates,
        },
    ];

    // Card collections only: API onyxData provides SHARED_NVP on success (avoid merge-after-set on that key).
    const successCardUpdates = Object.fromEntries(cardIDs.map((cardID) => [cardID, null]));
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST | typeof ONYXKEYS.CARD_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainOrWorkspaceAccountID}_${bankName}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: successCardUpdates,
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER | typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST | typeof ONYXKEYS.CARD_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainOrWorkspaceAccountID}`,
            value: {
                settings: {
                    companyCards: failureFeedUpdates,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainOrWorkspaceAccountID}_${bankName}`,
            value: failureCardUpdates,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: failureCardUpdates,
        },
    ];

    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${policyID}`,
        value: feedToOpen ?? null,
    });

    const parameters = {
        domainAccountID: domainOrWorkspaceAccountID,
        policyID,
        bankName,
    };

    API.write(WRITE_COMMANDS.DELETE_COMPANY_CARD_FEED, parameters, {
        optimisticData,
        successData,
        failureData,
    });
}

function assignWorkspaceCompanyCard(
    policy: OnyxEntry<Policy>,
    domainOrWorkspaceAccountID: number,
    data: Partial<AssignCardData>,
    assigneeAccountID: number | undefined,
    currentUserAccountID: number,
) {
    if (!policy?.id) {
        return;
    }
    const {bankName, email = '', encryptedCardNumber = '', startDate = '', customCardName = ''} = data;
    const optimisticCardAssignedReportAction = ReportUtils.buildOptimisticCardAssignedReportAction(assigneeAccountID ?? CONST.DEFAULT_NUMBER_ID, currentUserAccountID);

    const parameters: AssignCompanyCardParams = {
        domainAccountID: domainOrWorkspaceAccountID,
        policyID: policy.id,
        bankName,
        encryptedCardNumber,
        cardName: customCardName,
        email,
        startDate,
        reportActionID: optimisticCardAssignedReportAction.reportActionID,
    };
    const policyExpenseChat = ReportUtils.getPolicyExpenseChat(policy.ownerAccountID ?? CONST.DEFAULT_NUMBER_ID, policy.id);

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.ASSIGN_CARD> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${policyExpenseChat?.reportID}`,
                value: {
                    [optimisticCardAssignedReportAction.reportActionID]: optimisticCardAssignedReportAction,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.ASSIGN_CARD,
                value: {isAssigning: true, errors: null},
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${policyExpenseChat?.reportID}`,
                value: {
                    [optimisticCardAssignedReportAction.reportActionID]: {
                        pendingAction: null,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.ASSIGN_CARD,
                value: {isAssignmentFinished: true},
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${policyExpenseChat?.reportID}`,
                value: {
                    [optimisticCardAssignedReportAction.reportActionID]: {
                        pendingAction: null,
                        errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.ASSIGN_CARD,
                value: {
                    errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.companyCards.assignCardFailedError'),
                },
            },
        ],
        finallyData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.ASSIGN_CARD,
                value: {isAssigning: false},
            },
        ],
    };

    API.write(WRITE_COMMANDS.ASSIGN_COMPANY_CARD, parameters, onyxData);
}

function unassignWorkspaceCompanyCard(domainOrWorkspaceAccountID: number, bankName: CompanyCardFeedWithNumber, card: Card) {
    const cardID = card.cardID;

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST | typeof ONYXKEYS.CARD_LIST> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainOrWorkspaceAccountID}_${bankName}`,
                value: {
                    [cardID]: {
                        ...card,
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                        errors: null,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.CARD_LIST,
                value: {
                    [cardID]: {
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    },
                },
            },
        ],

        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainOrWorkspaceAccountID}_${bankName}`,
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
        ],

        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainOrWorkspaceAccountID}_${bankName}`,
                value: {
                    [cardID]: {
                        ...card,
                        pendingAction: null,
                        errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.companyCards.unassignCardFailedError'),
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.CARD_LIST,
                value: {
                    [cardID]: {
                        pendingAction: null,
                        errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.companyCards.unassignCardFailedError'),
                    },
                },
            },
        ],
    };

    const parameters = {
        cardID: Number(cardID),
    };

    API.write(WRITE_COMMANDS.UNASSIGN_CARD, parameters, onyxData);
}

function resetFailedWorkspaceCompanyCardUnassignment(domainOrWorkspaceAccountID: number, bankName: CompanyCardFeedWithNumber | undefined, cardID: number | undefined) {
    if (!bankName || !cardID) {
        return;
    }

    Onyx.merge(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainOrWorkspaceAccountID}_${bankName}`, {
        [cardID]: {
            errors: null,
        },
    });

    Onyx.merge(ONYXKEYS.CARD_LIST, {
        [cardID]: {
            errors: null,
        },
    });
}

function updateWorkspaceCompanyCard(domainOrWorkspaceAccountID: number, cardID: string, bankName: CompanyCardFeedWithNumber, lastScrapeResult?: number, breakConnection?: boolean) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST | typeof ONYXKEYS.CARD_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainOrWorkspaceAccountID}_${bankName}`,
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
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: {
                    lastScrapeResult: CONST.JSON_CODE.SUCCESS,
                    isLoadingLastUpdated: true,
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

    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST | typeof ONYXKEYS.CARD_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainOrWorkspaceAccountID}_${bankName}`,
            value: {
                [cardID]: {
                    isLoadingLastUpdated: false,
                    pendingFields: {
                        lastScrape: null,
                    },
                },
            },
        },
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

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST | typeof ONYXKEYS.CARD_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainOrWorkspaceAccountID}_${bankName}`,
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
        cardID: Number(cardID),
    };

    if (breakConnection) {
        // Simulate "Account refresh required" error code for testing
        parameters.breakConnection = 438;
    }

    API.write(WRITE_COMMANDS.SYNC_CARD, parameters, {
        optimisticData,
        finallyData,
        failureData,
    });
}

function updateCompanyCardName(domainOrWorkspaceAccountID: number, cardID: string, newCardTitle: string, bankName: CompanyCardFeedWithNumber, oldCardTitle?: string) {
    const optimisticData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST | typeof ONYXKEYS.NVP_EXPENSIFY_COMPANY_CARDS_CUSTOM_NAMES | typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER>
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainOrWorkspaceAccountID}_${bankName}`,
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
            value: {[cardID]: newCardTitle},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainOrWorkspaceAccountID}`,
            value: {
                settings: {companyCardCustomNames: {[cardID]: newCardTitle}},
            },
        },
    ];

    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainOrWorkspaceAccountID}_${bankName}`,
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
    const failureData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST | typeof ONYXKEYS.NVP_EXPENSIFY_COMPANY_CARDS_CUSTOM_NAMES | typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER>
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainOrWorkspaceAccountID}_${bankName}`,
            value: {
                [cardID]: {
                    nameValuePairs: {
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
            value: {[cardID]: oldCardTitle ?? null},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainOrWorkspaceAccountID}`,
            value: {
                settings: {
                    companyCardCustomNames: {[cardID]: oldCardTitle ?? null},
                },
            },
        },
    ];

    const parameters: UpdateCompanyCardNameParams = {
        cardID: Number(cardID),
        cardName: newCardTitle,
    };

    API.write(WRITE_COMMANDS.UPDATE_COMPANY_CARD_NAME, parameters, {
        optimisticData,
        finallyData,
        failureData,
    });
}

function updateCardTransactionStartDate(domainOrWorkspaceAccountID: number, cardID: string, newStartDate: string, bankName: CompanyCardFeedWithNumber, oldStartDate?: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainOrWorkspaceAccountID}_${bankName}`,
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

    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainOrWorkspaceAccountID}_${bankName}`,
            value: {
                [cardID]: {
                    pendingFields: {
                        scrapeMinDate: null,
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainOrWorkspaceAccountID}_${bankName}`,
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

    API.write(WRITE_COMMANDS.UPDATE_CARD_TRANSACTION_START_DATE, parameters, {
        optimisticData,
        finallyData,
        failureData,
    });
}

function bulkUpdateCardTransactionStartDate(
    domainOrWorkspaceAccountID: number,
    bankName: CompanyCardFeedWithNumber,
    cards: Array<{cardID: string; oldStartDate?: string}>,
    newStartDate: string,
) {
    const optimisticCards: Record<string, NullishDeep<Card>> = {};
    const finallyCards: Record<string, NullishDeep<Card>> = {};
    const failureCards: Record<string, NullishDeep<Card>> = {};
    for (const {cardID, oldStartDate} of cards) {
        optimisticCards[cardID] = {
            scrapeMinDate: newStartDate,
            pendingFields: {
                scrapeMinDate: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            },
            errorFields: {scrapeMinDate: null},
        };
        finallyCards[cardID] = {
            pendingFields: {scrapeMinDate: null},
        };
        failureCards[cardID] = {
            scrapeMinDate: oldStartDate ?? null,
            pendingFields: {scrapeMinDate: null},
            errorFields: {
                scrapeMinDate: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
            },
        };
    }

    const key = `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainOrWorkspaceAccountID}_${bankName}` as const;
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST>> = [{onyxMethod: Onyx.METHOD.MERGE, key, value: optimisticCards}];
    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST>> = [{onyxMethod: Onyx.METHOD.MERGE, key, value: finallyCards}];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST>> = [{onyxMethod: Onyx.METHOD.MERGE, key, value: failureCards}];
    const bulkTransactionStartDateUpdateID = rand64();
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_LOADING_STATE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_LOADING_STATE}${domainOrWorkspaceAccountID}`,
            value: {bulkTransactionStartDateUpdateSuccessID: bulkTransactionStartDateUpdateID},
        },
    ];

    const parameters: BulkUpdateCardTransactionStartDateParams = {
        cardIDs: JSON.stringify(cards.map(({cardID}) => Number(cardID))),
        startDate: newStartDate,
    };

    const request = API.write(WRITE_COMMANDS.BULK_UPDATE_CARD_TRANSACTION_START_DATE, parameters, {
        optimisticData,
        successData,
        finallyData,
        failureData,
    });

    Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_LOADING_STATE}${domainOrWorkspaceAccountID}`, {
        bulkTransactionStartDateUpdateID,
    });

    return request;
}

function clearBulkUpdateTransactionStartDateUpdate(domainOrWorkspaceAccountID: number) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_LOADING_STATE}${domainOrWorkspaceAccountID}`, {
        bulkTransactionStartDateUpdateID: null,
    });
}

function clearBulkUpdateTransactionStartDateSuccess(domainOrWorkspaceAccountID: number) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_LOADING_STATE}${domainOrWorkspaceAccountID}`, {
        bulkTransactionStartDateUpdateSuccessID: null,
    });
}

function setCompanyCardExportAccount(policyID: string, domainOrWorkspaceAccountID: number, cardID: string, accountKey: string, newAccount: string, bank: CompanyCardFeedWithNumber) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainOrWorkspaceAccountID}_${bank}`,
            value: {
                [cardID]: {
                    nameValuePairs: {
                        pendingFields: {
                            [accountKey]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                        },
                        errorFields: {
                            [accountKey]: null,
                        },
                        // An empty string signifies clearing the custom account
                        [accountKey]: newAccount || null,
                    },
                },
            },
        },
    ];

    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainOrWorkspaceAccountID}_${bank}`,
            value: {
                [cardID]: {
                    nameValuePairs: {
                        pendingFields: {
                            [accountKey]: null,
                        },
                    },
                },
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainOrWorkspaceAccountID}_${bank}`,
            value: {
                [cardID]: {
                    nameValuePairs: {
                        pendingFields: {
                            [accountKey]: newAccount,
                        },
                        errorFields: {
                            [accountKey]: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                        },
                    },
                },
            },
        },
    ];

    const parameters: SetCompanyCardExportAccountParams = {
        cardID: Number(cardID),
        exportAccountDetails: JSON.stringify({
            [accountKey]: newAccount,
            [`${accountKey}_policy_id`]: policyID,
        }),
    };

    API.write(WRITE_COMMANDS.SET_CARD_EXPORT_ACCOUNT, parameters, {
        optimisticData,
        finallyData,
        failureData,
    });
}

function clearCompanyCardErrorField(domainOrWorkspaceAccountID: number, cardID: string, bankName: CardFeedWithNumber, fieldName: string, isRootLevel?: boolean) {
    if (isRootLevel) {
        Onyx.merge(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainOrWorkspaceAccountID}_${bankName}`, {
            [cardID]: {
                errorFields: {[fieldName]: null},
            },
        });
        return;
    }
    Onyx.merge(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainOrWorkspaceAccountID}_${bankName}`, {
        [cardID]: {
            nameValuePairs: {
                errorFields: {[fieldName]: null},
            },
        },
    });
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

function openPolicyCompanyCardsPage(policyID: string, domainOrWorkspaceAccountID: number, emailList: string[], translate: LocaleContextProps['translate']) {
    type CompanyCardsPageRequestKey = typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER | typeof ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_PAGE_LOADING_STATE;

    const optimisticData: Array<OnyxUpdate<CompanyCardsPageRequestKey>> = [];
    const successData: Array<OnyxUpdate<CompanyCardsPageRequestKey>> = [];
    const failureData: Array<OnyxUpdate<CompanyCardsPageRequestKey>> = [];

    // Onyx discards writes to collection keys with member ID '0', so the account-scoped state is only written once the account ID resolves.
    if (domainOrWorkspaceAccountID !== CONST.DEFAULT_NUMBER_ID) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainOrWorkspaceAccountID}`,
            value: {
                isLoading: true,
                errors: null,
            },
        });
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainOrWorkspaceAccountID}`,
            value: {
                isLoading: false,
            },
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainOrWorkspaceAccountID}`,
            value: {
                isLoading: false,
                errors: {
                    [CONST.COMPANY_CARDS.WORKSPACE_FEEDS_LOAD_ERROR]: translate('workspace.companyCards.error.workspaceFeedsCouldNotBeLoadedMessage'),
                },
            },
        });
    }

    // The page flags are keyed by policyID so they are written even while the workspace account ID is still missing.
    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_PAGE_LOADING_STATE}${policyID}`,
        value: {isLoadingPage: true, hasLoadingError: false},
    });
    successData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_PAGE_LOADING_STATE}${policyID}`,
        value: {isLoadingPage: false, hasLoadingError: false, hasOnceLoadedPage: true},
    });
    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_PAGE_LOADING_STATE}${policyID}`,
        value: {isLoadingPage: false, hasLoadingError: true},
    });

    const params: OpenPolicyExpensifyCardsPageParams = {
        policyID,
        emailList: JSON.stringify(emailList),
    };

    API.read(READ_COMMANDS.OPEN_POLICY_COMPANY_CARDS_PAGE, params, {
        optimisticData,
        successData,
        failureData,
    });
}

function openPolicyCompanyCardsFeed(domainAccountID: number, policyID: string, feed: CompanyCardFeedWithNumber, translate: LocaleContextProps['translate']) {
    const parameters: OpenPolicyCompanyCardsFeedParams = {
        domainAccountID,
        policyID,
        feed,
    };

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`,
            value: {
                settings: {
                    cardFeedsStatus: {
                        [feed]: {
                            isLoading: true,
                            errors: null,
                        },
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER | typeof ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_LOADING_STATE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`,
            value: {
                settings: {
                    cardFeedsStatus: {
                        [feed]: {
                            isLoading: false,
                        },
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_LOADING_STATE}${domainAccountID}`,
            value: {
                feeds: {
                    [feed]: {
                        // RAM-only so background refresh cannot wipe this; gates repeat feed skeletons.
                        hasOnceLoaded: true,
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`,
            value: {
                settings: {
                    cardFeedsStatus: {
                        [feed]: {
                            isLoading: false,
                            errors: {
                                [CONST.COMPANY_CARDS.FEED_LOAD_ERROR]: translate('workspace.companyCards.error.feedCouldNotBeLoadedMessage'),
                            },
                        },
                    },
                },
            },
        },
    ];

    API.read(READ_COMMANDS.OPEN_POLICY_COMPANY_CARDS_FEED, parameters, {
        optimisticData,
        successData,
        failureData,
    });
}

function openPolicyCompanyCardDetailsPage(domainAccountID: number, policyID: string, feed: CompanyCardFeedWithNumber, cardID: number) {
    const parameters: OpenPolicyCompanyCardDetailsPageParams = {
        domainAccountID,
        policyID,
        feed,
        cardID,
    };

    API.read(READ_COMMANDS.OPEN_POLICY_COMPANY_CARD_DETAILS_PAGE, parameters);
}

function openPolicyAddCardFeedPage(policyID: string | undefined) {
    if (!policyID) {
        return;
    }

    const parameters: OpenPolicyAddCardFeedPageParams = {
        policyID,
    };

    API.write(WRITE_COMMANDS.OPEN_POLICY_ADD_CARD_FEED_PAGE, parameters);
}

function setFeedStatementPeriodEndDay(
    policyID: string,
    bankName: CompanyCardFeedWithNumber,
    domainAccountID: number,
    newStatementPeriodEnd: StatementPeriodEnd | undefined,
    newStatementPeriodEndDay: StatementPeriodEndDay | undefined,
    oldStatementPeriodEndDay: StatementPeriodEnd | StatementPeriodEndDay | undefined,
) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`,
            value: {
                settings: {
                    companyCards: {
                        [bankName]: {
                            statementPeriodEndDay: newStatementPeriodEndDay ?? newStatementPeriodEnd ?? null,
                            pendingFields: {
                                statementPeriodEndDay: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                            },
                            errorFields: {
                                statementPeriodEndDay: null,
                            },
                        },
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`,
            value: {
                settings: {
                    companyCards: {
                        [bankName]: {
                            pendingFields: {
                                statementPeriodEndDay: null,
                            },
                        },
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`,
            value: {
                settings: {
                    companyCards: {
                        [bankName]: {
                            statementPeriodEndDay: oldStatementPeriodEndDay ?? null,
                            pendingFields: {
                                statementPeriodEndDay: null,
                            },
                            errorFields: {
                                statementPeriodEndDay: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                            },
                        },
                    },
                },
            },
        },
    ];

    const parameters: SetFeedStatementPeriodEndDayParams = {
        policyID,
        bankName,
        domainAccountID,
        statementPeriodEnd: newStatementPeriodEnd,
        statementPeriodEndDay: newStatementPeriodEndDay,
    };

    API.write(WRITE_COMMANDS.SET_FEED_STATEMENT_PERIOD_END_DAY, parameters, {
        optimisticData,
        successData,
        failureData,
    });
}

function setFeedReimbursable(
    policyID: string,
    bankName: CompanyCardFeedWithNumber,
    domainAccountID: number,
    newForceReimbursable: SelectableFeedReimbursable,
    oldForceReimbursable: FeedReimbursable | undefined,
) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`,
            value: {
                settings: {
                    companyCards: {
                        [bankName]: {
                            forceReimbursable: newForceReimbursable,
                            pendingFields: {
                                forceReimbursable: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                            },
                            errorFields: {
                                forceReimbursable: null,
                            },
                        },
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`,
            value: {
                settings: {
                    companyCards: {
                        [bankName]: {
                            pendingFields: {
                                forceReimbursable: null,
                            },
                        },
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`,
            value: {
                settings: {
                    companyCards: {
                        [bankName]: {
                            forceReimbursable: oldForceReimbursable ?? null,
                            pendingFields: {
                                forceReimbursable: null,
                            },
                            errorFields: {
                                forceReimbursable: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                            },
                        },
                    },
                },
            },
        },
    ];

    const parameters: SetFeedReimbursableParams = {
        policyID,
        bankName,
        domainAccountID,
        forceReimbursable: newForceReimbursable,
    };

    API.write(WRITE_COMMANDS.SET_FEED_REIMBURSABLE, parameters, {
        optimisticData,
        successData,
        failureData,
    });
}

function importCSVCompanyCards({
    policyID,
    domainAccountID,
    layoutName,
    layoutType,
    columnMappings,
    csvData,
    lastSelectedFeed,
    workspaceCardFeeds,
    existingInstanceID,
}: ImportCSVCompanyCardsData): Promise<ImportFinalModal> {
    const originalTransactionDateIndex = getColumnIndex(columnMappings, CONST.CSV_IMPORT_COLUMNS.ORIGINAL_TRANSACTION_DATE);
    const dateColumnIndexes = [getColumnIndex(columnMappings, CONST.CSV_IMPORT_COLUMNS.POSTED_DATE), originalTransactionDateIndex].filter((index) => index >= 0);
    // Company-card imports include a header. Reject invalid data rows before the raw CSV reaches backend date parsing.
    const hasInvalidDate = csvData.some(
        (row, rowIndex) =>
            rowIndex > 0 &&
            dateColumnIndexes.some((index) => {
                const value = row.at(index)?.trim();
                return !!value && hasInvalidCSVCalendarDate(value, index === originalTransactionDateIndex);
            }),
    );
    if (hasInvalidDate) {
        return Promise.resolve(getImportFailedFinalModal());
    }

    const feedName = layoutType;
    const {csvDataWithGeneratedIDs, normalizedColumnMappings, transactions} = buildOptimisticCompanyCardCSVTransactions(csvData, columnMappings, feedName);
    // `existingInstanceID` is typed as a string, but for legacy feeds Onyx/NVP can store it as a number.
    // The backend rejects a non-string `instanceID` before parsing the CSV, so coerce it to a string here.
    const instanceID = existingInstanceID ? String(existingInstanceID) : Date.now().toString();

    const parameters: ImportCSVCompanyCardsParams = {
        policyID,
        settings: JSON.stringify({
            columnMappings: normalizedColumnMappings,
            instanceID,
            layoutName,
            layoutType,
        }),
        csvData: JSON.stringify(csvDataWithGeneratedIDs),
        domainAccountID,
    };

    const feedNameWithDomainID = getCardFeedWithDomainID(feedName, domainAccountID);
    const existingCompanyCards = workspaceCardFeeds?.settings?.companyCards ?? {};
    const existingNicknames = workspaceCardFeeds?.settings?.companyCardNicknames ?? {};
    const shouldCreateFeed = !existingCompanyCards?.[feedName];
    const shouldSetNickname = !existingNicknames?.[feedName] && !!layoutName;

    const transactionsCount = transactions.length;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER | typeof ONYXKEYS.COLLECTION.LAST_SELECTED_FEED>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${policyID}`,
            value: feedNameWithDomainID,
        },
    ];

    const importFinalModal: ImportFinalModal = {
        titleKey: 'spreadsheet.importSuccessfulTitle',
        promptKey: 'spreadsheet.importCompanyCardTransactionsSuccessfulDescription',
        promptKeyParams: {
            count: transactionsCount,
        },
        pendingMessageKey: 'spreadsheet.importCompanyCardTransactionsPendingMessage',
    };
    const importFinalModalID = getImportFinalModalID();
    const importFinalModalResult = waitForImportFinalModal(importFinalModalID);

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.IMPORTED_SPREADSHEET>> = [getImportFinalModalOnyxData(importFinalModalID, importFinalModal)];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER | typeof ONYXKEYS.COLLECTION.LAST_SELECTED_FEED | typeof ONYXKEYS.IMPORTED_SPREADSHEET>> =
        [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${policyID}`,
                value: lastSelectedFeed ?? null,
            },
            getImportFinalModalOnyxData(importFinalModalID, getImportFailedFinalModal()),
        ];

    if (shouldCreateFeed || shouldSetNickname) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`,
            value: {
                settings: {
                    ...(shouldCreateFeed
                        ? {
                              companyCards: {
                                  [feedName]: {
                                      statementPeriodEndDay: null,
                                      errors: null,
                                  },
                              },
                          }
                        : {}),
                    ...(shouldSetNickname
                        ? {
                              companyCardNicknames: {
                                  [feedName]: layoutName,
                              },
                          }
                        : {}),
                },
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`,
            value: {
                settings: {
                    ...(shouldCreateFeed ? {companyCards: {[feedName]: null}} : {}),
                    ...(shouldSetNickname
                        ? {
                              companyCardNicknames: {
                                  [feedName]: existingNicknames?.[feedName] ?? null,
                              },
                          }
                        : {}),
                },
            },
        });
    }

    return API.write(WRITE_COMMANDS.IMPORT_CSV_COMPANY_CARDS, parameters, {
        optimisticData,
        successData,
        failureData,
    })
        .then(() => importFinalModalResult.promise)
        .catch(() => {
            importFinalModalResult.cancel();
            return getImportFailedFinalModal();
        });
}

/**
 * Starts the card feed refresh flow: seeds ASSIGN_CARD Onyx state and navigates to the refresh connection page.
 * The correct connection step (Plaid vs OAuth) is derived from the feed type. For Plaid feeds,
 * ADD_NEW_COMPANY_CARD.data.selectedCountry is also populated so that PlaidConnectionStep can open the correct
 * institution login.
 *
 * When identity validation is required first, call this from the `useVerifyAccountAndResume` resume callback.
 */
function startCardFeedRefresh({policyID, feed, feedCountry, outputCurrency, currencyList, countryByIp}: StartCardFeedRefreshParams) {
    const isPlaidFeed = !!CardUtils.getPlaidInstitutionId(feed);
    const currentStep = isPlaidFeed ? CONST.COMPANY_CARD.STEP.PLAID_CONNECTION : CONST.COMPANY_CARD.STEP.BANK_CONNECTION;

    if (isPlaidFeed) {
        const selectedCountry = CardUtils.getPlaidCountryForFeed(feedCountry, outputCurrency, currencyList, countryByIp);
        Onyx.merge(ONYXKEYS.ADD_NEW_COMPANY_CARD, {data: {selectedCountry}});
    }

    // An abandoned assign flow can leave errors or cardToAssign behind, which BankConnection would read as a failed import or as a Plaid token.
    clearAssignCardStepAndData();
    setAssignCardStepAndData({
        currentStep,
        isRefreshing: true,
        isEditing: false,
    });

    Navigation.navigate(ROUTES.WORKSPACE_COMPANY_CARDS_REFRESH_CARD_FEED_CONNECTION.getRoute(policyID, feed));
}

function clearErrorField(bankName: CompanyCardFeedWithNumber, domainAccountID: number, fieldName: keyof CardFeedData) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`, {
        settings: {
            companyCards: {
                [bankName]: {
                    errorFields: {
                        [fieldName]: null,
                    },
                },
            },
        },
    });
}

function linkCardFeedToPolicy(domainAccountID: number, policyID: string, feedType: string, feedCountry?: string, feedName?: CompanyCardFeedWithNumber) {
    return new Promise((resolve, reject) => {
        const parameters = {
            policyID,
            domainAccountID,
            feedType,
            feedName,
            feedCountry: feedCountry && feedCountry.length > 0 ? feedCountry : CONST.COUNTRY.US,
        };
        // eslint-disable-next-line rulesdir/no-api-side-effects-method
        API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.LINK_CARD_FEED_TO_POLICY, parameters)
            .then((response) => {
                if (response?.jsonCode !== CONST.JSON_CODE.SUCCESS) {
                    // eslint-disable-next-line prefer-promise-reject-errors
                    reject('common.genericErrorMessage');
                    return;
                }
                resolve(response);
            })
            // eslint-disable-next-line prefer-promise-reject-errors
            .catch(() => reject('common.genericErrorMessage'));
    });
}

function getExpensifyCardStatementPDF(policyID: string | undefined, feedCountry: string | undefined, entryIDs: number[]) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.EXPENSIFY_CARD_STATEMENT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.EXPENSIFY_CARD_STATEMENT,
            value: {
                isGenerating: true,
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.EXPENSIFY_CARD_STATEMENT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.EXPENSIFY_CARD_STATEMENT,
            value: {
                isGenerating: false,
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.EXPENSIFY_CARD_STATEMENT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.EXPENSIFY_CARD_STATEMENT,
            value: {
                isGenerating: false,
            },
        },
    ];

    const params: GetExpensifyCardStatementPDFParams = {
        entryIDs: entryIDs.join(','),
        ...(policyID ? {policyID} : {}),
        ...(feedCountry ? {feedCountry} : {}),
    };

    // makeRequestWithSideEffects is used so callers can read statementKey from the response.
    // eslint-disable-next-line rulesdir/no-api-side-effects-method
    return API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.GET_EXPENSIFY_CARD_STATEMENT_PDF, params, {optimisticData, successData, failureData});
}

// Tracks the latest in-flight search per scoped key. The response for a request whose ID no longer matches
// is dropped so an older search can never overwrite a newer one, and a clear bumps the ID so any pending
// callback becomes a no-op.
const pendingCompanyCardNumberSearchIDs = new Map<string, number>();

function getCompanyCardNumberSearchKey(policyID: string, consumerID: string) {
    return `${ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARD_NUMBER_SEARCH}${policyID}_${consumerID}` as const;
}

/**
 * Searches a policy's company card feed for a typed full card number. New Expensify never has the full
 * number, so the backend does the match. Results go to a RAM-only Onyx key scoped by policyID and consumerID
 * (one search surface, e.g. a table instance), so two surfaces open at once do not overwrite each other and
 * nothing is written to disk. The typed number stays in component state.
 */
function searchCompanyCardByNumber(policyID: string, consumerID: string, cardNumber: string, feed: CompanyCardFeedWithNumber, domainAccountID: number) {
    const searchKey = getCompanyCardNumberSearchKey(policyID, consumerID);
    const requestID = (pendingCompanyCardNumberSearchIDs.get(searchKey) ?? 0) + 1;
    pendingCompanyCardNumberSearchIDs.set(searchKey, requestID);

    // Correlate results to the typed input by a non-reversible hash so the raw card number is never written to Onyx.
    const queryHash = hashText(cardNumber, 2 ** 32);

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARD_NUMBER_SEARCH>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: searchKey,
            value: {isLoading: true, queryHash, cards: [], hasError: false},
        },
    ];

    const params: SearchCompanyCardByNumberParams = {
        policyID,
        cardNumber,
        feed,
        domainAccountID,
    };

    const setSearchError = () => {
        if (pendingCompanyCardNumberSearchIDs.get(searchKey) !== requestID) {
            return;
        }
        Onyx.merge(searchKey, {isLoading: false, queryHash, cards: [], hasError: true});
    };

    // makeRequestWithSideEffects is used so we can read the matching cards from the response and store them.
    // eslint-disable-next-line rulesdir/no-api-side-effects-method
    return API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.SEARCH_COMPANY_CARD_BY_NUMBER, params, {optimisticData})
        .then((response) => {
            if (pendingCompanyCardNumberSearchIDs.get(searchKey) !== requestID) {
                return;
            }
            if (response?.jsonCode !== CONST.JSON_CODE.SUCCESS) {
                setSearchError();
                return;
            }
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const cards = (response as {cards?: CompanyCardNumberSearchResult[]} | undefined)?.cards ?? [];
            Onyx.merge(searchKey, {isLoading: false, queryHash, cards, hasError: false});
        })
        .catch(setSearchError);
}

/**
 * Clears a consumer's RAM-only company-card number search results and invalidates any in-flight request
 * for that consumer so a late response cannot restore the results.
 */
function clearCompanyCardNumberSearch(policyID: string, consumerID: string) {
    const searchKey = getCompanyCardNumberSearchKey(policyID, consumerID);
    pendingCompanyCardNumberSearchIDs.set(searchKey, (pendingCompanyCardNumberSearchIDs.get(searchKey) ?? 0) + 1);
    Onyx.set(searchKey, null);
}

export {
    setWorkspaceCompanyCardFeedName,
    deleteWorkspaceCompanyCardFeed,
    setWorkspaceCompanyCardTransactionLiability,
    openPolicyCompanyCardsPage,
    openPolicyCompanyCardsFeed,
    openPolicyCompanyCardDetailsPage,
    addNewCompanyCardsFeed,
    assignWorkspaceCompanyCard,
    unassignWorkspaceCompanyCard,
    resetFailedWorkspaceCompanyCardUnassignment,
    updateWorkspaceCompanyCard,
    updateCompanyCardName,
    updateCardTransactionStartDate,
    bulkUpdateCardTransactionStartDate,
    clearBulkUpdateTransactionStartDateUpdate,
    clearBulkUpdateTransactionStartDateSuccess,
    setCompanyCardExportAccount,
    clearCompanyCardErrorField,
    setAddNewCompanyCardStepAndData,
    clearAddNewCardFlow,
    clearAddNewCompanyCardErrors,
    setAssignCardStepAndData,
    clearAssignCardStepAndData,
    openPolicyAddCardFeedPage,
    setFeedStatementPeriodEndDay,
    setFeedReimbursable,
    importCSVCompanyCards,
    clearErrorField,
    clearAssignCardErrors,
    linkCardFeedToPolicy,
    startCardFeedRefresh,
    getExpensifyCardStatementPDF,
    searchCompanyCardByNumber,
    clearCompanyCardNumberSearch,
};
