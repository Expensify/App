import useIsCardInWallet from '@components/AddToWalletButton/useIsCardInWallet';

import useCardFeedsForActivePolicies from '@hooks/useCardFeedsForActivePolicies';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useFeedKeysWithAssignedCards from '@hooks/useFeedKeysWithAssignedCards';
import useHasLoggedIntoMobileApp from '@hooks/useHasLoggedIntoMobileApp';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLoadSearchCardData from '@hooks/useLoadSearchCardData';
import useLocalize from '@hooks/useLocalize';
import useNavigateToAddPersonalCard from '@hooks/useNavigateToAddPersonalCard';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import usePolicy from '@hooks/usePolicy';
import useShouldSuppressPromotionalUI from '@hooks/useShouldSuppressPromotionalUI';

import {clearAddNewCardFlow} from '@libs/actions/CompanyCards';
import {getExpensifyCardPageCards, hasDisplayableAssignedCards, isActiveExpensifyCard} from '@libs/CardUtils';
import getPlatform from '@libs/getPlatform';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {canPolicyAccessFeature, isPendingDeletePolicy, isPolicyAdmin, isPolicyApprover, isPolicyOwner} from '@libs/PolicyUtils';
import {hasEReceipt, hasReceipt} from '@libs/TransactionUtils';

import {buildRecentlyAddedQueryJSON} from '@pages/home/RecentlyAddedSection/useRecentlyAddedData';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Card, CardList, Policy, SearchResults} from '@src/types/onyx';
import type IconAsset from '@src/types/utils/IconAsset';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {isUserValidatedSelector} from '@selectors/Account';
import {filterOutPersonalCards} from '@selectors/Card';
import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {emailSelector} from '@selectors/Session';

import {APP_SUGGESTION_RECEIPT_THRESHOLD, CARD_SUGGESTION_EXPENSE_THRESHOLD, countExpenses} from './expenseCounts';
import useHasManyNonReimbursableExpenses from './useHasManyNonReimbursableExpenses';

const PLATFORM = getPlatform();
const IS_MOBILE_APP = PLATFORM === CONST.PLATFORM.IOS || PLATFORM === CONST.PLATFORM.ANDROID;

type SuggestedItemKey = 'addToWallet' | 'downloadApp' | 'addDisplayName' | 'addCard' | 'addCompanyCards';

type SuggestedItem = {
    key: SuggestedItemKey;
    icon: IconAsset;
    title: string;
    subtitle: string;
    ctaText: string;
    onPress: () => void;
};

function addedReceiptCountSelector(snapshot: OnyxEntry<SearchResults>): number {
    return countExpenses(snapshot, (transaction) => hasReceipt(transaction) && !hasEReceipt(transaction));
}

type WalletSuggestion = {
    pageCardID: number;

    card: Card;
};

/** The card page whose Add to Wallet button can add an open card. Virtual first, as on that page. */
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

function useSuggestedItems(): SuggestedItem[] {
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Wallet', 'Phone', 'UserPencil', 'CreditCard', 'CreditCardMultiple']);
    const shouldSuppressPromotionalUI = useShouldSuppressPromotionalUI();
    const {accountID} = useCurrentUserPersonalDetails();

    const [walletSuggestion] = useOnyx(ONYXKEYS.CARD_LIST, {selector: walletSuggestionSelector});
    const {isInWallet, isWalletAvailable, isCardAvailable} = useIsCardInWallet(walletSuggestion?.card);

    const {hasLoggedIntoMobileApp} = useHasLoggedIntoMobileApp();
    const isMemberOnly = useIsMemberOnly();
    const recentlyAddedHash = buildRecentlyAddedQueryJSON(accountID)?.hash;
    const [addedReceiptCount = 0] = useOnyx(`${ONYXKEYS.COLLECTION.SNAPSHOT}${recentlyAddedHash}`, {selector: addedReceiptCountSelector});

    // Undefined until personal details load, so the suggestion doesn't flash for a user who has a name
    const [hasFirstName] = usePersonalDetail(accountID, (personalDetail) => (personalDetail ? !!personalDetail.firstName?.trim() : undefined));

    const [hasActiveAssignedCard = true] = useOnyx(ONYXKEYS.CARD_LIST, {selector: hasDisplayableAssignedCards});
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const activePolicy = usePolicy(activePolicyID);
    const {navigateToAddPersonalCard, isUpgradeRequired: isUpgradeRequiredForPersonalCard} = useNavigateToAddPersonalCard();

    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [isUserValidated] = useOnyx(ONYXKEYS.ACCOUNT, {selector: isUserValidatedSelector});

    // Company cards need a paid plan, and suggestions must never lead to an upgrade
    const companyCardsPolicyID = isPolicyAdmin(activePolicy) && canPolicyAccessFeature(activePolicy, CONST.POLICY.MORE_FEATURES.ARE_COMPANY_CARDS_ENABLED) ? activePolicyID : undefined;
    const hasManyNonReimbursableExpenses = useHasManyNonReimbursableExpenses(shouldSuppressPromotionalUI ? undefined : companyCardsPolicyID);
    const {areCardsLoaded} = useLoadSearchCardData(hasManyNonReimbursableExpenses);
    const {cardFeedsByPolicy} = useCardFeedsForActivePolicies();
    const feedKeysWithCards = useFeedKeysWithAssignedCards();
    const hasWorkspaceCards = !!companyCardsPolicyID && !!cardFeedsByPolicy[companyCardsPolicyID]?.some((feed) => feedKeysWithCards?.[feed.id]);

    const isTrackUser = isTrackIntentUserSelector(introSelected);
    const isTrackBusinessUser = introSelected?.choice === CONST.ONBOARDING_CHOICES.TRACK_BUSINESS;
    const canAddCard = isTrackBusinessUser ? !!companyCardsPolicyID : !isUpgradeRequiredForPersonalCard;

    const navigateToAddCompanyCards = (policyID: string) => {
        const companyCardsRoute = ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policyID);
        // The Company cards page verifies the account first, and sends the admin to More features when the feature is off
        if (!isUserValidated || !activePolicy?.areCompanyCardsEnabled) {
            Navigation.navigate(companyCardsRoute);
            return;
        }
        clearAddNewCardFlow();
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARDS_ADD_NEW.path, companyCardsRoute));
    };

    if (shouldSuppressPromotionalUI) {
        return [];
    }

    const items: SuggestedItem[] = [];

    // Workspace suggestions come first and profile ones last
    if (isTrackUser && canAddCard && !hasActiveAssignedCard && addedReceiptCount > CARD_SUGGESTION_EXPENSE_THRESHOLD) {
        items.push({
            key: 'addCard',
            icon: icons.CreditCard,
            title: translate('homePage.suggestedSection.addCard.title'),
            subtitle: translate('homePage.suggestedSection.addCard.subtitle'),
            ctaText: translate('homePage.suggestedSection.addCard.cta'),
            onPress: () => (isTrackBusinessUser && companyCardsPolicyID ? navigateToAddCompanyCards(companyCardsPolicyID) : navigateToAddPersonalCard()),
        });
    } else if (companyCardsPolicyID && hasManyNonReimbursableExpenses && areCardsLoaded && !hasWorkspaceCards) {
        items.push({
            key: 'addCompanyCards',
            icon: icons.CreditCardMultiple,
            title: translate('homePage.suggestedSection.addCompanyCards.title'),
            subtitle: translate('homePage.suggestedSection.addCompanyCards.subtitle'),
            ctaText: translate('homePage.suggestedSection.addCompanyCards.cta'),
            onPress: () => navigateToAddCompanyCards(companyCardsPolicyID),
        });
    }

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

    if (!IS_MOBILE_APP && !hasLoggedIntoMobileApp && addedReceiptCount > APP_SUGGESTION_RECEIPT_THRESHOLD) {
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
            icon: icons.UserPencil,
            title: translate('homePage.suggestedSection.addDisplayName.title'),
            subtitle: translate('homePage.suggestedSection.addDisplayName.subtitle'),
            ctaText: translate('homePage.suggestedSection.addDisplayName.cta'),
            onPress: () => Navigation.navigate(ROUTES.SETTINGS_DISPLAY_NAME),
        });
    }

    return items;
}

export default useSuggestedItems;
export type {SuggestedItem, SuggestedItemKey};
