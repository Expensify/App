import type {RenderSuggestionMenuItemProps} from '@components/AutoCompleteSuggestions/types';
import MenuItem from '@components/MenuItem';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import Text from '@components/Text';

import useCardFeedErrors from '@hooks/useCardFeedErrors';
import {useCompanyCardFeedIcons} from '@hooks/useCompanyCardIcons';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useEnvironment from '@hooks/useEnvironment';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useThemeIllustrations from '@hooks/useThemeIllustrations';
import useThemeStyles from '@hooks/useThemeStyles';

import {
    canLinkPlaid,
    canUseMismatchedCurrencyBankAccount,
    getBankAccountConnectionStatus,
    getBankAccountState,
    isGlobalReimbursementsEnabled,
    isPersonalBankAccountMissingInfo,
    isWiseOnboardingAwaitingDecision,
    isWiseOnboardingMoreInfoNeeded,
    isWiseOnboardingPendingSubmit,
    isWiseOnboardingSubmitted,
} from '@libs/BankAccountUtils';
import type {BankAccountConnectionStatus} from '@libs/BankAccountUtils';
import {getAssignedCardFeedAccess, getPolicyIDsNamedByCardFeeds} from '@libs/CardFeedUtils';
import {
    getAssignedCardSortKey,
    getCardConnectionStatusDisplay,
    getCardFeedIcon,
    getCardFeedWithDomainID,
    getCompanyCardFeedWithDomainIDForCard,
    getPlaidInstitutionIconUrl,
    hasCardConnectionIssue,
    isActionableVirtualExpensifyCard,
    doesCardConnectionNeedReauthentication,
    isCardFrozen,
    isCardInactive,
    isCardPendingActivate,
    isCardPendingDigitalWalletApproval,
    isExpensifyCard,
    isExpensifyCardPending,
    isExpensifyCardPendingAction,
    isExpiredCard,
    isPersonalCard,
    isTravelCard,
    lastFourNumbersFromCardName,
    maskCardNumber,
} from '@libs/CardUtils';
import {getLatestError} from '@libs/ErrorUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {formatPaymentMethods, getBankAccountData, matchesCurrency} from '@libs/PaymentUtils';
import {areAddressAndPersonalDetailsMissing} from '@libs/PersonalDetailsUtils';
import {getDescriptionForPolicyDomainCard} from '@libs/PolicyUtils';
import {getTravelBillingCard, isTravelCVVEligible} from '@libs/TravelBillingUtils';

import colors from '@styles/theme/colors';
import variables from '@styles/variables';

import {updateSelectedFeed} from '@userActions/Card';
import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {BankAccountList, CardList, Policy} from '@src/types/onyx';
import type PaymentMethod from '@src/types/onyx/PaymentMethod';
import {getEmptyObject, isEmptyObject} from '@src/types/utils/EmptyObject';
import type IconAsset from '@src/types/utils/IconAsset';
import type {PressEvent} from '@src/types/utils/PlatformTypes';

import type {ReactElement} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';
import type {OnyxCollection} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {isActingAsDelegateSelector, isUserValidatedSelector} from '@selectors/Account';
import cardOnWaitlistPolicyIDsSelector from '@selectors/CardOnWaitlist';
import {createPoliciesForAssignedCardsSelector} from '@selectors/Policy';
import {authTokenTypeSelector} from '@selectors/Session';
import {FlashList} from '@shopify/flash-list';
import lodashSortBy from 'lodash/sortBy';
import React from 'react';
import {View} from 'react-native';

import type {PaymentMethodItem} from './PaymentMethodListItem';
import type {CardPressHandlerParams, PaymentMethodPressHandlerParams} from './WalletPage/types';

import PaymentMethodListItem from './PaymentMethodListItem';

type PaymentMethodPressHandler = ({event, accountType, accountData, methodID, icon, description, isDefault}: PaymentMethodPressHandlerParams) => void | Promise<void>;

type CardPressHandler = ({event, cardID, cardData, icon}: CardPressHandlerParams) => void;

type PaymentMethodListProps = {
    // TODO: can be removed after WorkspaceInvoiceVBASection refactor
    /** Type of active/highlighted payment method */
    actionPaymentMethodType?: string;

    // TODO: can be removed after WorkspaceInvoiceVBASection refactor
    /** ID of active/highlighted payment method */
    activePaymentMethodID?: string | number;

    /** Content for the FlatList header component */
    listHeaderComponent?: ReactElement;

    /** Callback for whenever FlatList component size changes */
    onListContentSizeChange?: () => void;

    /** List container style */
    style?: StyleProp<ViewStyle>;

    listItemStyle?: StyleProp<ViewStyle>;

    /** Whether the add bank account button should be shown on the list */
    shouldShowAddBankAccount?: boolean;

    addBankAccountItemStyle?: StyleProp<ViewStyle>;
    shouldShowAssignedCards?: boolean;

    /** Whether connection statuses and sync details should be shown */
    shouldShowConnectionStatus?: boolean;

    /** Whether bank accounts with a Wise onboarding in progress show the in-progress row */
    shouldShowWiseSetupInProgress?: boolean;

    /** Whether the right icon should be shown in PaymentMethodItem */
    shouldShowRightIcon?: boolean;

    /** Whether the we should skip default account validation when adding bank account */
    shouldSkipDefaultAccountValidation?: boolean;

    /** What to do when a menu item is pressed */
    onPress: PaymentMethodPressHandler | CardPressHandler;

    /** The policy invoice's default bank accountID. When it's passed, the Default badge follows it instead of the Wallet default, and 0 means no account gets the badge. */
    invoiceTransferBankAccountID?: number;

    /** Whether the bank accounts should be displayed in private and business sections */
    shouldShowBankAccountSections?: boolean;

    /** Function to be called when the user presses the add bank account button */
    onAddBankAccountPress?: () => void | Promise<void>;

    /** The icon to be displayed in the right side of the payment method item */
    itemIconRight?: IconAsset;

    filterType?: ValueOf<typeof CONST.BANK_ACCOUNT.TYPE>;
    filterCurrency?: string;

    /** Whether the mismatched reimbursement currency beta is enabled, which lets some accounts in another currency pass the currency filter */
    shouldIncludeMismatchedCurrencyBankAccounts?: boolean;
    excludeStates?: Array<ValueOf<typeof CONST.BANK_ACCOUNT.STATE>>;

    /** Bank account ID of an account that we do not want to show (i.e. it's already connected) */
    excludeBankAccountID?: number;

    /** Whether to show the default badge for the payment method */
    shouldHideDefaultBadge?: boolean;

    threeDotsMenuItems?: PopoverMenuItem[];
    onThreeDotsMenuPress?: PaymentMethodPressHandler | CardPressHandler;
};

function shouldShowDefaultBadge(filteredPaymentMethods: PaymentMethod[], isDefault = false, shouldHideDefaultBadge = false): boolean {
    if (!isDefault || shouldHideDefaultBadge) {
        return false;
    }
    const defaultPaymentMethodCount = filteredPaymentMethods.filter(
        (method) => method.accountType === CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT || method.accountType === CONST.PAYMENT_METHODS.DEBIT_CARD,
    ).length;
    return defaultPaymentMethodCount > 1;
}

function isPaymentMethodActive(actionPaymentMethodType: string, activePaymentMethodID: string | number, paymentMethod: PaymentMethod) {
    return paymentMethod.accountType === actionPaymentMethodType && paymentMethod.methodID === activePaymentMethodID;
}

function getWiseSetupInProgress(paymentMethod: PaymentMethod): PaymentMethodItem['wiseSetupInProgress'] {
    if (paymentMethod.accountType !== CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT) {
        return undefined;
    }
    const bankAccountID = paymentMethod.accountData?.bankAccountID;
    const isInReview = isWiseOnboardingAwaitingDecision(paymentMethod);
    const isSetupInProgress = isWiseOnboardingPendingSubmit(paymentMethod) || isWiseOnboardingMoreInfoNeeded(paymentMethod) || isInReview;
    return bankAccountID && isSetupInProgress ? {bankAccountID, isInReview, isOnboardingSubmitted: isWiseOnboardingSubmitted(paymentMethod.accountData)} : undefined;
}

/** Whether a list row is a bank account of this type. A string row is a section heading. */
function isBankAccountOfType(method: PaymentMethodItem | string, type: ValueOf<typeof CONST.BANK_ACCOUNT.TYPE>): boolean {
    return typeof method !== 'string' && getBankAccountData(method.accountData)?.type === type;
}

function keyExtractor(item: PaymentMethod | string) {
    if (typeof item === 'string') {
        return item;
    }
    return item.key ?? '';
}

function PaymentMethodList({
    actionPaymentMethodType = '',
    activePaymentMethodID = '',
    listHeaderComponent,
    onPress,
    shouldShowAddBankAccount = true,
    addBankAccountItemStyle,
    shouldShowAssignedCards = false,
    shouldShowConnectionStatus = false,
    shouldShowWiseSetupInProgress = false,
    shouldSkipDefaultAccountValidation = false,
    onListContentSizeChange = () => {},
    style = {},
    listItemStyle = {},
    shouldShowRightIcon = true,
    invoiceTransferBankAccountID,
    shouldShowBankAccountSections = false,
    onAddBankAccountPress = () => {},
    itemIconRight,
    filterType,
    filterCurrency,
    shouldIncludeMismatchedCurrencyBankAccounts = false,
    excludeStates,
    excludeBankAccountID,
    shouldHideDefaultBadge = false,
    threeDotsMenuItems,
    onThreeDotsMenuPress,
}: PaymentMethodListProps) {
    const styles = useThemeStyles();
    const {translate, datetimeToRelative} = useLocalize();
    const {environmentURL} = useEnvironment();
    const {isOffline} = useNetwork();
    const {isBetaEnabled} = usePermissions();
    const isWiseGlobalReimbursementsEnabled = isBetaEnabled(CONST.BETAS.WISE_REIMBURSEMENTS);
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Plus', 'ThreeDots', 'LuggageWithLines']);
    const illustrations = useThemeIllustrations();
    const companyCardFeedIcons = useCompanyCardFeedIcons();
    const [isUserValidated] = useOnyx(ONYXKEYS.ACCOUNT, {
        selector: isUserValidatedSelector,
    });
    const [isActingAsDelegate] = useOnyx(ONYXKEYS.ACCOUNT, {
        selector: isActingAsDelegateSelector,
    });
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const [customCardNames] = useOnyx(ONYXKEYS.NVP_EXPENSIFY_COMPANY_CARDS_CUSTOM_NAMES);
    const [bankAccountList = getEmptyObject<BankAccountList>()] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [userWallet] = useOnyx(ONYXKEYS.USER_WALLET);
    const [privatePersonalDetails] = useOnyx(ONYXKEYS.PRIVATE_PERSONAL_DETAILS);
    const [cardList = getEmptyObject<CardList>()] = useOnyx(ONYXKEYS.CARD_LIST);
    const {login: currentUserLogin} = useCurrentUserPersonalDetails();
    const [allCardFeeds] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER);
    const cardsForPolicyLookup = shouldShowAssignedCards ? Object.values(cardList).filter((card) => !!card.domainName || !!card.fundID) : [];
    const policiesForAssignedCardsSelectorFactory = createPoliciesForAssignedCardsSelector(cardsForPolicyLookup, getPolicyIDsNamedByCardFeeds(cardsForPolicyLookup, allCardFeeds));
    const [policiesForAssignedCards] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies: OnyxCollection<Policy>) => policiesForAssignedCardsSelectorFactory(policies),
    });
    const [cardOnWaitlistPolicyIDs] = useOnyx(ONYXKEYS.COLLECTION.NVP_EXPENSIFY_ON_CARD_WAITLIST, {selector: cardOnWaitlistPolicyIDsSelector});
    // Temporarily disabled because P2P debit cards are disabled.
    // const [fundList = getEmptyObject<FundList>()] = useOnyx(ONYXKEYS.FUND_LIST);

    const {shouldShowRbrForFeedNameWithDomainID} = useCardFeedErrors();
    const shouldShowListFooterComponent = shouldShowAddBankAccount;

    const appendCardLastSync = (description: string | undefined, lastSyncText: string) => [description, lastSyncText].filter(Boolean).join(` ${CONST.DOT_SEPARATOR} `);

    const mapBankStatusToRowStatus = (
        status: BankAccountConnectionStatus,
        onActionPress: (e: PressEvent | undefined) => void | Promise<void>,
        onUnlockPress?: (e: PressEvent | undefined) => void | Promise<void>,
        isPendingDelete = false,
        onPlaidPress?: () => void,
        onFixPress?: () => void,
    ): PaymentMethodItem['connectionStatus'] => ({
        statusText: translate(status.labelKey),
        statusTone: status.tone,
        statusBadgeTone: status.badgeTone,
        tooltipText: status.tooltipKey ? translate(status.tooltipKey) : undefined,
        message: status.messageKey ? translate(status.messageKey) : undefined,
        actionText: status.actionKey ? translate(status.actionKey) : undefined,
        // An account queued for deletion is struck through, so its action is disabled rather than hidden.
        isActionDisabled: isPendingDelete,
        onActionPress: () => {
            if (onFixPress) {
                onFixPress();
                return;
            }
            if (status.requiresUnlockHandler) {
                (onUnlockPress ?? onActionPress)(undefined);
                return;
            }
            if (onPlaidPress) {
                onPlaidPress();
                return;
            }
            onActionPress(undefined);
        },
    });

    const computeFilteredPaymentMethods = (): Array<PaymentMethodItem | string> => {
        if (shouldShowAssignedCards) {
            const assignedCards = Object.values(cardList)
                // Include active Expensify cards, company cards (domain), and personal cards
                .filter(
                    (card) =>
                        CONST.EXPENSIFY_CARD.ACTIVE_STATES.includes(card.state ?? 0) &&
                        (isExpensifyCard(card) || !!card.domainName || isPersonalCard(card)) &&
                        card.cardName !== CONST.COMPANY_CARDS.CARD_NAME.CASH &&
                        (!isExpensifyCard(card) || !isExpiredCard(card)),
                );

            const assignedCardsSorted = lodashSortBy(assignedCards, getAssignedCardSortKey);
            const companyCardsGrouped: PaymentMethodItem[] = [];
            const personalCardsGrouped: PaymentMethodItem[] = [];
            const hasMissingPersonalDetails = areAddressAndPersonalDetailsMissing(privatePersonalDetails);
            for (const card of assignedCardsSorted) {
                const isDisabled = card.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
                const isUserExpensifyCard = isExpensifyCard(card);
                const isUserPersonalCard = isPersonalCard(card);
                const isCSVCard = card.bank === CONST.COMPANY_CARD.FEED_BANK_NAME.UPLOAD || card.bank.includes(CONST.COMPANY_CARD.FEED_BANK_NAME.CSV);
                const assignedCardsGrouped = isUserPersonalCard ? personalCardsGrouped : companyCardsGrouped;
                const {policyID: policyIDForCard, isAdmin: isAdminForCardPolicy} = shouldShowConnectionStatus
                    ? getAssignedCardFeedAccess(card, allCardFeeds, policiesForAssignedCards, currentUserLogin)
                    : {policyID: undefined, isAdmin: false};

                let icon;
                if (isUserPersonalCard && isCSVCard) {
                    icon = getCardFeedIcon(CONST.COMPANY_CARD.FEED_BANK_NAME.CSV, illustrations, companyCardFeedIcons);
                } else {
                    icon = getCardFeedIcon(card.bank, illustrations, companyCardFeedIcons);
                }

                const feedNameWithDomainID = card.fundID ? getCardFeedWithDomainID(card.bank, card.fundID) : undefined;

                let shouldShowRBR = false;
                if (feedNameWithDomainID) {
                    shouldShowRBR = shouldShowRbrForFeedNameWithDomainID[feedNameWithDomainID];
                } else if ((!shouldShowConnectionStatus || !isUserPersonalCard) && card.bank !== CONST.PERSONAL_CARDS.BANK_NAME.CSV) {
                    // Don't show red dot for CSV imported cards without fundID
                    shouldShowRBR = true;
                }

                let brickRoadIndicator: ValueOf<typeof CONST.BRICK_ROAD_INDICATOR_STATUS> | undefined;
                if (!card.errors) {
                    // An Expensify Card has no bank connection, so its feed's RBR is never something the cardholder can
                    // fix and it is the RBR this card is not supposed to show. Fraud and the pending-action prompt below
                    // are still theirs to act on, so those keep their indicator.
                    if (shouldShowRBR && !isUserExpensifyCard) {
                        brickRoadIndicator = CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR;
                    } else if (card.fraud === CONST.EXPENSIFY_CARD.FRAUD_TYPES.DOMAIN || card.fraud === CONST.EXPENSIFY_CARD.FRAUD_TYPES.INDIVIDUAL) {
                        brickRoadIndicator = CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR;
                    } else if (isUserExpensifyCard && isExpensifyCardPendingAction(card, privatePersonalDetails)) {
                        brickRoadIndicator = CONST.BRICK_ROAD_INDICATOR_STATUS.INFO;
                    }
                }

                if (isUserPersonalCard && (!isEmptyObject(card.errors) || hasCardConnectionIssue(card))) {
                    brickRoadIndicator = CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR;
                }

                const companyCardFeedForCard = getCompanyCardFeedWithDomainIDForCard(card);
                // The grace period and the ignored scrape statuses only stop us from prompting the user. The status itself
                // stays truthful, so a card reporting a connection error still reads as Inactive with a way to fix it.
                const isCardBroken = hasCardConnectionIssue(card);
                const isCardInactiveState = isCardInactive(card);
                const cardConnectionStatusDisplay = getCardConnectionStatusDisplay({
                    shouldShowConnectionStatus,
                    isCardBroken,
                    shouldShowRBR,
                    isCardInactive: isCardInactiveState,
                    isCardPending: isExpensifyCardPending(card),
                    isExpensifyCard: isUserExpensifyCard,
                    isPersonalCard: isUserPersonalCard,
                    isAdminForCardPolicy,
                    doesCardNeedReauthentication: doesCardConnectionNeedReauthentication(card),
                    policyID: policyIDForCard,
                });
                const shouldShowCardConnectionMessage = !!cardConnectionStatusDisplay?.messageKey;
                // A row showing a connection message doesn't repeat the card's own errors, unless the card has a pending action.
                // A pending wallet approval hides them too, because that flow shows its errors on its own confirmation screen.
                const shouldShowCardErrorMessages = (!shouldShowCardConnectionMessage && !isCardPendingDigitalWalletApproval(card)) || !!card.pendingAction;
                const shouldShowCardLastSync = shouldShowConnectionStatus && !isUserExpensifyCard && !isCSVCard;
                let cardLastSyncText: string | undefined;
                if (shouldShowCardLastSync) {
                    if (card.lastScrape) {
                        cardLastSyncText = translate('walletPage.cardLastSynced', datetimeToRelative(card.lastScrape.replace(' ', 'T')));
                    } else {
                        cardLastSyncText = translate('walletPage.cardNeverSynced');
                    }
                }
                let cardConnectionStatus: PaymentMethodItem['connectionStatus'];
                if (cardConnectionStatusDisplay) {
                    const companyCardsRoute = policyIDForCard ? ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policyIDForCard) : undefined;
                    let cardConnectionMessage: string | undefined;
                    if (cardConnectionStatusDisplay.shouldUseCompanyCardsLink && companyCardsRoute) {
                        cardConnectionMessage = translate('walletPage.cardStatus.fixConnectionIn', `${environmentURL}/${companyCardsRoute}`);
                    } else if (cardConnectionStatusDisplay.shouldUseReauthMessage) {
                        cardConnectionMessage = translate('walletPage.cardStatus.reconnectBank');
                    } else if (cardConnectionStatusDisplay.shouldUsePersonalCardFix) {
                        cardConnectionMessage = translate('walletPage.cardStatus.fixConnection');
                    } else if (cardConnectionStatusDisplay.messageKey) {
                        cardConnectionMessage = translate('walletPage.cardStatus.askAdminToFixConnection');
                    }

                    cardConnectionStatus = {
                        statusText: translate(cardConnectionStatusDisplay.statusKey),
                        statusTone: cardConnectionStatusDisplay.statusTone,
                        message: cardConnectionMessage,
                        actionText: cardConnectionStatusDisplay.actionKey ? translate(cardConnectionStatusDisplay.actionKey) : undefined,
                        onActionPress: cardConnectionStatusDisplay.shouldUsePersonalCardFix
                            ? () =>
                                  Navigation.navigate(
                                      createDynamicRoute(
                                          DYNAMIC_ROUTES.PERSONAL_CARD_FIX_CONNECTION.path,
                                          createDynamicRoute(DYNAMIC_ROUTES.PERSONAL_CARD_DETAILS.getRoute(String(card.cardID))),
                                      ),
                                  )
                            : undefined,
                        onLinkPress:
                            cardConnectionStatusDisplay.shouldUseCompanyCardsLink && companyCardsRoute
                                ? () => {
                                      // The Company cards page opens the last selected feed, so select this card's feed before going there.
                                      // An unknown feed is ignored by getSelectedFeed, which falls back to the first available one.
                                      if (companyCardFeedForCard && policyIDForCard) {
                                          updateSelectedFeed(companyCardFeedForCard, policyIDForCard);
                                      }
                                      Navigation.navigate(companyCardsRoute);
                                  }
                                : undefined,
                    };
                }

                if (!isUserExpensifyCard) {
                    const lastFourPAN = lastFourNumbersFromCardName(card.cardName);
                    const plaidUrl = getPlaidInstitutionIconUrl(card.bank);
                    const isCSVImportCard = card.bank === CONST.COMPANY_CARD.FEED_BANK_NAME.UPLOAD;
                    let cardTitle = isCSVImportCard ? (card.nameValuePairs?.cardTitle ?? card.cardName) : maskCardNumber(card.cardName, card.bank);
                    let cardDescription;
                    if (isUserPersonalCard) {
                        cardTitle = customCardNames?.[card.cardID] ?? cardTitle;
                        cardDescription = lastFourPAN;
                    } else if (lastFourPAN) {
                        cardDescription = `${lastFourPAN} ${CONST.DOT_SEPARATOR} ${getDescriptionForPolicyDomainCard(card.domainName, policiesForAssignedCards)}`;
                    } else {
                        cardDescription = getDescriptionForPolicyDomainCard(card.domainName, policiesForAssignedCards);
                    }
                    // Personal cards (including CSV imported) navigate to the personal card details page
                    // Company cards use the onPress callback (for 3-dot menu behavior)
                    const cardOnPress = isUserPersonalCard
                        ? () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.PERSONAL_CARD_DETAILS.getRoute(String(card.cardID))))
                        : (e: PressEvent | undefined) => {
                              onPress({
                                  event: e,
                                  cardData: card,
                                  icon: {
                                      icon,
                                      iconStyles: [styles.cardIcon],
                                      iconWidth: variables.cardIconWidth,
                                      iconHeight: variables.cardIconHeight,
                                  },
                                  cardID: card.cardID,
                              });
                          };

                    let itemDescription = cardDescription;
                    if (isCSVImportCard) {
                        itemDescription = translate('cardPage.csvCardDescription');
                    }
                    if (shouldShowConnectionStatus && cardLastSyncText) {
                        itemDescription = appendCardLastSync(itemDescription, cardLastSyncText);
                    }

                    assignedCardsGrouped.push({
                        key: card.cardID.toString(),
                        plaidUrl,
                        title: cardTitle,
                        description: itemDescription,
                        connectionStatus: cardConnectionStatus,
                        interactive: !isDisabled,
                        disabled: isDisabled,
                        shouldShowRightIcon,
                        shouldShowThreeDotsMenu: !isUserPersonalCard,
                        errors: isUserPersonalCard ? undefined : getLatestError(card.errors),
                        shouldShowErrorMessages: !isUserPersonalCard && shouldShowCardErrorMessages,
                        canDismissError: false,
                        pendingAction: card.pendingAction,
                        brickRoadIndicator,
                        icon,
                        iconStyles: [styles.cardIcon],
                        iconWidth: variables.cardIconWidth,
                        iconHeight: variables.cardIconHeight,
                        isMethodActive: activePaymentMethodID === card.cardID,
                        isInactive: isCardInactive(card),
                        onPress: cardOnPress,
                    });
                    continue;
                }

                const isAdminIssuedVirtualCard = !!card?.nameValuePairs?.issuedBy && !!card?.nameValuePairs?.isVirtual;

                // Travel cards are handled by the dedicated travelCardGrouped section below
                if (isTravelCard(card)) {
                    continue;
                }

                if (assignedCardsGrouped.some((item) => item.isGroupedCardDomain && item.description === card.domainName) && !isAdminIssuedVirtualCard) {
                    const domainGroupIndex = assignedCardsGrouped.findIndex((item) => item.isGroupedCardDomain && item.description === card.domainName);
                    const assignedCardsGroupedItem = assignedCardsGrouped.at(domainGroupIndex);
                    if (domainGroupIndex >= 0 && assignedCardsGroupedItem) {
                        assignedCardsGroupedItem.errors = {
                            ...assignedCardsGrouped.at(domainGroupIndex)?.errors,
                            ...getLatestError(card.errors),
                        };
                        if (
                            card.fraud === CONST.EXPENSIFY_CARD.FRAUD_TYPES.DOMAIN ||
                            card.fraud === CONST.EXPENSIFY_CARD.FRAUD_TYPES.INDIVIDUAL ||
                            Object.keys(assignedCardsGroupedItem.errors).length > 0
                        ) {
                            assignedCardsGroupedItem.brickRoadIndicator = CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR;
                        }
                        // The domain gets one row, so a pending approval on any of its cards has to surface there.
                        // The CTA needs the pending card's own ID, which the group row doesn't carry.
                        if (isCardPendingDigitalWalletApproval(card) && !assignedCardsGroupedItem.digitalWalletApprovalCardID) {
                            assignedCardsGroupedItem.digitalWalletApprovalCardID = card.cardID;
                            assignedCardsGroupedItem.digitalWalletProvider = card.nameValuePairs?.pendingDigitalWalletApproval?.walletProvider;
                        }
                    }
                    continue;
                }

                const cardDescription =
                    card?.nameValuePairs?.issuedBy && card?.lastFourPAN
                        ? `${card?.lastFourPAN} ${CONST.DOT_SEPARATOR} ${getDescriptionForPolicyDomainCard(card.domainName, policiesForAssignedCards)}`
                        : getDescriptionForPolicyDomainCard(card.domainName, policiesForAssignedCards);
                const cardTitle = card?.nameValuePairs?.cardTitle || card.bank;

                let itemDescription = cardDescription;
                if (shouldShowConnectionStatus && cardLastSyncText) {
                    itemDescription = appendCardLastSync(cardDescription, cardLastSyncText);
                }

                assignedCardsGrouped.push({
                    key: card.cardID.toString(),
                    title: cardTitle,
                    description: itemDescription,
                    connectionStatus: cardConnectionStatus,
                    onPress: () => {
                        const cardDetailsRoute = createDynamicRoute(DYNAMIC_ROUTES.WALLET_DOMAIN_CARD.getRoute(String(card.cardID)));

                        // A card waiting for activation opens on the last four digits step, the same as from Home
                        Navigation.navigate(
                            isCardPendingActivate(card) ? createDynamicRoute(DYNAMIC_ROUTES.WALLET_CARD_ACTIVATE.getRoute(String(card.cardID)), cardDetailsRoute) : cardDetailsRoute,
                        );
                    },
                    onThreeDotsMenuPress: (e: PressEvent | undefined) => {
                        onPress({
                            event: e,
                            cardData: card,
                            icon: {
                                icon,
                                iconStyles: [styles.cardIcon],
                                iconWidth: variables.cardIconWidth,
                                iconHeight: variables.cardIconHeight,
                            },
                            cardID: card.cardID,
                        });
                    },
                    cardID: card.cardID,
                    isGroupedCardDomain: !isAdminIssuedVirtualCard,
                    shouldShowRightIcon: true,
                    interactive: !isDisabled,
                    disabled: isDisabled,
                    errors: getLatestError(card.errors),
                    shouldShowErrorMessages: shouldShowCardErrorMessages,
                    canDismissError: true,
                    pendingAction: card.pendingAction,
                    brickRoadIndicator,
                    icon,
                    iconStyles: [styles.cardIcon],
                    iconWidth: variables.cardIconWidth,
                    iconHeight: variables.cardIconHeight,
                    isInactive: isCardInactive(card),
                    isCardFrozen: isCardFrozen(card),
                    shouldShowMissingPersonalDetailsAction: !isActingAsDelegate && isActionableVirtualExpensifyCard(card) && hasMissingPersonalDetails,
                    digitalWalletApprovalCardID: isCardPendingDigitalWalletApproval(card) ? card.cardID : undefined,
                    digitalWalletProvider: card.nameValuePairs?.pendingDigitalWalletApproval?.walletProvider,
                });
            }

            const travelCardGrouped: PaymentMethodItem[] = [];
            const travelCard = getTravelBillingCard(cardList);
            if (isTravelCVVEligible(cardList) && travelCard) {
                travelCardGrouped.push({
                    title: translate('walletPage.travelCVV.title'),
                    description: translate('walletPage.travelCVV.subtitle'),
                    icon: expensifyIcons.LuggageWithLines,
                    iconFill: colors.productLight100,
                    iconStyles: styles.travelBillingIcon,
                    shouldShowRightIcon: true,
                    shouldShowThreeDotsMenu: false,
                    onPress: () => Navigation.navigate(ROUTES.SETTINGS_WALLET_TRAVEL_CVV),
                    linkRoute: ROUTES.SETTINGS_WALLET_TRAVEL_CVV,
                });
            }

            const companyCards = [translate('workspace.common.companyCards'), ...companyCardsGrouped, ...travelCardGrouped];
            const personalCards = [translate('workspace.common.personalCards'), ...personalCardsGrouped];
            if (companyCardsGrouped.length > 0 && personalCardsGrouped.length > 0) {
                return [...companyCards, ...personalCards];
            }
            return [...companyCardsGrouped, ...travelCardGrouped, ...personalCardsGrouped];
        }

        // Hide any billing cards that are not P2P debit cards for now because you cannot make them your default method, or delete them
        // All payment cards are temporarily disabled for use as a payment method
        // const paymentCardList = fundList ?? {};
        // const filteredCardList = Object.values(paymentCardList).filter((card) => !!card.accountData?.additionalData?.isP2PDebitCard);
        const filteredCardList = {};
        let combinedPaymentMethods = formatPaymentMethods(bankAccountList, filteredCardList, styles, translate);

        if (!isOffline) {
            combinedPaymentMethods = combinedPaymentMethods.filter(
                (paymentMethod) => paymentMethod.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || !isEmptyObject(paymentMethod.errors),
            );
        }

        if (filterType ?? filterCurrency ?? excludeBankAccountID) {
            combinedPaymentMethods = combinedPaymentMethods.filter((paymentMethod) => {
                const typeMatches = !filterType || getBankAccountData(paymentMethod.accountData)?.type === filterType;
                const currencyMatches = matchesCurrency(paymentMethod, filterCurrency) || canUseMismatchedCurrencyBankAccount(paymentMethod, shouldIncludeMismatchedCurrencyBankAccounts);
                const shouldInclude = !excludeBankAccountID || paymentMethod.methodID !== excludeBankAccountID;

                return typeMatches && currencyMatches && shouldInclude;
            });
        }

        if (excludeStates?.length) {
            combinedPaymentMethods = combinedPaymentMethods.filter((paymentMethod) => {
                const bankAccountState = getBankAccountState(paymentMethod.accountData);
                return !bankAccountState || !excludeStates.some((excludedState) => excludedState === bankAccountState);
            });
        }

        combinedPaymentMethods = combinedPaymentMethods.map((paymentMethod) => {
            const isMethodActive = isPaymentMethodActive(actionPaymentMethodType, activePaymentMethodID, paymentMethod);
            const paymentMethodData = {
                accountType: paymentMethod.accountType,
                accountData: paymentMethod.accountData,
                icon: {
                    icon: paymentMethod.icon,
                    iconHeight: paymentMethod?.iconHeight,
                    iconWidth: paymentMethod?.iconWidth,
                    iconStyles: paymentMethod?.iconStyles,
                    iconSize: paymentMethod?.iconSize,
                },
                isDefault: paymentMethod.isDefault,
                methodID: paymentMethod.methodID,
                description: paymentMethod.description,
            };
            // The formatted Onyx data does not type this field, so keep a stored value only when it is a known status
            const storedBrickRoadIndicator = 'brickRoadIndicator' in paymentMethod ? paymentMethod.brickRoadIndicator : undefined;
            const existingBrickRoadIndicator =
                storedBrickRoadIndicator === CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR || storedBrickRoadIndicator === CONST.BRICK_ROAD_INDICATOR_STATUS.INFO
                    ? storedBrickRoadIndicator
                    : undefined;
            const isMissingPersonalInfo = isPersonalBankAccountMissingInfo(paymentMethod.accountData);
            const canBankAccountLinkPlaid = canLinkPlaid(paymentMethod, cardOnWaitlistPolicyIDs);
            // `||` not `??`: bankCurrency can be an empty string, which should fall through to additionalData.
            const bankAccountCurrency = ('bankCurrency' in paymentMethod ? paymentMethod.bankCurrency : undefined) || paymentMethod.accountData?.additionalData?.currency;
            const bankConnectionStatus =
                shouldShowConnectionStatus && !isMissingPersonalInfo ? getBankAccountConnectionStatus(paymentMethod.accountData, bankAccountCurrency, canBankAccountLinkPlaid) : undefined;
            const paymentMethodPress = (e: PressEvent | undefined) =>
                onPress({
                    event: e,
                    ...paymentMethodData,
                });
            const paymentMethodThreeDotsPress =
                onThreeDotsMenuPress &&
                ((e: PressEvent | undefined) =>
                    onThreeDotsMenuPress({
                        event: e,
                        ...paymentMethodData,
                    }));
            const methodID = paymentMethod.methodID;
            const onPlaidPress =
                bankConnectionStatus?.requiresPlaidHandler && methodID !== undefined
                    ? () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.BANK_ACCOUNT_LINK_PLAID.getRoute(methodID.toString())))
                    : undefined;

            const onFixPress =
                bankConnectionStatus?.requiresFixHandler && methodID !== undefined
                    ? () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.FIX_BANK_ACCOUNT.getRoute(methodID.toString())))
                    : undefined;

            const rowTitle = paymentMethod.title?.includes(CONST.MASKED_PAN_PREFIX) ? paymentMethod.accountData?.additionalData?.bankName : paymentMethod.title;

            // Like the connection status, the Wise prompt belongs to the Wallet page and not to the pickers that reuse this list
            // Cards share this list, and only a bank account's data carries the bankAccountID the Home task reads too
            const wiseBankAccountID = paymentMethod.accountData && 'bankAccountID' in paymentMethod.accountData ? paymentMethod.accountData.bankAccountID : undefined;
            const shouldShowWiseMoreInfoNeeded = shouldShowConnectionStatus && isWiseGlobalReimbursementsEnabled && isWiseOnboardingMoreInfoNeeded(paymentMethod) && !!wiseBankAccountID;
            // An error or a connection problem on the row is more urgent, so the Wise prompt only adds the green dot when the row has none
            const wiseMoreInfoNeededBrickRoadIndicator = shouldShowWiseMoreInfoNeeded ? CONST.BRICK_ROAD_INDICATOR_STATUS.INFO : undefined;

            return {
                ...paymentMethod,
                wiseMoreInfoNeeded: shouldShowWiseMoreInfoNeeded && wiseBankAccountID ? {bankAccountID: wiseBankAccountID} : undefined,
                title: rowTitle,
                onPress: onFixPress ?? paymentMethodPress,
                onThreeDotsMenuPress: paymentMethodThreeDotsPress,
                disabled: paymentMethod.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                isMethodActive,
                iconRight: itemIconRight ?? expensifyIcons.ThreeDots,
                shouldShowRightIcon,
                canDismissError: true,
                isMissingPersonalInfo,
                // The more info prompt already tells the admin what Wise waits on, so the in-progress line would repeat it
                wiseSetupInProgress: shouldShowWiseSetupInProgress && !shouldShowWiseMoreInfoNeeded ? getWiseSetupInProgress(paymentMethod) : undefined,
                isGlobalReimbursementsEnabled:
                    isWiseGlobalReimbursementsEnabled && paymentMethod.accountType === CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT && isGlobalReimbursementsEnabled(paymentMethod),
                brickRoadIndicator: shouldShowConnectionStatus
                    ? (bankConnectionStatus?.brickRoadIndicator ?? existingBrickRoadIndicator ?? wiseMoreInfoNeededBrickRoadIndicator)
                    : existingBrickRoadIndicator,
                connectionStatus: bankConnectionStatus
                    ? mapBankStatusToRowStatus(
                          bankConnectionStatus,
                          paymentMethodPress,
                          paymentMethodThreeDotsPress,
                          paymentMethod.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                          onPlaidPress,
                          onFixPress,
                      )
                    : undefined,
            };
        });
        return combinedPaymentMethods;
    };

    const filteredPaymentMethods = computeFilteredPaymentMethods();

    const onPressItem = () => {
        if (!isUserValidated && !shouldSkipDefaultAccountValidation) {
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.ADD_BANK_ACCOUNT_VERIFY_ACCOUNT.path));
            return;
        }
        onAddBankAccountPress();
    };

    const renderListFooterComponent = () => (
        <MenuItem.Root
            onPress={callIfAuthenticated(onPressItem, session)}
            style={[styles.paymentMethod, listItemStyle, addBankAccountItemStyle]}
            sentryLabel={CONST.SENTRY_LABEL.SETTINGS_WALLET.ADD_BANK_ACCOUNT}
        >
            <MenuItem.Row>
                <MenuItem.Leading>
                    <MenuItem.Icon src={expensifyIcons.Plus} />
                </MenuItem.Leading>
                <MenuItem.Content>
                    <MenuItem.Title>{translate('bankAccount.addBankAccount')}</MenuItem.Title>
                </MenuItem.Content>
            </MenuItem.Row>
        </MenuItem.Root>
    );

    const hasPersonalBank = filteredPaymentMethods.find((method) => isBankAccountOfType(method, CONST.BANK_ACCOUNT.TYPE.PERSONAL));
    const hasBusinessBank = filteredPaymentMethods.find((method) => isBankAccountOfType(method, CONST.BANK_ACCOUNT.TYPE.BUSINESS));
    const itemsToRender =
        shouldShowBankAccountSections && hasPersonalBank && hasBusinessBank
            ? [
                  translate('walletPage.personalBankAccounts'),
                  ...filteredPaymentMethods.filter((method) => isBankAccountOfType(method, CONST.BANK_ACCOUNT.TYPE.PERSONAL)),
                  translate('walletPage.businessBankAccounts'),
                  ...filteredPaymentMethods.filter((method) => isBankAccountOfType(method, CONST.BANK_ACCOUNT.TYPE.BUSINESS)),
              ]
            : filteredPaymentMethods;

    const filteredPaymentMethodsWithoutStrings = filteredPaymentMethods.filter((method) => typeof method !== 'string');

    const renderItem = ({item, index}: RenderSuggestionMenuItemProps<PaymentMethodItem | string>) => {
        if (typeof item === 'string') {
            return (
                <View style={[listItemStyle, index === 0 ? styles.mt4 : styles.mt6, styles.mb1]}>
                    <Text style={[styles.textLabel, styles.colorMuted]}>{item}</Text>
                </View>
            );
        }
        return (
            <PaymentMethodListItem
                item={item}
                shouldShowDefaultBadge={shouldShowDefaultBadge(
                    filteredPaymentMethodsWithoutStrings,
                    invoiceTransferBankAccountID !== undefined ? invoiceTransferBankAccountID === item.methodID : item.methodID === userWallet?.walletLinkedAccountID,
                    shouldHideDefaultBadge,
                )}
                listItemStyle={listItemStyle}
                threeDotsMenuItems={threeDotsMenuItems}
            />
        );
    };

    return (
        <View
            style={[
                style,
                {
                    minHeight: (filteredPaymentMethods.length + (shouldShowListFooterComponent ? 1 : 0)) * variables.optionRowHeight,
                },
            ]}
        >
            <FlashList<PaymentMethod | string>
                data={itemsToRender}
                renderItem={renderItem}
                keyExtractor={keyExtractor}
                ListHeaderComponent={listHeaderComponent}
                ListFooterComponent={shouldShowListFooterComponent ? renderListFooterComponent : null}
                onContentSizeChange={onListContentSizeChange}
            />
        </View>
    );
}

export default PaymentMethodList;
