import useIsCardInWallet from '@components/AddToWalletButton/useIsCardInWallet';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useHasLoggedIntoMobileApp from '@hooks/useHasLoggedIntoMobileApp';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import usePolicy from '@hooks/usePolicy';
import useShouldSuppressPromotionalUI from '@hooks/useShouldSuppressPromotionalUI';

import {hasAssignedCardMatching, isActiveExpensifyCard, isTravelCard} from '@libs/CardUtils';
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

import {emailSelector} from '@selectors/Session';

/** How many matching expenses a user needs before the receipt based suggestions show */
const SUGGESTION_EXPENSE_THRESHOLD = 5;

/** Each platform is a separate bundle, so this never changes at runtime */
const IS_IOS_APP = getPlatform() === CONST.PLATFORM.IOS;
const IS_MOBILE_APP = IS_IOS_APP || getPlatform() === CONST.PLATFORM.ANDROID;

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

/** The card the Expensify Card page offers to add to Wallet: the first virtual card, otherwise the first physical one. */
function walletCardSelector(cardList: OnyxEntry<CardList>): Card | undefined {
    if (!IS_IOS_APP) {
        return undefined;
    }
    let physicalCard: Card | undefined;
    for (const [key, card] of Object.entries(cardList ?? {})) {
        if (key === CONST.COMPANY_CARD.CARD_LIST || !card || !isActiveExpensifyCard(card) || card.state !== CONST.EXPENSIFY_CARD.STATE.OPEN) {
            continue;
        }
        if (!card.nameValuePairs?.isVirtual) {
            physicalCard ??= card;
            continue;
        }
        if (!isTravelCard(card)) {
            return card;
        }
    }
    return physicalCard;
}

function hasActiveAssignedCardSelector(cardList: OnyxEntry<CardList>): boolean {
    return hasAssignedCardMatching(cardList, (card) => CONST.EXPENSIFY_CARD.ACTIVE_STATES.includes(card.state ?? 0));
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

    const [walletCard] = useOnyx(ONYXKEYS.CARD_LIST, {selector: walletCardSelector});
    const {isInWallet, isWalletAvailable, isCardAvailable} = useIsCardInWallet(walletCard);

    const {hasLoggedIntoMobileApp} = useHasLoggedIntoMobileApp();
    const isMemberOnly = useIsMemberOnly();
    const recentlyAddedHash = buildRecentlyAddedQueryJSON(accountID)?.hash;
    const [expenseCounts] = useOnyx(`${ONYXKEYS.COLLECTION.SNAPSHOT}${recentlyAddedHash}`, {selector: suggestionExpenseCountsSelector});

    // Undefined until personal details load, so the suggestion doesn't flash for a user who has a name
    const [hasFirstName] = usePersonalDetail(accountID, (personalDetail) => (personalDetail ? !!personalDetail.firstName?.trim() : undefined));

    const [hasActiveAssignedCard = true] = useOnyx(ONYXKEYS.CARD_LIST, {selector: hasActiveAssignedCardSelector});
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const activePolicy = usePolicy(activePolicyID);

    if (shouldSuppressPromotionalUI) {
        return [];
    }

    const items: SuggestedItem[] = [];

    if (walletCard && isWalletAvailable && isCardAvailable && isInWallet === false) {
        items.push({
            key: 'addToWallet',
            icon: icons.Wallet,
            title: translate('homePage.suggestedSection.addToWallet.title'),
            subtitle: translate('homePage.suggestedSection.addToWallet.subtitle'),
            ctaText: translate('homePage.suggestedSection.addToWallet.cta'),
            onPress: () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WALLET_DOMAIN_CARD.getRoute(String(walletCard.cardID)))),
        });
    }

    if (!IS_MOBILE_APP && !hasLoggedIntoMobileApp && (expenseCounts?.addedReceiptCount ?? 0) >= SUGGESTION_EXPENSE_THRESHOLD) {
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

    if (!hasActiveAssignedCard && (expenseCounts?.nonReimbursableCashCount ?? 0) >= SUGGESTION_EXPENSE_THRESHOLD) {
        // Admins connect cards for the whole workspace. The Company cards page handles account validation before adding a feed.
        const canAddCompanyCards = !!activePolicyID && isPolicyAdmin(activePolicy) && isGroupPolicy(activePolicy) && !!activePolicy?.areCompanyCardsEnabled;
        items.push({
            key: 'connectCard',
            icon: icons.CreditCard,
            title: translate('homePage.suggestedSection.connectCard.title'),
            subtitle: translate('homePage.suggestedSection.connectCard.subtitle'),
            ctaText: translate('homePage.suggestedSection.connectCard.cta'),
            onPress: () => Navigation.navigate(canAddCompanyCards ? ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(activePolicyID) : ROUTES.SETTINGS_WALLET_PERSONAL_CARD_ADD_NEW),
        });
    }

    return items;
}

export default useSuggestedItems;
export {SUGGESTION_EXPENSE_THRESHOLD, suggestionExpenseCountsSelector};
export type {SuggestedItem, SuggestedItemKey};
