/**
 * Computes the card feed RBR and broken-connection state from the card lists and feeds, cached on the input references.
 */
import {getCombinedCardFeedsFromAllFeeds, getWorkspaceCardFeedsStatus} from '@libs/CardFeedUtils';
import {
    filterAllInactiveCards,
    forEachAssignedCard,
    getCardFeedWithDomainID,
    isBrokenConnectionPastDismissThreshold,
    hasCardConnectionIssue,
    isCardConnectionBroken,
    isLastScrapePastDismissThreshold,
    isPersonalCard,
} from '@libs/CardUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Card, CardFeeds, CardList, WorkspaceCardsList} from '@src/types/onyx';
import type {CardErrors, CardFeedErrors, CardFeedErrorsObject, CardFeedErrorState} from '@src/types/onyx/DerivedValues';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {buildFeedKeysWithAssignedCards} from '@selectors/Card';

import useOnyxState from './useOnyxState';

const DEFAULT_CARD_FEED_ERROR_STATE: CardFeedErrorState = {
    shouldShowRBR: false,
    hasFeedErrors: false,
    hasWorkspaceErrors: false,
    isFeedConnectionBroken: false,
    shouldPromptBrokenConnection: false,
    hasFeedConnectionIssue: false,
};

function getShouldShowRBR(state: Partial<CardFeedErrorState>): boolean {
    if (state.hasFeedErrors) {
        return true;
    }
    if (state.hasWorkspaceErrors) {
        return true;
    }

    // Deliberately keyed on the prompting flag, not `isFeedConnectionBroken`: past the grace period we stop showing
    // the RBR while the connection stays broken so it can still be fixed.
    return !!state.shouldPromptBrokenConnection;
}

function computeCardFeedErrors(globalCardList: OnyxEntry<CardList>, allWorkspaceCards: OnyxCollection<WorkspaceCardsList>, cardFeeds: OnyxCollection<CardFeeds>): CardFeedErrors {
    const feedKeysWithCards = buildFeedKeysWithAssignedCards(allWorkspaceCards);
    const combinedCompanyCardFeeds = getCombinedCardFeedsFromAllFeeds(cardFeeds, undefined, feedKeysWithCards);
    const workspaceCardFeedsStatus = getWorkspaceCardFeedsStatus(cardFeeds);

    const cardFeedErrors: CardFeedErrorsObject = {};
    const shouldShowRbrForWorkspaceAccountID: Record<number, boolean> = {};
    const shouldShowRbrForFeedNameWithDomainID: Record<string, boolean> = {};

    const allFeedsState: CardFeedErrorState = {...DEFAULT_CARD_FEED_ERROR_STATE};
    const companyCardFeedsState: CardFeedErrorState = {...DEFAULT_CARD_FEED_ERROR_STATE};
    const expensifyCardFeedStates: CardFeedErrorState = {...DEFAULT_CARD_FEED_ERROR_STATE};
    const personalCardStates: CardFeedErrorState = {...DEFAULT_CARD_FEED_ERROR_STATE};

    const cardsWithBrokenFeedConnection: Record<string, Card> = {};
    const personalCardsWithBrokenConnection: Record<string, Card> = {};

    function addErrorsForPersonalCard(card: Card) {
        // Once the card has gone without a successful sync past the grace period we stop leading the user to it: the
        // time-sensitive task and the RBR are removed. The connection error is a server-set `card.errors` entry, which
        // is what lights the Account button via `useHasPaymentMethodError`, so past the threshold it must not light the
        // RBR. This is keyed on the last successful sync rather than `isCardConnectionBroken`, because the server sets
        // the connection error even for scrape statuses that check ignores (e.g. 434). `errorFields` entries are left
        // alone: they are written by a user-initiated action that failed (a manual sync, a reimbursable/start-date
        // update), so they stay actionable no matter how old the connection is. The error itself stays on the card.
        const isPastDismissThreshold = isLastScrapePastDismissThreshold(card);
        const hasCardErrors = (!isPastDismissThreshold && !isEmptyObject(card.errors)) || !isEmptyObject(card.errorFields);

        const isFeedConnectionBroken = hasCardConnectionIssue(card) && !isPastDismissThreshold;
        // Track personal cards with broken feed connection
        if (isFeedConnectionBroken) {
            personalCardsWithBrokenConnection[card.cardID] = card;
        }
        const newFeedState: Omit<CardFeedErrorState, 'shouldShowRBR'> = {
            isFeedConnectionBroken,
            // A personal card is fixed from its own details page, which reads the card directly, so there is no
            // separate capability signal to preserve here. Prompting follows the same grace period.
            shouldPromptBrokenConnection: isFeedConnectionBroken,
            hasFeedErrors: hasCardErrors,
            hasWorkspaceErrors: false,
            hasFeedConnectionIssue: hasCardConnectionIssue(card),
        };
        const shouldShowRBR = getShouldShowRBR(newFeedState);

        personalCardStates.isFeedConnectionBroken ||= newFeedState.isFeedConnectionBroken;
        personalCardStates.shouldPromptBrokenConnection ||= newFeedState.shouldPromptBrokenConnection;
        personalCardStates.hasFeedErrors ||= newFeedState.hasFeedErrors;
        personalCardStates.shouldShowRBR ||= shouldShowRBR;
    }

    function addErrorsForCard(card: Card) {
        const bankName = card.bank;
        const workspaceAccountID = Number(card.fundID);

        const isExpensifyCard = bankName === CONST.EXPENSIFY_CARD.BANK;

        if (Number.isNaN(workspaceAccountID)) {
            return;
        }

        const feedNameWithDomainID = getCardFeedWithDomainID(bankName, workspaceAccountID);
        const previousFeedErrors = cardFeedErrors[feedNameWithDomainID] ?? DEFAULT_CARD_FEED_ERROR_STATE;

        const feed = combinedCompanyCardFeeds?.[feedNameWithDomainID];
        const feedErrors = {
            ...previousFeedErrors.feedErrors,
            ...feed?.errors,
        };
        const hasFeedErrors = feedNameWithDomainID ? !isEmptyObject(feedErrors) : false;

        const workspaceErrors = workspaceCardFeedsStatus?.[workspaceAccountID]?.errors;
        const hasWorkspaceErrors = !!workspaceErrors;

        const hasCardErrors = !isEmptyObject(card.errors) || !isEmptyObject(card.errorFields) || card.pendingAction;
        const cardErrors = {
            ...previousFeedErrors.cardErrors,
            ...(cardFeedErrors[feedNameWithDomainID]?.cardErrors ?? {}),
            ...(hasCardErrors
                ? {
                      [card.cardID]: {
                          errors: card.errors,
                          errorFields: card.errorFields,
                          pendingAction: card.pendingAction,
                      },
                  }
                : {}),
        } as Record<string, CardErrors>;

        // Keep the broken state itself truthful: the Company cards page renders its "log into your bank" fix from
        // this flag, and the reconnect needs it to clear the error afterwards. Only stop *prompting* (the RBR and
        // the time-sensitive task) once the connection has been unresolved past the grace period.
        const isFeedConnectionBroken = isCardConnectionBroken(card);
        const shouldPromptBrokenConnection = isFeedConnectionBroken && !isBrokenConnectionPastDismissThreshold(card);

        const newFeedState: Omit<CardFeedErrorState, 'shouldShowRBR'> = {
            isFeedConnectionBroken: isFeedConnectionBroken || previousFeedErrors.isFeedConnectionBroken,
            shouldPromptBrokenConnection: shouldPromptBrokenConnection || previousFeedErrors.shouldPromptBrokenConnection,
            hasFeedErrors: hasFeedErrors || previousFeedErrors.hasFeedErrors,
            hasWorkspaceErrors: hasWorkspaceErrors || previousFeedErrors.hasWorkspaceErrors,
            hasFeedConnectionIssue: hasCardConnectionIssue(card) || previousFeedErrors.hasFeedConnectionIssue,
        };

        const shouldShowRBR = getShouldShowRBR(newFeedState) || previousFeedErrors.shouldShowRBR;

        cardFeedErrors[feedNameWithDomainID] = {
            ...newFeedState,
            shouldShowRBR,
            cardErrors,
            feedErrors,
            workspaceErrors,
        };

        // Track cards with broken feed connection. This stays truthful past the grace period so that reconnecting
        // still clears the error (see useUpdateFeedBrokenConnection); consumers that prompt the user filter on the
        // grace period themselves.
        if (isFeedConnectionBroken) {
            cardsWithBrokenFeedConnection[card.cardID] = card;
        }

        // Update aggregate states - once true, always stays true
        const cardTypeState = isExpensifyCard ? expensifyCardFeedStates : companyCardFeedsState;

        allFeedsState.isFeedConnectionBroken ||= newFeedState.isFeedConnectionBroken;
        allFeedsState.shouldPromptBrokenConnection ||= newFeedState.shouldPromptBrokenConnection;
        allFeedsState.hasFeedErrors ||= newFeedState.hasFeedErrors;
        allFeedsState.hasWorkspaceErrors ||= newFeedState.hasWorkspaceErrors;
        allFeedsState.hasFeedConnectionIssue ||= newFeedState.hasFeedConnectionIssue;

        cardTypeState.isFeedConnectionBroken ||= newFeedState.isFeedConnectionBroken;
        cardTypeState.shouldPromptBrokenConnection ||= newFeedState.shouldPromptBrokenConnection;
        cardTypeState.hasFeedErrors ||= newFeedState.hasFeedErrors;
        cardTypeState.hasWorkspaceErrors ||= newFeedState.hasWorkspaceErrors;
        cardTypeState.hasFeedConnectionIssue ||= newFeedState.hasFeedConnectionIssue;

        shouldShowRbrForWorkspaceAccountID[workspaceAccountID] ||= shouldShowRBR;
        shouldShowRbrForFeedNameWithDomainID[feedNameWithDomainID] ||= shouldShowRBR;
    }

    for (const card of Object.values(globalCardList ?? {})) {
        const isPersonal = isPersonalCard(card);
        if (isPersonal) {
            addErrorsForPersonalCard(card);
        } else {
            addErrorsForCard(card);
        }
    }

    const workspaceCards = allWorkspaceCards ?? {};
    for (const key of Object.keys(workspaceCards)) {
        const keyParts = key.split(ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST);
        const workspaceCardParamParts = keyParts.at(1)?.split('_');

        if (!workspaceCardParamParts) {
            continue;
        }

        forEachAssignedCard(filterAllInactiveCards(workspaceCards[key]), addErrorsForCard);
    }

    allFeedsState.shouldShowRBR = getShouldShowRBR(allFeedsState);
    companyCardFeedsState.shouldShowRBR = getShouldShowRBR(companyCardFeedsState);
    expensifyCardFeedStates.shouldShowRBR = getShouldShowRBR(expensifyCardFeedStates);

    return {
        // The errors of all card feeds.
        cardFeedErrors,
        cardsWithBrokenFeedConnection,
        personalCardsWithBrokenConnection,

        // Mappings of whether to show the RBR for each workspace account ID and per feed name with domain ID
        shouldShowRbrForWorkspaceAccountID,
        shouldShowRbrForFeedNameWithDomainID,

        // Whether any of the feeds have one of the below errors
        all: allFeedsState,

        // Whether any of the company cards have one of the below errors
        companyCards: companyCardFeedsState,

        // Whether any of the expensify cards have one of the below errors
        expensifyCard: expensifyCardFeedStates,

        // Whether any of the personal cards have one of the below errors
        personalCard: personalCardStates,
    };
}

type CacheKey = Record<string, unknown>;

// WeakMap keys must be objects, so a missing input is keyed by this placeholder
const MISSING_INPUT: CacheKey = {};

type DatedCardFeedErrors = {currentDate: string | undefined; cardFeedErrors: CardFeedErrors};

const cardFeedErrorsByInputs = new WeakMap<CacheKey, WeakMap<CacheKey, WeakMap<CacheKey, DatedCardFeedErrors>>>();

function getOrCreate<TKey, TValue>(cache: {get: (key: TKey) => TValue | undefined; set: (key: TKey, value: TValue) => unknown}, key: TKey, create: () => TValue): TValue {
    let value = cache.get(key);
    if (!value) {
        value = create();
        cache.set(key, value);
    }
    return value;
}

/** Keyed by every input, including the date the grace-period checks read, so all mounted consumers share one compute per write */
function getCardFeedErrors(
    globalCardList: OnyxEntry<CardList>,
    allWorkspaceCards: OnyxCollection<WorkspaceCardsList>,
    cardFeeds: OnyxCollection<CardFeeds>,
    currentDate: OnyxEntry<string>,
): CardFeedErrors {
    const byWorkspaceCards = getOrCreate(cardFeedErrorsByInputs, globalCardList ?? MISSING_INPUT, () => new WeakMap<CacheKey, WeakMap<CacheKey, DatedCardFeedErrors>>());
    const byCardFeeds = getOrCreate(byWorkspaceCards, allWorkspaceCards ?? MISSING_INPUT, () => new WeakMap<CacheKey, DatedCardFeedErrors>());
    const cardFeedsKey = cardFeeds ?? MISSING_INPUT;
    const cached = byCardFeeds.get(cardFeedsKey);
    // Every consumer reads the same current date, so only that date's result is kept
    if (cached && cached.currentDate === currentDate) {
        return cached.cardFeedErrors;
    }
    const cardFeedErrors = computeCardFeedErrors(globalCardList, allWorkspaceCards, cardFeeds);
    byCardFeeds.set(cardFeedsKey, {currentDate, cardFeedErrors});
    return cardFeedErrors;
}

function useCardFeedErrors(): CardFeedErrors;
function useCardFeedErrors<TReturn>(selector: (cardFeedErrors: CardFeedErrors) => TReturn): TReturn;
function useCardFeedErrors<TReturn>(selector?: (cardFeedErrors: CardFeedErrors) => TReturn): CardFeedErrors | TReturn {
    return useOnyxState(
        (state) => {
            const cardFeedErrors = getCardFeedErrors(
                state[ONYXKEYS.CARD_LIST],
                state[ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST],
                state[ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER],
                state[ONYXKEYS.CURRENT_DATE],
            );
            return selector ? selector(cardFeedErrors) : cardFeedErrors;
        },
        // Derived values always read live data, so keep doing that even if a card key joins the Search snapshot keys later
        {shouldUseLiveData: true},
    );
}

export default useCardFeedErrors;
export {computeCardFeedErrors, getCardFeedErrors};
