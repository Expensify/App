/**
 * Builds the Account and General menu section data shown on the Initial Settings page.
 */
import useCardFeedErrors from '@hooks/useCardFeedErrors';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useHasOwnedPaidPolicy from '@hooks/useHasOwnedPaidPolicy';
import useHasPaymentMethodError from '@hooks/useHasPaymentMethodError';
import useHasServerReachedTrialStart from '@hooks/useHasServerReachedTrialStart';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNonPersonalCardList from '@hooks/useNonPersonalCardList';
import useOnyx from '@hooks/useOnyx';
import useOpenClassic from '@hooks/useOpenClassic';
import usePrivateSubscription from '@hooks/usePrivateSubscription';
import useSignOut from '@hooks/useSignOut';

import {resetExitSurveyForm} from '@libs/actions/ExitSurvey';
import {closeReactNativeApp} from '@libs/actions/HybridApp';
import {hasPersonalAgentErrors} from '@libs/AgentUtils';
import {hasPartiallySetupBankAccount, hasPersonalBankAccountMissingInfo, hasValidationFailedBankAccount} from '@libs/BankAccountUtils';
import {hasCardPendingDigitalWalletApproval, hasPendingExpensifyCardAction, hasVirtualExpensifyCardMissingPersonalDetails} from '@libs/CardUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {hasGmailConnectionErrorSelector} from '@libs/OAuthConnectionUtils';
import {getFreeTrialText, hasSubscriptionRedDotError, shouldShowSubscriptionExpiringSoonUI} from '@libs/SubscriptionUtils';
import {getDaysSinceClassicRedirectTimestamp, isTryNewDotLoading, shouldHideOldAppRedirect} from '@libs/TryNewDotUtils';
import {expensifyLoginsSelector, getProfilePageBrickRoadIndicator, hasDeviceManagementError, hasIntegrationServerLoginError, hasMissingDisplayName} from '@libs/UserUtils';

import useTimeSensitiveHomeAddress from '@pages/home/TimeSensitiveSection/hooks/useTimeSensitiveHomeAddress';
import useTimeSensitiveWiseMoreInfoNeeded from '@pages/home/TimeSensitiveSection/hooks/useTimeSensitiveWiseMoreInfoNeeded';

import {openExternalLink} from '@userActions/Link';
import {hasStashedSession, isSupportAuthToken} from '@userActions/Session';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import {isActingAsDelegateSelector} from '@src/selectors/Account';
import {isTrackingSelector} from '@src/selectors/GPSDraftDetails';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {ValueOf} from 'type-fest';

import type {MenuData, MenuSection} from './useSettingsNavigationMenuData';

import useSettingsNavigationMenuData from './useSettingsNavigationMenuData';

function useInitialSettingsPageMenuData(): {accountMenuItemsData: MenuSection; generalMenuItemsData: MenuSection} {
    const {convertToDisplayString} = useCurrencyListActions();
    const openClassic = useOpenClassic();
    const icons = useMemoizedLazyExpensifyIcons(['NewWindow', 'ExpensifyLogoNew', 'TreasureChest', 'Exit']);
    const {accountMenuItemsData: navigationAccountMenuItemsData, generalMenuItemsData: navigationGeneralMenuItemsData} = useSettingsNavigationMenuData();
    const [userWallet] = useOnyx(ONYXKEYS.USER_WALLET);
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [fundList] = useOnyx(ONYXKEYS.FUND_LIST);
    const [walletTerms] = useOnyx(ONYXKEYS.WALLET_TERMS);
    const [loginList] = useOnyx(ONYXKEYS.LOGINS, {
        selector: expensifyLoginsSelector,
    });
    const [hasDeviceManagementErrorValue] = useOnyx(ONYXKEYS.LOGINS, {
        selector: hasDeviceManagementError,
    });
    const [hasIntegrationServerError] = useOnyx(ONYXKEYS.LOGINS, {
        selector: hasIntegrationServerLoginError,
    });
    const [privatePersonalDetails] = useOnyx(ONYXKEYS.PRIVATE_PERSONAL_DETAILS);
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const [vacationDelegate] = useOnyx(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE);
    const allCards = useNonPersonalCardList();
    const hasOwnedPaidPolicy = useHasOwnedPaidPolicy();
    const hasServerReachedTrialStart = useHasServerReachedTrialStart();
    const [stripeCustomerId] = useOnyx(ONYXKEYS.NVP_PRIVATE_STRIPE_CUSTOMER_ID);
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const hasPaymentMethodErrorValue = useHasPaymentMethodError(bankAccountList, fundList, allCards, session?.email);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [retryBillingSuccessful] = useOnyx(ONYXKEYS.SUBSCRIPTION_RETRY_BILLING_STATUS_SUCCESSFUL);
    const [billingDisputePending] = useOnyx(ONYXKEYS.NVP_PRIVATE_BILLING_DISPUTE_PENDING);
    const [retryBillingFailed] = useOnyx(ONYXKEYS.SUBSCRIPTION_RETRY_BILLING_STATUS_FAILED);
    const [billingStatus] = useOnyx(ONYXKEYS.NVP_PRIVATE_BILLING_STATUS);
    const [amountOwed = 0] = useOnyx(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED);
    const [ownerBillingGracePeriodEnd] = useOnyx(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END);
    const [ownerTravelBillingGracePeriodEnd] = useOnyx(ONYXKEYS.NVP_PRIVATE_OWNER_TRAVEL_BILLING_GRACE_PERIOD_END);
    const {translate} = useLocalize();
    const {signOut: signOutInteractively, signOutImmediately} = useSignOut();
    const hasActivatedWallet = ([CONST.WALLET.TIER_NAME.GOLD, CONST.WALLET.TIER_NAME.PLATINUM] as string[]).includes(userWallet?.tierName ?? '');
    const hasLockedBankAccount = bankAccountList ? Object.values(bankAccountList).some((bankAccount) => bankAccount.accountData?.state === CONST.BANK_ACCOUNT.STATE.LOCKED) : false;
    const {shouldShowAddHomeAddress} = useTimeSensitiveHomeAddress();
    const {wiseMoreInfoNeededBankAccounts} = useTimeSensitiveWiseMoreInfoNeeded();
    const [firstDayFreeTrial] = useOnyx(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL);
    const [isTrackingGPS = false] = useOnyx(ONYXKEYS.GPS_DRAFT_DETAILS, {
        selector: isTrackingSelector,
    });
    const [lastDayFreeTrial] = useOnyx(ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL);
    const [unsharedBankAccount] = useOnyx(ONYXKEYS.UNSHARE_BANK_ACCOUNT);
    const [stashedCredentials] = useOnyx(ONYXKEYS.STASHED_CREDENTIALS);
    const [stashedSession] = useOnyx(ONYXKEYS.STASHED_SESSION);
    const [hasAgentError] = useOnyx(ONYXKEYS.COLLECTION.AGENT, {selector: (agents) => hasPersonalAgentErrors(agents, session?.accountID)});
    const [hasGmailConnectionError] = useOnyx(ONYXKEYS.NVP_PRIVATE_OAUTH_CONNECTIONS, {selector: hasGmailConnectionErrorSelector});
    const privateSubscription = usePrivateSubscription();
    const [tryNewDot] = useOnyx(ONYXKEYS.NVP_TRY_NEW_DOT);
    const [isLoadingApp] = useOnyx(ONYXKEYS.IS_LOADING_APP);
    const isLoadingTryNewDot = isTryNewDotLoading(tryNewDot, false, isLoadingApp);

    const freeTrialText = getFreeTrialText(hasOwnedPaidPolicy, translate, introSelected, firstDayFreeTrial, lastDayFreeTrial, privateSubscription, hasServerReachedTrialStart);

    const {
        personalCard: {shouldShowRBR: shouldShowRBRForPersonalCard},
    } = useCardFeedErrors();
    const hasPendingCardAction = hasPendingExpensifyCardAction(allCards, privatePersonalDetails);
    const [isActingAsDelegate] = useOnyx(ONYXKEYS.ACCOUNT, {
        selector: isActingAsDelegateSelector,
    });
    const hasVirtualCardMissingDetails = hasVirtualExpensifyCardMissingPersonalDetails(allCards, privatePersonalDetails, isActingAsDelegate);
    let walletBrickRoadIndicator: ValueOf<typeof CONST.BRICK_ROAD_INDICATOR_STATUS> | undefined;
    if (
        hasLockedBankAccount ||
        hasValidationFailedBankAccount(bankAccountList) ||
        hasPaymentMethodErrorValue ||
        !isEmptyObject(userWallet?.errors) ||
        !isEmptyObject(walletTerms?.errors) ||
        !isEmptyObject(unsharedBankAccount?.errors) ||
        shouldShowRBRForPersonalCard
    ) {
        walletBrickRoadIndicator = CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR;
    } else if (
        hasPartiallySetupBankAccount(bankAccountList) ||
        hasPersonalBankAccountMissingInfo(bankAccountList) ||
        wiseMoreInfoNeededBankAccounts.length > 0 ||
        hasPendingCardAction ||
        hasVirtualCardMissingDetails ||
        hasCardPendingDigitalWalletApproval(allCards)
    ) {
        walletBrickRoadIndicator = CONST.BRICK_ROAD_INDICATOR_STATUS.INFO;
    }

    const signOut = async (shouldForceSignout = false) => {
        if (shouldForceSignout) {
            return signOutImmediately();
        }

        return signOutInteractively();
    };

    const surveyThresholdInDays = 30;
    let surveyCompletedWithinLastMonth = false;
    if (tryNewDot?.classicRedirect?.timestamp && tryNewDot?.classicRedirect?.dismissed) {
        const daysSinceLastSurvey = getDaysSinceClassicRedirectTimestamp(tryNewDot.classicRedirect.timestamp);
        surveyCompletedWithinLastMonth = daysSinceLastSurvey < surveyThresholdInDays;
    }

    const profileBrickRoadIndicator = hasIntegrationServerError
        ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR
        : getProfilePageBrickRoadIndicator(loginList, privatePersonalDetails, vacationDelegate, session?.email, shouldShowAddHomeAddress, hasMissingDisplayName(currentUserPersonalDetails));
    const securityBrickRoadIndicator = hasDeviceManagementErrorValue ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined;

    let subscriptionBrickRoadIndicator: ValueOf<typeof CONST.BRICK_ROAD_INDICATOR_STATUS> | undefined;
    if (
        !!privateSubscription?.errors ||
        hasSubscriptionRedDotError(
            stripeCustomerId,
            retryBillingSuccessful,
            billingDisputePending,
            retryBillingFailed,
            fundList,
            billingStatus,
            amountOwed,
            ownerBillingGracePeriodEnd,
            ownerTravelBillingGracePeriodEnd,
        )
    ) {
        subscriptionBrickRoadIndicator = CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR;
    } else if (shouldShowSubscriptionExpiringSoonUI(privateSubscription)) {
        subscriptionBrickRoadIndicator = CONST.BRICK_ROAD_INDICATOR_STATUS.INFO;
    }

    const accountItems = navigationAccountMenuItemsData.items.map((item): MenuData => {
        if (item.screenName === SCREENS.SETTINGS.PROFILE.ROOT) {
            return {...item, brickRoadIndicator: profileBrickRoadIndicator};
        }
        if (item.screenName === SCREENS.SETTINGS.WALLET.ROOT) {
            return {
                ...item,
                brickRoadIndicator: walletBrickRoadIndicator,
                badgeText: hasActivatedWallet ? convertToDisplayString(userWallet?.currentBalance, CONST.CURRENCY.USD) : undefined,
            };
        }
        if (item.screenName === SCREENS.SETTINGS.SECURITY) {
            return {...item, brickRoadIndicator: securityBrickRoadIndicator};
        }
        if (item.screenName === SCREENS.SETTINGS.AGENTS.ROOT) {
            return {
                ...item,
                badgeText: translate('common.beta'),
                brickRoadIndicator: hasAgentError ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined,
            };
        }
        if (item.screenName === SCREENS.SETTINGS.CONNECTIONS.ROOT) {
            return {...item, brickRoadIndicator: hasGmailConnectionError ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined};
        }
        if (item.screenName === SCREENS.SETTINGS.SUBSCRIPTION.ROOT) {
            return {
                ...item,
                brickRoadIndicator: subscriptionBrickRoadIndicator,
                badgeText: freeTrialText,
                isBadgeSuccess: !!freeTrialText,
                isBadgeCondensed: !!freeTrialText,
            };
        }
        return item;
    });

    const accountMenuItemsData: MenuSection = {
        sectionTranslationKey: navigationAccountMenuItemsData.sectionTranslationKey,
        items: accountItems,
    };

    let classicRedirectMenuItem: MenuData | null = null;
    if (!shouldHideOldAppRedirect(tryNewDot, isLoadingTryNewDot, CONFIG.IS_HYBRID_APP)) {
        const shouldOpenSurveyReasonPage = tryNewDot?.classicRedirect?.dismissed === false;

        classicRedirectMenuItem = {
            translationKey: 'exitSurvey.goToExpensifyClassic',
            icon: icons.ExpensifyLogoNew,
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_GENERAL.GO_TO_CLASSIC,
            ...(CONFIG.IS_HYBRID_APP
                ? {
                      action: () => closeReactNativeApp({shouldSetNVP: true, isTrackingGPS}),
                  }
                : {
                      action() {
                          if (surveyCompletedWithinLastMonth) {
                              openClassic();
                              return;
                          }

                          resetExitSurveyForm(() => {
                              if (shouldOpenSurveyReasonPage) {
                                  Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.EXIT_SURVEY_REASON.path));
                                  return;
                              }
                              Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.EXIT_SURVEY_CONFIRM.path));
                          });
                      },
                  }),
        };
    }

    const signOutTranslationKey = isSupportAuthToken(session) && hasStashedSession(stashedSession, stashedCredentials) ? 'initialSettingsPage.restoreStashed' : 'initialSettingsPage.signOut';
    const whatIsNewMenuItem: MenuData = {
        translationKey: 'initialSettingsPage.whatIsNew',
        icon: icons.TreasureChest,
        iconRight: icons.NewWindow,
        shouldShowRightIcon: true,
        sentryLabel: CONST.SENTRY_LABEL.SETTINGS_GENERAL.WHATS_NEW,
        link: CONST.WHATS_NEW_URL,
        action: () => {
            openExternalLink(CONST.WHATS_NEW_URL);
        },
    };
    const generalMenuItemsData: MenuSection = {
        sectionTranslationKey: navigationGeneralMenuItemsData.sectionTranslationKey,
        items: [
            ...(classicRedirectMenuItem && tryNewDot?.nudgeMigration ? [classicRedirectMenuItem] : []),
            ...navigationGeneralMenuItemsData.items.flatMap((item) => (item.screenName === SCREENS.SETTINGS.HELP ? [item, whatIsNewMenuItem] : [item])),
            {
                translationKey: signOutTranslationKey,
                icon: icons.Exit,
                sentryLabel: CONST.SENTRY_LABEL.SETTINGS_GENERAL.SIGN_OUT,
                action: () => {
                    signOut(false);
                },
            },
        ],
    };

    return {
        accountMenuItemsData,
        generalMenuItemsData,
    };
}

export default useInitialSettingsPageMenuData;
export type {MenuData, MenuSection};
