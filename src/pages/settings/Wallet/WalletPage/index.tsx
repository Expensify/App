import ActivityIndicator from '@components/ActivityIndicator';
import HeaderCentralPane from '@components/Header/composed/HeaderCentralPane';
import Icon from '@components/Icon';
import KYCWall from '@components/KYCWall';
import {KYCWallContext} from '@components/KYCWall/KYCWallContext';
import type {PaymentMethodType, Source} from '@components/KYCWall/types';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import MenuItem from '@components/MenuItem';
import MenuItemSectionRoot from '@components/MenuItem/presets/MenuItemSectionRoot';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Section from '@components/Section';
import Text from '@components/Text';

import useCardFeedsForActivePolicies from '@hooks/useCardFeedsForActivePolicies';
import useConfirmModal from '@hooks/useConfirmModal';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useDocumentTitle from '@hooks/useDocumentTitle';
import {useIsAppLoadPending} from '@hooks/useInFlightRequests';
import useIsDefaultWorkspaceCollectingDepositAccounts from '@hooks/useIsDefaultWorkspaceCollectingDepositAccounts';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons, useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePaymentMethodState from '@hooks/usePaymentMethodState';
import type {FormattedSelectedPaymentMethod} from '@hooks/usePaymentMethodState/types';
import usePermissions from '@hooks/usePermissions';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import useRefreshPendingDigitalWalletApproval from '@hooks/useRefreshPendingDigitalWalletApproval';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useRunWhenOnline from '@hooks/useRunWhenOnline';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {startNewPersonalCardImport} from '@libs/actions/ImportSpreadsheet';
import {isBankAccountEligibleForGlobalReimbursements, isPersonalBankAccountMissingInfo, isWiseOnboardingSubmitted, showUnlockAlreadyRequestedModal} from '@libs/BankAccountUtils';
import {isDirectFeed, maskCardNumber} from '@libs/CardUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import getWiseOnboardingStatusRoute from '@libs/Navigation/helpers/getWiseOnboardingStatusRoute';
import Navigation from '@libs/Navigation/Navigation';
import {formatPaymentMethods, getPaymentMethodDescription} from '@libs/PaymentUtils';
import {getStreetLines} from '@libs/PersonalDetailsUtils';
import {
    getActiveAdminWorkspaces,
    getDescriptionForPolicyDomainCard,
    hasActiveAdminWorkspaces,
    hasEligibleBankAccountShareRecipient,
    isPaidGroupPolicy,
    sortPoliciesByName,
} from '@libs/PolicyUtils';
import {buildCannedSearchQuery} from '@libs/SearchQueryUtils';

import PaymentMethodList from '@pages/settings/Wallet/PaymentMethodList';
import {getFirstPageName} from '@pages/settings/Wallet/UpdatePersonalBankAccountPage';
import WalletWiseGlobalReimbursementsBanner from '@pages/settings/Wallet/WalletWiseGlobalReimbursementsBanner';

import {deletePaymentBankAccount, openPersonalBankAccountSetupView, pressLockedBankAccount, resetPersonalBankAccountForUpdate} from '@userActions/BankAccounts';
import {deletePersonalCard} from '@userActions/Card';
import {close as closeModal} from '@userActions/Modal';
import {clearWalletError, clearWalletTermsError, deletePaymentCard, getPaymentMethods, makeDefaultPaymentMethod as makeDefaultPaymentMethodPaymentMethods} from '@userActions/PaymentMethods';
import {enableCompanyCards} from '@userActions/Policy/Policy';
import {navigateToBankAccountRoute} from '@userActions/ReimbursementAccount';
import {navigateToConciergeChat} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type * as OnyxTypes from '@src/types/onyx';
import {getEmptyObject} from '@src/types/utils/EmptyObject';

import type {ComponentRef, RefObject} from 'react';
import type {OnyxEntry} from 'react-native-onyx';

import {isUserValidatedSelector} from '@selectors/Account';
import {getBankLinkedPersonalCards, hasDisplayableAssignedCardsSelector} from '@selectors/Card';
import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import debounce from 'lodash/debounce';
import isEmpty from 'lodash/isEmpty';
import React, {useContext, useEffect, useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import type {CardPressHandlerParams, PaymentMethodPressHandlerParams} from './types';

import useWalletSectionIllustration from './useWalletSectionIllustration';
import shouldOpenBankAccountByPolicy from './utils';

const fundListSelector = (allFunds: OnyxEntry<OnyxTypes.FundList>) =>
    Object.fromEntries(Object.entries(allFunds ?? {}).filter(([, item]) => item.accountData?.additionalData?.isP2PDebitCard === true));

const walletTermsErrorsSelector = (walletTerms: OnyxEntry<OnyxTypes.WalletTerms>) => walletTerms?.errors;

function WalletPage() {
    const {convertToDisplayString} = useCurrencyListActions();
    const [bankAccountList = getEmptyObject<OnyxTypes.BankAccountList>()] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [hasAssignedCard = false] = useOnyx(ONYXKEYS.CARD_LIST, {selector: hasDisplayableAssignedCardsSelector});
    const [fundList = getEmptyObject<OnyxTypes.FundList>()] = useOnyx(ONYXKEYS.FUND_LIST, {
        selector: fundListSelector,
    });
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [policyMemberBankAccounts] = useOnyx(ONYXKEYS.COLLECTION.POLICY_MEMBER_BANK_ACCOUNTS);
    const isCollectingDepositAccounts = useIsDefaultWorkspaceCollectingDepositAccounts();
    const [allTransactions] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION);
    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const [savedColumnLayouts] = useOnyx(ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST);
    const [isLoadingPaymentMethods = true] = useOnyx(ONYXKEYS.IS_LOADING_PAYMENT_METHODS);
    const [userWallet] = useOnyx(ONYXKEYS.USER_WALLET);
    const [countryByIp] = useOnyx(ONYXKEYS.COUNTRY);
    const [walletTermsErrors] = useOnyx(ONYXKEYS.WALLET_TERMS, {selector: walletTermsErrorsSelector});
    const isAppLoadPending = useIsAppLoadPending();
    const [conciergePersonalDetails] = usePersonalDetailsByIDs([CONST.ACCOUNT_ID.CONCIERGE]);
    const delegateAccountID = useDelegateAccountID();
    const {isAccountLocked} = useLockedAccountState();
    const {isBetaEnabled} = usePermissions();
    const isWiseGlobalReimbursementsEnabled = isBetaEnabled(CONST.BETAS.WISE_REIMBURSEMENTS);
    const {showLockedAccountModal} = useLockedAccountActions();
    const {login: currentUserLogin, email, accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const {translate, localeCompare} = useLocalize();
    useDocumentTitle(translate('common.wallet'));
    const {cardFeedsByPolicy} = useCardFeedsForActivePolicies();

    const activeAdminPolicies = sortPoliciesByName(getActiveAdminWorkspaces(allPolicies, currentUserLogin), localeCompare);
    const hasSinglePolicy = activeAdminPolicies.length === 1;

    const icons = useMemoizedLazyExpensifyIcons([
        'MoneySearch',
        'Wallet',
        'Transfer',
        'Hourglass',
        'Exclamation',
        'Star',
        'Trashcan',
        'Globe',
        'UserPlus',
        'UserMinus',
        'Table',
        'Plus',
        'Pencil',
    ]);
    const illustrations = useMemoizedLazyIllustrations(['VerticalCreditCards']);
    const walletIllustration = useWalletSectionIllustration();

    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const network = useNetwork();
    const runWhenOnline = useRunWhenOnline();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {cardPaddingHorizontal, cardEdgeToEdge} = useLayoutSpacing();
    const {paymentMethod, setPaymentMethod, resetSelectedPaymentMethodData} = usePaymentMethodState();
    const {showConfirmModal} = useConfirmModal();
    const [shouldShowLoadingSpinner, setShouldShowLoadingSpinner] = useState(false);
    const [selectedCard, setSelectedCard] = useState<OnyxTypes.Card | undefined>(undefined);
    const [shouldShowShareButton, setShouldShowShareButton] = useState(false);
    const [shouldShowUnshareButton, setShouldShowUnshareButton] = useState(false);
    const kycWallRef = useContext(KYCWallContext);
    const isCurrentUserPolicyAdmin = hasActiveAdminWorkspaces(currentUserLogin, allPolicies);
    useRefreshPendingDigitalWalletApproval();

    const hasWallet = !isEmpty(userWallet);
    const formattedWalletBalance = convertToDisplayString(userWallet?.currentBalance ?? 0, CONST.CURRENCY.USD);
    const hasActivatedWallet = ([CONST.WALLET.TIER_NAME.GOLD, CONST.WALLET.TIER_NAME.PLATINUM] as string[]).includes(userWallet?.tierName ?? '');
    const shouldShowGBDisclaimer = countryByIp === CONST.COUNTRY.GB;
    const isPendingOnfidoResult = userWallet?.isPendingOnfidoResult ?? false;
    const hasFailedOnfido = userWallet?.hasFailedOnfido ?? false;
    const selectedBankAccountID = paymentMethod?.selectedPaymentMethod?.bankAccountID;
    const hasEligibleShareRecipient = hasEligibleBankAccountShareRecipient(allPolicies, currentUserLogin, selectedBankAccountID ? bankAccountList[selectedBankAccountID] : undefined);
    const paidGroupPolicy = Object.values(allPolicies ?? {}).find(isPaidGroupPolicy);

    const updateShouldShowLoadingSpinner = () => {
        // In order to prevent a loop, only update state of the spinner if there is a change
        const showLoadingSpinner = isLoadingPaymentMethods ?? false;
        if (showLoadingSpinner !== shouldShowLoadingSpinner) {
            setShouldShowLoadingSpinner(showLoadingSpinner && !network.isOffline);
        }
    };

    const debounceSetShouldShowLoadingSpinner = debounce(updateShouldShowLoadingSpinner, CONST.TIMING.SHOW_LOADING_SPINNER_DEBOUNCE_TIME);

    /**
     * Display the delete/default menu, or the add payment method menu
     */
    const paymentMethodPressed = async ({accountData, accountType, methodID, isDefault, icon, description}: PaymentMethodPressHandlerParams) => {
        if (accountData?.state === CONST.BANK_ACCOUNT.STATE.LOCKED && accountData?.bankAccountID) {
            const [nvpLockedVbaUnlockRequested, conciergeReportID, initiatingBankAccountUnlock, introSelected, onboarding] = await Onyx.multiGet([
                ONYXKEYS.COLLECTION.NVP_LOCKED_VBA_UNLOCK_REQUESTED,
                ONYXKEYS.CONCIERGE_REPORT_ID,
                ONYXKEYS.INITIATING_BANK_ACCOUNT_UNLOCK,
                ONYXKEYS.NVP_INTRO_SELECTED,
                ONYXKEYS.NVP_ONBOARDING,
            ]);
            const {isSelfTourViewed, hasCompletedGuidedSetupFlow} = guidedSetupAndTourStatusSelector(onboarding);
            if (nvpLockedVbaUnlockRequested?.[`${ONYXKEYS.COLLECTION.NVP_LOCKED_VBA_UNLOCK_REQUESTED}${accountData.bankAccountID}`]) {
                showUnlockAlreadyRequestedModal(showConfirmModal, translate);
                return;
            }
            pressLockedBankAccount(accountData.bankAccountID, translate, conciergeReportID ?? undefined, delegateAccountID, initiatingBankAccountUnlock);
            navigateToConciergeChat({
                conciergeReportID: conciergeReportID ?? undefined,
                introSelected,
                currentUserAccountID,
                isSelfTourViewed,
                hasCompletedGuidedSetupFlow,
                conciergePersonalDetails,
                delegateAccountID,
            });
            return;
        }

        // The delete/default menu
        if (accountType) {
            let formattedSelectedPaymentMethod: FormattedSelectedPaymentMethod = {
                title: '',
            };
            if (accountType === CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT) {
                formattedSelectedPaymentMethod = {
                    title: accountData?.addressName ?? '',
                    icon,
                    description: description ?? getPaymentMethodDescription(accountType, accountData, translate),
                    type: CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT,
                };
            } else if (accountType === CONST.PAYMENT_METHODS.DEBIT_CARD) {
                formattedSelectedPaymentMethod = {
                    title: accountData?.addressName ?? '',
                    icon,
                    description: description ?? getPaymentMethodDescription(accountType, accountData, translate),
                    type: CONST.PAYMENT_METHODS.DEBIT_CARD,
                };
            }
            setShouldShowShareButton(accountData?.type === CONST.BANK_ACCOUNT.TYPE.BUSINESS && accountData?.state === CONST.BANK_ACCOUNT.STATE.OPEN && !!accountData?.allowDebit);
            if (accountData?.type === CONST.BANK_ACCOUNT.TYPE.BUSINESS && !!accountData?.sharees?.length) {
                const isOnlyCurrentUserInSharees = accountData.sharees.length === 1 && accountData.sharees.at(0) === email;
                setShouldShowUnshareButton(accountData?.state === CONST.BANK_ACCOUNT.STATE.OPEN && !isOnlyCurrentUserInSharees);
            } else {
                setShouldShowUnshareButton(false);
            }
            setPaymentMethod({
                isSelectedPaymentMethodDefault: !!isDefault,
                selectedPaymentMethod: accountData ?? {},
                selectedPaymentMethodType: accountType,
                formattedSelectedPaymentMethod,
                methodID: methodID ?? CONST.DEFAULT_NUMBER_ID,
            });
        }
    };

    const onBankAccountRowPressed = ({accountData}: PaymentMethodPressHandlerParams) => {
        if (isPersonalBankAccountMissingInfo(accountData) && accountData?.bankAccountID) {
            const additionalData = accountData?.additionalData;
            const [street1, street2] = additionalData?.addressStreet ? getStreetLines(additionalData.addressStreet) : [];
            resetPersonalBankAccountForUpdate(
                accountData.bankAccountID,
                {
                    legalFirstName: additionalData?.firstName ?? additionalData?.legalFirstName,
                    legalLastName: additionalData?.lastName ?? additionalData?.legalLastName,
                    addressStreet: street1,
                    addressStreet2: street2 ?? '',
                    addressCity: additionalData?.addressCity,
                    addressState: additionalData?.addressState,
                    addressZipCode: additionalData?.addressZipCode,
                    phoneNumber: additionalData?.companyPhone,
                },
                {
                    addressLine1: street1,
                    addressLine2: street2 ?? '',
                    city: additionalData?.addressCity,
                    state: additionalData?.addressState,
                    zipPostCode: additionalData?.addressZipCode,
                    country: CONST.COUNTRY.US,
                },
            );
            Navigation.navigate(ROUTES.SETTINGS_UPDATE_PERSONAL_BANK_ACCOUNT.getRoute(getFirstPageName(bankAccountList, accountData.bankAccountID)));
            return;
        }

        const accountPolicyID = accountData?.additionalData?.policyID;
        const bankAccountID = accountData?.bankAccountID;

        if (accountPolicyID && isAccountLocked) {
            showLockedAccountModal();
            return;
        }
        if (accountPolicyID && shouldOpenBankAccountByPolicy(accountData, allPolicies, currentUserLogin)) {
            navigateToBankAccountRoute({policyID: accountPolicyID, backTo: ROUTES.SETTINGS_WALLET});
            return;
        }
        navigateToBankAccountRoute({bankAccountID, backTo: ROUTES.SETTINGS_WALLET});
    };

    const assignedCardPressed = ({cardData, icon, cardID}: CardPressHandlerParams) => {
        setSelectedCard(cardData);
        const isCSVImportCard = cardData?.bank === CONST.COMPANY_CARD.FEED_BANK_NAME.UPLOAD;
        const cardTitle = isCSVImportCard ? (cardData?.nameValuePairs?.cardTitle ?? cardData?.cardName) : maskCardNumber(cardData?.cardName, cardData?.bank);
        setPaymentMethod({
            isSelectedPaymentMethodDefault: false,
            selectedPaymentMethod: {},
            formattedSelectedPaymentMethod: {
                title: cardTitle ?? '',
                description: cardData ? getDescriptionForPolicyDomainCard(cardData.domainName, allPolicies) : '',
                icon,
            },
            selectedPaymentMethodType: '',
            methodID: cardID ?? CONST.DEFAULT_NUMBER_ID,
        });
    };

    const addBankAccountPressed = () => {
        if (isAccountLocked) {
            showLockedAccountModal();
            return;
        }
        if (isCurrentUserPolicyAdmin) {
            Navigation.navigate(ROUTES.SETTINGS_BANK_ACCOUNT_PURPOSE);
            return;
        }
        if (isCollectingDepositAccounts) {
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.COLLECT_DEPOSIT_ACCOUNT.getRoute()));
            return;
        }
        openPersonalBankAccountSetupView({});
    };

    const makeDefaultPaymentMethod = async () => {
        const paymentCardList = fundList ?? {};
        // Find the previous default payment method so we can revert if the MakeDefaultPaymentMethod command errors
        const paymentMethods = formatPaymentMethods(bankAccountList ?? {}, paymentCardList, styles, translate);

        const previousPaymentMethod = paymentMethods.find((method) => !!method.isDefault);
        const currentPaymentMethod = paymentMethods.find((method) => method.methodID === paymentMethod.methodID);
        if (paymentMethod.selectedPaymentMethodType === CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT) {
            const policyMemberBankAccounts = await Onyx.get(ONYXKEYS.COLLECTION.POLICY_MEMBER_BANK_ACCOUNTS);
            makeDefaultPaymentMethodPaymentMethods(
                paymentMethod.selectedPaymentMethod.bankAccountID ?? CONST.DEFAULT_NUMBER_ID,
                0,
                previousPaymentMethod,
                currentPaymentMethod,
                allPolicies,
                policyMemberBankAccounts,
                currentUserAccountID,
            );
        } else if (paymentMethod.selectedPaymentMethodType === CONST.PAYMENT_METHODS.DEBIT_CARD) {
            makeDefaultPaymentMethodPaymentMethods(0, paymentMethod.selectedPaymentMethod.fundID ?? CONST.DEFAULT_NUMBER_ID, previousPaymentMethod, currentPaymentMethod);
        }
        resetSelectedPaymentMethodData();
    };

    const deletePaymentMethod = async () => {
        const bankAccountID = paymentMethod.selectedPaymentMethod.bankAccountID;
        const fundID = paymentMethod.selectedPaymentMethod.fundID;
        let newBankAccountID: number | undefined;
        if (paymentMethod.isSelectedPaymentMethodDefault) {
            const paymentCardList = fundList ?? {};
            const allPaymentMethods = formatPaymentMethods(bankAccountList ?? {}, paymentCardList, styles, translate);

            const remainingPaymentMethods = allPaymentMethods
                .filter(
                    (method) =>
                        method.methodID !== paymentMethod.methodID &&
                        method.accountType === CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT &&
                        method.accountData?.type !== CONST.BANK_ACCOUNT.TYPE.BUSINESS &&
                        method.accountData?.state === CONST.BANK_ACCOUNT.STATE.OPEN &&
                        method.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                )
                .sort((a, b) => {
                    const aCreated = a.accountData?.created ?? '';
                    const bCreated = b.accountData?.created ?? '';
                    if (!aCreated && !bCreated) {
                        return 0;
                    }
                    if (!aCreated) {
                        return 1;
                    }
                    if (!bCreated) {
                        return -1;
                    }
                    return new Date(bCreated).getTime() - new Date(aCreated).getTime();
                });

            if (remainingPaymentMethods.length > 0) {
                const newDefaultMethod = remainingPaymentMethods.at(0);
                newBankAccountID =
                    newDefaultMethod?.accountType === CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT ? (newDefaultMethod?.accountData?.bankAccountID ?? CONST.DEFAULT_NUMBER_ID) : undefined;
            }
        }

        if (paymentMethod.selectedPaymentMethodType === CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT && bankAccountID) {
            const bankAccount = bankAccountList?.[paymentMethod.methodID] ?? {};
            const [personalPolicyID, lastUsedPaymentMethods] = await Onyx.multiGet([ONYXKEYS.PERSONAL_POLICY_ID, ONYXKEYS.NVP_LAST_PAYMENT_METHOD]);
            deletePaymentBankAccount(bankAccountID, personalPolicyID, lastUsedPaymentMethods, bankAccount, newBankAccountID);
        } else if (paymentMethod.selectedPaymentMethodType === CONST.PAYMENT_METHODS.DEBIT_CARD && fundID) {
            deletePaymentCard(fundID);
        }
        resetSelectedPaymentMethodData();
    };

    /**
     * Navigate to the appropriate page after completing the KYC flow, depending on what initiated it
     */
    const navigateToWalletOrTransferBalancePage = (source?: Source) => {
        Navigation.navigate(source === CONST.KYC_WALL_SOURCE.ENABLE_WALLET ? ROUTES.SETTINGS_WALLET : ROUTES.SETTINGS_WALLET_TRANSFER_BALANCE);
    };

    /**
     * Show confirmation modal for deleting a personal card and delete it if confirmed
     */
    const confirmDeleteCard = async () => {
        if (!selectedCard?.cardID) {
            return;
        }

        const result = await showConfirmModal({
            title: translate('walletPage.deleteCard'),
            prompt: translate('walletPage.deleteCardConfirmation'),
            confirmText: translate('common.delete'),
            cancelText: translate('common.cancel'),
            shouldShowCancelButton: true,
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        });

        if (result.action === ModalActions.CONFIRM) {
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the Wallet page never renders inside a SearchScopeProvider, so its old useOnyx already read the live transactions and reports
            const [savedColumnLayouts, allTransactions, allReports] = await Onyx.multiGet([
                ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST,
                ONYXKEYS.COLLECTION.TRANSACTION,
                ONYXKEYS.COLLECTION.REPORT,
            ]);
            const savedColumnLayout = savedColumnLayouts?.[selectedCard.cardID];
            deletePersonalCard({cardID: selectedCard.cardID, card: selectedCard, allTransactions, allReports, savedColumnLayout});
        }
        setSelectedCard(undefined);
    };

    useEffect(() => {
        // If the user was previously offline, skip debouncing showing the loader
        if (!network.isOffline) {
            updateShouldShowLoadingSpinner();
        } else {
            debounceSetShouldShowLoadingSpinner();
        }
    }, [network.isOffline, debounceSetShouldShowLoadingSpinner, updateShouldShowLoadingSpinner]);

    useEffect(() => {
        if (network.isOffline) {
            return;
        }
        getPaymentMethods();
    }, [network.isOffline]);

    // Don't show "Make default payment method" button if it's the only payment method or if it's already the default
    const isCurrentPaymentMethodDefault = () => {
        const hasMultiplePaymentMethods = formatPaymentMethods(bankAccountList ?? {}, fundList ?? {}, styles, translate).length > 1;
        if (hasMultiplePaymentMethods) {
            if (paymentMethod.formattedSelectedPaymentMethod.type === CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT) {
                return paymentMethod.selectedPaymentMethod.bankAccountID === userWallet?.walletLinkedAccountID;
            }
            if (paymentMethod.formattedSelectedPaymentMethod.type === CONST.PAYMENT_METHODS.DEBIT_CARD) {
                return paymentMethod.selectedPaymentMethod.fundID === userWallet?.walletLinkedAccountID;
            }
        }
        return true;
    };

    const shouldShowMakeDefaultButton =
        !isCurrentPaymentMethodDefault() &&
        !(
            paymentMethod.formattedSelectedPaymentMethod.type === CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT && paymentMethod.selectedPaymentMethod.type === CONST.BANK_ACCOUNT.TYPE.BUSINESS
        ) &&
        paymentMethod.selectedPaymentMethod?.state === CONST.BANK_ACCOUNT.STATE.OPEN;

    const shouldShowEditNicknameButton = paymentMethod.selectedPaymentMethod?.state === CONST.BANK_ACCOUNT.STATE.OPEN;

    const shouldShowEnableGlobalReimbursementsButton = isBankAccountEligibleForGlobalReimbursements(paymentMethod.selectedPaymentMethod);

    // Determines whether or not the modal popup is mounted from the bottom of the screen instead of the side mount on Web screen
    const alertTextStyle = [styles.inlineSystemMessage, styles.flexShrink1];
    const alertViewStyle = [styles.flexRow, styles.alignItemsCenter, styles.w100];

    const bottomMountItem: PopoverMenuItem = {
        text: paymentMethod.formattedSelectedPaymentMethod.title,
        icon: paymentMethod.formattedSelectedPaymentMethod.icon?.icon,
        iconHeight: paymentMethod.formattedSelectedPaymentMethod.icon?.iconHeight ?? paymentMethod.formattedSelectedPaymentMethod.icon?.iconSize,
        iconWidth: paymentMethod.formattedSelectedPaymentMethod.icon?.iconWidth ?? paymentMethod.formattedSelectedPaymentMethod.icon?.iconSize,
        iconStyles: paymentMethod.formattedSelectedPaymentMethod.icon?.iconStyles,
        description: paymentMethod.formattedSelectedPaymentMethod.description,
        wrapperStyle: [styles.mb4, styles.ph5, styles.pt3],
        interactive: false,
        displayInDefaultIconColor: true,
    };

    const showDeleteAccountModal = async () => {
        const result = await showConfirmModal({
            title: translate('walletPage.deleteAccount'),
            prompt: translate('walletPage.deleteConfirmation'),
            confirmText: translate('common.delete'),
            cancelText: translate('common.cancel'),
            shouldShowCancelButton: true,
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        });
        resetSelectedPaymentMethodData();
        if (result.action !== ModalActions.CONFIRM) {
            return;
        }
        deletePaymentMethod();
    };

    const threeDotMenuItems = [
        ...(shouldUseNarrowLayout ? [bottomMountItem] : []),
        ...(shouldShowMakeDefaultButton
            ? [
                  {
                      text: translate('walletPage.setDefaultConfirmation'),
                      sentryLabel: CONST.SENTRY_LABEL.SETTINGS_WALLET.BANK_ACCOUNT_MENU_MAKE_DEFAULT,
                      icon: icons.Star,
                      onSelected: () => {
                          if (isAccountLocked) {
                              closeModal(() => showLockedAccountModal());
                              return;
                          }
                          makeDefaultPaymentMethod();
                      },
                      numberOfLinesTitle: 0,
                  },
              ]
            : []),
        ...(shouldShowEnableGlobalReimbursementsButton
            ? [
                  {
                      text: translate('common.enableGlobalReimbursements'),
                      sentryLabel: isWiseGlobalReimbursementsEnabled
                          ? CONST.SENTRY_LABEL.SETTINGS_WALLET.BANK_ACCOUNT_MENU_ENABLE_WISE_GLOBAL_REIMBURSEMENTS
                          : CONST.SENTRY_LABEL.SETTINGS_WALLET.BANK_ACCOUNT_MENU_ENABLE_GLOBAL_REIMBURSEMENTS,
                      icon: icons.Globe,
                      onSelected: () => {
                          if (isAccountLocked) {
                              closeModal(() => showLockedAccountModal());
                              return;
                          }
                          if (isWiseGlobalReimbursementsEnabled) {
                              closeModal(() => {
                                  const {bankAccountID} = paymentMethod.selectedPaymentMethod;
                                  // The intro only starts the onboarding, so once it is submitted the status page opens instead
                                  if (bankAccountID && isWiseOnboardingSubmitted(paymentMethod.selectedPaymentMethod)) {
                                      Navigation.navigate(getWiseOnboardingStatusRoute(bankAccountID));
                                      return;
                                  }
                                  // The intro leads into a form that saves each page to the server, so it opens only online
                                  runWhenOnline(() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WISE_GLOBAL_REIMBURSEMENTS_INTRO.getRoute(bankAccountID))));
                              });
                              return;
                          }
                          closeModal(() =>
                              Navigation.navigate(
                                  ROUTES.SETTINGS_WALLET_ENABLE_GLOBAL_REIMBURSEMENTS_BUSINESS.getRoute(
                                      paymentMethod.selectedPaymentMethod.bankAccountID,
                                      CONST.ENABLE_GLOBAL_REIMBURSEMENTS.PAGE_NAME.BUSINESS_INFO.REGISTRATION_NUMBER,
                                  ),
                              ),
                          );
                      },
                  },
              ]
            : []),
        ...(shouldShowEditNicknameButton
            ? [
                  {
                      text: translate('walletPage.editNickname'),
                      sentryLabel: CONST.SENTRY_LABEL.SETTINGS_WALLET.BANK_ACCOUNT_MENU_EDIT_NICKNAME,
                      icon: icons.Pencil,
                      onSelected: () => {
                          if (isAccountLocked) {
                              closeModal(() => showLockedAccountModal());
                              return;
                          }
                          closeModal(() => Navigation.navigate(ROUTES.SETTINGS_WALLET_EDIT_BANK_ACCOUNT_NICKNAME.getRoute(paymentMethod.selectedPaymentMethod.bankAccountID)));
                      },
                  },
              ]
            : []),
        ...(shouldShowShareButton && hasEligibleShareRecipient
            ? [
                  {
                      text: translate('common.share'),
                      sentryLabel: CONST.SENTRY_LABEL.SETTINGS_WALLET.BANK_ACCOUNT_MENU_SHARE,
                      icon: icons.UserPlus,
                      onSelected: () => {
                          if (isAccountLocked) {
                              closeModal(() => showLockedAccountModal());
                              return;
                          }
                          closeModal(() => Navigation.navigate(ROUTES.SETTINGS_WALLET_SHARE_BANK_ACCOUNT.getRoute(paymentMethod.selectedPaymentMethod.bankAccountID)));
                      },
                  },
              ]
            : []),
        ...(shouldShowUnshareButton
            ? [
                  {
                      text: translate('common.unshare'),
                      sentryLabel: CONST.SENTRY_LABEL.SETTINGS_WALLET.BANK_ACCOUNT_MENU_UNSHARE,
                      icon: icons.UserMinus,
                      onSelected: () => {
                          if (isAccountLocked) {
                              closeModal(() => showLockedAccountModal());
                              return;
                          }
                          closeModal(() => Navigation.navigate(ROUTES.SETTINGS_WALLET_UNSHARE_BANK_ACCOUNT.getRoute(paymentMethod.selectedPaymentMethod.bankAccountID)));
                      },
                  },
              ]
            : []),
        {
            text: translate('common.delete'),
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_WALLET.BANK_ACCOUNT_MENU_DELETE,
            icon: icons.Trashcan,
            onSelected: () => {
                if (isAccountLocked) {
                    closeModal(() => showLockedAccountModal());
                    return;
                }
                closeModal(() => {
                    showDeleteAccountModal();
                });
            },
        },
    ];

    const onAddPersonalCardPress = async () => {
        const cardList = await Onyx.get(ONYXKEYS.CARD_LIST);
        if (!paidGroupPolicy && Object.keys(getBankLinkedPersonalCards(cardList)).length >= 2) {
            Navigation.navigate(ROUTES.SETTINGS_WALLET_PERSONAL_CARD_UPGRADE);
            return;
        }
        const hasDirectFeed = Object.values(cardFeedsByPolicy).some((feeds) => feeds.some((feed) => isDirectFeed(feed.feed)));
        if (hasDirectFeed) {
            Navigation.navigate(ROUTES.SETTINGS_WALLET_PERSONAL_CARD_WARNING);
            return;
        }
        Navigation.navigate(ROUTES.SETTINGS_WALLET_PERSONAL_CARD_ADD_NEW);
    };

    const enableWallet = async () => {
        if (isAccountLocked) {
            showLockedAccountModal();
            return;
        }

        const account = await Onyx.get(ONYXKEYS.ACCOUNT);
        if (!isUserValidatedSelector(account)) {
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.VERIFY_ACCOUNT.path));
            return;
        }
        Navigation.navigate(ROUTES.SETTINGS_ENABLE_PAYMENTS.getRoute());
    };

    const openCompanyCardFlow = () => {
        if (hasSinglePolicy) {
            const policy = activeAdminPolicies.at(0);
            const policyID = policy?.id;
            const isCompanyCardEnabled = policy?.areCompanyCardsEnabled;
            if (!policyID) {
                return;
            }
            if (!isCompanyCardEnabled) {
                enableCompanyCards(policyID, true, false);
            }
            Navigation.navigate(ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policyID));
            return;
        }
        Navigation.navigate(ROUTES.WORKSPACES_LIST.route);
    };

    const shouldShowCSVImportItems = selectedCard?.bank === CONST.COMPANY_CARD.FEED_BANK_NAME.UPLOAD;
    const cardThreeDotsMenuItems = [
        ...(shouldUseNarrowLayout ? [bottomMountItem] : []),
        {
            text: translate('workspace.common.viewTransactions'),
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_WALLET.CARD_MENU_VIEW_TRANSACTIONS,
            icon: icons.MoneySearch,
            onSelected: () => {
                closeModal(() => {
                    Navigation.navigate(
                        ROUTES.SEARCH_ROOT.getRoute({
                            query: buildCannedSearchQuery({
                                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                                cardID: String(paymentMethod.methodID),
                            }),
                            searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES,
                        }),
                    );
                });
            },
        },
        ...(shouldShowCSVImportItems
            ? [
                  {
                      text: translate('spreadsheet.importSpreadsheet'),
                      sentryLabel: CONST.SENTRY_LABEL.SETTINGS_WALLET.CARD_MENU_IMPORT_SPREADSHEET,
                      icon: icons.Table,
                      onSelected: () => {
                          closeModal(() => {
                              Navigation.navigate(ROUTES.SETTINGS_WALLET_IMPORT_TRANSACTIONS_SPREADSHEET.getRoute(Number(paymentMethod.methodID)));
                          });
                      },
                  },
              ]
            : []),
        ...(shouldShowCSVImportItems
            ? [
                  {
                      text: translate('common.delete'),
                      sentryLabel: CONST.SENTRY_LABEL.SETTINGS_WALLET.CARD_MENU_DELETE,
                      icon: icons.Trashcan,
                      onSelected: () => {
                          closeModal(() => {
                              confirmDeleteCard();
                          });
                      },
                  },
              ]
            : []),
    ];

    if (isAppLoadPending) {
        return (
            <ScreenWrapper
                testID="WalletPage"
                shouldShowOfflineIndicatorInWideScreen
            >
                <HeaderCentralPane
                    title={translate('common.wallet')}
                    shouldDisplaySearchRouter
                />
                <View style={[styles.flex1, styles.fullScreenLoading]}>
                    <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
                </View>
            </ScreenWrapper>
        );
    }

    return (
        <ScreenWrapper
            testID="WalletPage"
            shouldShowOfflineIndicatorInWideScreen
        >
            <HeaderCentralPane
                title={translate('common.wallet')}
                shouldDisplaySearchRouter
            />
            <ScrollView style={styles.pt3}>
                <View style={[styles.flex1, shouldUseNarrowLayout ? styles.workspaceSectionMobile : styles.workspaceSection]}>
                    <OfflineWithFeedback
                        style={styles.flex1}
                        contentContainerStyle={styles.flex1}
                        onClose={clearWalletError}
                        errors={userWallet?.errors}
                        errorRowStyles={styles.ph6}
                    >
                        <WalletWiseGlobalReimbursementsBanner />
                        <Section
                            subtitle={translate('walletPage.addBankAccountToSendAndReceive')}
                            title={translate('common.bankAccounts')}
                            isCentralPane
                            subtitleMuted
                            titleStyles={styles.accountSettingsSectionTitle}
                            illustrationContainerStyle={styles.cardSectionIllustrationContainer}
                            illustrationBackgroundColor="#411103"
                            {...walletIllustration}
                        >
                            <PaymentMethodList
                                onPress={onBankAccountRowPressed}
                                onAddBankAccountPress={addBankAccountPressed}
                                onThreeDotsMenuPress={paymentMethodPressed}
                                style={[styles.mt5, cardEdgeToEdge]}
                                listItemStyle={cardPaddingHorizontal}
                                shouldShowBankAccountSections
                                shouldShowConnectionStatus
                                shouldShowWiseSetupInProgress={isWiseGlobalReimbursementsEnabled}
                                threeDotsMenuItems={threeDotMenuItems}
                            />
                        </Section>

                        <Section
                            subtitle={translate('walletPage.assignedCardsDescription')}
                            title={translate('walletPage.assignedCards')}
                            isCentralPane
                            subtitleMuted
                            titleStyles={styles.accountSettingsSectionTitle}
                        >
                            <>
                                <PaymentMethodList
                                    shouldShowAddBankAccount={false}
                                    shouldShowAssignedCards
                                    onPress={assignedCardPressed}
                                    threeDotsMenuItems={cardThreeDotsMenuItems}
                                    style={[styles.mt5, cardEdgeToEdge]}
                                    listItemStyle={cardPaddingHorizontal}
                                    shouldShowConnectionStatus
                                />
                                <MenuItemSectionRoot
                                    onPress={onAddPersonalCardPress}
                                    sentryLabel={CONST.SENTRY_LABEL.SETTINGS_WALLET.ADD_PERSONAL_CARD}
                                >
                                    <MenuItem.Row>
                                        <MenuItem.Icon src={icons.Plus} />
                                        <MenuItem.Content>
                                            <MenuItem.Title>{translate('personalCard.addPersonalCard')}</MenuItem.Title>
                                        </MenuItem.Content>
                                    </MenuItem.Row>
                                </MenuItemSectionRoot>
                            </>
                            <MenuItemSectionRoot
                                onPress={startNewPersonalCardImport}
                                linkRoute={ROUTES.SETTINGS_WALLET_IMPORT_TRANSACTIONS}
                                sentryLabel={CONST.SENTRY_LABEL.SETTINGS_WALLET.IMPORT_TRANSACTIONS}
                            >
                                <MenuItem.Row>
                                    <MenuItem.Icon src={icons.Table} />
                                    <MenuItem.Content>
                                        <MenuItem.Title>{translate('workspace.companyCards.importTransactions.importButton')}</MenuItem.Title>
                                    </MenuItem.Content>
                                    <MenuItem.Trailing>
                                        <MenuItem.Chevron />
                                    </MenuItem.Trailing>
                                </MenuItem.Row>
                            </MenuItemSectionRoot>
                            {!hasAssignedCard && (
                                <MenuItemSectionRoot
                                    onPress={openCompanyCardFlow}
                                    sentryLabel={
                                        hasSinglePolicy
                                            ? CONST.SENTRY_LABEL.SETTINGS_WALLET.ADD_COMPANY_CARDS.WORKSPACE
                                            : CONST.SENTRY_LABEL.SETTINGS_WALLET.ADD_COMPANY_CARDS.WORKSPACES_LIST
                                    }
                                >
                                    <MenuItem.Row>
                                        <View style={[styles.popoverMenuIcon, StyleUtils.getAvatarWidthStyle(CONST.AVATAR_SIZE.DEFAULT)]}>
                                            <Icon
                                                src={illustrations.VerticalCreditCards}
                                                width={40}
                                                height={40}
                                            />
                                        </View>
                                        <MenuItem.Content>
                                            <MenuItem.Title>{translate('personalCard.lookingForCompanyCards')}</MenuItem.Title>
                                            <MenuItem.Description>{translate('personalCard.lookingForCompanyCardsDescription')}</MenuItem.Description>
                                        </MenuItem.Content>
                                        <MenuItem.Trailing>
                                            <MenuItem.Chevron />
                                        </MenuItem.Trailing>
                                    </MenuItem.Row>
                                </MenuItemSectionRoot>
                            )}
                        </Section>
                        {hasWallet && (
                            <Section
                                subtitle={translate(`walletPage.sendAndReceiveMoney`)}
                                title={translate('walletPage.expensifyWallet')}
                                isCentralPane
                                subtitleMuted
                                titleStyles={styles.accountSettingsSectionTitle}
                                childrenStyles={shouldShowLoadingSpinner ? styles.mt7 : styles.mt5}
                            >
                                <>
                                    {shouldShowLoadingSpinner && (
                                        <ActivityIndicator
                                            size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE}
                                            style={[styles.mb5]}
                                        />
                                    )}
                                    {!shouldShowLoadingSpinner && hasActivatedWallet && (
                                        <OfflineWithFeedback
                                            pendingAction={CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}
                                            errors={walletTermsErrors}
                                            onClose={clearWalletTermsError}
                                            errorRowStyles={[styles.ml10, styles.mr2]}
                                            style={[styles.mb2]}
                                        >
                                            <MenuItemSectionRoot>
                                                <MenuItem.Row>
                                                    <MenuItem.Content>
                                                        <MenuItem.FieldName>{translate('walletPage.balance')}</MenuItem.FieldName>
                                                        <MenuItem.FieldValue style={styles.textHeadlineH2}>{formattedWalletBalance}</MenuItem.FieldValue>
                                                    </MenuItem.Content>
                                                    <MenuItem.Trailing>
                                                        <MenuItem.Copy value={formattedWalletBalance} />
                                                    </MenuItem.Trailing>
                                                </MenuItem.Row>
                                            </MenuItemSectionRoot>
                                        </OfflineWithFeedback>
                                    )}

                                    <KYCWall
                                        ref={kycWallRef}
                                        onSuccessfulKYC={(_iouPaymentType?: PaymentMethodType, source?: Source) => navigateToWalletOrTransferBalancePage(source)}
                                        // Wallet cannot pass personalBankAccountOnSuccessFallbackRoute via triggerKYCFlow like pay flows do, because the fallback route
                                        // depends on wallet-specific state (hasActivatedWallet) and is only known when the user selects "Personal bank account".
                                        // To allow upgrading to a gold wallet, continue with the KYC flow after adding a bank account
                                        getPersonalBankAccountOnSuccessFallbackRoute={(selectedPaymentMethod) =>
                                            !hasActivatedWallet && selectedPaymentMethod === CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT ? ROUTES.SETTINGS_WALLET : undefined
                                        }
                                        enablePaymentsRoute={ROUTES.SETTINGS_ENABLE_PAYMENTS.getRoute()}
                                        addDebitCardRoute={ROUTES.SETTINGS_ADD_DEBIT_CARD}
                                        source={hasActivatedWallet ? CONST.KYC_WALL_SOURCE.TRANSFER_BALANCE : CONST.KYC_WALL_SOURCE.ENABLE_WALLET}
                                        shouldIncludeDebitCard={hasActivatedWallet}
                                    >
                                        {(triggerKYCFlow, buttonRef: RefObject<ComponentRef<typeof View> | null>) => {
                                            if (shouldShowLoadingSpinner) {
                                                return null;
                                            }

                                            if (hasActivatedWallet) {
                                                return (
                                                    <MenuItemSectionRoot
                                                        ref={buttonRef}
                                                        onPress={(event) => {
                                                            triggerKYCFlow({event});
                                                        }}
                                                        sentryLabel={CONST.SENTRY_LABEL.SETTINGS_WALLET.TRANSFER_BALANCE}
                                                    >
                                                        <MenuItem.Row>
                                                            <MenuItem.Icon src={icons.Transfer} />
                                                            <MenuItem.Content>
                                                                <MenuItem.Title>{translate('common.transferBalance')}</MenuItem.Title>
                                                            </MenuItem.Content>
                                                            <MenuItem.Trailing>
                                                                <MenuItem.Chevron />
                                                            </MenuItem.Trailing>
                                                        </MenuItem.Row>
                                                    </MenuItemSectionRoot>
                                                );
                                            }

                                            if (isPendingOnfidoResult) {
                                                return (
                                                    <View style={alertViewStyle}>
                                                        <Icon
                                                            src={icons.Hourglass}
                                                            fill={theme.icon}
                                                        />

                                                        <Text style={alertTextStyle}>{translate('walletPage.walletActivationPending')}</Text>
                                                    </View>
                                                );
                                            }

                                            if (hasFailedOnfido) {
                                                return (
                                                    <View style={alertViewStyle}>
                                                        <Icon
                                                            src={icons.Exclamation}
                                                            fill={theme.icon}
                                                        />

                                                        <Text style={alertTextStyle}>{translate('walletPage.walletActivationFailed')}</Text>
                                                    </View>
                                                );
                                            }

                                            return (
                                                <MenuItemSectionRoot
                                                    ref={buttonRef}
                                                    onPress={enableWallet}
                                                    sentryLabel={CONST.SENTRY_LABEL.SETTINGS_WALLET.ENABLE_WALLET}
                                                >
                                                    <MenuItem.Row>
                                                        <MenuItem.Icon src={icons.Wallet} />
                                                        <MenuItem.Content>
                                                            <MenuItem.Title>{translate('walletPage.enableWallet')}</MenuItem.Title>
                                                        </MenuItem.Content>
                                                    </MenuItem.Row>
                                                </MenuItemSectionRoot>
                                            );
                                        }}
                                    </KYCWall>
                                </>
                            </Section>
                        )}
                    </OfflineWithFeedback>
                    {!!shouldShowGBDisclaimer && <Text style={[styles.textMicroSupporting, styles.mh4, styles.mb5]}>{translate('workspace.companyCards.ukRegulation')}</Text>}
                </View>
            </ScrollView>
        </ScreenWrapper>
    );
}

export default WalletPage;
