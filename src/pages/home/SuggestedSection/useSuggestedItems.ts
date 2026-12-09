import useIsCardInWallet from '@components/AddToWalletButton/useIsCardInWallet';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useHasLoggedIntoMobileApp from '@hooks/useHasLoggedIntoMobileApp';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNavigateToAddPersonalCard from '@hooks/useNavigateToAddPersonalCard';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import usePolicy from '@hooks/usePolicy';
import useShouldSuppressPromotionalUI from '@hooks/useShouldSuppressPromotionalUI';

import {getExpensifyCardPageCards, hasDisplayableAssignedCards, isActiveExpensifyCard} from '@libs/CardUtils';
import getPlatform from '@libs/getPlatform';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {isGroupPolicy, isPendingDeletePolicy, isPolicyAdmin, isPolicyApprover, isPolicyOwner} from '@libs/PolicyUtils';
import {getReimbursable, getTransactionType, hasEReceipt, hasReceipt, isDeletedTransaction, isTransactionPendingDelete} from '@libs/TransactionUtils';

import {buildRecentlyAddedQueryJSON} from '@pages/home/RecentlyAddedSection/useRecentlyAddedData';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Card, CardList, Policy, SearchResults, Transaction} from '@src/types/onyx';
import type IconAsset from '@src/types/utils/IconAsset';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {filterOutPersonalCards} from '@selectors/Card';
import {emailSelector} from '@selectors/Session';

/** The receipt based suggestions show once a user has more matching expenses than this, as their copy says "over 5" */
const SUGGESTION_EXPENSE_THRESHOLD = 5;

/** Each platform is a separate bundle, so this never changes at runtime */
const PLATFORM = getPlatform();
const IS_MOBILE_APP = PLATFORM === CONST.PLATFORM.IOS || PLATFORM === CONST.PLATFORM.ANDROID;

type SuggestedItemKey = 'addToWallet' | 'downloadApp' | 'addDisplayName' | 'connectCard';

type SuggestedItem = {
    key: SuggestedItemKey;
    icon: IconAsset;
    title: string;
    subtitle: string;
    ctaText: string;
    onPress: () => void;
};

type SuggestionExpenseCounts = {
    /** Expenses with a receipt the user attached, so eReceipts from card feeds don't count */
    addedReceiptCount: number;
    nonReimbursableCashCount: number;
};

/**
 * Counts from the Recently added snapshot, which holds the user's latest page of expenses as the server returned them.
 * The local transactions collection only holds what this device happened to load, so it would undercount.
 */
function suggestionExpenseCountsSelector(snapshot: OnyxEntry<SearchResults>): SuggestionExpenseCounts | undefined {
    const data = snapshot?.data;
    if (!data) {
        return undefined;
    }
    let addedReceiptCount = 0;
    let nonReimbursableCashCount = 0;
    for (const [key, value] of Object.entries(data)) {
        if (!key.startsWith(ONYXKEYS.COLLECTION.TRANSACTION)) {
            continue;
        }
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        const transaction = value as Transaction;
        if (isDeletedTransaction(transaction) || isTransactionPendingDelete(transaction)) {
            continue;
        }
        if (hasReceipt(transaction) && !hasEReceipt(transaction)) {
            addedReceiptCount++;
        }
        if (getTransactionType(transaction) === CONST.SEARCH.TRANSACTION_TYPE.CASH && !getReimbursable(transaction)) {
            nonReimbursableCashCount++;
        }
    }
    return {addedReceiptCount, nonReimbursableCashCount};
}

type WalletSuggestion = {
    /** The Expensify Card page the suggestion opens */
    pageCardID: number;

    /** The card that page offers to add to Wallet */
    card: Card;
};

/** An Expensify Card page whose Add to wallet button is ready, i.e. the card it offers is open. Virtual cards come first, as on that page. */
function walletSuggestionSelector(cardList: OnyxEntry<CardList>): WalletSuggestion | undefined {
    if (!IS_MOBILE_APP) {
        return undefined;
    }
    const expensifyCardList = filterOutPersonalCards(cardList);
    const candidates = Object.entries(expensifyCardList)
        .filter(([key, card]) => key !== CONST.COMPANY_CARD.CARD_LIST && !!card && isActiveExpensifyCard(card))
        .map(([, card]) => card)
        .sort((first, second) => Number(!!second.nameValuePairs?.isVirtual) - Number(!!first.nameValuePairs?.isVirtual));
    for (const candidate of candidates) {
        const {cardToAdd} = getExpensifyCardPageCards(expensifyCardList, String(candidate.cardID));
        if (cardToAdd?.state === CONST.EXPENSIFY_CARD.STATE.OPEN) {
            return {pageCardID: candidate.cardID, card: cardToAdd};
        }
    }
    return undefined;
}

/** Members see the receipt-only copy. Any other workspace role, an owner or an approver also approves or manages reports. */
function useIsMemberOnly(): boolean {
    const {accountID} = useCurrentUserPersonalDetails();
    const [email] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const [hasOtherRole = false] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies: OnyxCollection<Policy>) =>
            Object.values(policies ?? {}).some(
                (policy) =>
                    !!policy &&
                    policy.type !== CONST.POLICY.TYPE.PERSONAL &&
                    !isPendingDeletePolicy(policy) &&
                    ((!!policy.role && policy.role !== CONST.POLICY.ROLE.USER) || isPolicyOwner(policy, accountID) || (!!email && isPolicyApprover(policy, email))),
            ),
    });
    return !hasOtherRole;
}

/** Suggestions for features the user would benefit from, in the order the Suggested slot pages through them. */
function useSuggestedItems(): SuggestedItem[] {
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Wallet', 'Phone', 'User', 'CreditCard']);
    const shouldSuppressPromotionalUI = useShouldSuppressPromotionalUI();
    const {accountID} = useCurrentUserPersonalDetails();

    const [walletSuggestion] = useOnyx(ONYXKEYS.CARD_LIST, {selector: walletSuggestionSelector});
    const {isInWallet, isWalletAvailable, isCardAvailable} = useIsCardInWallet(walletSuggestion?.card);

    const {hasLoggedIntoMobileApp} = useHasLoggedIntoMobileApp();
    const isMemberOnly = useIsMemberOnly();
    const recentlyAddedHash = buildRecentlyAddedQueryJSON(accountID)?.hash;
    const [expenseCounts] = useOnyx(`${ONYXKEYS.COLLECTION.SNAPSHOT}${recentlyAddedHash}`, {selector: suggestionExpenseCountsSelector});

    // Undefined until personal details load, so the suggestion doesn't flash for a user who has a name
    const [hasFirstName] = usePersonalDetail(accountID, (personalDetail) => (personalDetail ? !!personalDetail.firstName?.trim() : undefined));

    // The cards Account settings > Wallet lists, so placeholder, expired and zero-limit cards don't hide the suggestion
    const [hasActiveAssignedCard = true] = useOnyx(ONYXKEYS.CARD_LIST, {selector: hasDisplayableAssignedCards});
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const activePolicy = usePolicy(activePolicyID);
    const navigateToAddPersonalCard = useNavigateToAddPersonalCard();

    if (shouldSuppressPromotionalUI) {
        return [];
    }

    const items: SuggestedItem[] = [];

    if (walletSuggestion && isWalletAvailable && isCardAvailable && isInWallet === false) {
        items.push({
            key: 'addToWallet',
            icon: icons.Wallet,
            title: translate('homePage.suggestedSection.addToWallet.title'),
            subtitle: translate('homePage.suggestedSection.addToWallet.subtitle'),
            ctaText: translate('homePage.suggestedSection.addToWallet.cta'),
            onPress: () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WALLET_DOMAIN_CARD.getRoute(String(walletSuggestion.pageCardID)))),
        });
    }

    if (!IS_MOBILE_APP && !hasLoggedIntoMobileApp && (expenseCounts?.addedReceiptCount ?? 0) > SUGGESTION_EXPENSE_THRESHOLD) {
        items.push({
            key: 'downloadApp',
            icon: icons.Phone,
            title: translate('homePage.suggestedSection.downloadApp.title'),
            subtitle: translate(isMemberOnly ? 'homePage.suggestedSection.downloadApp.memberSubtitle' : 'homePage.suggestedSection.downloadApp.subtitle'),
            ctaText: translate('homePage.suggestedSection.downloadApp.cta'),
            onPress: () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.APP_DOWNLOAD_LINKS.path)),
        });
    }

    if (hasFirstName === false) {
        items.push({
            key: 'addDisplayName',
            icon: icons.User,
            title: translate('homePage.suggestedSection.addDisplayName.title'),
            subtitle: translate('homePage.suggestedSection.addDisplayName.subtitle'),
            ctaText: translate('homePage.suggestedSection.addDisplayName.cta'),
            onPress: () => Navigation.navigate(ROUTES.SETTINGS_DISPLAY_NAME),
        });
    }

    if (!hasActiveAssignedCard && (expenseCounts?.nonReimbursableCashCount ?? 0) > SUGGESTION_EXPENSE_THRESHOLD) {
        // Admins connect cards for the whole workspace. The Company cards page handles account validation before adding a feed,
        // and sends the admin to More features when company cards are off.
        const canAddCompanyCards = !!activePolicyID && isPolicyAdmin(activePolicy) && isGroupPolicy(activePolicy);
        items.push({
            key: 'connectCard',
            icon: icons.CreditCard,
            title: translate('homePage.suggestedSection.connectCard.title'),
            subtitle: translate('homePage.suggestedSection.connectCard.subtitle'),
            ctaText: translate('homePage.suggestedSection.connectCard.cta'),
            onPress: () => {
                if (canAddCompanyCards) {
                    Navigation.navigate(ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(activePolicyID));
                    return;
                }
                navigateToAddPersonalCard();
            },
        });
    }

    return items;
}

export default useSuggestedItems;
export {SUGGESTION_EXPENSE_THRESHOLD, suggestionExpenseCountsSelector};
export type {SuggestedItem, SuggestedItemKey};
