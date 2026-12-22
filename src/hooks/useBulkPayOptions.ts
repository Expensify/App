import type {PopoverMenuItem} from '@components/PopoverMenu';
import type {BankAccountMenuItem} from '@components/Search/types';

import {isCurrencySupportedForGlobalReimbursement} from '@libs/actions/Policy/Policy';
import {isBankAccountPartiallySetup} from '@libs/BankAccountUtils';
import {getPayableBillBankAccounts, isBillReport as isBillReportUtil} from '@libs/BillUtils';
import Navigation from '@libs/Navigation/Navigation';
import {formatPaymentMethods, getBankAccountData, getBusinessBankAccountOptions, matchesCurrency} from '@libs/PaymentUtils';
import {sortPoliciesByName} from '@libs/PolicyUtils';
import {hasRequestFromCurrentAccount} from '@libs/ReportActionsUtils';
import {
    getBankAccountRoute,
    getInvoiceReceiverPolicyID,
    isExpenseReport as isExpenseReportUtil,
    isIndividualInvoiceRoom as isIndividualInvoiceRoomUtil,
    isInvoiceReport as isInvoiceReportUtil,
    isIOUReport as isIOUReportUtil,
} from '@libs/ReportUtils';
import useSettlementButtonPaymentMethods from '@libs/SettlementButtonUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Report} from '@src/types/onyx';
import type PaymentMethod from '@src/types/onyx/PaymentMethod';
import type IconAsset from '@src/types/utils/IconAsset';

import type {OnyxEntry} from 'react-native-onyx';

import {areInvoicesEnabledSelector, policyDefaultBankAccountIDSelector, policyGlobalReimbursementFXPreferCompanySelector} from '@selectors/Policy';
import truncate from 'lodash/truncate';

import useActiveAdminPolicies from './useActiveAdminPolicies';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import {useMemoizedLazyExpensifyIcons} from './useLazyAsset';
import useLocalize from './useLocalize';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';
import usePermissions from './usePermissions';
import useThemeStyles from './useThemeStyles';

type UseBulkPayOptionProps = {
    selectedPolicyID: string | undefined;
    selectedReportID: string | undefined;
    /** Report data from the Search snapshot, used as a fallback while the live Onyx report hasn't loaded yet */
    selectedReport?: OnyxEntry<Report>;
    /** Chat report data from the Search snapshot, used as a fallback while the live Onyx chat report hasn't loaded yet */
    selectedChatReport?: OnyxEntry<Report>;
    lastPaymentMethod?: string | undefined;
    isCurrencySupportedWallet?: boolean;
    currency: string | undefined;
    formattedAmount: string;
    onlyShowPayElsewhere: boolean;
    hasMultipleCurrencies?: boolean;

    /** Whether the selection can be paid via ABA, i.e. it's from a single workspace that can pay via ABA */
    shouldShowPayViaABAOption?: boolean;
};

type UseBulkPayOptionReturnType = {
    bulkPayButtonOptions: PopoverMenuItem[] | undefined;
    businessBankAccountOptions: BankAccountMenuItem[] | undefined;
    shouldShowBusinessBankAccountOptions: boolean;
};

type BusinessBankAccountMenuItemParams = {
    text: string;
    description?: string;
    icon: PaymentMethod['icon'];
    iconStyles?: PaymentMethod['iconStyles'];
    iconSize?: PaymentMethod['iconSize'];
    methodID?: number;
    fallbackIcon: IconAsset;
};

/** Returns a bulk pay menu item for a business bank account. */
function buildBusinessBankAccountMenuItem({text, description, icon, iconStyles, iconSize, methodID, fallbackIcon}: BusinessBankAccountMenuItemParams): PopoverMenuItem {
    const isFallbackIcon = typeof icon === 'number';
    return {
        text,
        description,
        icon: isFallbackIcon ? fallbackIcon : icon,
        iconStyles: isFallbackIcon ? undefined : iconStyles,
        iconWidth: isFallbackIcon ? undefined : iconSize,
        iconHeight: isFallbackIcon ? undefined : iconSize,
        key: CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT,
        shouldIgnoreKeyForRendering: true,
        shouldIgnoreCompactStyle: true,
        sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_PAY_MENU.BUSINESS_BANK_ACCOUNT,
        additionalData: {
            bankAccountID: methodID,
            paymentMethod: CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT,
        },
    };
}

/**
 * Returns the payment options for the selected reports or transactions when they are being paid for the first time.
 */
function useBulkPayOptions({
    selectedPolicyID,
    selectedReportID,
    selectedReport,
    selectedChatReport,
    isCurrencySupportedWallet,
    currency,
    formattedAmount,
    onlyShowPayElsewhere,
    hasMultipleCurrencies = false,
    shouldShowPayViaABAOption = false,
}: UseBulkPayOptionProps): UseBulkPayOptionReturnType {
    const icons = useMemoizedLazyExpensifyIcons(['Building', 'User', 'Bank', 'Cash', 'Wallet']);
    const {translate, localeCompare} = useLocalize();
    const styles = useThemeStyles();
    const {accountID} = useCurrentUserPersonalDetails();
    const {isOffline} = useNetwork();
    const [userWallet] = useOnyx(ONYXKEYS.USER_WALLET);
    const hasActivatedWallet = ([CONST.WALLET.TIER_NAME.GOLD, CONST.WALLET.TIER_NAME.PLATINUM] as string[]).includes(userWallet?.tierName ?? '');
    const paymentMethods = useSettlementButtonPaymentMethods(hasActivatedWallet, translate);
    const [fundList] = useOnyx(ONYXKEYS.FUND_LIST);
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [liveIouReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${selectedReportID}`);
    // SearchBulkActionsButton is rendered outside SearchScopeProvider, so the useOnyx read above doesn't fall back to the Search snapshot.
    const iouReport = liveIouReport ?? selectedReport;
    const [liveChatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${iouReport?.chatReportID}`);
    const chatReport = liveChatReport ?? selectedChatReport;
    const invoiceReceiverPolicyID = getInvoiceReceiverPolicyID(chatReport);
    const [areInvoicesEnabled] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${invoiceReceiverPolicyID}`, {selector: areInvoicesEnabledSelector});
    const [defaultBankAccountID] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${selectedPolicyID}`, {selector: policyDefaultBankAccountIDSelector});
    const [isCompanyPaidFXEnabled] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${selectedPolicyID}`, {selector: policyGlobalReimbursementFXPreferCompanySelector});
    const {isBetaEnabled} = usePermissions();
    const isPayInvoiceViaExpensifyBetaEnabled = isBetaEnabled(CONST.BETAS.PAY_INVOICE_VIA_EXPENSIFY);
    const activeAdminPolicies = useActiveAdminPolicies();
    const isIOUReport = isIOUReportUtil(iouReport);
    const isExpenseReport = isExpenseReportUtil(iouReport);
    const isInvoiceReport = isInvoiceReportUtil(iouReport);
    const isBillReport = isBillReportUtil(iouReport);
    const shouldShowPayElsewhereOption = !isInvoiceReport;
    const canUseBusinessBankAccount = isExpenseReport || (isIOUReport && selectedReportID && !hasRequestFromCurrentAccount(iouReport, accountID ?? CONST.DEFAULT_NUMBER_ID));
    const canUsePersonalBankAccount = isIOUReport;
    const isPersonalOnlyOption = canUsePersonalBankAccount && !canUseBusinessBankAccount;
    const shouldShowBusinessBankAccountOptions = isExpenseReport && !isPersonalOnlyOption;
    const formattedPaymentMethods = formatPaymentMethods(bankAccountList ?? {}, fundList ?? {}, styles, translate);
    const canUseWallet = !isExpenseReport && !isInvoiceReport && isCurrencySupportedWallet;
    const hasSinglePolicy = !isExpenseReport && activeAdminPolicies.length === 1;
    const hasMultiplePolicies = !isExpenseReport && activeAdminPolicies.length > 1;

    const getPaymentSubItems = (payAsBusiness: boolean) => {
        const requiredAccountType = payAsBusiness ? CONST.BANK_ACCOUNT.TYPE.BUSINESS : CONST.BANK_ACCOUNT.TYPE.PERSONAL;
        return formattedPaymentMethods
            .filter((method) => {
                const accountData = getBankAccountData(method.accountData);
                const isPartiallySetup = isBankAccountPartiallySetup(accountData?.state);
                return accountData?.type === requiredAccountType && !isPartiallySetup && matchesCurrency(method, currency);
            })
            .map((formattedPaymentMethod) => ({
                text: formattedPaymentMethod?.title ?? '',
                description: formattedPaymentMethod?.description ?? '',
                icon: formattedPaymentMethod?.icon,
                shouldUpdateSelectedIndex: true,
                sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_INVOICE_PAY_MENU.BANK_ACCOUNT,
                iconStyles: formattedPaymentMethod?.iconStyles,
                iconHeight: formattedPaymentMethod?.iconSize,
                iconWidth: formattedPaymentMethod?.iconSize,
                key: CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
                additionalData: {
                    payAsBusiness,
                    bankAccountID: formattedPaymentMethod.methodID,
                    paymentMethod: formattedPaymentMethod.accountType,
                },
            }));
    };

    const businessBankAccountOptionList = getBusinessBankAccountOptions(
        formattedPaymentMethods,
        currency,
        defaultBankAccountID,
        isBetaEnabled(CONST.BETAS.MISMATCHED_REIMBURSEMENT_CURRENCY),
        isCompanyPaidFXEnabled,
    );
    const businessBankAccountOptions =
        shouldShowBusinessBankAccountOptions && businessBankAccountOptionList.length
            ? businessBankAccountOptionList.map((account) => ({
                  text: account.text,
                  description: account.description,
                  icon: account.icon,
                  methodID: account.methodID,
                  value: CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT,
              }))
            : undefined;
    const personalBankAccountList = formattedPaymentMethods.filter((ba) => getBankAccountData(ba.accountData)?.type === CONST.BANK_ACCOUNT.TYPE.PERSONAL);

    const payViaABAOption = {
        ...paymentMethods[CONST.PAYMENT_METHODS.ABA],
        sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_PAY_MENU.PAY_VIA_ABA,
        // The file is downloaded straight from the API, which can't be queued for when the user is back online
        disabled: isOffline,
        additionalData: {paymentMethod: CONST.PAYMENT_METHODS.ABA},
    };

    let bulkPayButtonOptions;
    if (onlyShowPayElsewhere) {
        bulkPayButtonOptions = [{...paymentMethods[CONST.IOU.PAYMENT_TYPE.ELSEWHERE], sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_PAY_MENU.PAY_ELSEWHERE}];
    } else if (hasMultipleCurrencies) {
        // An ABA file pays every report in AUD, so it still works when the reports are in different currencies
        bulkPayButtonOptions = [
            ...(shouldShowPayViaABAOption && isExpenseReport ? [payViaABAOption] : []),
            {...paymentMethods[CONST.IOU.PAYMENT_TYPE.ELSEWHERE], sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_PAY_MENU.PAY_ELSEWHERE},
        ];
    } else if (!selectedReportID || !selectedPolicyID) {
        bulkPayButtonOptions = undefined;
    } else if (isBillReport) {
        bulkPayButtonOptions = [];

        // ACH bill payments only move USD from a verified US business bank account, matching BillPaymentButton.
        if (currency === CONST.CURRENCY.USD) {
            const billBankAccounts = formatPaymentMethods(getPayableBillBankAccounts(bankAccountList), {}, styles, translate);
            if (billBankAccounts.length > 0) {
                for (const bank of billBankAccounts) {
                    bulkPayButtonOptions.push(
                        buildBusinessBankAccountMenuItem({
                            text: bank.title ?? '',
                            description: bank.description,
                            icon: bank.icon,
                            iconStyles: bank.iconStyles,
                            iconSize: bank.iconSize,
                            methodID: bank.methodID,
                            fallbackIcon: icons.Bank,
                        }),
                    );
                }
            } else {
                bulkPayButtonOptions.push({
                    text: translate('iou.settleBusiness'),
                    icon: icons.Bank,
                    sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_PAY_MENU.BUSINESS,
                    onSelected: () => Navigation.navigate(ROUTES.BANK_ACCOUNT_WITH_STEP_TO_OPEN.getRoute({policyID: selectedPolicyID})),
                });
            }
        }

        bulkPayButtonOptions.push({...paymentMethods[CONST.IOU.PAYMENT_TYPE.ELSEWHERE], sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_PAY_MENU.PAY_ELSEWHERE});
    } else {
        bulkPayButtonOptions = [];

        if (shouldShowBusinessBankAccountOptions) {
            if (businessBankAccountOptionList.length === 0) {
                // An ABA account is also a business account, so no need to show the generic pay via business account option
                if (!shouldShowPayViaABAOption) {
                    bulkPayButtonOptions.push({...paymentMethods[CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT], sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_PAY_MENU.BUSINESS});
                }
            } else {
                for (const account of businessBankAccountOptionList) {
                    bulkPayButtonOptions.push(
                        buildBusinessBankAccountMenuItem({
                            text: account.text,
                            description: account.description,
                            icon: account.icon,
                            iconStyles: account.iconStyles,
                            iconSize: account.iconSize,
                            methodID: account.methodID,
                            fallbackIcon: icons.Bank,
                        }),
                    );
                }
            }
        }

        if (canUseWallet) {
            if (personalBankAccountList.length && canUsePersonalBankAccount) {
                bulkPayButtonOptions.push({
                    text: translate('iou.settleWallet', ''),
                    key: CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT,
                    icon: icons.Wallet,
                    sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_PAY_MENU.PERSONAL,
                });
            } else if (canUsePersonalBankAccount) {
                bulkPayButtonOptions.push({...paymentMethods[CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT], sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_PAY_MENU.PERSONAL});
            }

            if (activeAdminPolicies.length === 0 && !isPersonalOnlyOption) {
                bulkPayButtonOptions.push({...paymentMethods[CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT], sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_PAY_MENU.BUSINESS});
            }
        }

        if ((hasMultiplePolicies || hasSinglePolicy) && canUseWallet && !isPersonalOnlyOption) {
            const sortedActiveAdminPolicies = sortPoliciesByName(activeAdminPolicies, localeCompare);
            for (const activePolicy of sortedActiveAdminPolicies) {
                const policyName = activePolicy.name;
                bulkPayButtonOptions.push({
                    text: translate('iou.payWithPolicy', truncate(policyName, {length: CONST.ADDITIONAL_ALLOWED_CHARACTERS}), ''),
                    icon: icons.Building,
                    key: activePolicy.id,
                    shouldUpdateSelectedIndex: false,
                    sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_PAY_MENU.PAY_WITH_WORKSPACE,
                });
            }
        }

        if (shouldShowPayViaABAOption && isExpenseReport) {
            bulkPayButtonOptions.push(payViaABAOption);
        }

        if (shouldShowPayElsewhereOption) {
            bulkPayButtonOptions.push({...paymentMethods[CONST.IOU.PAYMENT_TYPE.ELSEWHERE], sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_PAY_MENU.PAY_ELSEWHERE});
        }

        if (isInvoiceReport) {
            const showPayViaExpensifyOptions = isPayInvoiceViaExpensifyBetaEnabled && isCurrencySupportedForGlobalReimbursement(currency);
            const getInvoicesOptions = (payAsBusiness: boolean) => {
                const addBankAccountItem = {
                    text: translate('bankAccount.addBankAccount'),
                    icon: icons.Bank,
                    sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_INVOICE_PAY_MENU.ADD_BANK_ACCOUNT,
                    onSelected: () => {
                        const bankAccountRoute = getBankAccountRoute(chatReport, areInvoicesEnabled);
                        Navigation.navigate(bankAccountRoute);
                    },
                };
                return [
                    ...(showPayViaExpensifyOptions ? getPaymentSubItems(payAsBusiness) : []),
                    ...(showPayViaExpensifyOptions ? [addBankAccountItem] : []),
                    {
                        text: translate('iou.payElsewhere', ''),
                        icon: icons.Cash,
                        key: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                        sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_INVOICE_PAY_MENU.PAY_ELSEWHERE,
                        additionalData: {
                            payAsBusiness,
                        },
                    },
                ];
            };

            if (isIndividualInvoiceRoomUtil(chatReport)) {
                bulkPayButtonOptions.push({
                    text: translate('iou.settlePersonal', formattedAmount),
                    icon: icons.User,
                    backButtonText: translate('iou.individual'),
                    sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_PAY_MENU.INVOICE_INDIVIDUAL,
                    subMenuItems: getInvoicesOptions(false),
                });
                bulkPayButtonOptions.push({
                    text: translate('iou.settleBusiness', formattedAmount),
                    icon: icons.Building,
                    backButtonText: translate('iou.business'),
                    sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_PAY_MENU.INVOICE_BUSINESS,
                    subMenuItems: getInvoicesOptions(true),
                });
            } else {
                // If there is pay as business option, we should show the submenu items instead.
                bulkPayButtonOptions.push(...getInvoicesOptions(true));
            }
        }
    }

    return {
        bulkPayButtonOptions,
        businessBankAccountOptions,
        shouldShowBusinessBankAccountOptions,
    };
}

export default useBulkPayOptions;
