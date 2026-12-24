import {write} from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {AddNewPersonalCard, AddNewPersonalCardFeedData, AddNewPersonalCardFeedStep} from '@src/types/onyx/PersonalCard';

import type {NullishDeep, OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

type AddNewPersonalCardFlowData = {
    /** Step to be set in Onyx */
    step?: AddNewPersonalCardFeedStep;

    /** Whether the user is editing step */
    isEditing?: boolean;

    /** Data required to be sent to issue a new card */
    data?: Partial<AddNewPersonalCardFeedData>;
};

function setAddNewPersonalCardStepAndData({data, isEditing, step}: NullishDeep<AddNewPersonalCardFlowData>) {
    Onyx.merge(ONYXKEYS.ADD_NEW_PERSONAL_CARD, {data, isEditing, currentStep: step} as Partial<AddNewPersonalCard>);
}

function clearAddNewPersonalCardFlow() {
    Onyx.set(ONYXKEYS.ADD_NEW_PERSONAL_CARD, {
        currentStep: null,
        data: {},
    });
}

function clearAddNewPersonalCardErrors() {
    Onyx.merge(ONYXKEYS.ADD_NEW_PERSONAL_CARD, {errors: null});
}

/**
 * Creates the cards of the direct bank connection the backend held for the multiple cards warning. They reach the app through CARD_LIST like any other import.
 */
function importPendingPersonalCards(holdID: string) {
    // The step change and the cleared pendingImport go out in one update, otherwise the bank connection step can mount
    // while pendingImport is still set and send the user straight back to the warning.
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.ADD_NEW_PERSONAL_CARD>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ADD_NEW_PERSONAL_CARD,
            value: {
                currentStep: CONST.PERSONAL_CARDS.STEP.BANK_CONNECTION,
                data: {isImportingPendingCards: true},
                pendingImport: null,
                errors: null,
            },
        },
    ];

    // Without an error the bank connection step would keep waiting for cards that never arrive.
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.ADD_NEW_PERSONAL_CARD>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ADD_NEW_PERSONAL_CARD,
            value: {
                data: {isImportingPendingCards: false},
                errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
            },
        },
    ];

    write(WRITE_COMMANDS.IMPORT_PENDING_PERSONAL_CARDS, {holdID}, {optimisticData, failureData});
}

/**
 * Drops the direct bank connection the backend held for the multiple cards warning, without creating any card.
 */
function discardPendingPersonalCards(holdID: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.ADD_NEW_PERSONAL_CARD>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ADD_NEW_PERSONAL_CARD,
            value: {pendingImport: null},
        },
    ];
    write(WRITE_COMMANDS.DISCARD_PENDING_PERSONAL_CARDS, {holdID}, {optimisticData});
}

function updatePersonalCardConnection(cardID: string, lastScrapeResult?: number) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST | typeof ONYXKEYS.CARD_LIST>> = [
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
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: {
                    lastScrapeResult,
                    isLoadingLastUpdated: false,
                    pendingFields: {
                        lastScrape: null,
                    },
                    errorFields: {
                        lastScrape: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                    },
                },
            },
        },
    ];

    const parameters = {
        cardID: Number(cardID),
    };

    write(WRITE_COMMANDS.SYNC_CARD, parameters, {optimisticData, finallyData, failureData});
}

export {clearAddNewPersonalCardErrors, clearAddNewPersonalCardFlow, discardPendingPersonalCards, importPendingPersonalCards, setAddNewPersonalCardStepAndData, updatePersonalCardConnection};
