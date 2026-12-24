import type CONST from '@src/CONST';

import type {LinkAccount} from 'react-native-plaid-link-sdk';
import type {PlaidAccount} from 'react-plaid-link';
import type {ValueOf} from 'type-fest';

import type * as OnyxCommon from './OnyxCommon';

/** Card feed provider */
type PersonalCardFeedProvider = typeof CONST.PERSONAL_CARDS.BANK_NAME.AMEX_DIRECT;

/** Data required to be sent to add a new card */
type AddNewPersonalCardFeedData = {
    feedType: PersonalCardFeedProvider;
    cardTitle: string;
    selectedBank: ValueOf<typeof CONST.PERSONAL_CARDS.BANKS> | null;
    bankName?: string;
    selectedCountry?: string;

    /** Public token from Plaid connection */
    publicToken?: string;

    plaidConnectedFeed?: string;
    plaidConnectedFeedName?: string;
    plaidAccounts?: LinkAccount[] | PlaidAccount[];

    /** Set when the user confirmed the "Is this a personal card?" warning in this attempt, so the multiple cards warning is skipped */
    hasSeenPersonalCardWarning?: boolean;

    /** Set while the cards of a held direct bank connection are being created, so the bank connection step waits for them instead of opening the bank again */
    isImportingPendingCards?: boolean;
};

/** A direct bank connection the backend holds without creating cards until the user confirms the multiple cards warning */
type PendingPersonalCardImport = {
    /** Number of cards the connection would add, not counting cards that already exist in the wallet */
    cardCount: number;

    /** ID of the held connection, which tells the backend which hold the user confirmed or declined */
    holdID: string;
};

/** Issue new card flow steps */
type AddNewPersonalCardFeedStep = ValueOf<typeof CONST.PERSONAL_CARDS.STEP>;

/** Model of Issue new card flow */
type AddNewPersonalCard = {
    /** The current step of the flow */
    currentStep: AddNewPersonalCardFeedStep;

    /** Data required to be sent to issue a new card */
    data: AddNewPersonalCardFeedData;

    /** Whether the user is editing step */
    isEditing: boolean;

    /** Import/connection errors when the backend could not add a card (no CARD_LIST entry) */
    errors?: OnyxCommon.Errors;

    /** Pushed by the backend instead of creating cards when a direct bank connection asked to confirm multiple cards */
    pendingImport?: PendingPersonalCardImport | null;
};

export type {AddNewPersonalCard, AddNewPersonalCardFeedData, AddNewPersonalCardFeedStep, PendingPersonalCardImport};
